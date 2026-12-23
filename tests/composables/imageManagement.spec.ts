import { beforeEach, describe, expect, it } from 'bun:test'
import { crash, created, png, resetDatabase, tables } from '../helpers/imageHarness'

const { useCharacterImages } = await import('~/composables/useCharacterImages')
const { useBackgroundImages } = await import('~/composables/useBackgroundImages')

const base64 = (text: string) => Buffer.from(text).toString('base64')

beforeEach(resetDatabase)

describe('useCharacterImages', () => {
  it('キャラクターを作成・更新・削除する', async () => {
    const manager = useCharacterImages()
    const alice = created(await manager.createCharacter('アリス', '説明'))
    expect(alice.description).toBe('説明')

    expect((await manager.updateCharacter(alice.id, { name: 'アリス改' }))?.name).toBe('アリス改')
    expect((await manager.getCharacters()).map((c) => c.name)).toEqual(['アリス改'])

    expect(await manager.deleteCharacter(alice.id)).toBe(true)
    expect(await manager.getCharacters()).toEqual([])
    expect(manager.error.value).toBeNull()
  })

  it('失敗した理由を error に入れ、次の操作で消す', async () => {
    const manager = useCharacterImages()
    await manager.createCharacter('アリス')
    expect(await manager.createCharacter('アリス')).toBeNull()
    expect(manager.error.value).toBe('既に存在します')
    expect(manager.isLoading.value).toBe(false)

    await manager.getCharacters()
    expect(manager.error.value).toBeNull()
  })

  it('理由のない失敗には既定のメッセージを使う', async () => {
    const manager = useCharacterImages()
    expect(await manager.deleteCharacter('broken')).toBe(false)
    expect(manager.error.value).toBe('キャラクターの削除に失敗しました')
  })

  it('データベースの例外も error に入れ、空の結果を返す', async () => {
    crash.mockImplementation(() => {
      throw new Error('接続エラー')
    })
    const manager = useCharacterImages()
    expect(await manager.getCharacters()).toEqual([])
    expect(manager.error.value).toBe('接続エラー')
  })

  it('処理中は isLoading が true になる', async () => {
    const manager = useCharacterImages()
    const loading = manager.getCharacters()
    expect(manager.isLoading.value).toBe(true)
    await loading
    expect(manager.isLoading.value).toBe(false)
  })

  it('衣装を作成・更新・削除する', async () => {
    const manager = useCharacterImages()
    const uniform = created(await manager.createOutfit('c1', '制服'))
    await manager.createOutfit('c2', '私服')

    await manager.updateOutfit(uniform.id, { name: '冬服' })
    expect((await manager.getOutfits('c1')).map((o) => o.name)).toEqual(['冬服'])

    expect(await manager.deleteOutfit(uniform.id)).toBe(true)
    expect(await manager.getOutfits('c1')).toEqual([])
  })

  it('表情画像を Base64 で保存し、取得・削除する', async () => {
    const manager = useCharacterImages()
    const alice = created(await manager.createCharacter('アリス'))
    const uniform = created(await manager.createOutfit(alice.id, '制服'))
    const smile = created(await manager.uploadImage({ characterId: alice.id, outfitId: uniform.id }, '笑顔', png('smile.png')))

    expect(smile).toMatchObject({ expression: '笑顔', mimeType: 'image/png', base64Data: base64('smile.png'), size: 9 })
    expect((await manager.getCharacterFirstImage(alice.id))?.id).toBe(smile.id)
    expect((await manager.getCharacterAllExpressions(alice.id)).map((i) => i.id)).toEqual([smile.id])
    expect((await manager.getOutfitAllExpressions({ characterId: alice.id, outfitId: uniform.id })).map((i) => i.id)).toEqual([smile.id])
    expect((await manager.getCharacterImageByNames('アリス', '制服', '笑顔'))?.id).toBe(smile.id)

    expect(await manager.deleteImage(smile.id)).toBe(true)
    expect(await manager.getCharacterFirstImage(alice.id)).toBeNull()
    expect(manager.error.value).toBeNull()
  })

  it('画像の保存・削除・検索の失敗を伝える', async () => {
    const manager = useCharacterImages()
    await manager.uploadImage({ characterId: 'c1', outfitId: 'o1' }, '笑顔', png('a.png'))
    expect(await manager.uploadImage({ characterId: 'c1', outfitId: 'o1' }, '笑顔', png('b.png'))).toBeNull()
    expect(manager.error.value).toBe('既に存在します')

    expect(await manager.deleteImage('ない')).toBe(false)
    expect(manager.error.value).toBe('見つかりません')

    expect(await manager.getCharacterImageByNames('いない', '制服', '笑顔')).toBeNull()
    expect(manager.error.value).toBe('キャラクターが見つかりません')
  })

  it('一括アップロードではファイル名を表情名にし、失敗したファイルを報告する', async () => {
    const manager = useCharacterImages()
    const result = await manager.bulkUploadExpressions({ characterId: 'c1', outfitId: 'o1' }, [
      png('笑顔.png'),
      new File(['x'], 'memo.pdf', { type: 'application/pdf' }),
      png('笑顔.png'),
      png('怒り.v2.png'),
    ])

    expect(tables.images.map((i) => i.expression)).toEqual(['笑顔', '怒り.v2'])
    expect(result).toEqual({
      success: 2,
      failed: 2,
      errors: ['memo: サポートされていないファイル形式です (MIME: application/pdf, 拡張子: pdf)', '笑顔: 既に存在します'],
    })
  })

  it('フォルダからキャラクター・衣装・画像をまとめて作成する', async () => {
    const manager = useCharacterImages()
    const progress: number[][] = []
    const structure = {
      characterName: 'アリス',
      outfits: [
        { outfitName: '制服', images: [png('a.png'), png('b.png')] },
        { outfitName: '私服', images: [png('a.png')] },
      ],
    }
    const result = await manager.bulkUploadFromFolder(structure, '説明', (current, total) => progress.push([current, total]))

    expect(result).toMatchObject({ character: { name: 'アリス', description: '説明' }, success: 3, failed: 0, errors: [] })
    expect(tables.outfits.map((o) => o.name)).toEqual(['制服', '私服'])
    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ])
  })

  it('同名のキャラクターがいるフォルダは登録せず、全画像を失敗として数える', async () => {
    const manager = useCharacterImages()
    await manager.createCharacter('アリス')
    const result = await manager.bulkUploadFromFolder({ characterName: 'アリス', outfits: [{ outfitName: '制服', images: [png('a.png'), png('b.png')] }] })
    expect(result).toEqual({ character: null, success: 0, failed: 2, errors: ['フォルダ一括アップロードに失敗しました'] })
    expect(manager.error.value).toBe('キャラクターの作成に失敗しました')
  })

  it('既存キャラクターへ衣装フォルダを追加し、作れない衣装を報告する', async () => {
    const manager = useCharacterImages()
    await manager.createOutfit('c1', '制服')
    const result = await manager.bulkAddOutfits('c1', [
      { outfitName: '制服', images: [png('a.png'), png('b.png')] },
      { outfitName: '私服', images: [png('a.png'), png('a.png')] },
    ])
    expect(result).toEqual({ success: 1, failed: 3, errors: ['衣装「制服」の作成に失敗しました', '衣装「私服」: a: 既に存在します'] })
  })
})

describe('useBackgroundImages', () => {
  it('カテゴリーを作成・更新・削除する', async () => {
    const manager = useBackgroundImages()
    const outdoor = created(await manager.createCategory('屋外', '説明'))
    expect(await manager.createCategory('屋外')).toBeNull()
    expect(manager.error.value).toBe('既に存在します')

    await manager.updateCategory(outdoor.id, { name: '森' })
    expect((await manager.getCategories()).map((c) => c.name)).toEqual(['森'])
    expect(await manager.deleteCategory(outdoor.id)).toBe(true)
    expect(await manager.getCategories()).toEqual([])
  })

  it('背景画像を保存・取得・削除する', async () => {
    const manager = useBackgroundImages()
    const forest = created(await manager.uploadImage('k1', '森', png('forest.png')))
    expect(forest).toMatchObject({ name: '森', base64Data: base64('forest.png'), mimeType: 'image/png' })
    expect((await manager.getCategoryImages('k1')).map((i) => i.id)).toEqual([forest.id])
    expect(await manager.deleteImage(forest.id)).toBe(true)
    expect(await manager.deleteImage(forest.id)).toBe(false)
  })

  it('一括アップロードではファイル名を画像名にする', async () => {
    const manager = useBackgroundImages()
    const result = await manager.bulkUploadImages('k1', [png('森.png'), png('森.png')])
    expect(result).toEqual({ success: 1, failed: 1, errors: ['森: 既に存在します'] })
  })
})
