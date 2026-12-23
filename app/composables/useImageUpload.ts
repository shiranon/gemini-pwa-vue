import { readonly, ref } from 'vue'
import { readAsDataUrl } from '~/lib/file'
import type { UploadedImage } from '~/lib/imageBulkUpload'
import { optimizeImage } from '~/lib/imageOptimization'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'

const DEFAULT_MAX_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif']
const ALLOWED_EXTENSIONS = ['jpeg', 'jpg', 'png', 'gif', 'webp', 'avif']

const assertUploadable = (file: File, maxSize: number) => {
  if (file.size > maxSize) {
    throw new Error(`ファイルサイズが${Math.round(maxSize / 1024 / 1024)}MBを超えています`)
  }
  const extension = file.name.toLowerCase().split('.').pop() ?? ''
  if (!ALLOWED_TYPES.includes(file.type) && !ALLOWED_EXTENSIONS.includes(extension)) {
    throw new Error(`サポートされていないファイル形式です (MIME: ${file.type}, 拡張子: ${extension})`)
  }
}

/** 画像ファイルを、設定に従って最適化した Data URL に変換する */
export function useImageUpload(maxSize = DEFAULT_MAX_SIZE) {
  const settingsStore = useSettingsStore()
  const error = ref<string | null>(null)

  const optimizeBySettings = async (file: File): Promise<File> => {
    const { settings } = settingsStore
    if (!settings.enableImageOptimization) return file
    try {
      return await optimizeImage(file, {
        maxWidth: settings.maxImageWidth,
        maxHeight: settings.maxImageHeight,
        compressionQuality: settings.compressionQuality,
        enableWebP: settings.enableWebPConversion,
        webpQuality: settings.webpQuality,
      })
    } catch (err) {
      logger.error('画像最適化エラー:', { component: 'useImageUpload' }, err)
      throw new Error('画像の最適化に失敗しました', { cause: err })
    }
  }

  /** 失敗した場合は null を返し、理由を error に入れる */
  const uploadImage = async (file: File): Promise<UploadedImage | null> => {
    error.value = null
    try {
      const image = await optimizeBySettings(file)
      assertUploadable(image, maxSize)
      return { base64Data: await readAsDataUrl(image), mimeType: image.type, size: image.size }
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'アップロードに失敗しました'
      return null
    }
  }

  const uploadFromInput = async (input: HTMLInputElement): Promise<string | null> => {
    const file = input.files?.[0]
    if (!file) return null
    const result = await uploadImage(file)
    // 同じファイルを選び直せるように、失敗したら入力欄を空にする
    if (!result) input.value = ''
    return result?.base64Data ?? null
  }

  const handleFileInput = async (event: Event): Promise<string | null> => (event.target instanceof HTMLInputElement ? uploadFromInput(event.target) : null)

  const selectFile = (): Promise<string | null> =>
    new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = ALLOWED_TYPES.join(',')
      input.onchange = () => resolve(uploadFromInput(input))
      input.oncancel = () => resolve(null)
      input.click()
    })

  return { error: readonly(error), uploadImage, handleFileInput, selectFile, maxSize }
}

export const useAvatarImageUpload = () => useImageUpload()
export const useBackgroundImageUpload = () => useImageUpload()
export const useProfileImageUpload = () => useImageUpload()
