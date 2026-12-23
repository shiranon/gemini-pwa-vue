import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { nextTick } from 'vue'
import type { FolderHandle } from '~/lib/imageFolder'
import { created, png, resetDatabase, tables } from '../helpers/imageHarness'
import { withSetup } from '../helpers/withSetup'

const { useBackgroundUpload } = await import('~/composables/useBackgroundUpload')
const { useCharacterCreation } = await import('~/composables/useCharacterCreation')
const { useCharacterImages } = await import('~/composables/useCharacterImages')
const { useCharacterList } = await import('~/composables/useCharacterList')
const { useDialogs } = await import('~/composables/useDialogs')
const { useExpressionUpload } = await import('~/composables/useExpressionUpload')
const { useOutfitImages } = await import('~/composables/useOutfitImages')
const { useOutfits } = await import('~/composables/useOutfits')
const { useRecordForm } = await import('~/composables/useRecordForm')

/** 画面の読み込みやwatchが終わるのを待つ */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const showConfirm = mock(async (_options: { message: string; title?: string }) => true)

type Tree = { [name: string]: Tree | null }
/** null はファイル、オブジェクトはフォルダ */
const folder = (name: string, tree: Tree): FolderHandle => ({
  name,
  kind: 'directory',
  async *entries() {
    for (const [childName, child] of Object.entries(tree)) {
      yield [childName, child ? folder(childName, child) : { name: childName, kind: 'file', getFile: async () => png(childName) }]
    }
  },
})
const pick = (selected: FolderHandle) => Object.assign(globalThis, { window: { showDirectoryPicker: async () => selected } })

beforeEach(() => {
  resetDatabase()
  showConfirm.mockClear()
  pick(folder('空', {}))
})

describe('useDialogs', () => {
  it('回答を返し、回答せずに閉じた場合はキャンセルとして扱う', async () => {
    const { confirmation, showConfirm: ask } = withSetup(useDialogs).result

    const confirmed = ask({ message: '削除しますか？', title: '削除' })
    expect(confirmation).toMatchObject({ isOpen: true, options: { message: '削除しますか？', title: '削除' } })
    await nextTick()
    Object.assign(confirmation, { isConfirmed: true, isOpen: false })
    expect(await confirmed).toBe(true)

    const dismissed = ask({ message: '削除しますか？', title: '削除' })
    await nextTick()
    confirmation.isOpen = false
    expect(await dismissed).toBe(false)
  })
})

describe('useRecordForm', () => {
  it('前後の空白を除き、空の説明は undefined にする', () => {
    const { name, description, updates } = useRecordForm(() => ({ name: 'アリス', description: '説明' }))
    expect(updates.value).toEqual({ name: 'アリス', description: '説明' })

    name.value = ' ボブ '
    description.value = '  '
    expect(updates.value).toStrictEqual({ name: 'ボブ', description: undefined })
  })

  it('名前が空なら保存できない', () => {
    const { name, description, updates } = useRecordForm(() => ({ name: 'アリス' }))
    expect(description.value).toBe('')
    name.value = '  '
    expect(updates.value).toBeNull()
  })
})

describe('useCharacterList', () => {
  const setup = async (names: string[]) => {
    const manager = useCharacterImages()
    for (const name of names) await manager.createCharacter(name)
    const { result } = withSetup(() => useCharacterList(showConfirm))
    await settle()
    return result
  }

  it('確認してから1人を削除する', async () => {
    const list = await setup(['アリス', 'ボブ'])
    showConfirm.mockResolvedValueOnce(false)
    await list.confirmDelete(created(list.characters.value[0]))
    expect(list.characters.value).toHaveLength(2)

    await list.confirmDelete(created(list.characters.value[0]))
    expect(list.characters.value.map((c) => c.name)).toEqual(['ボブ'])
    expect(showConfirm).toHaveBeenLastCalledWith({ message: '「アリス」を削除しますか？関連する衣装と画像もすべて削除されます。', title: 'キャラクターの削除' })
  })

  it('選択したキャラクターを一括削除し、選択モードを終える', async () => {
    const list = await setup(['アリス', 'ボブ', 'キャロル'])
    list.toggleSelectMode()
    list.selectAll()
    list.toggleSelection(created(list.characters.value[1]).id)
    await list.confirmDeleteSelected()

    expect(showConfirm.mock.calls[0]?.[0].message).toStartWith('選択した2件の')
    expect(list.characters.value.map((c) => c.name)).toEqual(['ボブ'])
    expect([list.isSelectMode.value, list.selectedIds.value.size]).toEqual([false, 0])
  })

  it('一括削除で失敗したキャラクターは一覧に残す', async () => {
    tables.characters = [{ id: 'broken', name: '消せない', createdAt: 1, updatedAt: 1 }]
    const list = await setup(['アリス'])
    list.toggleSelectMode()
    list.selectAll()
    await list.confirmDeleteSelected()
    expect(list.characters.value.map((c) => c.name)).toEqual(['消せない'])
  })

  it('選択モードを終えると選択を解除する', async () => {
    const list = await setup(['アリス'])
    list.toggleSelectMode()
    list.selectAll()
    expect(list.selectedIds.value.size).toBe(1)
    list.toggleSelectMode()
    expect(list.selectedIds.value.size).toBe(0)
  })
})

describe('useCharacterCreation', () => {
  it('名前と説明だけで作成する', async () => {
    const form = useCharacterCreation()
    expect(await form.create()).toBe(false)
    form.name.value = ' アリス '
    form.description.value = '説明'
    expect(await form.create()).toBe(true)
    expect(tables.characters).toMatchObject([{ name: 'アリス', description: '説明' }])
  })

  it('同名のキャラクターがいて作成できなければ false を返す', async () => {
    const form = useCharacterCreation()
    form.name.value = 'アリス'
    await form.create()
    expect(await form.create()).toBe(false)
    expect(form.isCreating.value).toBe(false)
  })

  it('フォルダ名を名前の初期値にし、衣装と画像も登録する', async () => {
    pick(folder('アリス', { 制服: { '笑顔.png': null, '怒り.png': null } }))
    const form = useCharacterCreation()
    await form.selectFolder()
    expect(form.name.value).toBe('アリス')
    expect(await form.create()).toBe(true)
    expect(tables.outfits.map((o) => o.name)).toEqual(['制服'])
    expect(tables.images.map((i) => i.expression)).toEqual(['笑顔', '怒り'])
    expect(form.progress.value).toEqual({ current: 2, total: 2 })
  })

  it('フォルダを選んだ後に書き換えた名前で作成する', async () => {
    pick(folder('alice_v2', { 制服: { '笑顔.png': null } }))
    const form = useCharacterCreation()
    await form.selectFolder()
    form.name.value = 'アリス'
    await form.create()
    expect(tables.characters.map((c) => c.name)).toEqual(['アリス'])
  })

  it('複数のキャラクターをフォルダ名で一括登録する', async () => {
    pick(folder('全員', { 一郎: { 甲: { 'a.png': null } }, 二郎: { 乙: { 'b.png': null } } }))
    const form = useCharacterCreation()
    await form.selectFolders()
    expect(form.canCreate.value).toBe(true)
    expect(await form.create()).toBe(true)
    expect(tables.characters.map((c) => c.name)).toEqual(['一郎', '二郎'])
  })

  it('キャンセルやエラーでは入力を変えず、reset で空に戻す', async () => {
    const form = useCharacterCreation()
    form.name.value = 'アリス'
    Object.assign(globalThis, { window: {} })
    await form.selectFolder()
    await form.selectFolders()
    expect([form.name.value, form.folder.value, form.characterFolders.value]).toEqual(['アリス', null, null])
    form.reset()
    expect(form.name.value).toBe('')
  })
})

describe('useOutfits / useOutfitImages', () => {
  const setup = async (names: string[]) => {
    const manager = useCharacterImages()
    for (const name of names) await manager.createOutfit('c1', name)
    const { result } = withSetup(() => {
      const outfits = useOutfits(() => 'c1', manager, showConfirm)
      return { outfits, images: useOutfitImages(outfits.selectedOutfit, manager, showConfirm) }
    })
    await settle()
    return result
  }
  const addImages = async (outfitId: string, names: string[]) => {
    await useCharacterImages().bulkUploadExpressions(
      { characterId: 'c1', outfitId },
      names.map((name) => png(`${name}.png`))
    )
  }
  const selectedName = (outfits: { selectedOutfit: { value?: { name: string } } }) => outfits.selectedOutfit.value?.name

  it('最初の衣装を選択し、切り替えるとその衣装の画像を読み込む', async () => {
    const { outfits, images } = await setup(['制服', '私服'])
    expect(selectedName(outfits)).toBe('制服')
    expect(images.images.value).toEqual([])

    const casual = created(outfits.outfits.value[1])
    await addImages(casual.id, ['笑顔'])
    images.toggleSelection('前の衣装の画像')
    outfits.selectedOutfitId.value = casual.id
    await settle()
    expect(images.images.value.map((i) => i.expression)).toEqual(['笑顔'])
    expect(images.selectedIds.value.size).toBe(0)
  })

  it('作成した衣装を選択してフォームを閉じる', async () => {
    const { outfits } = await setup(['制服'])
    outfits.isCreateOpen.value = true
    outfits.newOutfitName.value = ' 私服 '
    await outfits.createOutfit()
    expect(selectedName(outfits)).toBe('私服')
    expect([outfits.isCreateOpen.value, outfits.newOutfitName.value]).toEqual([false, ''])
  })

  it('作成に失敗したら入力を残してフォームを開いたままにする', async () => {
    const { outfits } = await setup(['制服'])
    outfits.isCreateOpen.value = true
    outfits.newOutfitName.value = '制服'
    await outfits.createOutfit()
    expect([outfits.isCreateOpen.value, outfits.newOutfitName.value, outfits.isCreating.value]).toEqual([true, '制服', false])
  })

  it('フォルダから作るときも入力した衣装名を使い、選択中の衣装は変えない', async () => {
    const { outfits } = await setup(['制服'])
    outfits.newOutfitName.value = '水着'
    outfits.newOutfitFolder.value = { folderName: 'swim_v2', images: [png('泳ぐ.png')] }
    await outfits.createOutfit()
    expect(outfits.outfits.value.map((o) => o.name)).toEqual(['制服', '水着'])
    expect(tables.images.map((i) => i.expression)).toEqual(['泳ぐ'])
    expect(selectedName(outfits)).toBe('制服')
    expect(outfits.newOutfitFolder.value).toBeNull()
  })

  it('選択中の衣装を削除すると、残った衣装とその画像に切り替わる', async () => {
    const { outfits, images } = await setup(['制服', '私服'])
    const [uniform, casual] = outfits.outfits.value
    await addImages(created(uniform).id, ['制服の笑顔'])
    await addImages(created(casual).id, ['私服の笑顔'])
    await images.loadImages()
    expect(images.images.value.map((i) => i.expression)).toEqual(['制服の笑顔'])

    await outfits.confirmDeleteOutfit(created(uniform))
    await settle()
    expect(selectedName(outfits)).toBe('私服')
    expect(images.images.value.map((i) => i.expression)).toEqual(['私服の笑顔'])
  })

  it('衣装名を変更すると、選択中の衣装にも反映される', async () => {
    const { outfits } = await setup(['制服'])
    const uniform = created(outfits.selectedOutfit.value)
    tables.outfits = [{ ...uniform, name: '冬服' }]
    await outfits.loadOutfits()
    expect(selectedName(outfits)).toBe('冬服')
  })

  it('画像を確認してから1枚・複数枚削除し、選択を更新する', async () => {
    const { outfits, images } = await setup(['制服'])
    await addImages(created(outfits.selectedOutfit.value).id, ['笑顔', '怒り', '悲しみ'])
    await images.loadImages()
    images.selectAll()

    showConfirm.mockResolvedValueOnce(false)
    await images.confirmDeleteImage(created(images.images.value[0]))
    expect(images.images.value).toHaveLength(3)

    await images.confirmDeleteImage(created(images.images.value[0]))
    expect(images.images.value.map((i) => i.expression)).toEqual(['怒り', '悲しみ'])
    expect(images.selectedIds.value.size).toBe(2)

    await images.confirmDeleteSelected()
    expect(showConfirm).toHaveBeenLastCalledWith({ message: '選択した2枚の画像を削除しますか？', title: '画像の一括削除' })
    expect(images.images.value).toEqual([])
    expect(images.selectedIds.value.size).toBe(0)
  })
})

describe('useExpressionUpload', () => {
  const setup = () => useExpressionUpload(() => ({ id: 'o1', characterId: 'c1', name: '制服', createdAt: 1, updatedAt: 1 }))

  it('1枚アップロードして入力を空に戻す', async () => {
    const form = setup()
    expect(await form.uploadSingle()).toBe(false)
    form.expression.value = ' 笑顔 '
    form.selectSingleFile([png('a.png')])
    expect(await form.uploadSingle()).toBe(true)
    expect(tables.images).toMatchObject([{ characterId: 'c1', outfitId: 'o1', expression: '笑顔' }])
    expect([form.expression.value, form.singleFile.value]).toEqual(['', null])
    expect(form.uploadResult.value).toEqual({ success: 1, failed: 0, errors: [] })
  })

  it('失敗したら理由を示し、表情名を残してファイルだけ選び直させる', async () => {
    const form = setup()
    for (let i = 0; i < 2; i++) {
      form.expression.value = '笑顔'
      form.selectSingleFile([png('a.png')])
      await form.uploadSingle()
    }
    expect(form.uploadResult.value).toEqual({ success: 0, failed: 1, errors: ['既に存在します'] })
    expect([form.expression.value, form.singleFile.value]).toEqual(['笑顔', null])
    form.selectSingleFile([png('b.png')])
    expect(form.uploadResult.value).toBeNull()
  })

  it('まとめてアップロードし、すべて失敗した場合だけ再試行用にファイルを残す', async () => {
    const form = setup()
    const extra = png('余分.png')
    form.selectBulkFiles([png('笑顔.png'), extra, png('怒り.png')])
    form.removeBulkFile(extra)
    expect(await form.uploadBulk()).toBe(true)
    expect(tables.images.map((i) => i.expression)).toEqual(['笑顔', '怒り'])
    expect(form.bulkFiles.value).toEqual([])

    form.selectBulkFiles([png('笑顔.png')])
    expect(await form.uploadBulk()).toBe(false)
    expect(form.bulkFiles.value).toHaveLength(1)
  })
})

describe('useBackgroundUpload', () => {
  const liveUrls = new Set<string>()
  let nextUrl = 0
  spyOn(URL, 'createObjectURL').mockImplementation(() => {
    const url = `blob:${++nextUrl}`
    liveUrls.add(url)
    return url
  })
  spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
    liveUrls.delete(url)
  })
  const setup = () => withSetup(() => useBackgroundUpload(() => 'k1'))

  it('画像だけを受け取り、ファイル名を画像名の初期値にする', () => {
    const { result, unmount } = setup()
    result.addFiles([png('森.v2.png'), new File(['x'], 'memo.pdf', { type: 'application/pdf' })])
    result.addFiles([png('海.png')])
    expect(result.selectedImages.value.map((i) => i.name)).toEqual(['森.v2', '海'])
    unmount()
  })

  it('書き換えた名前で保存し、失敗した画像を示す', async () => {
    const { result, unmount } = setup()
    result.addFiles([png('森.png'), png('海.png')])
    created(result.selectedImages.value[0]).name = ' 深い森 '
    expect(await result.upload()).toBe(true)
    expect(tables.backgrounds.map((b) => b.name)).toEqual(['深い森', '海'])
    expect([result.uploadedCount.value, result.isUploading.value, result.error.value]).toEqual([2, false, null])

    expect(await result.upload()).toBe(false)
    expect(result.error.value).toBe('2件のアップロードに失敗しました:  深い森 , 海')
    unmount()
  })

  it('プレビューの Object URL を、削除時と閉じた時に解放する', () => {
    const { result, unmount } = setup()
    result.addFiles([png('森.png'), png('海.png')])
    const first = created(result.selectedImages.value[0]).previewUrl
    result.removeImage(first)
    expect(liveUrls.has(first)).toBe(false)
    expect(liveUrls.size).toBe(1)
    unmount()
    expect(liveUrls.size).toBe(0)
  })
})
