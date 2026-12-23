import { z } from 'zod'
import { parseStoredJson, storedNamedObject, storedObject } from '~/lib/db/storedJson'
import type { AssistantMessage, AttachedFile, ChatSession, Citation, Message, PersistentMemory } from '~/types/chat'
import type { AttachedFileRecord, ChatRecord, MessageRecord } from '~/types/database'
import type { FunctionCall, FunctionCallResult } from '~/types/function-calling'

const memorySchema = storedObject<PersistentMemory>()
const functionCallsSchema = z.array(storedNamedObject<FunctionCall>())
const functionResultsSchema = z.array(storedNamedObject<FunctionCallResult>())
const citationsSchema = z.array(storedObject<Citation>())

/** JSONにできない値が1つあっても、チャット全体の保存を失敗させない */
const toJson = (value: object | undefined): string | undefined => {
  try {
    return value && JSON.stringify(value)
  } catch {
    return undefined
  }
}

const toAssistantFields = (message: AssistantMessage) => ({
  thoughts: message.thoughts,
  translatedThoughts: message.translatedThoughts,
  functionCalls: toJson(message.functionCalls),
  functionResults: toJson(message.functionResults),
  citations: toJson(message.citations),
  originalContent: message.originalContent,
  isProofread: message.isProofread ?? false,
  isSummary: message.isSummary ?? false,
})

const toMessageRecord = (message: Message, chatId: string, order: number): MessageRecord => ({
  id: message.id,
  chatId,
  role: message.role,
  content: message.content,
  createdAt: message.createdAt,
  updatedAt: message.updatedAt,
  order,
  isProofread: false,
  isSummary: false,
  ...(message.role === 'assistant' && toAssistantFields(message)),
})

/** previewUrl はこのページでしか使えないURLなので保存しない */
const toFileRecord = ({ previewUrl: _previewUrl, ...file }: AttachedFile, messageId: string, chatId: string): AttachedFileRecord => ({ ...file, messageId, chatId })

/** チャットを、テーブルごとのレコードに分ける */
export const toRecords = (session: ChatSession): { chat: ChatRecord; messages: MessageRecord[]; files: AttachedFileRecord[] } => ({
  chat: {
    id: session.id,
    title: session.title,
    systemPrompt: session.systemPrompt,
    persistentMemory: JSON.stringify(session.persistentMemory),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    isArchived: session.isArchived ?? false,
    isFavorite: session.isFavorite ?? false,
    messageCount: session.messages.length,
  },
  messages: session.messages.map((message, order) => toMessageRecord(message, session.id, order)),
  files: session.messages.flatMap((message) => (message.role === 'user' ? (message.attachments ?? []).map((file) => toFileRecord(file, message.id, session.id)) : [])),
})

const toMessage = (record: MessageRecord, files: AttachedFileRecord[]): Message => {
  const { id, role, content, createdAt, updatedAt } = record
  const base = { id, content, createdAt, updatedAt }
  if (role === 'user') return { ...base, role, ...(files.length > 0 && { attachments: files }) }
  if (role === 'system') return { ...base, role }
  return {
    ...base,
    role,
    thoughts: record.thoughts,
    translatedThoughts: record.translatedThoughts,
    functionCalls: parseStoredJson(record.functionCalls, functionCallsSchema),
    functionResults: parseStoredJson(record.functionResults, functionResultsSchema),
    citations: parseStoredJson(record.citations, citationsSchema),
    originalContent: record.originalContent,
    isProofread: record.isProofread,
    isSummary: record.isSummary,
  }
}

/** テーブルごとのレコードから、チャットを組み立てる */
export const toSession = (chat: ChatRecord, messages: MessageRecord[], files: AttachedFileRecord[]): ChatSession => ({
  id: chat.id,
  title: chat.title,
  systemPrompt: chat.systemPrompt,
  persistentMemory: parseStoredJson(chat.persistentMemory, memorySchema) ?? {},
  createdAt: chat.createdAt,
  updatedAt: chat.updatedAt,
  isArchived: chat.isArchived,
  isFavorite: chat.isFavorite,
  messages: messages.map((message) =>
    toMessage(
      message,
      files.filter(({ messageId }) => messageId === message.id)
    )
  ),
})
