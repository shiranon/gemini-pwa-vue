const DAY = 24 * 60 * 60 * 1000
const HOUR_AND_MINUTE = { hour: '2-digit', minute: '2-digit' } as const

/**
 * ファイルサイズをフォーマットして返す
 * @param bytes - バイト数
 * @returns フォーマットされたファイルサイズ文字列
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

/**
 * 1日以内は時刻、7日以内は曜日と時刻、それより前は日付と時刻で表す
 * @param timestamp - フォーマットするタイムスタンプ
 * @returns フォーマットされた日付文字列
 */
export const formatDate = (timestamp: number): string => {
  const date = new Date(timestamp)
  const elapsed = Date.now() - timestamp

  if (elapsed < DAY) return date.toLocaleTimeString('ja-JP', HOUR_AND_MINUTE)
  if (elapsed < 7 * DAY) return date.toLocaleDateString('ja-JP', { weekday: 'short', ...HOUR_AND_MINUTE })
  return date.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', ...HOUR_AND_MINUTE })
}

/**
 * 長いテキストを指定された文字数で切り詰める
 * @param content - 切り詰める文字列
 * @param maxLength - 最大文字数（デフォルト: 100）
 * @param suffix - 省略記号（デフォルト: '...'）
 * @returns 切り詰められた文字列
 */
export const truncateMessage = (content: string, maxLength: number = 100, suffix: string = '...'): string => {
  if (content.length <= maxLength) {
    return content
  }
  return content.substring(0, maxLength) + suffix
}

/**
 * 長いテキストを単語境界で切り詰める
 * @param content - 切り詰める文字列
 * @param maxLength - 最大文字数
 * @param suffix - 省略記号
 * @returns 切り詰められた文字列
 */
export const truncateText = (content: string, maxLength: number = 100, suffix: string = '...'): string => {
  if (content.length <= maxLength) {
    return content
  }

  // 単語境界で切り詰める
  const truncated = content.substring(0, maxLength)
  const lastSpaceIndex = truncated.lastIndexOf(' ')

  if (lastSpaceIndex > maxLength * 0.8) {
    return truncated.substring(0, lastSpaceIndex) + suffix
  }

  return truncated + suffix
}

/**
 * MessageBubbleで使用される時刻フォーマット
 * @param timestamp - フォーマットするタイムスタンプ
 * @returns フォーマットされた時刻文字列
 */
export const formatMessageTimestamp = (timestamp?: number): string => {
  if (!timestamp) return ''
  return new Date(timestamp).toLocaleTimeString('ja-JP', HOUR_AND_MINUTE)
}
