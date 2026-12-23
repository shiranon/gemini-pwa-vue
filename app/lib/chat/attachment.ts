/**
 * 添付ファイルの表示に使う関数
 */

import type { AttachedFile } from '~/types/chat'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const TEXT_APPLICATION_TYPES = ['application/json', 'application/xml']
const PREVIEW_LENGTH = 30

export const isText = (type: string) => type.startsWith('text/') || TEXT_APPLICATION_TYPES.includes(type)

export const isImage = (type: string) => type.startsWith('image/')

export const getAttachmentIcon = ({ type }: AttachedFile): string => {
  if (isImage(type)) return 'mdi:file-image-outline'
  if (type === 'application/pdf') return 'mdi:file-pdf-box'
  return isText(type) ? 'mdi:file-document-outline' : 'mdi:file-outline'
}

/** 画像として表示できるファイルなら、img要素に渡すURLを返す */
export const getImageUrl = ({ type, data }: AttachedFile): string | undefined => (IMAGE_TYPES.includes(type) && data ? `data:${type};base64,${data}` : undefined)

export const decodeBase64Text = (base64: string): string => new TextDecoder().decode(Uint8Array.from(atob(base64), (character) => character.charCodeAt(0)))

/** テキストファイルの書き出し。テキスト以外なら undefined を返す */
export const getTextPreview = ({ type, data }: AttachedFile): string | undefined => {
  if (!isText(type) || !data) return undefined
  try {
    const text = decodeBase64Text(data)
    return text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}...` : text
  } catch {
    return '[テキストの読み込みに失敗しました]'
  }
}
