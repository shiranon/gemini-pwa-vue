import { describe, expect, it } from 'bun:test'
import { useSettingsStore } from '../../app/stores/settings'
import {
  brokenResponse,
  executedCalls,
  hangingResponse,
  mockFetch,
  partialEvents,
  PROVIDERS,
  requests,
  savedChats,
  sseResponse,
  startChat,
  textBody,
  textEvents,
  toolBehavior,
  toolBody,
  toolEvents,
  wait,
} from '../helpers/chatHarness'

const AUTO_RETRY = { enableAutoRetry: true, maxRetries: 2, useFixedRetryDelay: true, fixedRetryDelaySeconds: 1 }
const attachment = { id: 'file', name: 'a.png', type: 'image/png', size: 1, data: 'QUJD', createdAt: 1 }

describe.each(PROVIDERS)('%s: チャットの送受信', (provider) => {
  it('ストリーミングで届いた文章をつなげて表示し、保存する', async () => {
    const { chat, api, contents } = startChat(provider)
    mockFetch(() => sseResponse(textEvents[provider](['こん', 'にちは'])))

    expect(await api.sendChatMessage({ content: ' 質問 ' })).toBe(true)

    expect(contents()).toEqual(['質問', 'こんにちは'])
    expect(savedChats.get(chat.sessionId!)?.messages.map((message) => message.content)).toEqual(['質問', 'こんにちは'])
    expect(chat.streamingState).toBe('completed')
    expect(api.isSending).toBe(false)
  })

  it('ストリーミングしない設定でも、返事を1つのメッセージとして追加する', async () => {
    const { api, contents } = startChat(provider, { streamingOutput: false })
    mockFetch(() => Response.json(textBody[provider]('こんにちは')))

    expect(await api.sendChatMessage({ content: '質問' })).toBe(true)

    expect(contents()).toEqual(['質問', 'こんにちは'])
  })

  it('これまでの会話とシステムプロンプトを送る', async () => {
    const { chat, api } = startChat(provider)
    chat.currentSession!.systemPrompt = 'あなたは案内役です'
    chat.addUserMessage('質問1')
    chat.addAssistantMessage('返事1')
    mockFetch(() => sseResponse(textEvents[provider](['返事2'])))

    await api.sendChatMessage({ content: '質問2' })

    const body = JSON.stringify(requests[0]?.body)
    expect(['あなたは案内役です', '質問1', '返事1', '質問2'].every((text) => body.includes(text))).toBe(true)
    expect(body.indexOf('質問1')).toBeLessThan(body.indexOf('返事1'))
    expect(body.indexOf('返事1')).toBeLessThan(body.indexOf('質問2'))
  })

  it('ダミープロンプトは送るだけで履歴に残さず、設定すれば返事の先頭に付ける', async () => {
    const { api, contents } = startChat(provider, {
      enableDummyUserPrompt: true,
      dummyUserPrompt: 'ダミーの指示',
      enableDummyModelPrompt: true,
      dummyModelPrompt: 'はい、',
      prependDummyModelToResponse: true,
    })
    mockFetch(() => sseResponse(textEvents[provider](['続きです'])))

    await api.sendChatMessage({ content: '質問' })

    const body = JSON.stringify(requests[0]?.body)
    expect(body.indexOf('質問')).toBeLessThan(body.indexOf('ダミーの指示'))
    expect(body.indexOf('ダミーの指示')).toBeLessThan(body.indexOf('はい、'))
    expect(contents()).toEqual(['質問', 'はい、\n続きです'])
  })

  it('失敗したら受信済みの文章をエラー付きで残し、手動の再送で同じ場所を書き直す', async () => {
    const { chat, api, contents } = startChat(provider)
    const errors: unknown[] = []
    mockFetch(() => brokenResponse(partialEvents[provider]('途中')))

    expect(await api.sendChatMessage({ content: '質問', attachments: [attachment], onError: (error) => errors.push(error?.message) })).toBe(false)
    expect(contents()).toEqual(['質問', '途中'])
    expect(chat.visibleMessages[1]).toHaveProperty('error', true)
    expect(chat.currentError).not.toBeNull()
    expect(errors.at(-1)).toContain('network connection lost')

    mockFetch(() => sseResponse(textEvents[provider](['今度は成功'])))
    expect(await api.resend()).toBe(true)
    expect(contents()).toEqual(['質問', '今度は成功'])
    expect(chat.visibleMessages[1]).not.toHaveProperty('error', true)
    expect(chat.currentError).toBeNull()
    // 失敗した返事は送らず、質問の添付ファイルは送り直す
    expect(JSON.stringify(requests[0]?.body)).not.toContain('途中')
    expect(JSON.stringify(requests[0]?.body).includes('QUJD')).toBe(provider !== 'ollama')
  })

  it('自動再送がオンなら、待ってから送り直して成功させる', async () => {
    const { api, contents } = startChat(provider, AUTO_RETRY)
    const scheduled: unknown[] = []
    const started: unknown[] = []
    mockFetch((requestNumber) =>
      requestNumber === 1 ? Response.json({ error: { message: 'server exploded' } }, { status: 500, headers: { 'x-should-retry': 'false' } }) : sseResponse(textEvents[provider](['成功']))
    )

    const isSuccess = await api.sendChatMessage({ content: '質問', onRetryScheduled: (info) => scheduled.push(info), onRetryStarted: (info) => started.push(info) })

    expect(isSuccess).toBe(true)
    expect(contents()).toEqual(['質問', '成功'])
    expect(scheduled).toEqual([{ attempt: 1, delayMs: 1000 }])
    expect(started).toEqual([{ attempt: 2 }])
  })

  it('必要な設定がなければ、送信せずに知らせる', async () => {
    const { api, contents } = startChat(provider, { claudeApiKey: '', openaiApiKey: '', ollamaBaseUrl: '' })
    if (provider === 'gemini') useSettingsStore().updateSettings({ apiKey: '' })
    const errors: Array<string | undefined> = []
    mockFetch(() => new Response())

    expect(await api.sendChatMessage({ content: '質問', onError: (error) => errors.push(error?.message) })).toBe(false)

    expect(errors.at(-1)).toContain('設定してください')
    expect(requests).toHaveLength(0)
    expect(contents()).toEqual([])
  })

  it('最新のメッセージの添付ファイルを送る', async () => {
    const { api } = startChat(provider)
    mockFetch(() => sseResponse(textEvents[provider](['見ました'])))

    await api.sendChatMessage({ content: '質問', attachments: [attachment] })

    // Ollamaは添付ファイルに対応していない
    expect(JSON.stringify(requests[0]?.body).includes('QUJD')).toBe(provider !== 'ollama')
  })

  it('中断したら、受信済みの文章を残して保存し、自動再送もしない', async () => {
    const { chat, api, contents } = startChat(provider, AUTO_RETRY)
    mockFetch((_requestNumber, signal) => hangingResponse(partialEvents[provider]('途中'), signal).response)

    const sending = api.sendChatMessage({ content: '質問' })
    await wait(50)
    expect(api.isSending).toBe(true)
    api.cancelSending()
    await sending
    await wait(1100)

    expect(requests).toHaveLength(1)
    expect(contents()).toEqual(['質問', '途中'])
    expect(chat.visibleMessages[1]).not.toHaveProperty('error', true)
    expect(savedChats.get(chat.sessionId!)?.messages).toHaveLength(2)
    expect(api.isSending).toBe(false)
  })

  it('ストリーミングしない設定でも中断できる', async () => {
    const { api, contents } = startChat(provider, { streamingOutput: false })
    mockFetch((_requestNumber, signal) => new Promise((_resolve, reject) => signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))

    const sending = api.sendChatMessage({ content: '質問' })
    await wait(30)
    api.cancelSending()

    expect(await Promise.race([sending, wait(500).then(() => 'timeout')])).toBe(true)
    expect(contents()).toEqual(['質問'])
  })

  it('再送を待っている間も中断できる', async () => {
    const { api } = startChat(provider, AUTO_RETRY)
    mockFetch(() => Response.json({ error: { message: 'server exploded' } }, { status: 500 }))

    const sending = api.sendChatMessage({ content: '質問' })
    await wait(50)
    api.cancelSending()
    await sending
    await wait(1100)

    expect(requests).toHaveLength(1)
  })

  it('要約の後に送信しても、過去のメッセージを上書きしない', async () => {
    const { chat, api, contents } = startChat(provider, { enableSummary: true })
    chat.addUserMessage('質問1')
    chat.addAssistantMessage('返事1')
    chat.addUserMessage('質問2')
    chat.addAssistantMessage('要約', { isSummary: true })
    mockFetch(() => sseResponse(textEvents[provider](['返事3'])))

    await api.sendChatMessage({ content: '質問3' })

    expect(contents()).toEqual(['質問1', '返事1', '質問2', '要約', '質問3', '返事3'])
    expect(JSON.stringify(requests[0]?.body)).not.toContain('質問1')
  })

  it('返事の途中でチャットを切り替えたら、受信済みの内容を元のチャットに残し、切り替え先は書き換えない', async () => {
    const { chat, api, contents } = startChat(provider)
    const originalId = chat.sessionId!
    let stream: ReturnType<typeof hangingResponse> | undefined
    mockFetch((_requestNumber, signal) => (stream = hangingResponse(partialEvents[provider]('Aへの'), signal)).response)

    const sending = api.sendChatMessage({ content: 'A' })
    await wait(50)
    chat.createNewSession()
    chat.addUserMessage('B')
    chat.addAssistantMessage('Bの返事')
    await sending

    expect(stream).toBeDefined()
    expect(contents()).toEqual(['B', 'Bの返事'])
    expect(savedChats.get(originalId)?.messages.map((message) => message.content)).toEqual(['A', 'Aへの'])
    expect(api.isSending).toBe(false)
  })

  it.each([400, 401, 403, 404])('HTTP %d は再送しても直らないので、自動再送しない', async (status) => {
    const { chat, api } = startChat(provider, AUTO_RETRY)
    mockFetch(() => Response.json({ error: { message: 'bad request' } }, { status }))

    expect(await api.sendChatMessage({ content: '質問' })).toBe(false)

    expect(requests).toHaveLength(1)
    expect(chat.currentError).toMatchObject({ code: `HTTP_${status}`, retirable: false })
  })

  it('空の返事が届いたら、エラーとして知らせる', async () => {
    const { chat, api } = startChat(provider)
    mockFetch(() => sseResponse(textEvents[provider]([''])))

    expect(await api.sendChatMessage({ content: '質問' })).toBe(false)

    expect(chat.currentError?.message).toContain('空の返事')
  })

  it.each([true, false])('関数を引数付きで1回ずつ実行し、結果を渡して続きの返事を受け取る (ストリーミング: %p)', async (streamingOutput) => {
    const { chat, api } = startChat(provider, { streamingOutput, geminiEnableFunctionCalling: true })
    toolBehavior.run = (_name, { expression }) => ({ result: { total: `${String(expression)}の結果` } })
    mockFetch((requestNumber) => {
      if (requestNumber === 1) return streamingOutput ? sseResponse(toolEvents[provider]()) : Response.json(toolBody[provider]())
      return streamingOutput ? sseResponse(textEvents[provider](['振りました'])) : Response.json(textBody[provider]('振りました'))
    })

    expect(await api.sendChatMessage({ content: '振って' })).toBe(true)

    expect(executedCalls.map(({ args }) => args)).toEqual([{ expression: '1d6' }, { expression: '2d6' }])
    expect(JSON.parse(JSON.stringify(chat.visibleMessages[1]))).toMatchObject({
      content: '振りました',
      functionCalls: [{ args: { expression: '1d6' } }, { args: { expression: '2d6' } }],
      functionResults: [{ result: { total: '1d6の結果' } }, { result: { total: '2d6の結果' } }],
    })
    // 2回目の送信に、AI自身の呼び出しと、それぞれの結果が含まれる
    expect(requests).toHaveLength(2)
    const followUp = JSON.stringify(requests[1]?.body)
    expect(followUp.match(/1d6の結果/g)).toHaveLength(1)
    expect(followUp.match(/2d6の結果/g)).toHaveLength(1)
    expect(followUp.indexOf('expression')).toBeLessThan(followUp.indexOf('1d6の結果'))
    expect(requests[1]?.body).toHaveProperty('tools')
  })

  it('関数を使った返事の後も、会話を続けられる', async () => {
    const { chat, api, contents } = startChat(provider)
    chat.addUserMessage('振って')
    chat.addAssistantMessage('3です', {
      functionCalls: [{ name: 'rollDice', args: { expression: '1d6' } }],
      functionResults: [{ name: 'rollDice', args: { expression: '1d6' }, result: { total: 3 } }],
    })
    mockFetch(() => sseResponse(textEvents[provider](['はい'])))

    expect(await api.sendChatMessage({ content: '次へ' })).toBe(true)
    expect(contents()).toEqual(['振って', '3です', '次へ', 'はい'])
  })
})

describe('送信先の切り替え', () => {
  it('Gemini のAPIキーがなくても、他のAIには送信できる', async () => {
    const { api, contents } = startChat('claude', { apiKey: '' })
    mockFetch(() => sseResponse(textEvents.claude(['こんにちは'])))

    expect(await api.sendChatMessage({ content: '質問' })).toBe(true)
    expect(contents()).toEqual(['質問', 'こんにちは'])
  })
})
