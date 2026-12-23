/**
 * AIとの通信で起きたエラーの判定と変換
 */

import type { ApiError } from '~/types/chat'

/** 通信は成功したが、返事として扱えない場合のエラー */
export class ReplyError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly isRetriable: boolean
  ) {
    super(message)
    this.name = 'ReplyError'
  }
}

const REQUEST_TIMEOUT = 408
const CONFLICT = 409
const TOO_MANY_REQUESTS = 429
const RETRIABLE_CLIENT_ERRORS = new Set([REQUEST_TIMEOUT, CONFLICT, TOO_MANY_REQUESTS])

const NON_RETRIABLE_PATTERN = /invalid argument|invalid api key|permission|unauthorized|authentication failed|\bformat\b|quota|billing|subscription|model not found|api key not found/i

/** 同じ内容を送り直しても必ず失敗するエラーのコード。ストリームの途中では、HTTPのステータスではなくコードで届く */
const NON_RETRIABLE_CODE = /^(?:invalid_|image_|empty_image|unsupported_|bio_|misalignment_|data_residency_|insufficient_quota|context_length_exceeded)/

/** エラーと、その原因をたどる */
const errorChain = (error: unknown): unknown[] => {
  const chain: unknown[] = []
  for (let current = error; current && !chain.includes(current); current = current instanceof Error ? current.cause : undefined) chain.push(current)
  return chain
}

const readProperty = (value: unknown, key: string): unknown => (typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined)

/** OpenAI と Anthropic の SDK が投げる APIUserAbortError のメッセージ。クラス名はビルド時に変わるため使えない */
const SDK_ABORT_MESSAGE = 'Request was aborted.'

/** ユーザーが中断したことによるエラーか */
export const isAbortError = (error: unknown): boolean => errorChain(error).some((cause) => cause instanceof Error && (cause.name === 'AbortError' || cause.message === SDK_ABORT_MESSAGE))

const findStatus = (error: unknown): number | undefined =>
  errorChain(error)
    .map((cause) => readProperty(cause, 'status'))
    .find((status) => typeof status === 'number')

/** SDKのメッセージは、応答のJSONをそのまま含むことがある。その中の説明文 */
const JSON_MESSAGE = /"message":\s*("(?:[^"\\\p{Cc}]|\\(?:["\\/bfnrt]|u[\da-f]{4}))*")/iu

const findMessage = (error: unknown): string => {
  const message = typeof error === 'string' ? error : readProperty(error, 'message')
  if (typeof message !== 'string' || !message) return '不明なエラーが発生しました'
  const quoted = JSON_MESSAGE.exec(message)?.[1]
  return quoted ? String(JSON.parse(quoted)) : message
}

const isRetriable = (status: number | undefined, code: string, message: string): boolean => {
  const isClientError = status !== undefined && status >= 400 && status < 500
  if (isClientError && !RETRIABLE_CLIENT_ERRORS.has(status)) return false
  return !NON_RETRIABLE_CODE.test(code) && !NON_RETRIABLE_PATTERN.test(message)
}

const describe = (message: string, label: string | undefined): string => {
  if (!label) return message
  if (/api[ -]?key/i.test(message)) return `${label} APIキーが無効または設定されていません`
  if (/quota/i.test(message)) return `${label} APIの利用制限に達しました`
  if (/rate limit/i.test(message)) return `${label} APIのレート制限に達しました`
  return message
}

const findCode = (error: unknown, status: number | undefined): string => {
  if (status !== undefined) return `HTTP_${status}`
  const code = readProperty(error, 'code')
  return typeof code === 'string' ? code : 'UNKNOWN'
}

/**
 * 画面に表示し、再送できるか判断するための形に変換する
 *
 * @param error 投げられた値
 * @param label 指定すると、APIキーや利用制限のエラーをサービス名入りの日本語に置き換える
 */
export const toApiError = (error: unknown, label?: string): ApiError => {
  const message = findMessage(error)
  if (error instanceof ReplyError) return { code: error.code, message, retirable: error.isRetriable }

  const status = findStatus(error)
  const code = findCode(error, status)
  const description = describe(message, label)
  return {
    code,
    message: description,
    retirable: isRetriable(status, code, message),
    ...(description !== message && { details: message }),
  }
}
