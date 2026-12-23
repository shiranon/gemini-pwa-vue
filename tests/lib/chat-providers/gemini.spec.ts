import { describe, expect, it } from 'bun:test'
import { geminiProvider } from '../../../app/lib/chat-providers/gemini'
import type { AttachedFile } from '../../../app/types/chat'
import { DEFAULT_SETTINGS, type AppSettings } from '../../../app/types/settings'
import { mockFetch, requests, sseResponse, startChat, textEvents, type JsonObject } from '../../helpers/chatHarness'

interface GeminiPart extends JsonObject {
  text?: string
  thought?: boolean
}

const toEvent = (parts: GeminiPart[], finishReason?: string): JsonObject => ({ candidates: [{ content: { role: 'model', parts }, ...(finishReason && { finishReason }) }] })

/** 応答の一覧を順番に返す Gemini に、質問を1つ送る */
const ask = async (replies: JsonObject[][], settings: Partial<AppSettings> = {}, attachments?: AttachedFile[]) => {
  const { chat, api } = startChat('gemini', { geminiEnableFunctionCalling: false, ...settings })
  const notices: string[] = []
  mockFetch((requestNumber) => {
    const events = replies[requestNumber - 1] ?? []
    return settings.streamingOutput === false ? Response.json(events[0]) : sseResponse(events)
  })
  const isSuccess = await api.sendChatMessage({ content: '質問', attachments, onNotice: (message) => notices.push(message) })
  return { chat, isSuccess, notices, reply: chat.visibleMessages[1], bodies: requests.map(({ body }) => body) }
}

const OK = textEvents.gemini(['はい'])
const THINKING = { enableThinking: true, includeThoughts: true }

describe('思考プロセス', () => {
  it('分かれて届いた思考を、すべてつなげて残す', async () => {
    const { reply } = await ask(
      [
        [
          toEvent([{ text: 'まず', thought: true }]),
          toEvent([
            { text: '考える', thought: true },
            { text: 'こん', thought: false },
          ]),
          toEvent([{ text: 'にちは' }]),
        ],
      ],
      THINKING
    )

    expect(reply).toMatchObject({ content: 'こんにちは', thoughts: 'まず考える' })
  })

  it('ストリーミングしない場合も、すべての思考を残す', async () => {
    const parts = [{ text: 'まず', thought: true }, { text: '考える', thought: true }, { text: 'こんにちは' }]
    const { reply } = await ask([[toEvent(parts, 'STOP')]], { ...THINKING, streamingOutput: false })

    expect(reply).toMatchObject({ content: 'こんにちは', thoughts: 'まず考える' })
  })

  it.each([
    { settings: {}, expected: undefined },
    { settings: THINKING, expected: { includeThoughts: true, thinkingBudget: -1 } },
    { settings: { enableThinking: true, includeThoughts: false, thinkingBudget: 0 }, expected: { includeThoughts: false, thinkingBudget: 0 } },
  ])('設定に応じて thinkingConfig を送る: %j', async ({ settings, expected }) => {
    const { bodies } = await ask([OK], settings)

    expect(bodies[0]).toHaveProperty('generationConfig')
    expect(JSON.parse(JSON.stringify(bodies[0]?.generationConfig)).thinkingConfig).toEqual(expected)
  })
})

describe('ブロックと打ち切り', () => {
  const isStreaming = [true, false]

  it.each(isStreaming)('送信した内容がブロックされたら、理由を知らせて自動再送しない (ストリーミング: %p)', async (streamingOutput) => {
    const { chat, isSuccess } = await ask([[{ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } }]], { streamingOutput, enableAutoRetry: true })

    expect(isSuccess).toBe(false)
    expect(requests).toHaveLength(1)
    expect(chat.currentError).toMatchObject({ code: 'BLOCKED', message: '送信した内容がGeminiにブロックされました (理由: PROHIBITED_CONTENT)', retirable: false })
  })

  it.each(isStreaming)('文章がないまま安全上の理由で止まったら、エラーにする (ストリーミング: %p)', async (streamingOutput) => {
    const { chat, isSuccess } = await ask([[{ candidates: [{ finishReason: 'SAFETY' }] }]], { streamingOutput, enableAutoRetry: true })

    expect(isSuccess).toBe(false)
    expect(requests).toHaveLength(1)
    expect(chat.currentError).toMatchObject({ code: 'BLOCKED', message: '返事の内容がGeminiにブロックされました (理由: SAFETY)', retirable: false })
  })

  it('途中まで届いた文章は、ブロックされても残す', async () => {
    const { isSuccess, reply } = await ask([[...textEvents.gemini(['途中まで']), { candidates: [{ finishReason: 'SAFETY' }] }]])

    expect(isSuccess).toBe(true)
    expect(reply?.content).toBe('途中まで')
  })

  it('最大トークン数で切れた返事は残し、切れたことを知らせる', async () => {
    const { reply, notices, bodies } = await ask([[toEvent([{ text: '途中' }], 'MAX_TOKENS')]], { maxTokens: 10 })

    expect(reply?.content).toBe('途中')
    expect(notices).toEqual(['最大トークン数に達したため、返事が途中で切れています'])
    expect(bodies[0]).toMatchObject({ generationConfig: { maxOutputTokens: 10 } })
  })
})

describe('関数呼び出し', () => {
  const TOOLS = { geminiEnableFunctionCalling: true }
  const firstCall = { functionCall: { id: 'a', name: 'rollDice', args: { expression: '1d6' } }, thoughtSignature: 'c2lnMQ==' }
  const secondCall = { functionCall: { name: 'rollDice', args: { expression: '2d6' } }, thoughtSignature: 'c2lnMg==' }

  it('AIの返事を署名も含めて変えずに送り返し、結果を1つにまとめて呼び出し順に続ける', async () => {
    const thought = { text: '振ろう', thought: true }
    const { bodies } = await ask([[toEvent([thought]), toEvent([firstCall]), toEvent([secondCall, { text: '', thoughtSignature: 'ZW5k' }])], OK], TOOLS)

    expect(bodies[1]?.contents).toEqual([
      { role: 'user', parts: [{ text: '質問' }] },
      { role: 'model', parts: [thought, firstCall, secondCall, { text: '', thoughtSignature: 'ZW5k' }] },
      {
        role: 'user',
        parts: [{ functionResponse: { id: 'a', name: 'rollDice', response: { total: 3 } } }, { functionResponse: { name: 'rollDice', response: { total: 3 } } }],
      },
    ])
  })

  it.each([
    { functionCallingMode: 'auto' as const, expected: { mode: 'AUTO' } },
    { functionCallingMode: 'any' as const, expected: { mode: 'ANY', allowedFunctionNames: ['rollDice'] } },
    { functionCallingMode: 'none' as const, expected: { mode: 'NONE' } },
  ])('$functionCallingMode モードを送り、結果を渡すときは呼び出しを止める', async ({ functionCallingMode, expected }) => {
    const { bodies } = await ask([[toEvent([firstCall])], OK], { ...TOOLS, functionCallingMode, enabledFunctionTools: ['rollDice', 'unknownTool'] })

    expect(bodies.map(({ toolConfig }) => toolConfig)).toEqual([{ functionCallingConfig: expected }, { functionCallingConfig: { mode: 'NONE' } }])
    expect(bodies[0]?.tools).toMatchObject([{ functionDeclarations: [{ name: 'rollDice' }] }])
  })

  it('グラウンディングが有効なら、関数と並べて Google 検索を使わせる', async () => {
    const withTools = await ask([OK], { ...TOOLS, geminiEnableGrounding: true })
    expect(withTools.bodies[0]?.tools).toMatchObject([{ functionDeclarations: [{ name: 'rollDice' }] }, { googleSearch: {} }])

    const searchOnly = await ask([OK], { geminiEnableGrounding: true })
    expect(searchOnly.bodies[0]?.tools).toEqual([{ googleSearch: {} }])
    expect(searchOnly.bodies[0]).not.toHaveProperty('toolConfig')
  })
})

describe('送信内容', () => {
  it('APIキーがなければ、設定が必要なことを返す', () => {
    expect(geminiProvider.findMissingSetting({ ...DEFAULT_SETTINGS, apiKey: '' })).toEqual({ code: 'NO_API_KEY', message: 'APIキーを設定してください' })
    expect(geminiProvider.findMissingSetting({ ...DEFAULT_SETTINGS, apiKey: 'key' })).toBeUndefined()
  })

  it('生成の設定がなければ既定値を使い、安全フィルターを切る', async () => {
    const { bodies } = await ask([OK])

    expect(bodies[0]?.generationConfig).toEqual({ temperature: 1, topK: 1, topP: 0.95 })
    expect(bodies[0]?.safetySettings).toEqual(['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT'].map((name) => ({ category: `HARM_CATEGORY_${name}`, threshold: 'OFF' })))
    expect(bodies[0]).not.toHaveProperty('tools')
  })

  it.each([
    { type: 'image/jpg', mimeType: 'image/jpeg' },
    { type: 'application/pdf', mimeType: 'application/pdf' },
    { type: '', mimeType: 'application/octet-stream' },
  ])('添付ファイル ($type) を inlineData として送る', async ({ type, mimeType }) => {
    const { bodies } = await ask([OK], {}, [{ id: 'file', name: 'file', type, size: 1, data: 'QUJD', createdAt: 1 }])

    expect(bodies[0]?.contents).toEqual([{ role: 'user', parts: [{ text: '質問' }, { inlineData: { mimeType, data: 'QUJD' } }] }])
  })
})
