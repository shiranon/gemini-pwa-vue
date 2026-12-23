import { z } from 'zod'
import { storedNamedObject, storedObject } from '~/lib/db/storedJson'
import type { ChatSession, Citation, Message, PersistentMemory } from '~/types/chat'
import type { FunctionCall, FunctionCallResult } from '~/types/function-calling'

/**
 * インポートするファイルの検証。
 * 旧バージョンのファイルも読み込めるよう、足りない項目は補い、補えないもの (送信者や添付の中身) だけを必須にする
 */
const idSchema = z
  .string()
  .min(1)
  .catch(() => crypto.randomUUID())
const timeSchema = z.number().catch(() => Date.now())
const optionalText = z.string().optional().catch(undefined)
const optionalFlag = z.boolean().optional().catch(undefined)

const attachmentSchema = z.object({
  id: idSchema,
  name: z.string().catch(''),
  type: z.string().catch(''),
  size: z.number().catch(0),
  data: z.string(),
  createdAt: timeSchema,
})

const baseMessage = {
  id: idSchema,
  content: z.string().catch(''),
  createdAt: timeSchema,
  updatedAt: z.number().optional().catch(undefined),
}

export const messageSchema: z.ZodType<Message> = z.discriminatedUnion('role', [
  z.object({
    ...baseMessage,
    role: z.literal('user'),
    attachments: z
      .array(attachmentSchema)
      .nullish()
      .transform((files) => files ?? undefined),
  }),
  z.object({ ...baseMessage, role: z.literal('system') }),
  z.object({
    ...baseMessage,
    role: z.literal('assistant'),
    thoughts: optionalText,
    translatedThoughts: optionalText,
    functionCalls: z.array(storedNamedObject<FunctionCall>()).optional().catch(undefined),
    functionResults: z.array(storedNamedObject<FunctionCallResult>()).optional().catch(undefined),
    citations: z.array(storedObject<Citation>()).optional().catch(undefined),
    originalContent: optionalText,
    isProofread: optionalFlag,
    isSummary: optionalFlag,
  }),
])

/** 完全バックアップに含まれるチャット */
export const chatSessionSchema: z.ZodType<ChatSession> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  systemPrompt: z.string().catch(''),
  messages: z.array(messageSchema),
  persistentMemory: storedObject<PersistentMemory>().catch({}),
  createdAt: timeSchema,
  updatedAt: timeSchema,
  isArchived: optionalFlag,
  isFavorite: optionalFlag,
})
