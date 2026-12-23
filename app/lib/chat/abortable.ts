/** signal が中断されたら、完了を待たずに中断エラーで終わる */
export const abortable = async <T>(work: Promise<T>, signal: AbortSignal): Promise<T> => {
  signal.throwIfAborted()
  const { promise: aborted, reject } = Promise.withResolvers<never>()
  const onAbort = () => reject(signal.reason)
  signal.addEventListener('abort', onAbort, { once: true })
  try {
    return await Promise.race([work, aborted])
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
}

export const sleep = (ms: number, signal: AbortSignal): Promise<void> => abortable(new Promise((resolve) => setTimeout(resolve, ms)), signal)
