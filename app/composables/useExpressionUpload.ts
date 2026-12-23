import { ref } from 'vue'
import { useCharacterImages } from '~/composables/useCharacterImages'
import type { BulkUploadResult } from '~/lib/imageBulkUpload'
import type { CharacterOutfitRecord } from '~/types/database'

/** 表情画像のアップロードフォーム (1枚ずつ・複数枚まとめて) */
export function useExpressionUpload(getOutfit: () => CharacterOutfitRecord) {
  const { uploadImage, bulkUploadExpressions, isLoading: isUploading, error } = useCharacterImages()
  const getTarget = () => ({ characterId: getOutfit().characterId, outfitId: getOutfit().id })

  const expression = ref('')
  const singleFile = ref<File | null>(null)
  const bulkFiles = ref<File[]>([])
  const uploadResult = ref<BulkUploadResult | null>(null)

  const selectSingleFile = (files: File[]) => {
    singleFile.value = files[0] ?? null
    uploadResult.value = null
  }

  const selectBulkFiles = (files: File[]) => {
    bulkFiles.value = files
    uploadResult.value = null
  }

  const removeBulkFile = (removed: File) => {
    bulkFiles.value = bulkFiles.value.filter((file) => file !== removed)
  }

  /** アップロードできたら true を返す */
  const uploadSingle = async (): Promise<boolean> => {
    if (!singleFile.value || !expression.value.trim()) return false
    uploadResult.value = null
    const image = await uploadImage(getTarget(), expression.value.trim(), singleFile.value)
    singleFile.value = null
    if (!image) {
      uploadResult.value = { success: 0, failed: 1, errors: [error.value ?? 'アップロードに失敗しました'] }
      return false
    }
    uploadResult.value = { success: 1, failed: 0, errors: [] }
    expression.value = ''
    return true
  }

  /** 1枚以上アップロードできたら true を返す。すべて失敗した場合は再試行できるようにファイルを残す */
  const uploadBulk = async (): Promise<boolean> => {
    uploadResult.value = null
    const result = await bulkUploadExpressions(getTarget(), bulkFiles.value)
    uploadResult.value = result
    if (result.success === 0) return false
    bulkFiles.value = []
    return true
  }

  return { isUploading, expression, singleFile, bulkFiles, uploadResult, selectSingleFile, selectBulkFiles, removeBulkFile, uploadSingle, uploadBulk }
}
