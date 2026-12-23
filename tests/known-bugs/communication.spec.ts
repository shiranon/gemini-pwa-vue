/**
 * 通信まわりで再現を確認した未修正の不具合。
 *
 * 期待する動作を `it.failing` で書いている。修正すると「失敗するはずが成功した」としてテストが落ちるので、
 * `it` に変えて、対象機能のテストへ移すこと。
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import * as vue from 'vue'
import type { ClaudeApiSettings } from '../../app/types/chat'

// 自動importの再現
Object.assign(globalThis, vue)

const executedCalls: Array<{ name: string; args: Record<string, unknown> }> = []
const useFunctionCalling = () => ({
  getEnabledFunctionDeclarations: () => [{ name: 'rollDice', description: 'ダイス', parameters: { type: 'OBJECT', properties: { expression: { type: 'STRING' } } } }],
  executeFunction: async (call: { name: string; args: Record<string, unknown> }) => {
    executedCalls.push({ name: call.name, args: { ...call.args } })
    return { ...call, result: { total: 3 } }
  },
  setFunctionEnablement: () => {},
  refreshManageBackgroundDeclaration: () => {},
})
Object.assign(globalThis, { useFunctionCalling })
mock.module('~/composables/useFunctionCalling', () => ({ useFunctionCalling }))

let nextId = 0
const useDatabase = () => ({
  generateChatId: () => `chat-${++nextId}`,
  generateMessageId: () => `message-${++nextId}`,
  saveChat: async () => true,
  loadChat: async () => null,
})
mock.module('~/composables/useDatabase', () => ({ useDatabase, useBackup: () => ({}), useChatQuery: () => ({ chats: vue.ref([]), loadChats: async () => {} }) }))

const { useSettingsStore } = await import('~/stores/settings')
const { useSettingsProfilesStore } = await import('~/stores/settingsProfiles')
Object.assign(globalThis, { useSettingsStore, useSettingsProfilesStore })
const { useChatStore } = await import('~/stores/chat')
const { useGeminiStore } = await import('~/stores/gemini')
const { useGeminiApi } = await import('~/composables/useGeminiApi')
const { useClaudeApi } = await import('~/composables/useClaudeApi')
const { toApiError } = await import('~/lib/apiStoreCommon')

type JsonObject = Record<string, unknown>
const requests: JsonObject[] = []
const encoder = new TextEncoder()
const toSse = (event: JsonObject) => `${typeof event.type === 'string' ? `event: ${event.type}\n` : ''}data: ${JSON.stringify(event)}\n\n`
const streamResponse = (body: string | ReadableStream) => new Response(body, { headers: { 'content-type': 'text/event-stream' } })

const mockFetch = (respond: (requestNumber: number, signal?: AbortSignal | null) => Response) => {
  requests.length = 0
  globalThis.fetch = Object.assign(
    async (_url: unknown, init?: RequestInit) => {
      requests.push(JSON.parse(String(init?.body)))
      return respond(requests.length, init?.signal)
    },
    { preconnect: () => {} }
  )
}

const geminiText = (text: string, extra: JsonObject = {}) => ({ candidates: [{ content: { role: 'model', parts: [{ text, ...extra }] } }] })
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const setup = (settings: JsonObject = {}) => {
  useSettingsStore().updateSettings({ apiKey: 'dummy', streamingOutput: true, enableAutoRetry: false, ...settings })
  const chat = useChatStore()
  chat.createNewSession()
  return { chat, gemini: useGeminiStore(), contents: () => chat.visibleMessages.map((message) => message.content) }
}

beforeEach(() => {
  setActivePinia(createPinia())
  executedCalls.length = 0
})

describe('既知の不具合: メッセージの破損', () => {
  it.failing('要約の後に送信しても、過去のメッセージを上書きしない', async () => {
    const { chat, gemini, contents } = setup({ enableSummary: true })
    chat.addUserMessage('質問1')
    chat.addAssistantMessage('返事1')
    chat.addUserMessage('質問2')
    chat.addAssistantMessage('要約')
    Object.assign(chat.visibleMessages[3]!, { isSummary: true })
    mockFetch(() => streamResponse(toSse(geminiText('返事3'))))

    await gemini.sendChatMessage({ content: '質問3' })

    expect(contents()).toEqual(['質問1', '返事1', '質問2', '要約', '質問3', '返事3'])
  })

  it.failing('返信の途中でチャットを切り替えても、切り替え先を書き換えない', async () => {
    const { chat, gemini, contents } = setup()
    chat.addUserMessage('A1')
    chat.addAssistantMessage('A1の返事')
    let stream: ReadableStreamDefaultController | undefined
    mockFetch(() => streamResponse(new ReadableStream({ start: (controller) => void (stream = controller) })))

    const sending = gemini.sendChatMessage({ content: 'A2' })
    await wait(30)
    stream?.enqueue(encoder.encode(toSse(geminiText('Aへの'))))
    await wait(30)
    chat.createNewSession()
    for (const name of ['B1', 'B2']) {
      chat.addUserMessage(name)
      chat.addAssistantMessage(`${name}の返事`)
    }
    stream?.enqueue(encoder.encode(toSse(geminiText('続き'))))
    stream?.close()
    await sending

    expect(contents()).toEqual(['B1', 'B1の返事', 'B2', 'B2の返事'])
  })
})

describe('既知の不具合: 中断と再送', () => {
  it.failing('ユーザーが中断したら自動再送しない', async () => {
    const { gemini } = setup({ enableAutoRetry: true, maxRetries: 1, useFixedRetryDelay: true, fixedRetryDelaySeconds: 1 })
    mockFetch((_requestNumber, signal) =>
      streamResponse(
        new ReadableStream({
          start: (controller) => {
            controller.enqueue(encoder.encode(toSse(geminiText('途中'))))
            signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')))
          },
        })
      )
    )

    void gemini.sendChatMessage({ content: '質問' })
    await wait(50)
    gemini.cancelSending()
    await wait(1200)
    gemini.cancelSending()

    expect(requests).toHaveLength(1)
  })

  it.failing('認証エラー (401) は再送しても直らないので、再送対象にしない', async () => {
    mockFetch(() => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, { status: 401 }))

    const error: unknown = await useClaudeApi()
      .generateContent([{ role: 'user', content: '質問', timestamp: 1 }], { apiKey: 'dummy', model: 'claude', maxTokens: 10 } as ClaudeApiSettings)
      .catch((reason: unknown) => reason)

    expect(toApiError(error).retirable).toBe(false)
  })
})

describe('既知の不具合: 応答の取りこぼし', () => {
  it.failing('安全性の理由でブロックされたら、エラーとして知らせる', async () => {
    const { gemini } = setup()
    mockFetch(() => streamResponse(toSse({ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } })))

    expect(await gemini.sendChatMessage({ content: '質問' })).toBe(false)
  })

  it.failing('複数回に分かれて届いた思考プロセスをすべて残す', async () => {
    const { chat, gemini } = setup({ includeThoughts: true, enableThinking: true })
    mockFetch(() => streamResponse([geminiText('考え1', { thought: true }), geminiText('考え2', { thought: true }), geminiText('答え')].map(toSse).join('')))

    await gemini.sendChatMessage({ content: '質問' })

    expect(chat.visibleMessages[1]).toMatchObject({ content: '答え', thoughts: '考え1考え2' })
  })
})

describe('既知の不具合: 関数呼び出し', () => {
  it.failing('Gemini: 関数の結果を返すとき、モデルの関数呼び出しも履歴に含める', async () => {
    mockFetch((requestNumber) =>
      streamResponse(toSse(requestNumber === 1 ? { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'rollDice', args: { expression: '1d6' } } }] } }] } : geminiText('3です')))
    )

    const settings = { apiKey: 'dummy', model: 'gemini', functionCalling: { enabled: true, mode: 'auto' } }
    // @ts-expect-error 検証に必要な設定だけを渡す
    for await (const _chunk of useGeminiApi().generateContentStream([{ role: 'user', parts: [{ text: '振って' }] }], {}, null, settings));

    expect((requests[1]?.contents as Array<{ role: string }>).map((content) => content.role)).toEqual(['user', 'model', 'function'])
  })

  const claudeToolStream = () => {
    const message = { id: 'm', type: 'message', role: 'assistant', content: [], model: 'claude', stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } }
    const toolUse = (index: number, expression: string) => [
      { type: 'content_block_start', index, content_block: { type: 'tool_use', id: `tool-${index}`, name: 'rollDice', input: {} } },
      { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: JSON.stringify({ expression }) } },
      { type: 'content_block_stop', index },
    ]
    const end = [{ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } }, { type: 'message_stop' }]
    mockFetch((requestNumber) => streamResponse([{ type: 'message_start', message }, ...(requestNumber === 1 ? [...toolUse(0, '1d6'), ...toolUse(1, '2d6')] : []), ...end].map(toSse).join('')))
    const settings = { apiKey: 'dummy', model: 'claude', maxTokens: 10, functionCalling: { enabled: true, mode: 'auto' } } as ClaudeApiSettings
    return useClaudeApi().generateContentStream([{ role: 'user', content: '振って', timestamp: 1 }], settings)
  }

  it.failing('Claude: 関数を引数付きで1回ずつ実行する', async () => {
    for await (const _chunk of claudeToolStream());

    expect(executedCalls.map((call) => call.args)).toEqual([{ expression: '1d6' }, { expression: '2d6' }])
  })

  it.failing('Claude: 関数の結果を返すとき、tools も再送する', async () => {
    for await (const _chunk of claudeToolStream());

    expect(requests[1]).toHaveProperty('tools')
  })
})
