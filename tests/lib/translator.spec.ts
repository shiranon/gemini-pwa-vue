import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { translateThoughts } from '~/lib/translator'

const originalFetch = globalThis.fetch
const fetchMock = mock((_url: string, _init: RequestInit) => Promise.resolve(Response.json({ text: 'こんにちは' })))

const translate = (text = 'Hello') => translateThoughts({ provider: 'deepl', text, settings: { apiKey: '', deeplApiKey: 'secret:fx' } })

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({ text: 'こんにちは' })))
  globalThis.fetch = Object.assign(fetchMock, { preconnect: originalFetch.preconnect }) as unknown as typeof fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('translateThoughts (DeepL)', () => {
  it('サーバーAPIの翻訳結果を返す', async () => {
    expect(await translate()).toBe('こんにちは')

    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/translate/deepl')
    expect(init?.body).toBe(JSON.stringify({ text: 'Hello', apiKey: 'secret:fx' }))
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('空白だけのテキストでは通信しない', async () => {
    expect(await translate('  ')).toBe('')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('サーバーが返したエラーメッセージを伝える', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ error: 'DeepL APIキーが無効です' }, { status: 401 })))

    await expect(translate()).rejects.toThrow('DeepL APIキーが無効です')
  })

  it('JSONでないエラー応答では本文を出さずステータスを伝える', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('The page could not be found', { status: 404 })))

    await expect(translate()).rejects.toThrow('DeepL翻訳に失敗しました (HTTP 404)')
  })

  it('成功応答の形が違う場合は、空の翻訳として扱わずエラーにする', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ translated: 'x' })))

    await expect(translate()).rejects.toThrow('想定外の形式')
  })
})

describe('translateThoughts (Gemini)', () => {
  const translateWithGemini = (text: string) => translateThoughts({ provider: 'gemini', text, settings: { apiKey: 'gemini-key', thoughtTranslationModel: 'translation-model' } })
  const respondWith = (parts: Array<{ text: string }>, finishReason: string) =>
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ candidates: [{ content: { role: 'model', parts }, finishReason }] })))

  it('設定したモデルの翻訳結果を返す', async () => {
    respondWith([{ text: 'こんに' }, { text: 'ちは\n' }], 'STOP')

    expect(await translateWithGemini('Hello')).toBe('こんにちは')

    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toContain('translation-model:generateContent')
    expect(String(init?.body)).toContain('\\n\\nHello')
  })

  it('長い思考プロセスの翻訳が途中で切れるような、長さの上限を付けない', async () => {
    respondWith([{ text: '訳文' }], 'STOP')

    await translateWithGemini('a long thought. '.repeat(1000))

    expect(String(fetchMock.mock.calls[0]?.[1].body)).not.toContain('maxOutputTokens')
  })

  it('途中で切れた翻訳は、全文のように見せず空文字を返す', async () => {
    respondWith([{ text: '途中までの訳文' }], 'MAX_TOKENS')

    expect(await translateWithGemini('Hello')).toBe('')
  })
})
