import { useImageOperations } from '~/composables/useImageOperations'
import {
  dbCreateBackgroundCategory,
  dbDeleteBackgroundCategory,
  dbDeleteBackgroundImage,
  dbGetAllBackgroundCategories,
  dbGetCategoryImages,
  dbUpdateBackgroundCategory,
  dbUploadBackgroundImage,
} from '~/lib/database'
import { createBulkImageUploader, type BulkUploadResult } from '~/lib/imageBulkUpload'
import type { BackgroundCategoryRecord } from '~/types/database'

const COMPONENT = 'useBackgroundImages'

/**
 * 背景画像管理Composable。
 * 各操作は失敗しても例外を投げず、理由を error に入れて null / false / 空配列を返す
 */
export function useBackgroundImages() {
  const { isLoading, error, imageUpload, run, runDb, saveImage } = useImageOperations(COMPONENT)

  const createCategory = (name: string, description?: string) => runDb(() => dbCreateBackgroundCategory(name, description), 'カテゴリーの作成に失敗しました', null)
  const getCategories = () => runDb(dbGetAllBackgroundCategories, 'カテゴリー一覧の取得に失敗しました', [])
  const updateCategory = (id: string, updates: Partial<Pick<BackgroundCategoryRecord, 'name' | 'description'>>) =>
    runDb(() => dbUpdateBackgroundCategory(id, updates), 'カテゴリーの更新に失敗しました', null)
  const deleteCategory = (id: string) => runDb(() => dbDeleteBackgroundCategory(id), 'カテゴリーの削除に失敗しました', false)

  const uploadImage = (categoryId: string, name: string, file: File) => saveImage(file, ({ base64, mimeType, size }) => dbUploadBackgroundImage(categoryId, name, base64, mimeType, size))
  const deleteImage = (imageId: string) => runDb(() => dbDeleteBackgroundImage(imageId), '画像の削除に失敗しました', false)
  const getCategoryImages = (categoryId: string) => runDb(() => dbGetCategoryImages(categoryId), 'カテゴリー画像の取得に失敗しました', [])

  /** 複数の画像を、ファイル名を画像名として保存する */
  const bulkUploadImages = (categoryId: string, files: File[]): Promise<BulkUploadResult> => {
    const upload = createBulkImageUploader(imageUpload, (name, { base64, mimeType, size }) => dbUploadBackgroundImage(categoryId, name, base64, mimeType, size), COMPONENT)
    const errorMessage = '一括アップロードに失敗しました'
    return run(() => upload(files), errorMessage, { success: 0, failed: files.length, errors: [errorMessage] })
  }

  return {
    isLoading,
    error,
    createCategory,
    getCategories,
    updateCategory,
    deleteCategory,
    uploadImage,
    deleteImage,
    getCategoryImages,
    bulkUploadImages,
  }
}
