/**
 * 画像管理のcomposableを、データベース・設定・ファイル読み込みだけ差し替えて動かすためのテスト用の土台。
 *
 * `mock.module` を使うため、テストは `bun run test` (1ファイル1プロセス) で実行すること。
 */
import { mock } from 'bun:test'
import type { BackgroundCategoryRecord, BackgroundImageRecord, CharacterImageRecord, CharacterOutfitRecord, CharacterRecord, DatabaseOperationResult } from '~/types/database'

// 重複禁止と連鎖削除だけを再現した、メモリ上のデータベース
interface Tables {
  characters: CharacterRecord[]
  outfits: CharacterOutfitRecord[]
  images: CharacterImageRecord[]
  categories: BackgroundCategoryRecord[]
  backgrounds: BackgroundImageRecord[]
}
export const tables: Tables = { characters: [], outfits: [], images: [], categories: [], backgrounds: [] }
let nextId = 0
const timestamps = { createdAt: 1, updatedAt: 1 }
const newId = () => `id-${++nextId}`
const succeed = <T>(data: T): DatabaseOperationResult<T> => ({ success: true, data })
const fail = (error?: string) => ({ success: false, error })
/** キャラクター一覧の取得を失敗させるときに差し替える */
export const crash = mock(() => {})

const insert = <T extends { id: string }>(table: T[], record: T, isDuplicate: (other: T) => boolean) => {
  if (table.some(isDuplicate)) return fail('既に存在します')
  table.push(record)
  return succeed(record)
}
const update = <T extends { id: string }>(table: T[], id: string, updates: Partial<T>) => {
  const record = table.find((r) => r.id === id)
  return record ? succeed(Object.assign(record, updates)) : fail('見つかりません')
}

mock.module('~/lib/database', () => ({
  dbCreateCharacter: async (name: string, description?: string) => insert(tables.characters, { id: newId(), name, description, ...timestamps }, (c) => c.name === name),
  dbGetAllCharacters: async () => {
    crash()
    return succeed([...tables.characters])
  },
  dbUpdateCharacter: async (id: string, updates: Partial<CharacterRecord>) => update(tables.characters, id, updates),
  dbDeleteCharacter: async (id: string) => {
    if (id === 'broken') return fail()
    tables.characters = tables.characters.filter((c) => c.id !== id)
    tables.outfits = tables.outfits.filter((o) => o.characterId !== id)
    tables.images = tables.images.filter((i) => i.characterId !== id)
    return succeed(true)
  },
  dbCreateCharacterOutfit: async (characterId: string, name: string, description?: string) =>
    insert(tables.outfits, { id: newId(), characterId, name, description, ...timestamps }, (o) => o.characterId === characterId && o.name === name),
  dbGetCharacterOutfits: async (characterId: string) => succeed(tables.outfits.filter((o) => o.characterId === characterId)),
  dbUpdateCharacterOutfit: async (id: string, updates: Partial<CharacterOutfitRecord>) => update(tables.outfits, id, updates),
  dbDeleteCharacterOutfit: async (id: string) => {
    tables.outfits = tables.outfits.filter((o) => o.id !== id)
    return succeed(true)
  },
  dbUploadCharacterImage: async (characterId: string, outfitId: string, expression: string, base64Data: string, mimeType: string, size: number) =>
    insert(tables.images, { id: newId(), characterId, outfitId, expression, base64Data, mimeType, size, ...timestamps }, (i) => i.outfitId === outfitId && i.expression === expression),
  dbGetOutfitImages: async (_characterId: string, outfitId: string) => succeed(tables.images.filter((i) => i.outfitId === outfitId)),
  dbGetCharacterAllImages: async (characterId: string) => succeed(tables.images.filter((i) => i.characterId === characterId)),
  dbGetCharacterFirstImage: async (characterId: string) => succeed(tables.images.find((i) => i.characterId === characterId) ?? null),
  dbGetCharacterImageByNames: async (characterName: string, outfitName: string, expression: string) => {
    const character = tables.characters.find((c) => c.name === characterName)
    if (!character) return fail('キャラクターが見つかりません')
    const outfit = tables.outfits.find((o) => o.characterId === character.id && o.name === outfitName)
    return succeed(tables.images.find((i) => i.outfitId === outfit?.id && i.expression === expression) ?? null)
  },
  dbDeleteCharacterImage: async (id: string) => {
    if (!tables.images.some((i) => i.id === id)) return fail('見つかりません')
    tables.images = tables.images.filter((i) => i.id !== id)
    return succeed(true)
  },
  dbCreateBackgroundCategory: async (name: string, description?: string) => insert(tables.categories, { id: newId(), name, description, ...timestamps }, (c) => c.name === name),
  dbGetAllBackgroundCategories: async () => succeed([...tables.categories]),
  dbUpdateBackgroundCategory: async (id: string, updates: Partial<BackgroundCategoryRecord>) => update(tables.categories, id, updates),
  dbDeleteBackgroundCategory: async (id: string) => {
    tables.categories = tables.categories.filter((c) => c.id !== id)
    tables.backgrounds = tables.backgrounds.filter((b) => b.categoryId !== id)
    return succeed(true)
  },
  dbUploadBackgroundImage: async (categoryId: string, name: string, base64Data: string, mimeType: string, size: number) =>
    insert(tables.backgrounds, { id: newId(), categoryId, name, base64Data, mimeType, size, ...timestamps }, (b) => b.categoryId === categoryId && b.name === name),
  dbGetCategoryImages: async (categoryId: string) => succeed(tables.backgrounds.filter((b) => b.categoryId === categoryId)),
  dbDeleteBackgroundImage: async (id: string) => {
    if (!tables.backgrounds.some((b) => b.id === id)) return fail('見つかりません')
    tables.backgrounds = tables.backgrounds.filter((b) => b.id !== id)
    return succeed(true)
  },
}))

mock.module('~/stores/settings', () => ({
  useSettingsStore: () => ({ settings: { enableImageOptimization: false, maxImageWidth: 1920, maxImageHeight: 1080, compressionQuality: 0.8, enableWebPConversion: false, webpQuality: 0.8 } }),
}))

/** Bun にはない FileReader を、アプリが使う範囲だけ再現する */
class FakeFileReader {
  result: string | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  readAsDataURL(file: File) {
    void file.arrayBuffer().then((buffer) => {
      this.result = `data:${file.type};base64,${Buffer.from(buffer).toString('base64')}`
      this.onload?.()
    })
  }
}
Object.assign(globalThis, { FileReader: FakeFileReader })

export const resetDatabase = () => {
  Object.assign(tables, { characters: [], outfits: [], images: [], categories: [], backgrounds: [] })
  crash.mockReset()
}

export const png = (name: string) => new File([name], name, { type: 'image/png' })

/** 作成できたことを確かめて返す */
export const created = <T>(record: T | null | undefined): T => {
  if (!record) throw new Error('作成に失敗しました')
  return record
}
