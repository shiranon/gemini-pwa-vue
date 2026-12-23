/**
 * Claude との通信
 */

import Anthropic from '@anthropic-ai/sdk'
import type { Message, MessageCreateParamsNonStreaming, MessageParam, TextBlockParam, Tool, ToolChoice } from '@anthropic-ai/sdk/resources/messages'
import { z } from 'zod'
import { toMessageParams, toToolResultBlock } from '~/lib/chat-providers/claudeMessages'
import { getClaudeModelTraits, type ClaudeModelTraits } from '~/lib/chat-providers/claudeModels'
import { ReplyError } from '~/lib/chat/apiError'
import { toToolDefinitions } from '~/lib/chat/toolSchema'
import type { ChatProvider, ChatRequest, ChatRequestSettings, ReplyChunk, ToolMode } from '~/types/chat-provider'
import type { FunctionCall } from '~/types/function-calling'

const DEFAULT_MAX_TOKENS = 4096
/** 選べるモデルの中で、最も小さい出力の上限 */
const MAX_OUTPUT_TOKENS = 64_000
const DEFAULT_THINKING_BUDGET = 5000
const MIN_THINKING_BUDGET = 1024
const DEFAULT_TEMPERATURE = 1
const MAX_TEMPERATURE = 1
const DEFAULT_TOP_K = 1
/** 指定しないと、SDKは最大トークン数が大きいときに送信を拒否する */
const NON_STREAMING_TIMEOUT_MS = 10 * 60 * 1000

const CACHE_CONTROL = { cache_control: { type: 'ephemeral' } } as const
const TOOL_INSTRUCTION = '返事を書く前に、必ずいずれかの関数を呼び出してください。'

const toolInputSchema = z.record(z.string(), z.unknown()).catch({})

const isThinkingEnabled = ({ enableThinking, enableExtendedThinking }: ChatRequestSettings) => enableThinking || enableExtendedThinking

const getThinkingBudget = ({ thinkingBudget }: ChatRequestSettings) => (thinkingBudget && thinkingBudget > 0 ? Math.max(thinkingBudget, MIN_THINKING_BUDGET) : DEFAULT_THINKING_BUDGET)

/** 思考と、文章のばらつきに関する指定。両方を同時には指定できない */
const buildGenerationParams = (settings: ChatRequestSettings, { acceptsTuning }: ClaudeModelTraits): Partial<MessageCreateParamsNonStreaming> => {
  const isEnabled = isThinkingEnabled(settings)
  if (acceptsTuning) {
    if (isEnabled) return { thinking: { type: 'enabled', budget_tokens: getThinkingBudget(settings) } }
    return { temperature: Math.min(settings.temperature ?? DEFAULT_TEMPERATURE, MAX_TEMPERATURE), top_k: settings.topK ?? DEFAULT_TOP_K }
  }
  return isEnabled ? { thinking: { type: 'adaptive', ...(settings.includeThoughts && { display: 'summarized' }) } } : {}
}

/**
 * 思考の分も最大トークン数に含まれるので、返事に使える分が減らないように加える。
 * 新しいモデルは、設定がオフでも思考することがある
 */
const getMaxTokens = (settings: ChatRequestSettings, { acceptsTuning }: ClaudeModelTraits): number => {
  const thinkingTokens = acceptsTuning && !isThinkingEnabled(settings) ? 0 : getThinkingBudget(settings)
  return Math.min((settings.maxTokens ?? DEFAULT_MAX_TOKENS) + thinkingTokens, MAX_OUTPUT_TOKENS)
}

const buildTools = ({ settings, tools }: ChatRequest): Tool[] => {
  const definitions = toToolDefinitions(tools?.declarations ?? [])
  const isCached = settings.enableCacheControl && settings.cacheTools
  return definitions.map(({ name, description, parameters }, index) => ({
    name,
    description,
    input_schema: { ...parameters, type: 'object' },
    ...(isCached && index === definitions.length - 1 && CACHE_CONTROL),
  }))
}

/** 関数の呼び出しを強制できるか。予算を指定した思考とは併用できない */
const canForceTools = (settings: ChatRequestSettings, { acceptsForcedTools, acceptsTuning }: ClaudeModelTraits) => acceptsForcedTools && !(acceptsTuning && isThinkingEnabled(settings))

/** 会話の途中で変えると、思考の引き継ぎが400エラーになるため、最初に決めて使い回す */
const buildSystem = ({ settings, systemPrompt, tools }: ChatRequest, traits: ClaudeModelTraits): TextBlockParam[] => {
  const needsInstruction = tools?.mode === 'any' && !canForceTools(settings, traits)
  const text = [systemPrompt, needsInstruction ? TOOL_INSTRUCTION : ''].filter((part) => part.trim()).join('\n\n')
  return text ? [{ type: 'text', text, ...(settings.enableCacheControl && settings.cacheSystemPrompt && CACHE_CONTROL) }] : []
}

/** 1回の送信分のやり取りで、変わらない部分 */
const buildBaseParams = (request: ChatRequest, traits: ClaudeModelTraits) => {
  const { settings } = request
  const tools = buildTools(request)
  const system = buildSystem(request, traits)
  return {
    model: settings.modelName,
    max_tokens: getMaxTokens(settings, traits),
    ...buildGenerationParams(settings, traits),
    ...(system.length > 0 && { system }),
    ...(tools.length > 0 && { tools }),
    ...(settings.enableCacheControl && settings.enablePromptCaching && CACHE_CONTROL),
  }
}

const toFunctionCalls = ({ content, stop_reason: stopReason }: Message): FunctionCall[] => {
  // 途中で切れた呼び出しは引数が欠けているので、実行しない
  if (stopReason !== 'tool_use') return []
  return content.flatMap((block) => (block.type === 'tool_use' ? [{ name: block.name, args: toolInputSchema.parse(block.input) }] : []))
}

const createClient = ({ settings }: ChatRequest) =>
  new Anthropic({
    apiKey: settings.claudeApiKey,
    dangerouslyAllowBrowser: true,
    // 自動再送がオンのときは、回数と間隔をアプリの設定に任せる
    ...(settings.enableAutoRetry && { maxRetries: 0 }),
  })

export const claudeProvider: ChatProvider = {
  label: 'Claude',

  findMissingSetting: (settings) => (settings.claudeApiKey ? undefined : { code: 'NO_API_KEY', message: 'Claude APIキーを設定してください' }),

  startConversation: (request) => {
    const { settings, signal } = request
    const client = createClient(request)
    const traits = getClaudeModelTraits(settings.modelName)
    const baseParams = buildBaseParams(request, traits)
    const messages: MessageParam[] = toMessageParams(request.messages, {
      hasTools: request.tools !== undefined,
      acceptsPrefill: traits.acceptsPrefill && !isThinkingEnabled(settings),
    })
    let lastContent: Message['content'] = []
    let lastThoughtsBlock: string | undefined

    /** 思考は複数のブロックに分かれて届くことがあるので、間を空けてつなげる */
    const toThoughts = (blockIndex: number, thoughts: string): string => {
      if (!settings.includeThoughts || !thoughts) return ''
      const block = `${messages.length}-${blockIndex}`
      const separator = lastThoughtsBlock && lastThoughtsBlock !== block ? '\n\n' : ''
      lastThoughtsBlock = block
      return separator + thoughts
    }

    const toToolChoice = (mode: ToolMode): ToolChoice => ({ type: mode === 'any' && !canForceTools(settings, traits) ? 'auto' : mode })

    const receiveStream = async function* (params: MessageCreateParamsNonStreaming): AsyncGenerator<ReplyChunk, Message> {
      const stream = client.messages.stream(params, { signal })
      for await (const event of stream) {
        if (event.type !== 'content_block_delta') continue
        if (event.delta.type === 'text_delta') yield { text: event.delta.text }
        const thoughts = event.delta.type === 'thinking_delta' && toThoughts(event.index, event.delta.thinking)
        if (thoughts) yield { thoughts }
      }
      return await stream.finalMessage()
    }

    const receiveAll = async function* (params: MessageCreateParamsNonStreaming): AsyncGenerator<ReplyChunk, Message> {
      const message = await client.messages.create(params, { signal, timeout: NON_STREAMING_TIMEOUT_MS })
      yield {
        text: message.content.map((block) => (block.type === 'text' ? block.text : '')).join(''),
        thoughts: message.content.map((block, index) => (block.type === 'thinking' ? toThoughts(index, block.thinking) : '')).join(''),
      }
      return message
    }

    return {
      ask: async function* (toolMode): AsyncGenerator<ReplyChunk, FunctionCall[]> {
        const params = { ...baseParams, messages, ...(baseParams.tools && { tool_choice: toToolChoice(toolMode) }) }
        const message = yield* settings.streamingOutput ? receiveStream(params) : receiveAll(params)
        if (message.stop_reason === 'refusal') throw new ReplyError('REFUSAL', 'Claudeが安全上の理由で返事を中止しました。内容を変えて送り直してください', false)
        yield { isTruncated: message.stop_reason === 'max_tokens' }
        lastContent = message.content
        return toFunctionCalls(message)
      },

      addToolResults: (results) => {
        const toolUses = lastContent.filter((block) => block.type === 'tool_use')
        // 思考の署名が検証されるので、届いた内容をそのまま返す
        messages.push({ role: 'assistant', content: lastContent }, { role: 'user', content: toolUses.map(({ id }, index) => toToolResultBlock(id, results[index])) })
      },
    }
  },
}
