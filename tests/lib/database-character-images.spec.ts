import { beforeEach, describe, expect, it } from 'bun:test'
import { installFakeIndexedDb } from '../helpers/fakeIndexedDb'

installFakeIndexedDb()
const database = await import('../../app/lib/database')
const { db } = database

const TABLES = [db.characters, db.characterOutfits, db.characterImages, db.backgroundCategories, db.backgroundImages]
beforeEach(() => Promise.all(TABLES.map((table) => table.clear())))

const unwrap = <T>({ data, error }: { data?: T; error?: string }): T => {
  if (data === undefined) throw new Error(error)
  return data
}

const createOutfit = async (characterName = 'アリス', outfitName = '普段着') => {
  const character = unwrap(await database.dbCreateCharacter(characterName, '説明'))
  const outfit = unwrap(await database.dbCreateCharacterOutfit(character.id, outfitName))
  return { character, outfit }
}
/** 作成日時が同じだと順番が決まらないため、順に1ずつ大きくする */
const upload = async (characterId: string, outfitId: string, expression: string, createdAt = 1) => {
  const image = unwrap(await database.dbUploadCharacterImage(characterId, outfitId, expression, 'YQ==', 'image/png', 10))
  await db.characterImages.update(image.id, { createdAt })
  return image
}
const expressions = (images: { expression: string }[]) => images.map(({ expression }) => expression)

describe('キャラクター管理', () => {
  it('キャラクターを作成し、新しい順に取得する', async () => {
    const alice = unwrap(await database.dbCreateCharacter('アリス', '説明'))
    expect(alice).toEqual({ id: expect.any(String), name: 'アリス', description: '説明', createdAt: expect.any(Number), updatedAt: expect.any(Number) })
    await db.characters.update(alice.id, { createdAt: 1 })
    await database.dbCreateCharacter('ボブ')
    expect(unwrap(await database.dbGetAllCharacters()).map(({ name, description }) => [name, description])).toEqual([
      ['ボブ', ''],
      ['アリス', '説明'],
    ])
  })

  it('同じ名前のキャラクターは作成も改名もできない', async () => {
    await database.dbCreateCharacter('アリス')
    const bob = unwrap(await database.dbCreateCharacter('ボブ'))
    const failure = { success: false, error: '同じ名前のキャラクターが既に存在します' }
    expect(await database.dbCreateCharacter('アリス')).toEqual(failure)
    expect(await database.dbUpdateCharacter(bob.id, { name: 'アリス' })).toEqual(failure)
    expect(await database.dbUpdateCharacter(bob.id, { name: 'ボブ', description: '変更' })).toMatchObject({ success: true, data: { name: 'ボブ', description: '変更' } })
    expect(await database.dbUpdateCharacter('none', { description: '' })).toEqual({ success: false, error: 'キャラクターが見つかりません' })
  })

  it('キャラクターを削除すると、衣装と画像も消え、他のキャラクターは残る', async () => {
    const { character, outfit } = await createOutfit()
    await upload(character.id, outfit.id, '笑顔')
    const other = await createOutfit('ボブ')
    await upload(other.character.id, other.outfit.id, '笑顔')
    expect(await database.dbDeleteCharacter(character.id)).toEqual({ success: true, data: true })
    expect(await Promise.all([db.characters, db.characterOutfits, db.characterImages].map((table) => table.count()))).toEqual([1, 1, 1])
  })
})

describe('衣装管理', () => {
  it('衣装を作成・変更し、キャラクターごとに取得する', async () => {
    const { character, outfit } = await createOutfit()
    await createOutfit('ボブ')
    expect(await database.dbUpdateCharacterOutfit(outfit.id, { name: '礼服' })).toMatchObject({ success: true, data: { id: outfit.id, name: '礼服', description: '' } })
    expect(unwrap(await database.dbGetCharacterOutfits(character.id)).map(({ name }) => name)).toEqual(['礼服'])
    expect(unwrap(await database.dbGetAllOutfits())).toHaveLength(2)
  })

  it('同じキャラクターの同名衣装と、存在しないキャラクターの衣装は作れない', async () => {
    const { character } = await createOutfit()
    expect(await database.dbCreateCharacterOutfit(character.id, '普段着')).toEqual({ success: false, error: '同じキャラクターの同名衣装が既に存在します' })
    expect(await database.dbCreateCharacterOutfit('none', '普段着')).toEqual({ success: false, error: '指定されたキャラクターが見つかりません' })
    expect(await database.dbUpdateCharacterOutfit('none', {})).toEqual({ success: false, error: '衣装が見つかりません' })
    const second = unwrap(await database.dbCreateCharacterOutfit(character.id, '礼服'))
    expect(await database.dbUpdateCharacterOutfit(second.id, { name: '普段着' })).toEqual({ success: false, error: '同じキャラクターの同名衣装が既に存在します' })
  })

  it('衣装を削除すると、その画像も消える', async () => {
    const { character, outfit } = await createOutfit()
    await upload(character.id, outfit.id, '笑顔')
    await database.dbDeleteCharacterOutfit(outfit.id)
    expect(await Promise.all([db.characters, db.characterOutfits, db.characterImages].map((table) => table.count()))).toEqual([1, 0, 0])
  })
})

describe('画像管理', () => {
  it('画像を登録し、新しい順に取得する', async () => {
    const { character, outfit } = await createOutfit()
    const image = await upload(character.id, outfit.id, '笑顔', 1)
    await upload(character.id, outfit.id, '泣き顔', 2)
    expect(image).toMatchObject({ characterId: character.id, outfitId: outfit.id, expression: '笑顔', base64Data: 'YQ==', mimeType: 'image/png', size: 10 })
    expect(expressions(unwrap(await database.dbGetOutfitImages(character.id, outfit.id)))).toEqual(['泣き顔', '笑顔'])
    expect(expressions(unwrap(await database.dbGetCharacterAllImages(character.id)))).toEqual(['泣き顔', '笑顔'])
    expect(expressions(unwrap(await database.dbGetAllCharacterImages()))).toEqual(['泣き顔', '笑顔'])
    expect((await database.dbGetCharacterFirstImage(character.id)).data?.expression).toBe('笑顔')
    await database.dbDeleteCharacterImage(image.id)
    expect((await database.dbGetCharacterFirstImage(character.id)).data?.expression).toBe('泣き顔')
  })

  it('画像がなければ、最初の画像は null になる', async () => {
    const { character } = await createOutfit()
    expect(await database.dbGetCharacterFirstImage(character.id)).toEqual({ success: true, data: null })
  })

  it('登録できない画像を、理由とともに断る', async () => {
    const { character, outfit } = await createOutfit()
    const other = await createOutfit('ボブ')
    await upload(character.id, outfit.id, '笑顔')
    const tryUpload = async (characterId: string, outfitId: string) => (await database.dbUploadCharacterImage(characterId, outfitId, '笑顔', '', '', 0)).error
    expect(await tryUpload(character.id, outfit.id)).toBe('同じキャラクター、衣装、表情の組み合わせの画像が既に存在します')
    expect(await tryUpload('none', outfit.id)).toBe('指定されたキャラクターが見つかりません')
    expect(await tryUpload(character.id, 'none')).toBe('指定された衣装が見つかりません')
    expect(await tryUpload(character.id, other.outfit.id)).toBe('衣装が指定されたキャラクターに属していません')
    expect((await database.dbGetOutfitImages(character.id, other.outfit.id)).error).toBe('衣装が指定されたキャラクターに属していません')
    expect((await database.dbGetOutfitImages(character.id, 'none')).error).toBe('指定された衣装が見つかりません')
  })

  it('キャラクター名・衣装名・表情から画像を取得し、なければ null を返す', async () => {
    const { character, outfit } = await createOutfit()
    const image = await upload(character.id, outfit.id, '笑顔')
    expect((await database.dbGetCharacterImageByNames('アリス', '普段着', '笑顔')).data?.id).toBe(image.id)
    const missingNames: [string, string, string][] = [
      ['ボブ', '普段着', '笑顔'],
      ['アリス', '礼服', '笑顔'],
      ['アリス', '普段着', '怒り'],
    ]
    for (const names of missingNames) expect(await database.dbGetCharacterImageByNames(...names)).toEqual({ success: true, data: null })
  })

  it('画像の枚数と合計サイズを、キャラクターと衣装ごとに数える', async () => {
    const { character, outfit } = await createOutfit()
    const empty = unwrap(await database.dbCreateCharacterOutfit(character.id, '礼服'))
    await upload(character.id, outfit.id, '笑顔')
    await upload(character.id, outfit.id, '泣き顔')
    const { outfits, ...stats } = unwrap(await database.dbGetCharacterImageStats())
    expect(stats).toEqual({ totalImages: 2, totalSize: 20, characters: [{ id: character.id, name: 'アリス', imageCount: 2 }] })
    expect(new Map(outfits.map(({ id, imageCount }) => [id, imageCount]))).toEqual(
      new Map([
        [outfit.id, 2],
        [empty.id, 0],
      ])
    )
  })
})

describe('背景画像管理', () => {
  it('カテゴリーと画像を登録し、名前で取得する', async () => {
    const category = unwrap(await database.dbCreateBackgroundCategory('森'))
    const image = unwrap(await database.dbUploadBackgroundImage(category.id, '昼', 'YQ==', 'image/png', 10))
    expect(image).toMatchObject({ categoryId: category.id, name: '昼', base64Data: 'YQ==', mimeType: 'image/png', size: 10 })
    expect((await database.dbGetBackgroundImageByNames('森', '昼')).data?.id).toBe(image.id)
    expect(await database.dbGetBackgroundImageByNames('森', '夜')).toEqual({ success: true, data: null })
    expect(await database.dbGetBackgroundImageByNames('海', '昼')).toEqual({ success: true, data: null })
    expect(unwrap(await database.dbGetCategoryImages(category.id))).toHaveLength(1)
    expect(unwrap(await database.dbGetAllBackgroundImages())).toHaveLength(1)
    await database.dbDeleteBackgroundImage(image.id)
    expect(unwrap(await database.dbGetAllBackgroundImages())).toHaveLength(0)
  })

  it('重複する名前と、存在しないカテゴリーを断る', async () => {
    const category = unwrap(await database.dbCreateBackgroundCategory('森'))
    const other = unwrap(await database.dbCreateBackgroundCategory('海'))
    await database.dbUploadBackgroundImage(category.id, '昼', '', '', 0)
    expect((await database.dbCreateBackgroundCategory('森')).error).toBe('同じ名前のカテゴリーが既に存在します')
    expect((await database.dbUpdateBackgroundCategory(other.id, { name: '森' })).error).toBe('同じ名前のカテゴリーが既に存在します')
    expect((await database.dbUpdateBackgroundCategory('none', {})).error).toBe('カテゴリーが見つかりません')
    expect((await database.dbUploadBackgroundImage(category.id, '昼', '', '', 0)).error).toBe('同じカテゴリーの同名画像が既に存在します')
    expect((await database.dbUploadBackgroundImage('none', '昼', '', '', 0)).error).toBe('指定されたカテゴリーが見つかりません')
  })

  it('カテゴリーを変更・削除でき、削除すると画像も消える', async () => {
    const category = unwrap(await database.dbCreateBackgroundCategory('森'))
    await database.dbUploadBackgroundImage(category.id, '昼', '', '', 0)
    expect(await database.dbUpdateBackgroundCategory(category.id, { name: '深い森' })).toMatchObject({ success: true, data: { name: '深い森' } })
    await database.dbDeleteBackgroundCategory(category.id)
    expect(unwrap(await database.dbGetAllBackgroundCategories())).toHaveLength(0)
    expect(await db.backgroundImages.count()).toBe(0)
  })
})
