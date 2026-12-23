/**
 * チャットのデータを扱う関数
 */

import { generateChatId } from '~/lib/ids'
import type { AssistantMessage, ChatMessage, ChatSession, Message } from '~/types/chat'

const NEW_CHAT_TITLE = '新規チャット'
const MAX_TITLE_LENGTH = 50

export const createSession = (systemPrompt: string): ChatSession => ({
  id: generateChatId(),
  title: NEW_CHAT_TITLE,
  systemPrompt,
  messages: [],
  persistentMemory: {},
  createdAt: Date.now(),
  updatedAt: Date.now(),
})

/** 題名が付いていないチャットには、最初のメッセージから題名を付ける */
export const getTitle = ({ title, messages }: ChatSession): string => {
  const firstMessage = messages.find(({ role }) => role === 'user')?.content.trim()
  if (title !== NEW_CHAT_TITLE || !firstMessage) return title
  return firstMessage.length > MAX_TITLE_LENGTH ? `${firstMessage.slice(0, MAX_TITLE_LENGTH)}...` : firstMessage
}

export const isAssistantMessage = (message: Message | undefined): message is AssistantMessage => message?.role === 'assistant'

/** 最後の要約と、それ以降のメッセージ */
export const getMessagesSinceSummary = (messages: Message[]): Message[] => {
  const summaryIndex = messages.findLastIndex((message) => isAssistantMessage(message) && message.isSummary)
  return messages.slice(Math.max(0, summaryIndex))
}

/** 表示と送信に使う形へ変換する */
export const toChatMessage = (message: Message): ChatMessage => {
  const base = { role: message.role, content: message.content, timestamp: message.createdAt }
  if (message.role === 'user') return { ...base, attachments: [...(message.attachments ?? [])] }
  if (message.role !== 'assistant') return base

  const { error, thoughts, translatedThoughts, functionCalls, functionResults } = message
  return { ...base, error, thoughts, translatedThoughts, functionCalls, functionResults }
}
