import Dexie from 'dexie'
import { toRecords, toSession } from '~/lib/db/chatRecords'
import { db } from '~/lib/db/schema'
import type { ChatSession } from '~/types/chat'
import type { ChatRecord, DatabaseStats } from '~/types/database'

const CHAT_TABLES = [db.chats, db.messages, db.attachedFiles]

const deleteContents = async (chatIds: string[]) => {
  await db.messages.where('chatId').anyOf(chatIds).delete()
  await db.attachedFiles.where('chatId').anyOf(chatIds).delete()
}

const clearTables = () => Promise.all(CHAT_TABLES.map((table) => table.clear()))

const writeChat = async (session: ChatSession) => {
  const { chat, messages, files } = toRecords(session)
  await db.chats.put(chat)
  await deleteContents([session.id])
  await db.messages.bulkPut(messages)
  await db.attachedFiles.bulkPut(files)
}

const readChat = async (chat: ChatRecord): Promise<ChatSession> => {
  const [messages, files] = await Promise.all([
    db.messages.where('[chatId+order]').between([chat.id, Dexie.minKey], [chat.id, Dexie.maxKey]).toArray(),
    db.attachedFiles.where('chatId').equals(chat.id).toArray(),
  ])
  return toSession(chat, messages, files)
}

export const saveChat = async (session: ChatSession): Promise<void> => {
  await db.transaction('rw', CHAT_TABLES, () => writeChat(session))
}

/** まとめて保存する。途中で失敗した場合は1件も保存しない */
export const saveChats = async (sessions: ChatSession[]): Promise<void> => {
  await db.transaction('rw', CHAT_TABLES, async () => {
    for (const session of sessions) await writeChat(session)
  })
}

/** 保存済みのチャットをすべて入れ替える。途中で失敗した場合は元のまま残る */
export const replaceAllChats = async (sessions: ChatSession[]): Promise<void> => {
  await db.transaction('rw', CHAT_TABLES, async () => {
    await clearTables()
    await saveChats(sessions)
  })
}

export const loadChat = async (chatId: string): Promise<ChatSession | null> => {
  const chat = await db.chats.get(chatId)
  return chat ? await readChat(chat) : null
}

export const hasChat = async (chatId: string): Promise<boolean> => (await db.chats.get(chatId)) !== undefined

/** 更新日時が新しい順に取得する */
export const listChats = async ({ limit, includeArchived = true }: { limit: number; includeArchived?: boolean }): Promise<ChatSession[]> => {
  const newestFirst = db.chats.orderBy('updatedAt').reverse()
  const records = await (includeArchived ? newestFirst : newestFirst.filter((chat) => !chat.isArchived)).limit(limit).toArray()
  return await Promise.all(records.map(readChat))
}

/** メッセージには触れずに、チャットの情報だけを更新する */
export const updateChats = async (chatIds: string[], changes: Partial<Pick<ChatRecord, 'title' | 'isArchived' | 'updatedAt'>>): Promise<void> => {
  await db.chats.where('id').anyOf(chatIds).modify(changes)
}

export const deleteChats = async (chatIds: string[]): Promise<void> => {
  await db.transaction('rw', CHAT_TABLES, async () => {
    await db.chats.bulkDelete(chatIds)
    await deleteContents(chatIds)
  })
}

export const clearAllChats = async (): Promise<void> => {
  await db.transaction('rw', CHAT_TABLES, clearTables)
}

/** チャットと設定を削除する。設定プロファイル・画像・通知音は残る */
export const clearAllData = async (): Promise<void> => {
  const tables = [...CHAT_TABLES, db.settings, db.appMeta]
  await db.transaction('rw', tables, () => Promise.all(tables.map((table) => table.clear())))
}

/** 保存しているチャットのおおよその大きさ (バイト) */
export const getChatDataSize = async (): Promise<number> => {
  const encoder = new TextEncoder()
  let size = 0
  for (const table of CHAT_TABLES) {
    await table.each((record) => {
      size += encoder.encode(JSON.stringify(record)).length
    })
  }
  return size
}

export const getChatStats = async (): Promise<DatabaseStats> => {
  const [totalChats, totalMessages] = await Promise.all([db.chats.count(), db.messages.count()])
  return { totalChats, totalMessages }
}
