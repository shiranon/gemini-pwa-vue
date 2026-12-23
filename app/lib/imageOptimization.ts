import imageCompression from 'browser-image-compression'
import { IMAGE_LIMITS } from '~/constants/constants'

export interface ImageOptimizationOptions {
  maxWidth: number
  maxHeight: number
  enableWebP: boolean
  /** WebP品質（0-1） */
  webpQuality: number
}

const loadImage = async (file: File): Promise<HTMLImageElement> => {
  const url = URL.createObjectURL(file)
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('画像の読み込みに失敗しました'))
      image.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

const resizeToFit = async (file: File, maxWidth: number, maxHeight: number): Promise<File> => {
  const image = await loadImage(file).catch(() => null)
  if (!image || (image.width <= maxWidth && image.height <= maxHeight)) return file
  return imageCompression(file, { maxWidthOrHeight: Math.max(maxWidth, maxHeight), useWebWorker: true })
}

const isWebP = (file: File): boolean => file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp')

const convertToWebP = async (file: File, quality: number): Promise<File> => {
  const image = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')?.drawImage(image, 0, 0)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
  if (!blob) throw new Error('WebP変換に失敗しました')
  return new File([blob], file.name.replace(/\.[^/.]+$/, '.webp'), { type: 'image/webp' })
}

/**
 * 画像を縮小し、小さくなる場合は WebP に変換する。
 * Base64 で保存すると約1.33倍になるため、保存前に容量を減らす
 */
export const optimizeImage = async (file: File, options: ImageOptimizationOptions): Promise<File> => {
  if (!file.type.startsWith('image/')) throw new Error('画像ファイルではありません')

  let optimized = await resizeToFit(file, options.maxWidth, options.maxHeight)
  if (options.enableWebP && !isWebP(optimized)) {
    const webp = await convertToWebP(optimized, options.webpQuality)
    if (webp.size < optimized.size) optimized = webp
  }
  if (optimized.size > IMAGE_LIMITS.MAX_FILE_SIZE) {
    optimized = await imageCompression(optimized, { maxSizeMB: IMAGE_LIMITS.MAX_FILE_SIZE / (1024 * 1024), useWebWorker: true })
  }
  return optimized
}
