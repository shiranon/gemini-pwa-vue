import { describe, expect, it } from 'bun:test'
import { claudeProvider } from '../../../app/lib/chat-providers/claude'
import { collectReply, converse } from '../../../app/lib/chat/reply'
import { Type } from '@google/genai'
import type { ChatMessage } from '../../../app/types/chat'
import type { ChatTools, ReplyChunk, ToolMode } from '../../../app/types/chat-provider'
import { DEFAULT_SETTINGS, type AppSettings } from '../../../app/types/settings'
import { mockFetch, requests, sseResponse, textBody, textEvents, toolEvents, type JsonObject } from '../../helpers/chatHarness'

const OLD_MODEL = 'claude-haiku-4-5-20251001'
const NEW_MODEL = 'claude-opus-5-6'
const THINKING_ON = { enableExtendedThinking: true, includeThoughts: true }

const user = (content: string, attachments: ChatMessage['attachments'] = []): ChatMessage => ({ role: 'user', content, attachments, timestamp: 1 })
const assistant = (content: string, rest: Partial<ChatMessage> = {}): ChatMessage => ({ role: 'assistant', content, timestamp: 1, ...rest })
const rollDice = { name: 'rollDice', description: 'ダイスを振る', parameters: { type: Type.OBJECT, properties: { expression: { type: Type.STRING } }, required: ['expression'] } }

const createTools = (mode: ToolMode = 'auto', run?: ChatTools['run']): ChatTools => ({
  declarations: [rollDice],
  mode,
  run: run ?? (async (calls) => calls.map(({ name, args }) => ({ name, args, result: { total: `${String(args.expression)}の結果` } }))),
})

interface SendOptions {
  settings?: Partial<AppSettings>
  messages?: ChatMessage[]
  systemPrompt?: string
  tools?: ChatTools
}

const send = async ({ settings, messages = [user('質問')], systemPrompt = '', tools }: SendOptions = {}) => {
  const { signal } = new AbortController()
  const conversation = claudeProvider.startConversation({
    messages,
    systemPrompt,
    settings: { ...DEFAULT_SETTINGS, claudeApiKey: 'key', modelName: NEW_MODEL, streamingOutput: true, ...settings },
    tools,
    signal,
  })
  const chunks: ReplyChunk[] = []
  const reply = await collectReply(
    (async function* () {
      for await (const chunk of converse(conversation, tools)) {
        chunks.push(chunk)
        yield chunk
      }
    })(),
    () => {},
    signal
  )
  return { reply, chunks }
}

const sendAndGetBody = async (options: SendOptions = {}) => {
  mockFetch(() => sseResponse(textEvents.claude(['はい'])))
  await send(options)
  return requests[0]!.body
}

/** 思考・文章・関数の呼び出しを1つずつ含む応答。種類ごとに分割して届く */
const mixedEvents = (): JsonObject[] => {
  const [start, ...rest] = toolEvents.claude()
  const blocks: JsonObject[] = [
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '考え' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '中' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: '署名' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: { type: 'redacted_thinking', data: '暗号' } },
    { type: 'content_block_stop', index: 1 },
    { type: 'content_block_start', index: 2, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 2, delta: { type: 'text_delta', text: '振り' } },
    { type: 'content_block_delta', index: 2, delta: { type: 'text_delta', text: 'ます。' } },
    { type: 'content_block_stop', index: 2 },
  ]
  return [start!, ...blocks, ...rest.map((event) => (typeof event.index === 'number' ? { ...event, index: event.index + 3 } : event))]
}

const withStopReason = (events: JsonObject[], stopReason: string) => events.map((event) => (event.type === 'message_delta' ? { ...event, delta: { stop_reason: stopReason } } : event))

describe('Claude: 関数呼び出しの往復', () => {
  it('届いた内容をそのまま返し、呼び出しごとの結果をIDで対応づける', async () => {
    mockFetch((requestNumber) => sseResponse(requestNumber === 1 ? mixedEvents() : textEvents.claude(['3です'])))

    const { reply } = await send({ settings: THINKING_ON, tools: createTools() })

    expect(reply.text).toBe('振ります。3です')
    expect(requests[1]?.body.messages).toEqual([
      { role: 'user', content: [{ type: 'text', text: '質問' }] },
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: '考え中', signature: '署名' },
          { type: 'redacted_thinking', data: '暗号' },
          { type: 'text', text: '振ります。' },
          { type: 'tool_use', id: 'tool_0', name: 'rollDice', input: { expression: '1d6' } },
          { type: 'tool_use', id: 'tool_1', name: 'rollDice', input: { expression: '2d6' } },
        ],
      },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'tool_0', content: '{"total":"1d6の結果"}' },
          { type: 'tool_result', tool_use_id: 'tool_1', content: '{"total":"2d6の結果"}' },
        ],
      },
    ])
  })

  it('続きの送信では、関数の呼び出しだけを止め、他の指定は変えない', async () => {
    mockFetch((requestNumber) => sseResponse(requestNumber === 1 ? toolEvents.claude() : textEvents.claude(['3です'])))

    await send({ settings: THINKING_ON, systemPrompt: '案内役', tools: createTools() })

    const [first, second] = requests.map(({ body: { messages: _messages, ...rest } }) => rest)
    expect(first).toMatchObject({ tool_choice: { type: 'auto' }, thinking: { type: 'adaptive' }, tools: [{ name: 'rollDice', input_schema: { type: 'object', required: ['expression'] } }] })
    expect(second).toEqual({ ...first, tool_choice: { type: 'none' } })
  })

  it('失敗した関数の結果には is_error を付ける', async () => {
    mockFetch((requestNumber) => sseResponse(requestNumber === 1 ? toolEvents.claude() : textEvents.claude(['失敗しました'])))
    const run: ChatTools['run'] = async (calls) => calls.map(({ name, args }, index) => (index === 0 ? { name, args, result: null, error: '式が不正です' } : { name, args, result: { total: 3 } }))

    await send({ tools: createTools('auto', run) })

    expect(requests[1]?.body.messages).toMatchObject([
      {},
      {},
      {
        content: [
          { tool_use_id: 'tool_0', content: '{"error":"式が不正です"}', is_error: true },
          { tool_use_id: 'tool_1', content: '{"total":3}' },
        ],
      },
    ])
    expect(JSON.stringify(requests[1]?.body).match(/is_error/g)).toHaveLength(1)
  })

  it('最大トークン数で切れた関数呼び出しは、引数が欠けているので実行しない', async () => {
    let runCount = 0
    const run: ChatTools['run'] = async () => {
      runCount++
      return []
    }
    mockFetch(() => sseResponse(withStopReason(mixedEvents(), 'max_tokens')))

    const { reply } = await send({ tools: createTools('auto', run) })

    expect(runCount).toBe(0)
    expect(reply).toMatchObject({ text: '振ります。', isTruncated: true })
  })
})

describe('Claude: 関数呼び出しモード', () => {
  it('強制できるモデルでは any を送る', async () => {
    const body = await sendAndGetBody({ settings: { modelName: OLD_MODEL }, tools: createTools('any') })
    expect(body.tool_choice).toEqual({ type: 'any' })
    expect(body).not.toHaveProperty('system')
  })

  it.each([
    ['強制できないモデル', { modelName: NEW_MODEL }],
    ['予算を指定した思考', { modelName: OLD_MODEL, ...THINKING_ON }],
  ])('%sでは auto を送り、システムプロンプトで呼び出しを求める', async (_name, settings) => {
    const body = await sendAndGetBody({ settings, systemPrompt: '案内役', tools: createTools('any') })
    expect(body.tool_choice).toEqual({ type: 'auto' })
    expect(body.system).toEqual([{ type: 'text', text: '案内役\n\n返事を書く前に、必ずいずれかの関数を呼び出してください。' }])
  })

  it('none なら呼び出しを止め、関数を使わない設定なら何も送らない', async () => {
    expect((await sendAndGetBody({ tools: createTools('none') })).tool_choice).toEqual({ type: 'none' })
    const body = await sendAndGetBody()
    expect(body).not.toHaveProperty('tools')
    expect(body).not.toHaveProperty('tool_choice')
  })
})

describe('Claude: 過去の会話', () => {
  const calls = {
    functionCalls: [
      { name: 'rollDice', args: { expression: '1d6' } },
      { name: 'rollDice', args: { expression: '2d6' } },
    ],
    functionResults: [
      { name: 'rollDice', args: { expression: '1d6' }, result: { total: 3 } },
      { name: 'rollDice', args: { expression: '2d6' }, result: null, error: '失敗' },
    ],
  }

  it('関数を使った返事を「呼び出し → 結果 → 返事」の順に並べる', async () => {
    const body = await sendAndGetBody({ messages: [user('振って'), assistant('3です', calls), user('次へ')], tools: createTools() })

    expect(body.messages).toEqual([
      { role: 'user', content: [{ type: 'text', text: '振って' }] },
      {
        role: 'assistant',
        content: [
          { type: 'tool_use', id: 'toolu_1_0', name: 'rollDice', input: { expression: '1d6' } },
          { type: 'tool_use', id: 'toolu_1_1', name: 'rollDice', input: { expression: '2d6' } },
        ],
      },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'toolu_1_0', content: '{"total":3}' },
          { type: 'tool_result', tool_use_id: 'toolu_1_1', content: '{"error":"失敗"}', is_error: true },
        ],
      },
      { role: 'assistant', content: [{ type: 'text', text: '3です' }] },
      { role: 'user', content: [{ type: 'text', text: '次へ' }] },
    ])
  })

  it('関数を使わない設定では過去の呼び出しを省き、空の文章も送らない', async () => {
    const body = await sendAndGetBody({ messages: [user('振って'), assistant('', calls), user(' '), user('次へ')] })
    expect(body.messages).toEqual([
      { role: 'user', content: [{ type: 'text', text: '振って' }] },
      { role: 'user', content: [{ type: 'text', text: '次へ' }] },
    ])
  })

  it('返事から始まる会話 (要約の後など) は、ユーザーの発言から始まるように補う', async () => {
    const body = await sendAndGetBody({ messages: [assistant('要約'), user('次へ')] })
    expect(body.messages).toMatchObject([{ role: 'user' }, { role: 'assistant', content: [{ text: '要約' }] }, { role: 'user', content: [{ text: '次へ' }] }])
  })

  it('返事の書き出しは、続きを書けるモデルにだけ返事として送る', async () => {
    const messages = [user('質問'), assistant('はい、')]
    const last = async (settings: Partial<AppSettings>) => ((await sendAndGetBody({ settings, messages })).messages as JsonObject[]).at(-1)

    expect(await last({ modelName: OLD_MODEL })).toEqual({ role: 'assistant', content: [{ type: 'text', text: 'はい、' }] })
    for (const settings of [{ modelName: NEW_MODEL }, { modelName: 'claude-sonnet-4-6' }, { modelName: OLD_MODEL, ...THINKING_ON }]) {
      expect(await last(settings)).toEqual({ role: 'user', content: expect.stringContaining('はい、') })
    }
  })

  it('添付ファイルを種類に応じた形で送る', async () => {
    const file = (name: string, type: string, data = 'QUJD') => ({ id: name, name, type, size: 1, data, createdAt: 1 })
    const text = btoa(String.fromCharCode(...new TextEncoder().encode('こんにちは')))
    const attachments = [file('a.jpg', 'image/jpg'), file('b.pdf', 'application/pdf'), file('c.txt', 'text/plain', text), file('d.txt', 'text/plain', '%'), file('e.bmp', 'image/bmp'), file('f', '')]

    const body = await sendAndGetBody({ messages: [user('見て', attachments)] })

    expect(body.messages).toEqual([
      {
        role: 'user',
        content: [
          { type: 'text', text: '見て' },
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } },
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'QUJD' } },
          { type: 'text', text: '添付ファイル: c.txt\n\n内容:\nこんにちは' },
          { type: 'text', text: '添付ファイル: d.txt (デコードエラー)' },
          { type: 'text', text: '添付ファイル（画像）: e.bmp' },
          { type: 'text', text: '添付ファイル: f (application/octet-stream)' },
        ],
      },
    ])
  })
})

describe('Claude: 思考と生成の指定', () => {
  it('思考がオフなら、古いモデルには従来の既定値を送り、新しいモデルには受け付けない項目を送らない', async () => {
    const oldBody = await sendAndGetBody({ settings: { modelName: OLD_MODEL } })
    expect(oldBody).toMatchObject({ max_tokens: 4096, temperature: 1, top_k: 1 })
    expect(oldBody).not.toHaveProperty('thinking')

    const newBody = await sendAndGetBody({ settings: { temperature: 0.5, topK: 5, topP: 0.5 } })
    for (const key of ['temperature', 'top_k', 'top_p', 'thinking']) expect(newBody).not.toHaveProperty(key)
  })

  it('Claudeの上限を超える temperature は、上限に収める', async () => {
    expect((await sendAndGetBody({ settings: { modelName: OLD_MODEL, temperature: 1.8, topK: 5 } })).temperature).toBe(1)
  })

  it.each([
    [null, null, 5000, 9096],
    [100, 100, 1024, 1124],
    [2000, -1, 5000, 7000],
    [32768, 32768, 32768, 64000],
  ])('最大トークン数 %p・予算 %p でも、有効な予算を送る', async (maxTokens, thinkingBudget, budgetTokens, expectedMaxTokens) => {
    const body = await sendAndGetBody({ settings: { ...THINKING_ON, modelName: OLD_MODEL, maxTokens, thinkingBudget, temperature: 0.5, topK: 5 } })

    expect(body).toMatchObject({ thinking: { type: 'enabled', budget_tokens: budgetTokens }, max_tokens: expectedMaxTokens })
    for (const key of ['temperature', 'top_k', 'top_p']) expect(body).not.toHaveProperty(key)
  })

  it('予算を受け付けないモデルでは、思考の分を最大トークン数に加えて送る', async () => {
    const body = await sendAndGetBody({ settings: { ...THINKING_ON, maxTokens: 1000, thinkingBudget: 2000 } })
    expect(body).toMatchObject({ thinking: { type: 'adaptive', display: 'summarized' }, max_tokens: 3000 })
  })

  it.each(['claude-opus-4-7', 'claude-sonnet-5', 'claude-haiku-5-5', 'claude-fable-5-2', 'claude-opus-10'])('%s を新しいモデルとして扱う', async (modelName) => {
    expect((await sendAndGetBody({ settings: { ...THINKING_ON, modelName } })).thinking).toMatchObject({ type: 'adaptive' })
  })

  it('思考を届いた順に渡し、別のブロックとの間は空ける', async () => {
    mockFetch((requestNumber) => sseResponse(requestNumber === 1 ? mixedEvents() : withStopReason(mixedEvents(), 'end_turn')))

    const { reply, chunks } = await send({ settings: THINKING_ON, tools: createTools() })

    expect(chunks.slice(0, 3)).toEqual([{ thoughts: '考え' }, { thoughts: '中' }, { text: '振り' }])
    expect(reply.thoughts).toBe('考え中\n\n考え中')
  })

  it('思考プロセスを表示しない設定なら、思考を渡さない', async () => {
    mockFetch((requestNumber) => sseResponse(requestNumber === 1 ? mixedEvents() : textEvents.claude(['3です'])))
    const { reply } = await send({ settings: { ...THINKING_ON, includeThoughts: false }, tools: createTools() })
    expect(reply.thoughts).toBe('')
    expect(requests[0]?.body.thinking).toEqual({ type: 'adaptive' })
  })
})

describe('Claude: プロンプトキャッシュ', () => {
  const cacheControl = { type: 'ephemeral' }
  const options = { systemPrompt: '案内役', tools: createTools() }

  it('有効にした対象だけに印を付ける', async () => {
    const all = await sendAndGetBody({ ...options, settings: { enableCacheControl: true, cacheSystemPrompt: true, cacheTools: true, enablePromptCaching: true } })
    expect(all).toMatchObject({ cache_control: cacheControl, system: [{ text: '案内役', cache_control: cacheControl }], tools: [{ cache_control: cacheControl }] })

    const systemOnly = await sendAndGetBody({ ...options, settings: { enableCacheControl: true, cacheSystemPrompt: true, cacheTools: false, enablePromptCaching: false } })
    expect(JSON.stringify(systemOnly).match(/cache_control/g)).toHaveLength(1)
    expect(systemOnly.system).toMatchObject([{ cache_control: cacheControl }])
  })

  it('Cache Control がオフなら、個別の設定がオンでも印を付けない', async () => {
    const body = await sendAndGetBody({ ...options, settings: { enableCacheControl: false, cacheSystemPrompt: true, cacheTools: true, enablePromptCaching: true } })
    expect(JSON.stringify(body)).not.toContain('cache_control')
  })
})

describe('Claude: 返事の終わり方', () => {
  it.each([true, false])('最大トークン数で切れたことを知らせる (ストリーミング: %p)', async (streamingOutput) => {
    mockFetch(() => (streamingOutput ? sseResponse(withStopReason(textEvents.claude(['途中']), 'max_tokens')) : Response.json({ ...textBody.claude('途中'), stop_reason: 'max_tokens' })))
    expect((await send({ settings: { streamingOutput } })).reply).toMatchObject({ text: '途中', isTruncated: true })
  })

  it.each([true, false])('拒否されたら、再送しないエラーにする (ストリーミング: %p)', async (streamingOutput) => {
    mockFetch(() => (streamingOutput ? sseResponse(withStopReason(textEvents.claude([]), 'refusal')) : Response.json({ ...textBody.claude(''), stop_reason: 'refusal' })))
    const sending = send({ settings: { streamingOutput } })
    await expect(sending).rejects.toMatchObject({ name: 'ReplyError', code: 'REFUSAL', isRetriable: false })
  })

  it('ストリーミングしない設定でも、大きな最大トークン数で送れる', async () => {
    mockFetch(() => Response.json(textBody.claude('はい')))
    expect((await send({ settings: { streamingOutput: false, maxTokens: 32768 } })).reply.text).toBe('はい')
  })
})
