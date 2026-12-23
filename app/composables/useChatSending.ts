import { storeToRefs } from 'pinia'
import { toast } from 'vue-sonner'
import { useChatSenderStore, type SendHooks } from '~/stores/chatSender'
import { useSettingsStore } from '~/stores/settings'
import type { ApiError, AttachedFile } from '~/types/chat'

/**
 * 表示中の通知のID。通知は少し遅れて消えるため、消した後も同じIDを使うと、
 * オフラインなどですぐに失敗した場合に、次の通知まで一緒に消えてしまう
 */
const createToastId = (name: string) => {
  let count = 0
  const current = () => `${name}-${count}`
  const dismiss = () => {
    toast.dismiss(current())
    count += 1
  }
  return { current, dismiss }
}

const errorToast = createToastId('send-error')
const retryToast = createToastId('send-auto-retry')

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
      id: errorToast.current(),
      description: describeError(error),
      action: error.retirable ? { label: 'リトライ', onClick: () => void resend() } : undefined,
    })

  const hooks: SendHooks = {
    onError: (error) => {
      if (error) showError(error)
      else errorToast.dismiss()
      if (!error?.retrying) retryToast.dismiss()
    },
    onRetryScheduled: ({ attempt, delayMs }) => toast.info(`自動リトライを準備中 ${formatAttempt(attempt)}`, { id: retryToast.current(), description: `${toSeconds(delayMs)}秒後にリトライします` }),
    onRetryStarted: ({ attempt }) => toast.loading(`自動リトライ ${formatAttempt(attempt - 1)}を実行中...`, { id: retryToast.current() }),
    onNotice: (message) => toast.warning(message),
  }

  const send = async (content: string, attachments: AttachedFile[] = [], onAccepted?: () => void): Promise<boolean> => await sender.sendChatMessage({ content, attachments, ...hooks, onAccepted })

  const resend = async (): Promise<boolean> => await sender.resend(hooks)

  return { isSending, send, resend, cancel: sender.cancelSending }
}
