import { describe, expect, it } from 'bun:test'
import { ollamaProvider } from '~/lib/chat-providers/ollama'
import { collectReply, converse } from '~/lib/chat/reply'
import type { ChatMessage } from '~/types/chat'
import type { ChatRequest, ChatRequestSettings } from '~/types/chat-provider'
import { DEFAULT_SETTINGS } from '~/types/settings'
import { mockFetch, requests, sseResponse, textEvents, type JsonObject } from '../../helpers/chatHarness'

const MESSAGES: ChatMessage[] = [{ role: 'user', content: '質問', timestamp: 1 }]

const createRequest = (settings: Partial<ChatRequestSettings> = {}, overrides: Partial<ChatRequest> = {}): ChatRequest => ({
  messages: MESSAGES,
  systemPrompt: '',
  settings: { ...DEFAULT_SETTINGS, ollamaBaseUrl: 'http://ollama.test', modelName: 'llama3', streamingOutput: true, ...settings },
  tools: undefined,
  signal: new AbortController().signal,
  ...overrides,
})

const receive = (request: ChatRequest) => collectReply(converse(ollamaProvider.startConversation(request), request.tools), () => {}, request.signal)

const send = async (request: ChatRequest): Promise<JsonObject> => {
  mockFetch(() => sseResponse(textEvents.ollama(['はい'])))
  await receive(request)
  return requests[0]?.body ?? {}
}

describe('Ollamaへの送信内容', () => {
  it('設定したURLのOpenAI互換APIに送る', async () => {
    await send(createRequest({ ollamaApiKey: 'ollama-key' }))

    expect(requests[0]?.url).toBe('http://ollama.test/v1/chat/completions')
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer ollama-key')
  })

  it('生成パラメータを送る。設定がなければ既定値を使い、最大トークン数は送らない', async () => {
    expect(await send(createRequest({ temperature: 0, topP: 0.5, maxTokens: 100 }))).toMatchObject({ temperature: 0, top_p: 0.5, max_tokens: 100 })

    const body = await send(createRequest())
    expect(body).toMatchObject({ temperature: 0.7, top_p: 0.95 })
    expect(body).not.toHaveProperty('max_tokens')
  })

  it.each([
    ['auto', 'auto'],
    ['any', 'required'],
    ['none', 'none'],
  ] as const)('関数の呼び出し方の設定 %s を %s として送る', async (mode, toolChoice) => {
    const tools = { declarations: [{ name: 'rollDice', description: 'ダイスを振る' }], mode, run: async () => [] }

    expect(await send(createRequest({}, { tools }))).toMatchObject({
      tools: [{ type: 'function', function: { name: 'rollDice', description: 'ダイスを振る', parameters: { type: 'object', properties: {} } } }],
      tool_choice: toolChoice,
    })
  })

  it('過去の関数呼び出しは「呼び出し → 結果 → 返事」の順に送る', async () => {
    const call = { name: 'rollDice', args: { expression: '1d6' } }
    const past: ChatMessage = { role: 'assistant', content: '3です', timestamp: 2, functionCalls: [call], functionResults: [{ ...call, result: { total: 3 } }] }

    const { messages } = await send(createRequest({}, { systemPrompt: 'あなたは案内役です', messages: [...MESSAGES, past, ...MESSAGES] }))

    expect(messages).toEqual([
      { role: 'system', content: 'あなたは案内役です' },
      { role: 'user', content: '質問' },
      { role: 'assistant', content: null, tool_calls: [{ id: 'call_1_0', type: 'function', function: { name: 'rollDice', arguments: '{"expression":"1d6"}' } }] },
      { role: 'tool', tool_call_id: 'call_1_0', content: '{"total":3}' },
      { role: 'assistant', content: '3です' },
      { role: 'user', content: '質問' },
    ])
  })
})

describe('Ollamaへの添付ファイル', () => {
  const file = (name: string, type: string, data: string) => ({ id: name, name, type, size: 1, data, createdAt: 1 })
  const ask = (...attachments: ReturnType<typeof file>[]) => createRequest({}, { messages: [{ role: 'user', content: '質問', timestamp: 1, attachments }] })

  it('画像はそのまま、テキストは中身を本文として送る', async () => {
    const { messages } = await send(ask(file('a.png', 'image/png', 'QUJD'), file('b.md', 'text/markdown', btoa('# memo'))))
    expect(messages).toEqual([
      {
        role: 'user',
        content: [
          { type: 'text', text: '質問' },
          { type: 'image_url', image_url: { url: 'data:image/png;base64,QUJD' } },
          { type: 'text', text: '# memo' },
        ],
      },
    ])
  })

  it('送れない種類のファイルは、黙って捨てずに知らせる', () => {
    expect(() => ollamaProvider.startConversation(ask(file('c.pdf', 'application/pdf', 'QUJD')))).toThrow('c.pdf')
  })
})

describe('Ollamaからの返事', () => {
  it('分割して届いた関数の引数をつなげる。id がなければ補う', async () => {
    const toChunk = (part: JsonObject) => ({ id: 'c', object: 'chat.completion.chunk', choices: [{ index: 0, delta: { tool_calls: [{ index: 0, ...part }] }, finish_reason: null }] })
    const events = [toChunk({ function: { name: 'rollDice', arguments: '{"expre' } }), toChunk({ function: { arguments: 'ssion":"1d6"}' } })]
    mockFetch((requestNumber) => sseResponse(requestNumber === 1 ? events : textEvents.ollama(['振りました'])))
    const tools: ChatRequest['tools'] = { declarations: [{ name: 'rollDice' }], mode: 'auto', run: async (calls) => calls.map((call) => ({ ...call, result: { total: 3 } })) }

    const reply = await receive(createRequest({}, { tools }))

    expect(reply).toMatchObject({ text: '振りました', functionCalls: [{ name: 'rollDice', args: { expression: '1d6' } }] })
    expect(requests[1]?.body.messages).toMatchObject([{ role: 'user' }, { role: 'assistant', tool_calls: [{ id: 'call_0' }] }, { role: 'tool', tool_call_id: 'call_0', content: '{"total":3}' }])
  })

  it('最大トークン数に達したら、途中で切れたことを伝える', async () => {
    mockFetch(() => sseResponse([{ id: 'c', object: 'chat.completion.chunk', choices: [{ index: 0, delta: { content: '途中' }, finish_reason: 'length' }] }]))

    expect(await receive(createRequest())).toMatchObject({ text: '途中', isTruncated: true })
  })
})
