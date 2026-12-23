import { afterEach, describe, expect, it } from 'bun:test'
import { useFolderUpload } from '~/composables/useFolderUpload'
import { withSetup } from '../helpers/withSetup'

interface FakeFile {
  kind: 'file'
  name: string
  getFile: () => Promise<File>
}
interface FakeDirectory {
  kind: 'directory'
  name: string
  entries: () => AsyncGenerator<[string, FakeFile | FakeDirectory]>
}

const file = (name: string): FakeFile => ({ kind: 'file', name, getFile: async () => new File(['x'], name) })
const unreadableFile = (name: string): FakeFile => ({
  kind: 'file',
  name,
  getFile: async () => {
    throw new Error('読み込めません')
  },
})
const directory = (name: string, children: Array<FakeFile | FakeDirectory>): FakeDirectory => ({
  kind: 'directory',
  name,
  async *entries() {
    for (const child of children) yield [child.name, child]
  },
})

const stubWindow = (value: object) => Object.defineProperty(globalThis, 'window', { value, configurable: true, writable: true })
/** フォルダ選択ダイアログで選ばれるフォルダを差し替える */
const pick = (selected: FakeDirectory) => stubWindow({ showDirectoryPicker: async () => selected })
const pickFails = (error: Error) =>
  stubWindow({
    showDirectoryPicker: async () => {
      throw error
    },
  })

const names = (files: File[] | undefined) => files?.map((f) => f.name)

afterEach(() => {
  stubWindow({})
})

describe('useFolderUpload', () => {
  it('マウント時にフォルダ選択のサポート状況を調べる', () => {
    pick(directory('x', []))
    expect(withSetup(useFolderUpload).result.isSupported.value).toBe(true)

    stubWindow({})
    expect(withSetup(useFolderUpload).result.isSupported.value).toBe(false)
  })

  describe('selectCharacterFolder (キャラクター/衣装/画像)', () => {
    it('サブフォルダを衣装、その中の画像を表情として読み取る', async () => {
      pick(directory('アリス', [directory('制服', [file('笑顔.png'), file('怒り.JPG')]), directory('私服', [file('a.webp')])]))

      const structure = await useFolderUpload().selectCharacterFolder()

      expect(structure?.characterName).toBe('アリス')
      expect(structure?.outfits.map((o) => [o.outfitName, names(o.images)])).toEqual([
        ['制服', ['笑顔.png', '怒り.JPG']],
        ['私服', ['a.webp']],
      ])
    })

    it('画像以外のファイル・直下の画像・画像のない衣装・さらに深い階層は無視する', async () => {
      pick(directory('アリス', [file('直下.png'), directory('空', [file('memo.txt'), file('png')]), directory('制服', [directory('深い', [file('b.png')]), file('a.avif'), file('a.svg')])]))

      const structure = await useFolderUpload().selectCharacterFolder()

      expect(structure?.outfits.map((o) => [o.outfitName, names(o.images)])).toEqual([['制服', ['a.avif']]])
    })

    it('衣装がなくても空の構造を返す', async () => {
      pick(directory('アリス', []))
      expect(await useFolderUpload().selectCharacterFolder()).toEqual({ characterName: 'アリス', outfits: [] })
    })

    it('読み込めないファイルだけを飛ばす', async () => {
      pick(directory('アリス', [directory('制服', [unreadableFile('壊れ.png'), file('a.gif')])]))
      const structure = await useFolderUpload().selectCharacterFolder()
      expect(names(structure?.outfits[0]?.images)).toEqual(['a.gif'])
    })
  })

  describe('selectCharacterFolders', () => {
    it('サブフォルダをキャラクターとして読み取り、衣装のないキャラクターは除く', async () => {
      pick(directory('全員', [directory('アリス', [directory('制服', [file('a.png')])]), directory('ボブ', [file('b.png')]), file('c.png')]))
      const structures = await useFolderUpload().selectCharacterFolders()
      expect(structures?.map((s) => s.characterName)).toEqual(['アリス'])
    })

    it('該当するキャラクターがなければ null を返す', async () => {
      pick(directory('全員', [directory('ボブ', [])]))
      expect(await useFolderUpload().selectCharacterFolders()).toBeNull()
    })
  })

  describe('selectImageFolder', () => {
    it('フォルダ名と直下の画像を返す', async () => {
      pick(directory('屋外', [file('森.png'), file('memo.txt'), directory('深い', [file('b.png')])]))
      const result = await useFolderUpload().selectImageFolder()
      expect(result?.folderName).toBe('屋外')
      expect(names(result?.images)).toEqual(['森.png'])
    })

    it('画像がなければエラーにする', async () => {
      pick(directory('屋外', []))
      await expect(useFolderUpload().selectImageFolder()).rejects.toThrow('選択されたフォルダに画像ファイルが見つかりません')
    })
  })

  describe.each(['selectCharacterFolder', 'selectCharacterFolders', 'selectImageFolder'] as const)('%s の失敗', (method) => {
    it('利用者がキャンセルしたら null を返す', async () => {
      pickFails(Object.assign(new Error('cancel'), { name: 'AbortError' }))
      expect(await useFolderUpload()[method]()).toBeNull()
    })

    it('キャンセル以外のエラーは呼び出し側へ投げる', async () => {
      pickFails(new Error('権限がありません'))
      await expect(useFolderUpload()[method]()).rejects.toThrow('権限がありません')
    })

    it('サポートされていないブラウザではエラーにする', async () => {
      stubWindow({})
      await expect(useFolderUpload()[method]()).rejects.toThrow('このブラウザはフォルダ選択をサポートしていません')
    })
  })
})
