import { countImages, type FolderStructure, type OutfitStructure } from '~/lib/imageFolder'
import { logger } from '~/lib/logger'
import type { DatabaseOperationResult } from '~/types/database'

export interface UploadedImage {
  /** Data URL */
  base64Data: string
  mimeType: string
  size: number
}

/** 画像ファイルの変換処理。失敗時は null を返し、理由を error に入れる */
export interface ImageReader {
  uploadImage: (file: File) => Promise<UploadedImage | null>
  error: { readonly value: string | null }
}

export interface ImageData {
  base64: string
  mimeType: string
  size: number
}

export interface BulkUploadResult {
  success: number
  failed: number
  errors: string[]
}

export interface CharacterUploadResult<T> extends BulkUploadResult {
  character: T | null
}

export interface OutfitTarget {
  characterId: string
  outfitId: string
}

type SaveNamedImage = (imageName: string, image: ImageData) => Promise<DatabaseOperationResult>
type CreateOutfit = (characterId: string, outfitName: string) => Promise<{ id: string } | null>
type UploadImages = (target: OutfitTarget, files: File[], onProgress?: OnProgressCallback) => Promise<BulkUploadResult>

export type OnProgressCallback = (current: number, total: number) => void

const getErrorMessage = (error: unknown, fallback: string): string => (error instanceof Error ? error.message : fallback)

/** ファイル名から拡張子を除いた名前を取得 */
export const getFileNameWithoutExtension = (filename: string): string => {
  const lastDotIndex = filename.lastIndexOf('.')
  return lastDotIndex > 0 ? filename.substring(0, lastDotIndex) : filename
}

/**
 * 画像ファイルを変換して保存する
 * @throws {Error} 変換または保存に失敗した場合。message に理由が入る
 */
export const saveImageFile = async <T>(reader: ImageReader, file: File, save: (image: ImageData) => Promise<DatabaseOperationResult<T>>): Promise<T | null> => {
  const image = await reader.uploadImage(file)
  if (!image) throw new Error(reader.error.value ?? '画像の処理に失敗しました')

  const base64 = image.base64Data.split(',')[1]
  if (!base64) throw new Error('画像データの抽出に失敗しました')

  const result = await save({ base64, mimeType: image.mimeType, size: image.size })
  if (!result.success) throw new Error(result.error ?? '画像のアップロードに失敗しました')
  return result.data ?? null
}

/** 複数の画像を、ファイル名を画像名として順に保存する関数を作る */
export const createBulkImageUploader = (reader: ImageReader, saveImage: SaveNamedImage, component: string) => {
  return async (files: File[], onProgress?: OnProgressCallback): Promise<BulkUploadResult> => {
    const errors: string[] = []
    for (const [index, file] of files.entries()) {
      const imageName = getFileNameWithoutExtension(file.name)
      try {
        await saveImageFile(reader, file, (image) => saveImage(imageName, image))
      } catch (error) {
        errors.push(`${imageName}: ${getErrorMessage(error, 'ファイル処理エラー')}`)
        logger.warn(`画像のアップロードに失敗しました: ${imageName}`, { component }, error)
      }
      onProgress?.(index + 1, files.length)
    }
    return { success: files.length - errors.length, failed: errors.length, errors }
  }
}

/** 衣装を作成し、その画像を保存する処理を衣装ごとに行う関数を作る */
export const createBulkOutfitUploader = (createOutfit: CreateOutfit, uploadImages: UploadImages, component: string) => {
  const uploadOutfit = async (characterId: string, { outfitName, images }: OutfitStructure, onProgress: (current: number) => void): Promise<BulkUploadResult> => {
    const giveUp = (error: string): BulkUploadResult => {
      onProgress(images.length)
      return { success: 0, failed: images.length, errors: [error] }
    }

    try {
      const outfit = await createOutfit(characterId, outfitName)
      if (!outfit) return giveUp(`衣装「${outfitName}」の作成に失敗しました`)
      const result = await uploadImages({ characterId, outfitId: outfit.id }, images, onProgress)
      return { ...result, errors: result.errors.map((error) => `衣装「${outfitName}」: ${error}`) }
    } catch (error) {
      logger.error(`衣装処理エラー: ${outfitName}`, { component }, error)
      return giveUp(`衣装「${outfitName}」: ${getErrorMessage(error, '衣装処理エラー')}`)
    }
  }

  return async (characterId: string, outfits: OutfitStructure[], onProgress?: OnProgressCallback): Promise<BulkUploadResult> => {
    const total: BulkUploadResult = { success: 0, failed: 0, errors: [] }
    const imageCount = countImages(outfits)
    let processed = 0

    for (const outfit of outfits) {
      const offset = processed
      const result = await uploadOutfit(characterId, outfit, (current) => onProgress?.(offset + current, imageCount))
      processed += outfit.images.length
      total.success += result.success
      total.failed += result.failed
      total.errors.push(...result.errors)
    }
    return total
  }
}

/** 複数キャラクターのフォルダを順に登録し、結果を合算する */
export const uploadCharacterFolders = async <T>(
  folders: FolderStructure[],
  uploadFolder: (folder: FolderStructure, onProgress: OnProgressCallback) => Promise<CharacterUploadResult<T>>,
  onProgress?: OnProgressCallback
) => {
  const total = { characters: new Array<T>(), totalSuccess: 0, totalFailed: 0, errors: new Array<string>() }
  const imageCount = countImages(folders.flatMap((folder) => folder.outfits))
  let processed = 0

  for (const folder of folders) {
    const offset = processed
    const result = await uploadFolder(folder, (current) => onProgress?.(offset + current, imageCount))
    processed += countImages(folder.outfits)
    if (result.character) total.characters.push(result.character)
    total.totalSuccess += result.success
    total.totalFailed += result.failed
    total.errors.push(...result.errors)
  }
  return total
}
