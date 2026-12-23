import { describe, expect, it, spyOn } from 'bun:test'
import { buildCharacterPrompt } from '~/lib/characterPrompt'
import { convertFileToAttachedFile } from '~/lib/file'

const createObjectUrl = spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')

/** 読み込み結果の Data URL。null なら読み込みに失敗する */
let dataUrl: string | null = null
class FakeFileReader {
  result: string | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  readAsDataURL() {
    queueMicrotask(() => {
      this.result = dataUrl
      if (dataUrl === null) this.onerror?.()
      else this.onload?.()
    })
  }
}
Object.assign(globalThis, { FileReader: FakeFileReader })

describe('convertFileToAttachedFile', () => {
  const png = new File(['ABC'], 'a.png', { type: 'image/png' })

  it('画像を Base64 とプレビューURLに変換する', async () => {
    dataUrl = 'data:image/png;base64,QUJD'
    expect(await convertFileToAttachedFile(png)).toMatchObject({ name: 'a.png', type: 'image/png', size: 3, data: 'QUJD', previewUrl: 'blob:preview' })
  })

  it('画像以外にはプレビューURLを作らない', async () => {
    dataUrl = 'data:text/csv;base64,YSxi'
    expect((await convertFileToAttachedFile(new File(['a,b'], 'a.csv', { type: 'text/csv' }))).previewUrl).toBeUndefined()
  })

  it('対応していない形式・大きすぎるファイル・空のファイルを断る', async () => {
    await expect(convertFileToAttachedFile(new File(['x'], 'a.bin', { type: 'application/zip' }))).rejects.toThrow('対応していないファイル形式です: application/zip')
    await expect(convertFileToAttachedFile(new File(['x'.repeat(10 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' }))).rejects.toThrow('ファイルサイズが上限（10 MB）を超えています')
    dataUrl = 'data:'
    await expect(convertFileToAttachedFile(png)).rejects.toThrow('Base64データの抽出に失敗しました')
  })

  it('読み込みに失敗した場合は、解放されないプレビューURLを残さない', async () => {
    dataUrl = null
    createObjectUrl.mockClear()
    await expect(convertFileToAttachedFile(png)).rejects.toBeDefined()
    expect(createObjectUrl).not.toHaveBeenCalled()
  })
})

describe('buildCharacterPrompt', () => {
  it('衣装と重複を除いた表情の一覧を含む', () => {
    expect(buildCharacterPrompt('アリス', ['制服', '私服'], ['笑顔', '怒り', '笑顔'])).toBe(`【画像URL】
:character/アリス/{現在の服装}/{下記の中から最適な表情を選択}

【URLリスト】
【マークダウンの対象となるキャラクタ】
アリス
【マークダウンの対象となる対象服装一覧】
制服
私服
【マークダウンの対象となる対象表情一覧】
笑顔
怒り`)
  })
})
