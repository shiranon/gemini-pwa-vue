/**
 * Gemini との通信
 */

import {
  FinishReason,
  FunctionCallingConfigMode,
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
  type BlockedReason,
  type Content,
  type GenerateContentConfig,
  type GenerateContentParameters,
  type GenerateContentResponse,
  type Part,
} from '@google/genai'
import { ReplyError } from '~/lib/chat/apiError'
import { toToolPayload } from '~/lib/chat/toolSchema'
import type { AttachedFile, ChatMessage } from '~/types/chat'
import type { ChatProvider, ChatRequest, ReplyChunk, ToolMode } from '~/types/chat-provider'
import type { FunctionCall } from '~/types/function-calling'

const DEFAULT_TEMPERATURE = 1.0
const DEFAULT_TOP_K = 1
const DEFAULT_TOP_P = 0.95
/** 考える量をモデルに任せる */
const AUTO_THINKING_BUDGET = -1

const FUNCTION_CALLING_MODES = { auto: FunctionCallingConfigMode.AUTO, any: FunctionCallingConfigMode.ANY, none: FunctionCallingConfigMode.NONE }

const SAFETY_SETTINGS = [HarmCategory.HARM_CATEGORY_HARASSMENT, HarmCategory.HARM_CATEGORY_HATE_SPEECH, HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT].map(
  (category) => ({ category, threshold: HarmBlockThreshold.OFF })
)

/** 返事の内容を理由に止められたことを表す終了理由。同じ内容を送り直しても直らない */
const BLOCKED_FINISH_REASONS: ReadonlySet<FinishReason | undefined> = new Set([
  FinishReason.SAFETY,
  FinishReason.RECITATION,
  FinishReason.LANGUAGE,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
  FinishReason.IMAGE_SAFETY,
  FinishReason.IMAGE_PROHIBITED_CONTENT,
])

const toInlinePart = ({ type, data }: AttachedFile): Part => ({
  inlineData: { mimeType: type === 'image/jpg' ? 'image/jpeg' : type.trim() || 'application/octet-stream', data },
})

const toContent = ({ role, content, attachments = [] }: ChatMessage): Content => {
  const parts: Part[] = [...(content ? [{ text: content }] : []), ...attachments.map(toInlinePart)]
  return { role: role === 'assistant' ? 'model' : 'user', parts: parts.length > 0 ? parts : [{ text: '' }] }
}

const buildToolConfig = ({ settings, tools }: ChatRequest, toolMode: ToolMode): GenerateContentConfig => {
  const search = settings.geminiEnableGrounding ? [{ googleSearch: {} }] : []
  if (!tools) return search.length > 0 ? { tools: search } : {}

  return {
    tools: [{ functionDeclarations: tools.declarations }, ...search],
    toolConfig: {
      functionCallingConfig: {
        mode: FUNCTION_CALLING_MODES[toolMode],
        // 関数名は、必ず呼ばせるモードでしか指定できない
        ...(toolMode === 'any' && { allowedFunctionNames: tools.declarations.flatMap(({ name }) => name ?? []) }),
      },
    },
  }
}

const buildParams = (request: ChatRequest, contents: Content[], toolMode: ToolMode): GenerateContentParameters => {
  const { settings, systemPrompt, signal } = request
  return {
    model: settings.modelName,
    contents,
    config: {
      temperature: settings.temperature ?? DEFAULT_TEMPERATURE,
      topK: settings.topK ?? DEFAULT_TOP_K,
      topP: settings.topP ?? DEFAULT_TOP_P,
      maxOutputTokens: settings.maxTokens ?? undefined,
      ...(settings.enableThinking && { thinkingConfig: { includeThoughts: settings.includeThoughts, thinkingBudget: settings.thinkingBudget ?? AUTO_THINKING_BUDGET } }),
      ...(systemPrompt && { systemInstruction: systemPrompt }),
      ...buildToolConfig(request, toolMode),
      safetySettings: SAFETY_SETTINGS,
      abortSignal: signal,
    },
  }
}

const joinTexts = (parts: Part[], isThought: boolean): string =>
  parts
    .filter(({ thought }) => (thought === true) === isThought)
    .map(({ text }) => text ?? '')
    .join('')

const findBlock = ({ promptFeedback, candidates }: GenerateContentResponse): { target: string; reason: BlockedReason | FinishReason } | undefined => {
  if (promptFeedback?.blockReason) return { target: '送信した内容', reason: promptFeedback.blockReason }
  const reason = candidates?.[0]?.finishReason
  return reason && BLOCKED_FINISH_REASONS.has(reason) ? { target: '返事の内容', reason } : undefined
}

/** 文章も関数呼び出しも届かないままブロックされたら、エラーにする */
const assertNotBlocked = (response: GenerateContentResponse, receivedParts: Part[]) => {
  const block = findBlock(response)
  if (!block || joinTexts(receivedParts, false).trim() || receivedParts.some(({ functionCall }) => functionCall)) return
  throw new ReplyError('BLOCKED', `${block.target}がGeminiにブロックされました (理由: ${block.reason})`, false)
}

const findFunctionCalls = (parts: Part[]) => parts.flatMap(({ functionCall }) => (functionCall?.name ? [{ id: functionCall.id, name: functionCall.name, args: functionCall.args ?? {} }] : []))

export const geminiProvider: ChatProvider = {
  label: 'Gemini',

  findMissingSetting: (settings) => (settings.apiKey ? undefined : { code: 'NO_API_KEY', message: 'APIキーを設定してください' }),

  startConversation: (request) => {
    const { settings } = request
    const { models } = new GoogleGenAI({ apiKey: settings.apiKey })
    const contents = request.messages.filter(({ role }) => role !== 'system').map(toContent)
    /** 直前の返事。思考の署名 (thoughtSignature) が必要なため、受け取ったままの形で送り返す */
    let replyParts: Part[] = []

    return {
      ask: async function* (toolMode): AsyncGenerator<ReplyChunk, FunctionCall[]> {
        replyParts = []
        const params = buildParams(request, contents, toolMode)
        const responses = settings.streamingOutput ? await models.generateContentStream(params) : [await models.generateContent(params)]
        for await (const response of responses) {
          const [candidate] = response.candidates ?? []
          const parts = candidate?.content?.parts ?? []
          replyParts.push(...parts)
          assertNotBlocked(response, replyParts)
          yield {
            text: joinTexts(parts, false),
            thoughts: settings.includeThoughts ? joinTexts(parts, true) : '',
            isTruncated: candidate?.finishReason === FinishReason.MAX_TOKENS,
          }
        }
        return findFunctionCalls(replyParts).map(({ name, args }) => ({ name, args }))
      },

      addToolResults: (results) => {
        const responses = findFunctionCalls(replyParts).map(({ id, name }, index) => ({
          functionResponse: { ...(id && { id }), name, response: toToolPayload(results[index] ?? { result: null }) },
        }))
        contents.push({ role: 'model', parts: replyParts }, { role: 'user', parts: responses })
      },
    }
  },
}
