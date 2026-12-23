import { z } from 'zod'
import { dbGetBackgroundImageByNames } from '~/lib/database'
import { toDataUrl } from '~/lib/imageDataUrl'
import { logger } from '~/lib/logger'
import type { ChatMessage } from '~/types/chat'

/**
 * Base64データの最大サイズ（約10MB）
 * Base64は元のデータサイズの約1.33倍になるため、10MB * 1.33 = 13,107,200バイト
 */
const MAX_BASE64_SIZE_BYTES = 13_107_200

const backgroundSelectionSchema = z.object({ categoryName: z.string(), imageName: z.string() })
const manageBackgroundResultSchema = z.object({ data: z.object({ selectionResult: backgroundSelectionSchema }) })

export type BackgroundSelectionResult = z.infer<typeof backgroundSelectionSchema>

/** メッセージに含まれる manageBackground 関数の結果から、選択された背景画像を取り出す */
export function extractBackgroundSelectionFromMessage(message: ChatMessage): BackgroundSelectionResult | null {
  if (message.role !== 'assistant') return null

  for (const { name, result } of message.functionResults ?? []) {
    if (name !== 'manageBackground') continue
    const parsed = manageBackgroundResultSchema.safeParse(result)
    if (parsed.success) return parsed.data.data.selectionResult
  }
  return null
}

/** 保存された背景画像を Data URL で返す。見つからない場合や大きすぎる場合は null を返す */
export async function getBackgroundImageDataUrl(categoryName: string, imageName: string): Promise<string | null> {
  try {
    const { data: image, error } = await dbGetBackgroundImageByNames(categoryName, imageName)
    if (!image) {
      logger.warn('[backgroundManager] 背景画像データの取得に失敗しました', { component: 'backgroundManager', error })
      return null
    }

    // メモリ枯渇対策
    const size = image.base64Data.length
    if (size > MAX_BASE64_SIZE_BYTES) {
      logger.warn('[backgroundManager] 背景画像のサイズが上限を超えています', { component: 'backgroundManager', size, maxSize: MAX_BASE64_SIZE_BYTES, categoryName, imageName })
      return null
    }
    return toDataUrl(image)
  } catch (error) {
    logger.error('[backgroundManager] 背景画像データの取得中にエラーが発生しました', { component: 'backgroundManager' }, error)
    return null
  }
}
