import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { getDeeplEndpoint, handleDeeplRequest } from '../../server/utils/deepl'

const FREE_KEY = 'free-secret-key:fx'
const PRO_KEY = 'pro-secret-key'

const originalFetch = globalThis.fetch
const fetchMock = mock((_url: string, _init: RequestInit) => Promise.resolve(Response.json({ translations: [{ text: 'こんにちは' }] })))

const mockFetch = (implementation: () => Promise<Response>) => fetchMock.mockImplementation(implementation)

const lastRequest = () => {
  const call = fetchMock.mock.calls.at(-1)
  if (!call) throw new Error('fetch が呼ばれていません')
  const [url, init] = call
  return { url, init, headers: new Headers(init.headers) }
}

beforeEach(() => {
  fetchMock.mockReset()
  mockFetch(() => Promise.resolve(Response.json({ translations: [{ text: 'こんにちは' }] })))
  globalThis.fetch = Object.assign(fetchMock, { preconnect: originalFetch.preconnect }) as unknown as typeof fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('DeepLへのリクエスト', () => {
  it('無料プランのキーは api-free に、認証ヘッダーで送る', async () => {
    const result = await handleDeeplRequest({ text: 'Hello', apiKey: FREE_KEY })

    expect(result).toEqual({ status: 200, body: { text: 'こんにちは' } })
    const { url, init, headers } = lastRequest()
    expect(url).toBe('https://api-free.deepl.com/v2/translate')
    expect(headers.get('authorization')).toBe(`DeepL-Auth-Key ${FREE_KEY}`)
    expect(init.body).toBe(JSON.stringify({ text: ['Hello'], target_lang: 'JA' }))
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('有料プランのキーは api.deepl.com に送る', async () => {
    await handleDeeplRequest({ text: 'Hello', apiKey: PRO_KEY })

    expect(lastRequest().url).toBe('https://api.deepl.com/v2/translate')
    expect(lastRequest().headers.get('authorization')).toBe(`DeepL-Auth-Key ${PRO_KEY}`)
  })

  it('キーの前後の空白を取り除いてからプランを判定する', async () => {
    await handleDeeplRequest({ text: 'Hello', apiKey: ` ${FREE_KEY}\n` })

    expect(lastRequest().url).toBe(getDeeplEndpoint(FREE_KEY))
    expect(lastRequest().headers.get('authorization')).toBe(`DeepL-Auth-Key ${FREE_KEY}`)
  })
})

describe('リクエストの検証', () => {
  it.each([
    ['本文なし', undefined],
    ['文字列の本文', 'text'],
    ['空のオブジェクト', {}],
    ['空白だけのテキスト', { text: '  \n', apiKey: FREE_KEY }],
    ['文字列でないテキスト', { text: 1, apiKey: FREE_KEY }],
    ['長すぎるテキスト', { text: 'a'.repeat(100_001), apiKey: FREE_KEY }],
    ['キーなし', { text: 'Hello' }],
    ['空白だけのキー', { text: 'Hello', apiKey: '  ' }],
    ['ヘッダーに使えない文字を含むキー', { text: 'Hello', apiKey: 'secret\r\nX-Test: 1' }],
  ])('%s は 400 を返し、DeepLを呼ばない', async (_name, body) => {
    const result = await handleDeeplRequest(body)

    expect(result.status).toBe(400)
    expect(result.body).toEqual({ error: expect.any(String) })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('DeepLのエラー', () => {
  it.each([
    [403, 401, 'DeepL APIキーが無効です'],
    [413, 413, 'テキストが長すぎる'],
    [429, 429, 'リクエストが多すぎます'],
    [456, 402, '上限に達しました'],
    [500, 502, 'エラーが発生しました'],
  ])('%d は %d に変換し、DeepLの応答本文とキーを含めない', async (deeplStatus, expectedStatus, message) => {
    mockFetch(() => Promise.resolve(new Response(`raw deepl body ${FREE_KEY}`, { status: deeplStatus })))

    const result = await handleDeeplRequest({ text: 'Hello', apiKey: FREE_KEY })

    expect(result.status).toBe(expectedStatus)
    const body = JSON.stringify(result.body)
    expect(body).toContain(message)
    expect(body).not.toContain('raw deepl body')
    expect(body).not.toContain(FREE_KEY)
  })

  it('タイムアウトは 504 を返す', async () => {
    mockFetch(() => Promise.reject(new DOMException('The operation timed out.', 'TimeoutError')))

    expect((await handleDeeplRequest({ text: 'Hello', apiKey: FREE_KEY })).status).toBe(504)
  })

  it('例外のメッセージにキーが含まれていても返さない', async () => {
    mockFetch(() => Promise.reject(new TypeError(`invalid header value: ${FREE_KEY}`)))

    const result = await handleDeeplRequest({ text: 'Hello', apiKey: FREE_KEY })

    expect(result.status).toBe(502)
    expect(JSON.stringify(result.body)).not.toContain(FREE_KEY)
  })

  it.each([
    ['形が違うJSON', () => Response.json({ message: 'ok' })],
    ['翻訳が空', () => Response.json({ translations: [] })],
    ['JSONでない', () => new Response('<html></html>')],
  ])('成功応答でも%sなら 502 を返す', async (_name, createResponse) => {
    mockFetch(() => Promise.resolve(createResponse()))

    expect((await handleDeeplRequest({ text: 'Hello', apiKey: FREE_KEY })).status).toBe(502)
  })
})
