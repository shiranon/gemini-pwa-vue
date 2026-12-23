/**
 * 設定と画像のデータベース操作。
 * 失敗しても例外を投げず、`success` と利用者向けの `error` で結果を返す
 */

import { addBackgroundImage, createCategory, deleteCategory, getBackgroundByNames, updateCategory } from '~/lib/db/backgrounds'
import {
  addCharacterImage,
  createCharacter,
  createOutfit,
  deleteCharacter,
  deleteOutfit,
  getFirstImage,
  getImageByNames,
  getImageStats,
  getOutfitImages,
  updateCharacter,
  updateOutfit,
} from '~/lib/db/characters'
import { db } from '~/lib/db/schema'
import * as settingsTable from '~/lib/db/settings'
import { logger } from '~/lib/logger'
import type { DatabaseOperationResult } from '~/types/database'

export { db }

/** 失敗を結果に変換する関数を作る */
const withResult =
  <Args extends unknown[], T>(errorMessage: string, run: (...args: Args) => Promise<T>) =>
  async (...args: Args): Promise<DatabaseOperationResult<T>> => {
    try {
      return { success: true, data: await run(...args) }
    } catch (error) {
      logger.error(errorMessage, { component: 'database' }, error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

// 設定
export const saveSettings = withResult('設定の保存に失敗しました:', settingsTable.saveSettings)
export const loadSettings = withResult('設定の読み込みに失敗しました:', settingsTable.loadSettings)
export const saveSettingsProfiles = withResult('プロファイルの保存に失敗しました:', settingsTable.saveSettingsProfiles)
export const loadSettingsProfiles = withResult('プロファイルの読み込みに失敗しました:', settingsTable.loadSettingsProfiles)

// キャラクター
export const dbCreateCharacter = withResult('キャラクターの作成に失敗しました:', createCharacter)
export const dbGetAllCharacters = withResult('キャラクター一覧の取得に失敗しました:', () => db.characters.orderBy('createdAt').reverse().toArray())
export const dbUpdateCharacter = withResult('キャラクターの更新に失敗しました:', updateCharacter)
export const dbDeleteCharacter = withResult('キャラクターの削除に失敗しました:', deleteCharacter)

// 衣装
export const dbCreateCharacterOutfit = withResult('衣装の作成に失敗しました:', createOutfit)
export const dbGetCharacterOutfits = withResult('衣装一覧の取得に失敗しました:', (characterId: string) => db.characterOutfits.where('characterId').equals(characterId).reverse().sortBy('createdAt'))
export const dbGetAllOutfits = withResult('全衣装の一括取得に失敗しました:', () => db.characterOutfits.orderBy('createdAt').reverse().toArray())
export const dbUpdateCharacterOutfit = withResult('衣装の更新に失敗しました:', updateOutfit)
export const dbDeleteCharacterOutfit = withResult('衣装の削除に失敗しました:', deleteOutfit)

// キャラクター画像
export const dbUploadCharacterImage = withResult(
  '画像のアップロードに失敗しました:',
  (...[characterId, outfitId, expression, base64Data, mimeType, size]: [characterId: string, outfitId: string, expression: string, base64Data: string, mimeType: string, size: number]) =>
    addCharacterImage({ characterId, outfitId, expression, base64Data, mimeType, size })
)
export const dbGetOutfitImages = withResult('画像一覧の取得に失敗しました:', getOutfitImages)
export const dbGetCharacterImageByNames = withResult('キャラクター画像の取得に失敗しました:', getImageByNames)
export const dbGetCharacterAllImages = withResult('キャラクターの全画像取得に失敗しました:', (characterId: string) =>
  db.characterImages.where('characterId').equals(characterId).reverse().sortBy('createdAt')
)
export const dbGetCharacterFirstImage = withResult('キャラクターの最初の画像取得に失敗しました:', getFirstImage)
export const dbGetAllCharacterImages = withResult('全キャラクター画像の取得に失敗しました:', () => db.characterImages.orderBy('createdAt').reverse().toArray())
export const dbGetCharacterImageStats = withResult('キャラクター画像統計の取得に失敗しました:', getImageStats)
export const dbDeleteCharacterImage = withResult('画像の削除に失敗しました:', async (id: string) => {
  await db.characterImages.delete(id)
  return true
})

// 背景カテゴリー
export const dbCreateBackgroundCategory = withResult('背景カテゴリーの作成に失敗しました:', createCategory)
export const dbGetAllBackgroundCategories = withResult('背景カテゴリー一覧の取得に失敗しました:', () => db.backgroundCategories.orderBy('createdAt').reverse().toArray())
export const dbUpdateBackgroundCategory = withResult('背景カテゴリーの更新に失敗しました:', updateCategory)
export const dbDeleteBackgroundCategory = withResult('背景カテゴリーの削除に失敗しました:', deleteCategory)

// 背景画像
export const dbUploadBackgroundImage = withResult(
  '背景画像のアップロードに失敗しました:',
  (...[categoryId, name, base64Data, mimeType, size]: [categoryId: string, name: string, base64Data: string, mimeType: string, size: number]) =>
    addBackgroundImage({ categoryId, name, base64Data, mimeType, size })
)
export const dbGetCategoryImages = withResult('カテゴリー画像一覧の取得に失敗しました:', (categoryId: string) =>
  db.backgroundImages.where('categoryId').equals(categoryId).reverse().sortBy('createdAt')
)
export const dbGetAllBackgroundImages = withResult('全背景画像の取得に失敗しました:', () => db.backgroundImages.orderBy('createdAt').reverse().toArray())
export const dbGetBackgroundImageByNames = withResult('背景画像の取得に失敗しました:', getBackgroundByNames)
export const dbDeleteBackgroundImage = withResult('背景画像の削除に失敗しました:', async (id: string) => {
  await db.backgroundImages.delete(id)
  return true
})
