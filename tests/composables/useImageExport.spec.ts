import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import JSZip from 'jszip'
import type { CharacterImageRecord } from '~/types/database'

const timestamps = { createdAt: 1, updatedAt: 1 }
const image = (id: string, overrides: Partial<CharacterImageRecord> = {}): CharacterImageRecord => ({
  id,
  characterId: 'alice',
  outfitId: 'uniform',
  expression: '笑顔',
  mimeType: 'image/png',
  base64Data: btoa(id),
  size: 10,
  ...timestamps,
  ...overrides,
})

let images: CharacterImageRecord[] = []
const loadImages = mock(async () => ({ success: true, data: images }))
mock.module('~/lib/database', () => ({
  dbGetAllCharacterImages: loadImages,
  dbGetAllCharacters: async () => ({
    success: true,
    data: [
      { id: 'alice', name: 'アリス', description: '説明', ...timestamps },
      { id: 'bob', name: 'ボブ / 弟', ...timestamps },
    ],
  }),
  dbGetAllOutfits: async () => ({
    success: true,
    data: [
      { id: 'uniform', characterId: 'alice', name: '制服', ...timestamps },
      { id: 'suit', characterId: 'bob', name: ' 黒: スーツ ', ...timestamps },
    ],
  }),
  dbGetCharacterImageStats: async () => ({ success: false }),
}))

const { useImageExport } = await import('~/composables/useImageExport')

let downloads: Array<{ filename: string; blob: Blob; revoked: boolean }> = []
spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
  downloads.push({ filename: '', blob: blob as Blob, revoked: false })
  return `blob:${downloads.length - 1}`
})
spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
  const download = downloads[Number(url.replace('blob:', ''))]
  if (download) download.revoked = true
})
const link = {
  href: '',
  download: '',
  click: () => {
    const download = downloads[Number(link.href.replace('blob:', ''))]
    if (download) download.filename = link.download
  },
}
Object.assign(document, { createElement: () => link, body: { appendChild: () => {}, removeChild: () => {} } })

const exportImages = async (options: { characterIds?: string[]; includeMetadata?: boolean; folderStructure?: 'flat' | 'hierarchical' } = {}) => {
  const { characterIds = ['alice', 'bob'], includeMetadata = true, folderStructure = 'hierarchical' } = options
  const manager = useImageExport()
  await manager.exportImages(characterIds, { includeMetadata, folderStructure })
  const blob = downloads[0]?.blob
  const zip = blob ? await JSZip.loadAsync(await blob.arrayBuffer()) : null
  return {
    manager,
    zip,
    files: zip
      ? Object.values(zip.files)
          .filter((f) => !f.dir)
          .map((f) => f.name)
      : [],
  }
}

beforeEach(() => {
  downloads = []
  images = [image('a'), image('b', { characterId: 'bob', outfitId: 'suit', expression: 'にらむ?', mimeType: 'image/jpeg' })]
})

describe('useImageExport', () => {
  it('キャラクター/衣装/表情 の階層で書き出し、使えない文字を置き換える', async () => {
    const { zip, files } = await exportImages()
    expect(files).toEqual(['metadata.json', 'アリス/制服/笑顔.png', 'ボブ_弟/黒_スーツ/にらむ.jpeg'])
    expect(await zip?.file('アリス/制服/笑顔.png')?.async('string')).toBe('a')
  })

  it('同じ名前になる画像も、上書きせずにすべて書き出す', async () => {
    images = [image('a', { expression: '笑顔' }), image('b', { expression: '笑顔?' }), image('c', { expression: ' 笑顔' })]
    const { zip, files } = await exportImages({ includeMetadata: false })
    expect(files).toEqual(['アリス/制服/笑顔.png', 'アリス/制服/笑顔 (2).png', 'アリス/制服/笑顔 (3).png'])
    expect(await zip?.file('アリス/制服/笑顔 (2).png')?.async('string')).toBe('b')
  })

  it('フラット構造では1つのファイル名につなげる', async () => {
    const { files } = await exportImages({ folderStructure: 'flat', includeMetadata: false })
    expect(files).toEqual(['アリス_制服_笑顔.png', 'ボブ_弟_黒_スーツ_にらむ.jpeg'])
  })

  it('選択したキャラクターの画像だけを書き出す', async () => {
    const { files } = await exportImages({ characterIds: ['bob'], includeMetadata: false })
    expect(files).toEqual(['ボブ_弟/黒_スーツ/にらむ.jpeg'])
  })

  it('Data URL 形式で保存された画像も書き出し、持ち主のない画像は飛ばす', async () => {
    images = [image('x', { base64Data: `data:image/png;base64,${btoa('中身'.length.toString())}` }), image('orphan', { outfitId: 'ない', base64Data: 'AAAA' })]
    const { zip, files } = await exportImages({ includeMetadata: false })
    expect(files).toEqual(['アリス/制服/笑顔.png'])
    expect(await zip?.file('アリス/制服/笑顔.png')?.async('string')).toBe('2')
  })

  it('メタデータには画像データを含めず、キャラクターと衣装の一覧を入れる', async () => {
    const { zip } = await exportImages()
    const metadata = JSON.parse((await zip?.file('metadata.json')?.async('string')) ?? '{}')
    expect(metadata).toEqual({
      exportedAt: expect.any(String),
      totalImages: 2,
      characters: [
        { id: 'alice', name: 'アリス', description: '説明' },
        { id: 'bob', name: 'ボブ / 弟' },
      ],
      outfits: [
        { id: 'uniform', characterId: 'alice', name: '制服' },
        { id: 'suit', characterId: 'bob', name: ' 黒: スーツ ' },
      ],
      images: [
        { id: 'a', characterId: 'alice', outfitId: 'uniform', expression: '笑顔', mimeType: 'image/png', size: 10, createdAt: 1 },
        { id: 'b', characterId: 'bob', outfitId: 'suit', expression: 'にらむ?', mimeType: 'image/jpeg', size: 10, createdAt: 1 },
      ],
    })
  })

  it('日付つきのファイル名でダウンロードし、Object URL を解放して状態を戻す', async () => {
    const { manager } = await exportImages()
    expect(downloads.map((d) => [d.filename, d.revoked])).toEqual([[`character-images-${new Date().toISOString().split('T')[0]}.zip`, true]])
    expect([manager.isLoading.value, manager.progress.value, manager.error.value]).toEqual([false, 0, null])
  })

  it('画像の取得に失敗したら書き出さずに error を設定する', async () => {
    loadImages.mockResolvedValueOnce({ success: false, data: [] })
    const { manager } = await exportImages()
    expect(manager.error.value).toBe('画像データの取得に失敗しました')
    expect(downloads).toHaveLength(0)
  })

  it('統計の取得に失敗したら null を返す', async () => {
    const manager = useImageExport()
    expect(await manager.getImageStats()).toBeNull()
    expect(manager.error.value).toBe('統計情報の取得に失敗しました')
  })
})
