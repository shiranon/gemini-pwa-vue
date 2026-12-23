/**
 * AIに送るメッセージの準備
 */

import type { ChatMessage } from '~/types/chat'
import type { ChatRequestSettings } from '~/types/chat-provider'

const ATTACHMENT_PLACEHOLDER = '[添付ファイル]'

/** トークンを節約するため、過去の添付ファイルは「あった」ことだけを伝える */
const replaceAttachments = (message: ChatMessage): ChatMessage => {
  if (!message.attachments?.length) return message
  return { ...message, content: [message.content, ...message.attachments.map(() => ATTACHMENT_PLACEHOLDER)].filter(Boolean).join('\n'), attachments: [] }
}

const buildDummyMessages = (settings: ChatRequestSettings): ChatMessage[] => {
  const messages: ChatMessage[] = []
  const timestamp = Date.now()
  if (settings.enableDummyUserPrompt && settings.dummyUserPrompt.trim()) messages.push({ role: 'user', content: settings.dummyUserPrompt, timestamp })
  if (settings.enableDummyModelPrompt && settings.dummyModelPrompt.trim()) messages.push({ role: 'assistant', content: settings.dummyModelPrompt, timestamp })
  return messages
}

/** 失敗した返事を除き、過去の添付ファイルを省き、ダミープロンプトを加える */
export const prepareMessages = (history: ChatMessage[], settings: ChatRequestSettings): ChatMessage[] => {
  const isFailedReply = history.at(-1)?.role === 'assistant' && history.at(-1)?.error === true
  const messages = isFailedReply ? history.slice(0, -1) : history
  return [...messages.slice(0, -1).map(replaceAttachments), ...messages.slice(-1), ...buildDummyMessages(settings)]
}

/** 返事の先頭に付ける文章 */
export const getReplyPrefix = (settings: ChatRequestSettings): string => {
  const isEnabled = settings.prependDummyModelToResponse && settings.enableDummyModelPrompt && settings.dummyModelPrompt.trim()
  return isEnabled ? `${settings.dummyModelPrompt}\n` : ''
}
