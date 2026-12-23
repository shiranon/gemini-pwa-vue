import { storeToRefs } from 'pinia'
import { toast } from 'vue-sonner'
import { useChatSenderStore, type SendHooks } from '~/stores/chatSender'
import { useSettingsStore } from '~/stores/settings'
import type { ApiError, AttachedFile } from '~/types/chat'

const ERROR_TOAST_ID = 'send-error'
const RETRY_TOAST_ID = 'send-auto-retry'

const toSeconds = (ms: number) => Math.ceil(ms / 1000)

const describeError = ({ details, retrying, nextRetryDelayMs, attempt = 1, maxRetries = 0 }: ApiError): string | undefined => {
  const lines: string[] = []
  if (typeof details === 'string' && details.trim()) lines.push(details.trim())
  if (retrying && nextRetryDelayMs) lines.push(`自動リトライ予定: ${toSeconds(nextRetryDelayMs)}秒後 (${attempt}/${maxRetries})`)
  return lines.join('\n') || undefined
}

/** メッセージを送信し、失敗や自動再送の状況を通知で知らせる */
export const useChatSending = () => {
  const sender = useChatSenderStore()
  const settingsStore = useSettingsStore()
  const { isSending } = storeToRefs(sender)

  const formatAttempt = (attempt: number) => `(${attempt}/${settingsStore.retrySettings.maxRetries})`

  const showError = (error: ApiError) =>
    toast.error(error.message, {
      id: ERROR_TOAST_ID,
      description: describeError(error),
      action: error.retirable ? { label: 'リトライ', onClick: () => void resend() } : undefined,
    })

  const hooks: SendHooks = {
    onError: (error) => {
      if (error) showError(error)
      else toast.dismiss(ERROR_TOAST_ID)
      if (!error?.retrying) toast.dismiss(RETRY_TOAST_ID)
    },
    onRetryScheduled: ({ attempt, delayMs }) => toast.info(`自動リトライを準備中 ${formatAttempt(attempt)}`, { id: RETRY_TOAST_ID, description: `${toSeconds(delayMs)}秒後にリトライします` }),
    onRetryStarted: ({ attempt }) => toast.loading(`自動リトライ ${formatAttempt(attempt - 1)}を実行中...`, { id: RETRY_TOAST_ID }),
    onNotice: (message) => toast.warning(message),
  }

  const send = async (content: string, attachments: AttachedFile[] = [], onAccepted?: () => void): Promise<boolean> => await sender.sendChatMessage({ content, attachments, ...hooks, onAccepted })

  const resend = async (): Promise<boolean> => await sender.resend(hooks)

  return { isSending, send, resend, cancel: sender.cancelSending }
}
