import { describe, expect, it } from 'bun:test'
import { getAttachmentIcon, getImageUrl, getTextPreview } from '~/lib/chat/attachment'
import type { AttachedFile } from '~/types/chat'

const toFile = (type: string, text = 'data'): AttachedFile => ({ id: 'id', name: 'name', type, size: 1, data: Buffer.from(text).toString('base64'), createdAt: 1 })

it.each([
  ['image/png', 'mdi:file-image-outline'],
  ['application/pdf', 'mdi:file-pdf-box'],
  ['text/csv', 'mdi:file-document-outline'],
  ['application/json', 'mdi:file-document-outline'],
  ['application/zip', 'mdi:file-outline'],
])('%s のアイコンは %s', (type, icon) => {
  expect(getAttachmentIcon(toFile(type))).toBe(icon)
})

it('表示できる画像だけURLを返す', () => {
  expect(getImageUrl(toFile('image/png', 'ABC'))).toBe('data:image/png;base64,QUJD')
  expect(getImageUrl(toFile('image/svg+xml'))).toBeUndefined()
  expect(getImageUrl(toFile('image/png', ''))).toBeUndefined()
})

describe('getTextPreview', () => {
  it('日本語を読み取り、30文字を超えたら省略する', () => {
    expect(getTextPreview(toFile('text/plain', '短い文'))).toBe('短い文')
    expect(getTextPreview(toFile('text/plain', 'あ'.repeat(31)))).toBe(`${'あ'.repeat(30)}...`)
  })

  it('テキスト以外は undefined、壊れたデータは説明を返す', () => {
    expect(getTextPreview(toFile('image/png'))).toBeUndefined()
    expect(getTextPreview({ ...toFile('text/plain'), data: '%%%' })).toBe('[テキストの読み込みに失敗しました]')
  })
})
