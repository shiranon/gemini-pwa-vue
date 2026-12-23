/**
 * ファイル処理関連のユーティリティ関数
 * シンプルなファイル変換機能のみ
 */

import { ATTACHMENT_LIMITS } from '~/constants/constants'
import { formatFileSize } from '~/lib/format'
import { generateFileId } from '~/lib/ids'
import type { AttachedFile } from '~/types/chat'

/** ファイルを Data URL として読み込む */
export const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('ファイルの読み込みに失敗しました'))
    }
    reader.onerror = () => reject(new Error('ファイルの読み込み中にエラーが発生しました'))
    reader.readAsDataURL(file)
  })

/**
 * ファイルをAttachedFile形式に変換する
 * @throws {Error} ファイルサイズまたは形式が制限を超えている場合
 * @note プレビューURLは呼び出し側で URL.revokeObjectURL() を使って解放する必要があります
 */
export const convertFileToAttachedFile = async (file: File): Promise<AttachedFile> => {
  if (file.size > ATTACHMENT_LIMITS.MAX_FILE_SIZE) {
    throw new Error(`ファイルサイズが上限（${formatFileSize(ATTACHMENT_LIMITS.MAX_FILE_SIZE)}）を超えています`)
  }
  const type = ATTACHMENT_LIMITS.SUPPORTED_TYPES.find((supported) => supported === file.type)
  if (!type) {
    throw new Error(`対応していないファイル形式です: ${file.type}`)
  }

  const data = (await readAsDataUrl(file)).split(',')[1]
  if (!data) {
    throw new Error('Base64データの抽出に失敗しました')
  }

  return {
    id: generateFileId(),
    name: file.name,
    type,
    size: file.size,
    data,
    previewUrl: type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    createdAt: Date.now(),
  }
}

/** Blob をファイルとしてダウンロードする */
export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * JSONデータをファイルとしてダウンロードする
 * @param data - ダウンロードするオブジェクト
 * @param filename - 保存するファイル名（.json推奨）
 */
export const downloadJson = (data: unknown, filename: string): void => {
  try {
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(`JSONのダウンロードに失敗しました: ${message}`, { cause: err })
  }
}
