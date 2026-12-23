import { describe, expect, it } from 'bun:test'
import { APIUserAbortError as AnthropicAbortError } from '@anthropic-ai/sdk'
import { APIUserAbortError as OpenAiAbortError } from 'openai'
import { isAbortError, ReplyError, toApiError } from '~/lib/chat/apiError'

const httpError = (status: number, message = 'failed') => Object.assign(new Error(message), { status })

describe('isAbortError', () => {
  it.each([
    ['fetch', new DOMException('aborted', 'AbortError')],
    ['Anthropic SDK', new AnthropicAbortError()],
    ['OpenAI SDK', new OpenAiAbortError()],
    ['別のエラーに包まれた中断', new Error('failed', { cause: new DOMException('aborted', 'AbortError') })],
  ])('%s の中断を判定する', (_name, error) => {
    expect(isAbortError(error)).toBe(true)
  })

  it('通信エラーは中断として扱わない', () => {
    expect(isAbortError(new TypeError('Failed to fetch'))).toBe(false)
    expect(isAbortError('aborted')).toBe(false)
    expect(isAbortError(undefined)).toBe(false)
  })

  it('原因が循環していても終わる', () => {
    const error = new Error('loop')
    error.cause = error
    expect(isAbortError(error)).toBe(false)
  })
})

describe('toApiError', () => {
  it.each([
    [new Error('Something went wrong'), 'Something went wrong'],
    ['string error', 'string error'],
    [{ message: 'object error' }, 'object error'],
    [new Error('{"error":{"code":503,"message":"The \\"model\\" is overloaded.","status":"UNAVAILABLE"}}'), 'The "model" is overloaded.'],
    [new Error('529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}'), 'Overloaded'],
    [null, '不明なエラーが発生しました'],
    [undefined, '不明なエラーが発生しました'],
    [42, '不明なエラーが発生しました'],
  ])('%p のメッセージを取り出す', (error, message) => {
    expect(toApiError(error).message).toBe(message)
  })

  it.each([400, 401, 403, 404, 422])('HTTP %d は再送しても直らない', (status) => {
    expect(toApiError(httpError(status))).toMatchObject({ code: `HTTP_${status}`, retirable: false })
  })

  it.each([408, 409, 429, 500, 503, 529])('HTTP %d は再送できる', (status) => {
    expect(toApiError(httpError(status))).toMatchObject({ code: `HTTP_${status}`, retirable: true })
  })

  it('利用枠を使い切った 429 は再送しても直らない', () => {
    expect(toApiError(httpError(429, 'You exceeded your current quota')).retirable).toBe(false)
  })

  it('包まれたエラーのHTTPステータスも読み取る', () => {
    expect(toApiError(new Error('wrapped', { cause: httpError(401) })).code).toBe('HTTP_401')
  })

  it.each(['invalid argument in request', 'invalid api key', 'permission denied', 'unauthorized', 'unsupported format'])('"%s" は再送しても直らない', (message) => {
    expect(toApiError(new Error(message)).retirable).toBe(false)
  })

  it.each(['network error occurred', 'fetch failed', 'ECONNREFUSED', 'rate limit exceeded', 'For more information, see the docs'])('"%s" は再送できる', (message) => {
    expect(toApiError(new Error(message)).retirable).toBe(true)
  })

  it('codeを引き継ぐ', () => {
    expect(toApiError({ message: 'err', code: 'CUSTOM_CODE' }).code).toBe('CUSTOM_CODE')
  })

  it('返事の内容によるエラーは、指定された再送の可否に従う', () => {
    expect(toApiError(new ReplyError('BLOCKED', 'ブロックされました', false))).toEqual({ code: 'BLOCKED', message: 'ブロックされました', retirable: false })
  })

  it.each([
    ['Incorrect API key provided', 'Claude APIキーが無効または設定されていません'],
    ['invalid x-api-key', 'Claude APIキーが無効または設定されていません'],
    ['You exceeded your quota', 'Claude APIの利用制限に達しました'],
    ['Rate limit reached', 'Claude APIのレート制限に達しました'],
  ])('サービス名を渡すと "%s" を日本語に置き換え、元の文を詳細に残す', (message, expected) => {
    expect(toApiError(new Error(message), 'Claude')).toMatchObject({ message: expected, details: message })
  })
})
