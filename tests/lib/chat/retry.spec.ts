import { afterEach, beforeEach, describe, expect, it, jest } from 'bun:test'
import { withRetry } from '~/lib/chat/retry'
import type { RetrySettings } from '~/types/settings'

const settings: RetrySettings = { enableAutoRetry: true, maxRetries: 3, useFixedRetryDelay: false, fixedRetryDelaySeconds: 15, maxBackoffDelaySeconds: 3 }

/** 常に失敗する処理を最後まで実行し、再送までの待ち時間を記録する */
const failAlways = async (overrides: Partial<RetrySettings> = {}, error = new Error('server error')) => {
  const delays: number[] = []
  let runCount = 0
  const running = withRetry(
    async () => {
      runCount++
      throw error
    },
    { settings: { ...settings, ...overrides }, signal: new AbortController().signal, label: 'AI', hooks: { onRetryScheduled: ({ delayMs }) => delays.push(delayMs) } }
  ).catch((reason: unknown) => reason)
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 20; j++) await Promise.resolve()
    jest.advanceTimersByTime(60_000)
  }
  return { delays, thrown: await running, runCount }
}

describe('withRetry', () => {
  beforeEach(() => void jest.useFakeTimers())
  afterEach(() => void jest.useRealTimers())

  it('待ち時間を倍に延ばし、上限で止める', async () => {
    expect(await failAlways()).toMatchObject({ delays: [1000, 2000, 3000], runCount: 4 })
  })

  it('固定の間隔で再送する', async () => {
    expect((await failAlways({ useFixedRetryDelay: true })).delays).toEqual([15000, 15000, 15000])
  })

  it('最後の失敗をそのまま投げる', async () => {
    const error = new Error('server error')
    expect((await failAlways({}, error)).thrown).toBe(error)
  })

  it.each([
    ['自動再送がオフ', { enableAutoRetry: false }, new Error('server error')],
    ['再送回数が0', { maxRetries: 0 }, new Error('server error')],
    ['再送しても直らないエラー', {}, new Error('invalid api key')],
    ['中断', {}, new DOMException('aborted', 'AbortError')],
  ])('%s なら再送しない', async (_name, overrides, error) => {
    expect(await failAlways(overrides, error)).toMatchObject({ delays: [], runCount: 1 })
  })
})
