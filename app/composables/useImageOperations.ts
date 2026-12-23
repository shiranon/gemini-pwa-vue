import { computed, readonly, ref } from 'vue'
import { useImageUpload } from '~/composables/useImageUpload'
import { IMAGE_LIMITS } from '~/constants/constants'
import { saveImageFile, type ImageData } from '~/lib/imageBulkUpload'
import { logger } from '~/lib/logger'
import type { DatabaseOperationResult } from '~/types/database'

/** 画像管理の各操作に共通する、読み込み状態・エラー・画像の保存 */
export function useImageOperations(component: string) {
  // 操作は入れ子や並列でも呼ばれるため、件数で数える
  const pendingCount = ref(0)
  const error = ref<string | null>(null)
  const imageUpload = useImageUpload(IMAGE_LIMITS.MAX_FILE_SIZE)

  /** 例外を error に変換し、失敗時は fallback を返す */
  const run = async <T, F>(operation: () => Promise<T>, errorMessage: string, fallback: F): Promise<T | F> => {
    pendingCount.value++
    error.value = null
    try {
      return await operation()
    } catch (err) {
      error.value = err instanceof Error ? err.message : errorMessage
      logger.error(errorMessage, { component }, err)
      return fallback
    } finally {
      pendingCount.value--
    }
  }

  /** データベース操作を実行し、データを取り出す。失敗時は fallback を返す */
  const runDb = <T, F>(operation: () => Promise<DatabaseOperationResult<T>>, errorMessage: string, fallback: F): Promise<T | F> =>
    run(
      async () => {
        const result = await operation()
        if (result.success) return result.data ?? fallback
        error.value = result.error ?? errorMessage
        return fallback
      },
      errorMessage,
      fallback
    )

  const saveImage = <T>(file: File, save: (image: ImageData) => Promise<DatabaseOperationResult<T>>): Promise<T | null> =>
    run(() => saveImageFile(imageUpload, file, save), '画像のアップロードに失敗しました', null)

  return { isLoading: computed(() => pendingCount.value > 0), error: readonly(error), imageUpload, run, runDb, saveImage }
}
