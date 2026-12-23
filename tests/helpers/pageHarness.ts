/**
 * 履歴ページとデータ管理ページの処理を、画面とダウンロードだけ差し替えて、本物のストアとデータベースで動かすための土台。
 *
 * `mock.module` を使うため、テストは `bun run test` (1ファイル1プロセス) で実行すること。
 */
import { mock } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import * as vue from 'vue'
import type { ChatSession } from '../../app/types/chat'
import { installFakeIndexedDb } from './fakeIndexedDb'

installFakeIndexedDb()
Object.assign(globalThis, vue)
setActivePinia(createPinia())

const useFunctionCalling = () => ({ setFunctionEnablement: () => {}, refreshManageBackgroundDeclaration: () => {} })
mock.module('~/composables/useFunctionCalling', () => ({ useFunctionCalling }))

export const visitedPages: string[] = []
mock.module('~/composables/useNavigation', () => ({ useNavigation: () => ({ navigateTo: (page: string) => visitedPages.push(page) }) }))

/** ダウンロードされたファイル。内容はJSONにした後のもの */
export const downloads: { name: string; data: unknown }[] = []
mock.module('~/lib/file', () => ({ readAsDataUrl: mock(), downloadJson: (data: unknown, name: string) => downloads.push({ name, data: JSON.parse(JSON.stringify(data)) }) }))

export const { db } = await import('../../app/lib/db/schema')
export const { useSettingsStore } = await import('../../app/stores/settings')
export const { useSettingsProfilesStore } = await import('../../app/stores/settingsProfiles')
Object.assign(globalThis, { useSettingsStore, useSettingsProfilesStore })
export const { useChatStore } = await import('../../app/stores/chat')

export const clearDatabase = async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  visitedPages.length = 0
  downloads.length = 0
}

export const createChat = (id: string, overrides: Partial<ChatSession> = {}): ChatSession => ({
  id,
  title: `チャット${id}`,
  systemPrompt: '',
  persistentMemory: {},
  createdAt: 1,
  updatedAt: 1,
  isArchived: false,
  isFavorite: false,
  messages: [{ id: `${id}-1`, role: 'user', content: `質問${id}`, createdAt: 1 }],
  ...overrides,
})

export const toJsonFile = (data: unknown, name = 'backup.json') => new File([typeof data === 'string' ? data : JSON.stringify(data)], name)

/** 確認ダイアログが開いたら、画面の操作と同じように答える。質問の文言を返す */
export const answerConfirm = async (confirmation: { isOpen: boolean; isConfirmed: boolean; options: { message: string } }, isConfirmed: boolean) => {
  await vue.nextTick()
  if (!confirmation.isOpen) throw new Error('確認ダイアログが開いていません')
  Object.assign(confirmation, { isConfirmed, isOpen: false })
  await vue.nextTick()
  return confirmation.options.message
}
