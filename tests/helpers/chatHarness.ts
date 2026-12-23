/**
 * チャットストアを、通信とデータベースだけ差し替えて実際に動かすためのテスト用の土台。
 *
 * `mock.module` を使うため、テストは `bun run test` (1ファイル1プロセス) で実行すること。
 */
import { mock } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import * as vue from 'vue'
import type { ApiProvider, AppSettings } from '../../app/types/settings'
import type { ChatSession } from '../../app/types/chat'

export type JsonObject = Record<string, unknown>

// 自動importの再現
Object.assign(globalThis, vue)

export const executedCalls: Array<{ name: string; args: JsonObject }> = []
/** 関数の実行結果。テストから差し替えられる */
export const toolBehavior: { run: (name: string, args: JsonObject) => JsonObject } = { run: () => ({ result: { total: 3 } }) }

const useFunctionCalling = () => ({
  getEnabledFunctionDeclarations: () => [
    { name: 'rollDice', description: 'ダイスを振る', parameters: { type: 'OBJECT', properties: { expression: { type: 'STRING', description: '式' } }, required: ['expression'] } },
  ],
  executeFunction: async (call: { name: string; args: JsonObject }) => {
    executedCalls.push({ name: call.name, args: structuredClone(call.args) })
    return { name: call.name, args: call.args, ...toolBehavior.run(call.name, call.args) }
  },
  setFunctionEnablement: () => {},
  refreshManageBackgroundDeclaration: () => {},
})
Object.assign(globalThis, { useFunctionCalling })
mock.module('~/composables/useFunctionCalling', () => ({ useFunctionCalling }))

let nextId = 0
/** データベースに保存されたチャット (保存した時点の内容) */
export const savedChats = new Map<string, ChatSession>()
const useDatabase = () => ({
  generateChatId: () => `chat-${++nextId}`,
  generateMessageId: () => `message-${++nextId}`,
  saveChat: async (chat: ChatSession) => {
    savedChats.set(chat.id, JSON.parse(JSON.stringify(chat)))
    return true
  },
  loadChat: async (id: string) => structuredClone(savedChats.get(id)) ?? null,
})
mock.module('~/composables/useDatabase', () => ({ useDatabase, useBackup: () => ({}), useChatQuery: () => ({ getRecentChats: async () => [] }) }))

const { useSettingsStore } = await import('~/stores/settings')
const { useSettingsProfilesStore } = await import('~/stores/settingsProfiles')
Object.assign(globalThis, { useSettingsStore, useSettingsProfilesStore })
const { useChatStore } = await import('~/stores/chat')
const { useChatSenderStore } = await import('~/stores/chatSender')

export type ProviderName = ApiProvider
export const PROVIDERS: ProviderName[] = ['gemini', 'claude', 'openai', 'ollama']

export interface SentRequest {
  url: string
  headers: Headers
  body: JsonObject
}
export const requests: SentRequest[] = []

/** fetchを差し替え、送信内容を記録する */
export const mockFetch = (respond: (requestNumber: number, signal: AbortSignal | undefined, request: SentRequest) => Response | Promise<Response>) => {
  requests.length = 0
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      const isRequest = input instanceof Request
      const text = isRequest ? await input.clone().text() : String(init?.body ?? '{}')
      const request = { url: isRequest ? input.url : String(input), headers: new Headers(isRequest ? input.headers : init?.headers), body: JSON.parse(text) }
      requests.push(request)
      return respond(requests.length, (isRequest ? input.signal : init?.signal) ?? undefined, request)
    },
    { preconnect: () => {} }
  )
}

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const encoder = new TextEncoder()
const toSse = (event: JsonObject) => encoder.encode(`${typeof event.type === 'string' ? `event: ${event.type}\n` : ''}data: ${JSON.stringify(event)}\n\n`)
export const sseResponse = (events: JsonObject[]) =>
  new Response(
    new ReadableStream({
      start: (controller) => {
        for (const event of events) controller.enqueue(toSse(event))
        controller.close()
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } }
  )

/** 途中まで送って止まり、中断されるまで終わらない応答 */
export const hangingResponse = (events: JsonObject[], signal: AbortSignal | undefined) => {
  let controller: ReadableStreamDefaultController | undefined
  const response = new Response(
    new ReadableStream({
      start: (streamController) => {
        controller = streamController
        for (const event of events) streamController.enqueue(toSse(event))
        signal?.addEventListener('abort', () => streamController.error(new DOMException('The operation was aborted.', 'AbortError')))
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } }
  )
  return { response, push: (event: JsonObject) => controller?.enqueue(toSse(event)), close: () => controller?.close() }
}

/** 途中まで届いたところで接続が切れる応答 */
export const brokenResponse = (events: JsonObject[]) => {
  const pending = [...events]
  return new Response(
    new ReadableStream({
      pull: (controller) => {
        const event = pending.shift()
        if (event) controller.enqueue(toSse(event))
        else controller.error(new TypeError('network connection lost'))
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } }
  )
}

const openAiMessage = (text: string) => ({ id: 'msg_1', type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text, annotations: [] }] })
const openAiResponse = (text: string) => ({
  id: 'resp_1',
  object: 'response',
  status: 'completed',
  model: 'model',
  output: [openAiMessage(text)],
  usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2, input_tokens_details: {}, output_tokens_details: {} },
})
const claudeMessage = { id: 'msg_1', type: 'message', role: 'assistant', model: 'model', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }

/** 各AIの、文章だけの応答 */
export const textEvents: Record<ProviderName, (texts: string[]) => JsonObject[]> = {
  gemini: (texts) => texts.map((text) => ({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] })),
  claude: (texts) => [
    { type: 'message_start', message: claudeMessage },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    ...texts.map((text) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })),
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } },
    { type: 'message_stop' },
  ],
  openai: (texts) => [
    { type: 'response.created', response: { ...openAiResponse(''), output: [], status: 'in_progress' } },
    ...texts.map((delta) => ({ type: 'response.output_text.delta', item_id: 'msg_1', output_index: 0, content_index: 0, delta, logprobs: [] })),
    { type: 'response.completed', response: openAiResponse(texts.join('')) },
  ],
  ollama: (texts) => texts.map((content) => ({ id: 'c', object: 'chat.completion.chunk', choices: [{ index: 0, delta: { content }, finish_reason: null }] })),
}

/** 各AIの応答のうち、最初の文章が届いたところまで */
export const partialEvents: Record<ProviderName, (text: string) => JsonObject[]> = {
  gemini: (text) => textEvents.gemini([text]),
  claude: (text) => textEvents.claude([text]).slice(0, 3),
  openai: (text) => textEvents.openai([text]).slice(0, 2),
  ollama: (text) => textEvents.ollama([text]),
}

const EXPRESSIONS = ['1d6', '2d6']
const openAiCall = (expression: string, index: number) => ({
  id: `fc_${index}`,
  type: 'function_call',
  call_id: `call_${index}`,
  name: 'rollDice',
  arguments: JSON.stringify({ expression }),
  status: 'completed',
})

/** 各AIの、ダイスの関数を「1d6」「2d6」の順に2回呼ぶ応答 */
export const toolEvents: Record<ProviderName, () => JsonObject[]> = {
  gemini: () => [
    {
      candidates: [
        { content: { role: 'model', parts: EXPRESSIONS.map((expression, index) => ({ functionCall: { name: 'rollDice', args: { expression } }, ...(index === 0 && { thoughtSignature: 'c2ln' }) })) } },
      ],
    },
  ],
  claude: () => [
    { type: 'message_start', message: claudeMessage },
    ...EXPRESSIONS.flatMap((expression, index) => {
      const json = JSON.stringify({ expression })
      return [
        { type: 'content_block_start', index, content_block: { type: 'tool_use', id: `tool_${index}`, name: 'rollDice', input: {} } },
        { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: json.slice(0, 5) } },
        { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: json.slice(5) } },
        { type: 'content_block_stop', index },
      ]
    }),
    { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 1 } },
    { type: 'message_stop' },
  ],
  openai: () => [
    { type: 'response.created', response: { ...openAiResponse(''), output: [], status: 'in_progress' } },
    { type: 'response.completed', response: { ...openAiResponse(''), output: EXPRESSIONS.map(openAiCall) } },
  ],
  ollama: () =>
    EXPRESSIONS.map((expression, index) => ({
      id: 'c',
      object: 'chat.completion.chunk',
      choices: [{ index: 0, delta: { tool_calls: [{ index, id: `call_${index}`, function: { name: 'rollDice', arguments: JSON.stringify({ expression }) } }] }, finish_reason: null }],
    })),
}

/** 各AIの、同じ関数を2回呼ぶ応答 (ストリーミングしない場合) */
export const toolBody: Record<ProviderName, () => JsonObject> = {
  gemini: () => toolEvents.gemini()[0]!,
  claude: () => ({
    ...claudeMessage,
    content: EXPRESSIONS.map((expression, index) => ({ type: 'tool_use', id: `tool_${index}`, name: 'rollDice', input: { expression } })),
    stop_reason: 'tool_use',
  }),
  openai: () => ({ ...openAiResponse(''), output: EXPRESSIONS.map(openAiCall) }),
  ollama: () => ({
    id: 'c',
    object: 'chat.completion',
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: null,
          tool_calls: EXPRESSIONS.map((expression, index) => ({ id: `call_${index}`, type: 'function', function: { name: 'rollDice', arguments: JSON.stringify({ expression }) } })),
        },
        finish_reason: 'tool_calls',
      },
    ],
  }),
}

/** 各AIの、ストリーミングしない応答 */
export const textBody: Record<ProviderName, (text: string) => JsonObject> = {
  gemini: (text) => ({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }] }),
  claude: (text) => ({ ...claudeMessage, content: [{ type: 'text', text }], stop_reason: 'end_turn' }),
  openai: (text) => openAiResponse(text),
  ollama: (text) => ({ id: 'c', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }),
}

/** 新しい状態でチャットを始める */
export const startChat = (provider: ProviderName, settings: Partial<AppSettings> = {}) => {
  setActivePinia(createPinia())
  executedCalls.length = 0
  savedChats.clear()
  toolBehavior.run = () => ({ result: { total: 3 } })
  useSettingsStore().updateSettings({
    apiProvider: provider,
    apiKey: 'gemini-key',
    claudeApiKey: 'claude-key',
    openaiApiKey: 'openai-key',
    ollamaBaseUrl: 'http://ollama.test',
    modelName: 'model',
    systemPrompt: '',
    streamingOutput: true,
    enableAutoRetry: false,
    enableProofreading: false,
    enableThoughtTranslation: false,
    enableSummary: false,
    ...settings,
  })
  const chat = useChatStore()
  chat.createNewSession()
  const api = useChatSenderStore()
  return { chat, api, contents: () => chat.visibleMessages.map((message) => message.content) }
}
