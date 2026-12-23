import { createRecordBase } from '~/lib/db/newRecord'
import { db } from '~/lib/db/schema'
import type { CharacterImageRecord, CharacterOutfitRecord, CharacterRecord } from '~/types/database'

type NameAndDescription = Partial<Pick<CharacterRecord, 'name' | 'description'>>

/** 同じ名前が他で使われていれば例外を投げる。更新のときは自分のIDを渡す */
const requireUnusedCharacterName = async (name: string, ownId?: string) => {
  const existing = await db.characters.where('name').equals(name).first()
  if (existing && existing.id !== ownId) throw new Error('同じ名前のキャラクターが既に存在します')
}

const requireUnusedOutfitName = async (characterId: string, name: string, ownId?: string) => {
  const existing = await db.characterOutfits.where('[characterId+name]').equals([characterId, name]).first()
  if (existing && existing.id !== ownId) throw new Error('同じキャラクターの同名衣装が既に存在します')
}

const requireOutfitOfCharacter = async (characterId: string, outfitId: string) => {
  const outfit = await db.characterOutfits.get(outfitId)
  if (!outfit) throw new Error('指定された衣装が見つかりません')
  if (outfit.characterId !== characterId) throw new Error('衣装が指定されたキャラクターに属していません')
}

const requireCharacter = async (characterId: string) => {
  if (!(await db.characters.get(characterId))) throw new Error('指定されたキャラクターが見つかりません')
}

const findImage = (characterId: string, outfitId: string, expression: string) => db.characterImages.where('[characterId+outfitId+expression]').equals([characterId, outfitId, expression]).first()

export const createCharacter = async (name: string, description = ''): Promise<CharacterRecord> => {
  await requireUnusedCharacterName(name)
  const character = { ...createRecordBase(), name, description }
  await db.characters.add(character)
  return character
}

export const updateCharacter = async (id: string, updates: NameAndDescription): Promise<CharacterRecord> => {
  if (updates.name) await requireUnusedCharacterName(updates.name, id)
  await db.characters.update(id, { ...updates, updatedAt: Date.now() })
  const character = await db.characters.get(id)
  if (!character) throw new Error('キャラクターが見つかりません')
  return character
}

/** 衣装と画像も一緒に削除する */
export const deleteCharacter = async (id: string): Promise<boolean> => {
  await db.transaction('rw', [db.characters, db.characterOutfits, db.characterImages], async () => {
    await db.characterImages.where('characterId').equals(id).delete()
    await db.characterOutfits.where('characterId').equals(id).delete()
    await db.characters.delete(id)
  })
  return true
}

export const createOutfit = async (characterId: string, name: string, description = ''): Promise<CharacterOutfitRecord> => {
  await requireCharacter(characterId)
  await requireUnusedOutfitName(characterId, name)
  const outfit = { ...createRecordBase(), characterId, name, description }
  await db.characterOutfits.add(outfit)
  return outfit
}

export const updateOutfit = async (id: string, updates: NameAndDescription): Promise<CharacterOutfitRecord> => {
  const outfit = await db.characterOutfits.get(id)
  if (!outfit) throw new Error('衣装が見つかりません')
  if (updates.name) await requireUnusedOutfitName(outfit.characterId, updates.name, id)
  const changes = { ...updates, updatedAt: Date.now() }
  await db.characterOutfits.update(id, changes)
  return { ...outfit, ...changes }
}

/** 画像も一緒に削除する */
export const deleteOutfit = async (id: string): Promise<boolean> => {
  await db.transaction('rw', [db.characterOutfits, db.characterImages], async () => {
    await db.characterImages.where('outfitId').equals(id).delete()
    await db.characterOutfits.delete(id)
  })
  return true
}

export const addCharacterImage = async (image: Omit<CharacterImageRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<CharacterImageRecord> => {
  const { characterId, outfitId, expression } = image
  await requireCharacter(characterId)
  await requireOutfitOfCharacter(characterId, outfitId)
  if (await findImage(characterId, outfitId, expression)) throw new Error('同じキャラクター、衣装、表情の組み合わせの画像が既に存在します')
  const record = { ...createRecordBase(), ...image }
  await db.characterImages.add(record)
  return record
}

export const getOutfitImages = async (characterId: string, outfitId: string): Promise<CharacterImageRecord[]> => {
  await requireOutfitOfCharacter(characterId, outfitId)
  return await db.characterImages.where('outfitId').equals(outfitId).reverse().sortBy('createdAt')
}

export const getImageByNames = async (characterName: string, outfitName: string, expression: string): Promise<CharacterImageRecord | null> => {
  const character = await db.characters.where('name').equals(characterName).first()
  if (!character) return null
  const outfit = await db.characterOutfits.where('[characterId+name]').equals([character.id, outfitName]).first()
  if (!outfit) return null
  return (await findImage(character.id, outfit.id, expression)) ?? null
}

/** 最初に登録された画像 */
export const getFirstImage = async (characterId: string): Promise<CharacterImageRecord | null> => {
  const images = await db.characterImages.where('characterId').equals(characterId).sortBy('createdAt')
  return images[0] ?? null
}

export const getImageStats = async () => {
  const [images, characters, outfits] = await Promise.all([db.characterImages.toArray(), db.characters.toArray(), db.characterOutfits.toArray()])
  const countBy = (key: 'characterId' | 'outfitId', id: string) => images.filter((image) => image[key] === id).length
  return {
    totalImages: images.length,
    totalSize: images.reduce((sum, { size }) => sum + size, 0),
    characters: characters.map(({ id, name }) => ({ id, name, imageCount: countBy('characterId', id) })),
    outfits: outfits.map(({ id, characterId, name }) => ({ id, characterId, name, imageCount: countBy('outfitId', id) })),
  }
}
