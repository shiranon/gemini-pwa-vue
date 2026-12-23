/**
 * Ollama (OpenAI互換API) との通信
 */

import { OpenAI } from 'openai'
import type { ChatCompletionChunk, ChatCompletionContentPart, ChatCompletionCreateParams, ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import { ReplyError } from '~/lib/chat/apiError'
import { decodeBase64Text, isImage, isText } from '~/lib/chat/attachment'
import { parseToolArguments, toToolDefinitions, toToolPayload } from '~/lib/chat/toolSchema'
import type { AttachedFile, ChatMessage } from '~/types/chat'
import type { ChatProvider, ChatRequest, ReplyChunk, ToolMode } from '~/types/chat-provider'
import type { FunctionCall } from '~/types/function-calling'

const DEFAULT_TEMPERATURE = 0.7
const DEFAULT_TOP_P = 0.95
const TOOL_CHOICES = { auto: 'auto', any: 'required', none: 'none' } as const

/** 組み立て中の関数呼び出し */
interface ToolCall {
  id: string
  name: string
  arguments: string
}

const toToolCallParams = (calls: ToolCall[]) => calls.map(({ id, name, arguments: args }) => ({ id, type: 'function' as const, function: { name, arguments: args } }))

/** 過去の返事。関数を使った場合は「呼び出し → 結果 → 返事」の順に並べる */
const toAssistantParams = (message: ChatMessage, messageIndex: number): ChatCompletionMessageParam[] => {
  const reply: ChatCompletionMessageParam[] = message.content ? [{ role: 'assistant', content: message.content }] : []
  const results = message.functionResults ?? []
  const calls = (message.functionCalls ?? []).slice(0, results.length)
  if (calls.length === 0) return reply

  const toolCalls = calls.map((call, index) => ({ id: `call_${messageIndex}_${index}`, name: call.name, arguments: JSON.stringify(call.args) }))
  return [
    { role: 'assistant', content: null, tool_calls: toToolCallParams(toolCalls) },
    ...toolCalls.map(({ id }, index) => ({ role: 'tool' as const, tool_call_id: id, content: JSON.stringify(toToolPayload(results[index] ?? { result: null })) })),
    ...reply,
  ]
}

const toFileContent = ({ name, type, data }: AttachedFile): ChatCompletionContentPart => {
  if (isImage(type)) return { type: 'image_url', image_url: { url: `data:${type};base64,${data}` } }
  if (isText(type)) return { type: 'text', text: decodeBase64Text(data) }
  throw new ReplyError('UNSUPPORTED_ATTACHMENT', `Ollamaには画像とテキスト以外のファイルを送れません: ${name}`, false)
}

const toUserParams = ({ content, attachments = [] }: ChatMessage): ChatCompletionMessageParam => {
  if (attachments.length === 0) return { role: 'user', content }
  return { role: 'user', content: [...(content.trim() ? [{ type: 'text' as const, text: content }] : []), ...attachments.map(toFileContent)] }
}

const toMessageParams = ({ messages, systemPrompt }: ChatRequest): ChatCompletionMessageParam[] => [
  ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
  ...messages.flatMap((message, index): ChatCompletionMessageParam[] => {
    if (message.role === 'assistant') return toAssistantParams(message, index)
    return message.role === 'user' ? [toUserParams(message)] : []
  }),
]

const buildParams = ({ settings, tools }: ChatRequest, messages: ChatCompletionMessageParam[], toolMode: ToolMode): ChatCompletionCreateParams => ({
  model: settings.modelName,
  messages,
  temperature: settings.temperature ?? DEFAULT_TEMPERATURE,
  top_p: settings.topP ?? DEFAULT_TOP_P,
  ...(settings.maxTokens && { max_tokens: settings.maxTokens }),
  ...(tools && {
    tools: toToolDefinitions(tools.declarations).map((definition) => ({ type: 'function' as const, function: definition })),
    tool_choice: TOOL_CHOICES[toolMode],
  }),
})

type ToolCallDelta = NonNullable<ChatCompletionChunk.Choice.Delta['tool_calls']>[number]

/** 分割して届く関数呼び出しをつなげる */
const appendToolCall = (calls: ToolCall[], { index, id, function: part }: ToolCallDelta) => {
  const call = (calls[index] ??= { id: '', name: '', arguments: '' })
  call.id = id ?? (call.id || `call_${index}`)
  call.name += part?.name ?? ''
  call.arguments += part?.arguments ?? ''
}

const createClient = ({ settings }: ChatRequest) =>
  new OpenAI({
    apiKey: settings.ollamaApiKey || 'ollama',
    baseURL: `${settings.ollamaBaseUrl}/v1`,
    dangerouslyAllowBrowser: true,
    // 自動再送がオンのときは、回数と間隔をアプリの設定に任せる
    ...(settings.enableAutoRetry && { maxRetries: 0 }),
  })

export const ollamaProvider: ChatProvider = {
  label: 'Ollama',

  findMissingSetting: (settings) => (settings.ollamaBaseUrl ? undefined : { code: 'NO_BASE_URL', message: 'OllamaのベースURLを設定してください' }),

  startConversation: (request) => {
    const { settings, signal } = request
    const client = createClient(request)
    const messages = toMessageParams(request)
    let toolCalls: ToolCall[] = []

    const receiveStream = async function* (params: ChatCompletionCreateParams): AsyncGenerator<ReplyChunk> {
      const stream = await client.chat.completions.create({ ...params, stream: true }, { signal })
      for await (const { choices } of stream) {
        const [choice] = choices
        for (const part of choice?.delta.tool_calls ?? []) appendToolCall(toolCalls, part)
        if (choice) yield { text: choice.delta.content ?? '', isTruncated: choice.finish_reason === 'length' }
      }
    }

    const receiveAll = async function* (params: ChatCompletionCreateParams): AsyncGenerator<ReplyChunk> {
      const { choices } = await client.chat.completions.create({ ...params, stream: false }, { signal })
      const [choice] = choices
      if (!choice) return
      toolCalls = (choice.message.tool_calls ?? []).flatMap((call) => (call.type === 'function' ? [{ id: call.id, ...call.function }] : []))
      yield { text: choice.message.content ?? '', isTruncated: choice.finish_reason === 'length' }
    }

    return {
      ask: async function* (toolMode): AsyncGenerator<ReplyChunk, FunctionCall[]> {
        toolCalls = []
        const params = buildParams(request, messages, toolMode)
        yield* settings.streamingOutput ? receiveStream(params) : receiveAll(params)
        return toolCalls.map(({ name, arguments: args }) => ({ name, args: parseToolArguments(args) }))
      },

      addToolResults: (results) => {
        messages.push({ role: 'assistant', content: null, tool_calls: toToolCallParams(toolCalls) })
        for (const [index, { id }] of toolCalls.entries()) {
          messages.push({ role: 'tool', tool_call_id: id, content: JSON.stringify(toToolPayload(results[index] ?? { result: null })) })
        }
      },
    }
  },
}
