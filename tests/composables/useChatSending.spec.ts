import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { ref } from 'vue'
import type { SendChatMessageOptions } from '~/stores/chatSender'

type ToastOptions = { id: string }

/** 表示中の通知。本物と同じく、消えるのは少し後になる */
const visible = new Map<string, string>()
const show = (message: string, { id }: ToastOptions) => visible.set(id, message)
const toast = { error: show, info: show, loading: show, warning: mock(), dismiss: (id: string) => queueMicrotask(() => visible.delete(id)) }
mock.module('vue-sonner', () => ({ toast }))
mock.module('~/stores/settings', () => ({ useSettingsStore: () => ({ retrySettings: { maxRetries: 3 } }) }))

let deliver: (options: SendChatMessageOptions) => void = () => {}
const sendChatMessage = (options: SendChatMessageOptions) => {
  deliver(options)
  return Promise.resolve(false)
}
mock.module('~/stores/chatSender', () => ({ useChatSenderStore: () => ({ isSending: ref(false), sendChatMessage, resend: mock(), cancelSending: mock() }) }))
mock.module('pinia', () => ({ storeToRefs: (store: object) => store }))

const { useChatSending } = await import('~/composables/useChatSending')

const send = async (run: typeof deliver) => {
  deliver = run
  await useChatSending().send('質問')
  await Bun.sleep(0)
  return [...visible.values()]
}

describe('送信の通知', () => {
  beforeEach(() => visible.clear())

  it('送信直後に失敗しても、エラーの通知が残る', async () => {
    const shown = await send(({ onError }) => {
      onError?.(null)
      onError?.({ code: 'UNKNOWN', message: '接続できません', retirable: true })
    })
    expect(shown).toEqual(['接続できません'])
  })

  it('再送に成功したら、エラーと自動再送の通知を消す', async () => {
    const shown = await send(({ onError, onRetryScheduled, onRetryStarted }) => {
      onError?.(null)
      onError?.({ code: 'HTTP_503', message: '混雑', retirable: true, retrying: true })
      onRetryScheduled?.({ attempt: 1, delayMs: 1000 })
      onRetryStarted?.({ attempt: 2 })
      onError?.(null)
    })
    expect(shown).toEqual([])
  })
})
