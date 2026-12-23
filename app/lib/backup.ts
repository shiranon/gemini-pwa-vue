/** 全データのバックアップと復元 */

import { z } from 'zod'
import { hasChat, replaceAllChats, saveChat } from '~/lib/db/chats'
import { storedObject } from '~/lib/db/storedJson'
import { getErrorMessage } from '~/lib/errorMessage'
import { chatSessionSchema } from '~/lib/importedChat'
import type { ChatSession } from '~/types/chat'
import type { DatabaseStats } from '~/types/database'
import type { AppSettings } from '~/types/settings'

export interface ImportOptions {
  importChats: boolean
  importSettings: boolean
  replaceExisting: boolean
}

export interface ImportResult {
  success: boolean
  imported: {
    chats: number
    settings: boolean
  }
  errors: string[]
  warnings: string[]
}

export interface Backup {
  chats: ChatSession[]
  settings?: Partial<AppSettings>
  warnings: string[]
}

const isApiKey = (key: string) => /apiKey$/i.test(key)

export const buildBackup = (chats: ChatSession[], settings: AppSettings, stats: DatabaseStats) => ({
  version: '1.0.1',
  exportedAt: Date.now(),
  application: 'Gemini Pwa Assistant',
  data: {
    chats,
    settings: Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, isApiKey(key) ? '' : value])),
    stats,
  },
})

const backupSchema = z
  .object({
    version: z.unknown().optional(),
    exportedAt: z.unknown().optional(),
    data: z.object({
      chats: z.array(z.unknown()).nullish(),
      settings: storedObject<Partial<AppSettings>>().optional().catch(undefined),
    }),
  })
  .refine(({ exportedAt }) => Boolean(exportedAt))

/** 今のAPIキーを消さないよう、項目ごと取り除く */
const removeApiKeys = (settings: Partial<AppSettings>, warnings: string[]): Partial<AppSettings> => {
  const entries = Object.entries(settings)
  if (entries.some(([key, value]) => isApiKey(key) && value)) warnings.push('セキュリティのためAPIキーはインポートされませんでした')
  return Object.fromEntries(entries.filter(([key]) => !isApiKey(key)))
}

const titleSchema = z.object({ title: z.string().min(1) })

const parseChats = (chats: unknown[], warnings: string[]): ChatSession[] =>
  chats.flatMap((data) => {
    const chat = chatSessionSchema.safeParse(data)
    if (chat.success) return [chat.data]
    warnings.push(`無効なチャットデータをスキップしました: ${titleSchema.safeParse(data).data?.title ?? '不明'}`)
    return []
  })

const parseBackup = (data: unknown): Backup => {
  const backup = backupSchema.safeParse(data)
  if (!backup.success) throw new Error('無効なバックアップファイルです')
  const { version, data: contents } = backup.data
  const warnings = version ? [] : ['バックアップデータのバージョン情報がありません']
  return {
    settings: contents.settings && removeApiKeys(contents.settings, warnings),
    chats: parseChats(contents.chats ?? [], warnings),
    warnings,
  }
}

export const readBackupFile = async (file: File): Promise<Backup> => {
  const text = await file.text()
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new Error(`バックアップファイルの読み込みに失敗しました: ${getErrorMessage(error)}`, { cause: error })
  }
  return parseBackup(data)
}

const addNewChats = async (chats: ChatSession[], result: ImportResult) => {
  for (const chat of chats) {
    if (await hasChat(chat.id)) {
      result.warnings.push(`チャット「${chat.title}」は既に存在するためスキップしました`)
      continue
    }
    try {
      await saveChat(chat)
      result.imported.chats++
    } catch (error) {
      result.success = false
      result.errors.push(`チャット「${chat.title}」の保存に失敗しました: ${getErrorMessage(error)}`)
    }
  }
}

const replaceChats = async (chats: ChatSession[], result: ImportResult) => {
  // 取り込めるチャットがないファイルで、今あるチャットを消さない
  if (chats.length === 0) return
  await replaceAllChats(chats)
  result.warnings.push('既存のチャットデータを削除しました')
  result.imported.chats = chats.length
}

export const importBackupChats = async (chats: ChatSession[], replaceExisting: boolean, result: ImportResult): Promise<void> => {
  try {
    await (replaceExisting ? replaceChats : addNewChats)(chats, result)
  } catch (error) {
    result.success = false
    result.errors.push(`チャットデータのインポートに失敗しました: ${getErrorMessage(error)}`)
  }
}
