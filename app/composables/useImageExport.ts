import { readonly, ref } from 'vue'
import { dbGetAllCharacterImages, dbGetAllCharacters, dbGetAllOutfits, dbGetCharacterImageStats } from '~/lib/database'
import { downloadBlob } from '~/lib/file'
import { createImageZip, type ImageExportOptions } from '~/lib/imageExport'
import { logger } from '~/lib/logger'
import type { DatabaseOperationResult } from '~/types/database'

const requireData = <T>(result: DatabaseOperationResult<T>, errorMessage: string): T => {
  if (!result.success || !result.data) throw new Error(result.error ?? errorMessage)
  return result.data
}

/**
 * 画像エクスポート用Composable
 */
export function useImageExport() {
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const progress = ref(0)

  const run = async <T>(operation: () => Promise<T>, errorMessage: string): Promise<T | null> => {
    isLoading.value = true
    error.value = null
    try {
      return await operation()
    } catch (err) {
      error.value = err instanceof Error ? err.message : errorMessage
      logger.error(errorMessage, { component: 'useImageExport' }, err)
      return null
    } finally {
      isLoading.value = false
      progress.value = 0
    }
  }

  const getImageStats = () => {
    const errorMessage = '統計情報の取得に失敗しました'
    return run(async () => requireData(await dbGetCharacterImageStats(), errorMessage), errorMessage)
  }

  /** 選択したキャラクターの画像をZIPファイルでダウンロードする */
  const exportImages = (characterIds: string[], options: ImageExportOptions) =>
    run(async () => {
      const [images, characters, outfits] = await Promise.all([dbGetAllCharacterImages(), dbGetAllCharacters(), dbGetAllOutfits()])
      const data = {
        images: requireData(images, '画像データの取得に失敗しました').filter((image) => characterIds.includes(image.characterId)),
        characters: requireData(characters, 'キャラクターデータの取得に失敗しました'),
        outfits: requireData(outfits, '衣装データの取得に失敗しました'),
      }
      if (data.images.length === 0) return

      const zip = await createImageZip(data, options, (percent) => {
        progress.value = percent
      })
      downloadBlob(zip, `character-images-${new Date().toISOString().slice(0, 10)}.zip`)
    }, 'ZIPファイルの生成に失敗しました')

  return {
    isLoading: readonly(isLoading),
    error: readonly(error),
    progress: readonly(progress),
    getImageStats,
    exportImages,
  }
}
