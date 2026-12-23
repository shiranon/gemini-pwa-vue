/**
 * 送信に失敗したときの自動再送
 */

import { isAbortError, toApiError } from '~/lib/chat/apiError'
import { sleep } from '~/lib/chat/abortable'
import type { ApiError } from '~/types/chat'
import type { RetrySettings } from '~/types/settings'

export interface RetryHooks {
  onError?: (error: ApiError | null) => void
  onRetryScheduled?: (info: { attempt: number; delayMs: number }) => void
  onRetryStarted?: (info: { attempt: number }) => void
}

export interface RetryOptions {
  settings: RetrySettings
  signal: AbortSignal
  /** エラーメッセージに表示するサービス名 */
  label: string
  hooks: RetryHooks
}

const SECOND = 1000

const getRetryDelay = (retryNumber: number, settings: RetrySettings): number => {
  if (settings.useFixedRetryDelay) return Math.max(1, settings.fixedRetryDelaySeconds) * SECOND
  return Math.min(2 ** (retryNumber - 1), Math.max(1, settings.maxBackoffDelaySeconds)) * SECOND
}

/** 失敗を通知し、再送までの待ち時間を返す。再送しない場合は、受け取ったエラーを投げる */
const scheduleRetry = (error: unknown, attempt: number, { settings, signal, label, hooks }: RetryOptions): number => {
  if (signal.aborted || isAbortError(error)) throw error

  const apiError = toApiError(error, label)
  const maxRetries = Math.max(0, settings.maxRetries)
  const isRetrying = settings.enableAutoRetry && apiError.retirable === true && attempt <= maxRetries
  const delayMs = getRetryDelay(attempt, settings)
  hooks.onError?.({ ...apiError, attempt, maxRetries, retrying: isRetrying, nextRetryDelayMs: isRetrying ? delayMs : undefined })
  if (!isRetrying) throw error

  hooks.onRetryScheduled?.({ attempt, delayMs })
  return delayMs
}

/** 失敗したら設定に従って待ち、もう一度実行する。中断されたら再送せずに投げる */
export const withRetry = async (run: () => Promise<void>, options: RetryOptions): Promise<void> => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      await sleep(scheduleRetry(error, attempt, options), options.signal)
      options.hooks.onRetryStarted?.({ attempt: attempt + 1 })
    }
  }
}
