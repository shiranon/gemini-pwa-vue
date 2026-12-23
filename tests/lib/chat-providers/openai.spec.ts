import { describe, expect, it } from 'bun:test'
import { openAiProvider } from '~/lib/chat-providers/openai'
import { toApiError } from '~/lib/chat/apiError'
import { collectReply, converse } from '~/lib/chat/reply'
import type { AttachedFile, ChatMessage } from '~/types/chat'
import type { ChatRequest, ChatRequestSettings, ToolMode } from '~/types/chat-provider'
import { DEFAULT_SETTINGS } from '~/types/settings'
import { mockFetch, requests, sseResponse, textBody, textEvents, toolBody, type JsonObject } from '../../helpers/chatHarness'

const userMessage = (content: string, attachments?: AttachedFile[]): ChatMessage => ({ role: 'user', content, timestamp: 1, ...(attachments && { attachments }) })

const createRequest = (settings: Partial<ChatRequestSettings> = {}, overrides: Partial<ChatRequest> = {}): ChatRequest => ({
  messages: [userMessage('質問')],
  systemPrompt: '',
  settings: { ...DEFAULT_SETTINGS, openaiApiKey: 'openai-key', modelName: 'gpt-4.1', streamingOutput: true, enableAutoRetry: true, ...settings },
  tools: undefined,
  signal: new AbortController().signal,
  ...overrides,
})

const createTools = (mode: ToolMode) => ({
  declarations: [{ name: 'rollDice', description: 'ダイスを振る' }],
  mode,
  run: async (calls: Array<{ name: string; args: JsonObject }>) => calls.map((call) => ({ ...call, result: { total: call.args.expression } })),
})

const receive = (request: ChatRequest) => collectReply(converse(openAiProvider.startConversation(request), request.tools), () => {}, request.signal)

/** 返事を受け取り、最初に送った内容を返す */
const send = async (request: ChatRequest): Promise<JsonObject> => {
  mockFetch(() => sseResponse(textEvents.openai(['はい'])))
  await receive(request)
  return requests[0]?.body ?? {}
}

/** 文章を途中まで送った後、指定した状態で終わる応答 */
const respondWith = (type: string, response: JsonObject) => {
  const [created, delta] = textEvents.openai(['途中'])
  mockFetch(() => sseResponse([created!, delta!, { type, response: { ...textBody.openai('途中'), ...response } }]))
}

const findError = async (request: ChatRequest) =>
  toApiError(
    await receive(request).then(
      () => undefined,
      (error: unknown) => error
    ),
    'OpenAI'
  )

describe('OpenAIへの送信内容', () => {
  it('APIキーを変えると、次の送信から新しいキーを使う', async () => {
    await send(createRequest({ openaiApiKey: 'old-key' }))
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer old-key')

    await send(createRequest({ openaiApiKey: 'new-key' }))
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer new-key')
  })

  it('会話を役割付きで送り、システムプロンプトは instructions に入れる', async () => {
    const messages: ChatMessage[] = [userMessage('質問1'), { role: 'assistant', content: '返事1', timestamp: 2 }, userMessage('質問2')]

    expect(await send(createRequest({}, { messages, systemPrompt: 'あなたは案内役です' }))).toEqual({
      model: 'gpt-4.1',
      stream: true,
      instructions: 'あなたは案内役です',
      input: [
        { role: 'user', content: [{ type: 'input_text', text: '質問1' }] },
        { role: 'assistant', content: '返事1' },
        { role: 'user', content: [{ type: 'input_text', text: '質問2' }] },
      ],
    })
  })

  it('画像とテキストとその他のファイルを、それぞれの形式で送る', async () => {
    const attach = (name: string, type: string, data: string): AttachedFile => ({ id: name, name, type, size: 1, data, createdAt: 1 })
    const attachments = [
      attach('a.jpg', 'image/jpg', 'QUJD'),
      attach('b.txt', 'text/plain', btoa(String.fromCharCode(...new TextEncoder().encode('こんにちは')))),
      attach('c.json', 'application/json', btoa('{"a":1}')),
      attach('d.pdf', 'application/pdf', 'QUJD'),
      attach('e', '', 'QUJD'),
    ]

    const { input } = await send(createRequest({}, { messages: [userMessage('', attachments)] }))

    expect(input).toEqual([
      {
        role: 'user',
        content: [
          { type: 'input_image', image_url: 'data:image/jpeg;base64,QUJD', detail: 'auto' },
          { type: 'input_text', text: 'こんにちは' },
          { type: 'input_text', text: '{"a":1}' },
          { type: 'input_file', filename: 'd.pdf', file_data: 'data:application/pdf;base64,QUJD' },
          { type: 'input_file', filename: 'e', file_data: 'data:application/octet-stream;base64,QUJD' },
        ],
      },
    ])
  })

  it('設定した生成パラメータを、0 も含めて送る', async () => {
    expect(await send(createRequest({ temperature: 0, topP: 0.5, maxTokens: 100 }))).toMatchObject({ temperature: 0, top_p: 0.5, max_output_tokens: 100 })
  })

  it.each(['gpt-5', 'gpt-5.4', 'o3', 'o4-mini'])('推論モデルには、受け付けない temperature と top_p を送らない: %s', async (modelName) => {
    const body = await send(createRequest({ modelName, temperature: 0.5, topP: 0.5, maxTokens: 100 }))

    expect(body).toHaveProperty('max_output_tokens', 100)
    expect(body).not.toHaveProperty('temperature')
    expect(body).not.toHaveProperty('top_p')
  })

  it('GPT-5 には推論の深さと文章の詳しさを送る。設定がなければ low にする', async () => {
    expect(await send(createRequest({ modelName: 'gpt-5' }))).toMatchObject({ reasoning: { effort: 'low' }, text: { verbosity: 'low' } })
    expect(await send(createRequest({ modelName: 'gpt-5', openaiModelSettings: { reasoning: { effort: 'high' } } }))).toMatchObject({ reasoning: { effort: 'high' }, text: { verbosity: 'low' } })
    expect(await send(createRequest({ modelName: 'gpt-4.1', openaiModelSettings: { reasoning: { effort: 'high' } } }))).not.toHaveProperty('reasoning')
  })

  it.each([
    ['auto', 'auto'],
    ['any', 'required'],
    ['none', 'none'],
  ] as const)('関数の呼び出し方の設定 %s を %s として送る', async (mode, toolChoice) => {
    expect(await send(createRequest({}, { tools: createTools(mode) }))).toMatchObject({
      tools: [{ type: 'function', name: 'rollDice', description: 'ダイスを振る', parameters: { type: 'object', properties: {} }, strict: false }],
      tool_choice: toolChoice,
    })
  })

  it('関数の結果を、推論の項目と呼び出しに続けて送る。続きの返事では関数を呼ばせない', async () => {
    const reasoning = { id: 'rs_1', type: 'reasoning', summary: [], encrypted_content: 'secret' }
    const { output: calls } = toolBody.openai()
    const output = [reasoning, ...(Array.isArray(calls) ? calls : [])]
    mockFetch((requestNumber) => Response.json(requestNumber === 1 ? { ...toolBody.openai(), output } : textBody.openai('振りました')))

    const reply = await receive(createRequest({ streamingOutput: false }, { tools: createTools('any') }))

    expect(reply.text).toBe('振りました')
    expect(requests[1]?.body).toMatchObject({
      tool_choice: 'none',
      input: [
        { role: 'user' },
        ...output,
        { type: 'function_call_output', call_id: 'call_0', output: '{"total":"1d6"}' },
        { type: 'function_call_output', call_id: 'call_1', output: '{"total":"2d6"}' },
      ],
    })
  })
})

describe('OpenAIからの返事の終わり方', () => {
  it('最大トークン数に達したら、途中で切れたことを伝える', async () => {
    respondWith('response.incomplete', { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } })

    expect(await receive(createRequest())).toMatchObject({ text: '途中', isTruncated: true })
  })

  it('途中で切れた関数呼び出しは実行しない', async () => {
    const call = { id: 'fc_1', type: 'function_call', call_id: 'call_1', name: 'rollDice', arguments: '{"expre', status: 'incomplete' }
    respondWith('response.incomplete', { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [call] })

    expect(await receive(createRequest({}, { tools: createTools('auto') }))).toMatchObject({ functionCalls: [], isTruncated: true })
    expect(requests).toHaveLength(1)
  })

  it.each([
    ['フィルター', 'response.incomplete', { status: 'incomplete', incomplete_details: { reason: 'content_filter' } }],
    ['拒否', 'response.completed', { output: [{ id: 'msg_1', type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'refusal', refusal: 'できません' }] }] }],
  ])('返事を断られたら、再送せずに日本語で知らせる: %s', async (_name, type, response) => {
    const expected = { code: 'CONTENT_BLOCKED', message: 'OpenAIが返事を拒否しました。内容を変えて送信してください', retirable: false }

    respondWith(type, response)
    expect(await findError(createRequest())).toEqual(expected)

    mockFetch(() => Response.json({ ...textBody.openai(''), ...response }))
    expect(await findError(createRequest({ streamingOutput: false }))).toEqual(expected)
  })

  it('サーバーが失敗を伝えてきたら、エラーにする', async () => {
    const failure = { status: 'failed', error: { code: 'server_error', message: 'something broke' }, output: [] }

    respondWith('response.failed', failure)
    expect(await findError(createRequest())).toEqual({ code: 'server_error', message: 'something broke', retirable: true })

    mockFetch(() => Response.json({ ...textBody.openai(''), ...failure }))
    expect(await findError(createRequest({ streamingOutput: false }))).toEqual({ code: 'server_error', message: 'something broke', retirable: true })
  })

  it.each(['invalid_prompt', 'image_too_large', 'unsupported_image_media_type'])('送り直しても直らない失敗は、再送の対象にしない: %s', async (code) => {
    respondWith('response.failed', { status: 'failed', error: { code, message: 'rejected' }, output: [] })
    expect(await findError(createRequest())).toEqual({ code, message: 'rejected', retirable: false })
  })

  it('ストリームの途中でエラーが届いたら、エラーにする', async () => {
    mockFetch(() => sseResponse([...textEvents.openai(['途中']).slice(0, 2), { type: 'error', code: 'rate_limit_exceeded', message: 'Rate limit reached', param: null }]))

    expect(await findError(createRequest())).toMatchObject({ code: 'rate_limit_exceeded', message: 'OpenAI APIのレート制限に達しました', retirable: true })
  })

  it('完了の知らせがないままストリームが終わったら、エラーにする', async () => {
    mockFetch(() => sseResponse(textEvents.openai(['途中']).slice(0, 2)))

    expect(await findError(createRequest())).toMatchObject({ code: 'INCOMPLETE_STREAM', retirable: true })
  })
})
