import { z } from 'zod'
import { storedObject } from '~/lib/db/storedJson'
import { messageSchema } from '~/lib/importedChat'
import type { ChatSession, Message, PersistentMemory } from '~/types/chat'

export type HistorySortOrder = 'updatedAt' | 'createdAt' | 'title'

interface HistoryFilter {
  searchQuery: string
  /** null ならアーカイブ済みかどうかを問わない */
  showArchived: boolean | null
  sortOrder: HistorySortOrder
}

const includesText = (chat: ChatSession, query: string) => [chat.title, ...chat.messages.map(({ content }) => content)].some((text) => text.toLowerCase().includes(query))

const compareChats = (a: ChatSession, b: ChatSession, sortOrder: HistorySortOrder) => (sortOrder === 'title' ? a.title.localeCompare(b.title, 'ja') : b[sortOrder] - a[sortOrder])

export const filterChats = (chats: ChatSession[], { searchQuery, showArchived, sortOrder }: HistoryFilter): ChatSession[] => {
  const query = searchQuery.trim() ? searchQuery.toLowerCase() : ''
  return chats
    .filter((chat) => showArchived === null || (chat.isArchived ?? false) === showArchived)
    .filter((chat) => !query || includesText(chat, query))
    .sort((a, b) => compareChats(a, b, sortOrder))
}

export const buildChatExportData = (chat: ChatSession) => ({
  title: chat.title,
  messages: chat.messages,
  createdAt: chat.createdAt,
  updatedAt: chat.updatedAt,
  isArchived: chat.isArchived ?? false,
  systemPrompt: chat.systemPrompt,
  persistentMemory: chat.persistentMemory,
})

export const buildChatsExportData = (chats: ChatSession[]) => ({
  exportedAt: Date.now(),
  totalChats: chats.length,
  chats: chats.map(buildChatExportData),
})

const exportedChatSchema = z.object({
  title: z.string(),
  messages: z.array(messageSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
  isArchived: z.boolean().catch(false),
  systemPrompt: z.string().catch(''),
  persistentMemory: storedObject<PersistentMemory>().catch(() => ({ characters: [], flags: [], gameDate: '', scenes: [], relationships: [] })),
})

const exportFileSchema = z.union([exportedChatSchema.transform((chat) => [chat]), z.object({ chats: z.array(exportedChatSchema) }).transform(({ chats }) => chats)])

/** 元のチャットが残っていても上書きしないよう、メッセージと添付ファイルのIDを付け直す */
const renewMessageIds = (message: Message): Message => ({
  ...message,
  id: crypto.randomUUID(),
  ...(message.role === 'user' && message.attachments && { attachments: message.attachments.map((file) => ({ ...file, id: crypto.randomUUID() })) }),
})

/** 履歴ページからエクスポートしたファイルの内容を、新しいチャットに変換する */
export const parseImportData = (data: unknown): ChatSession[] => {
  const file = exportFileSchema.safeParse(data)
  if (!file.success) throw new Error('認識できないファイル形式です')
  return file.data.map((chat) => ({ ...chat, id: crypto.randomUUID(), messages: chat.messages.map(renewMessageIds) }))
}
