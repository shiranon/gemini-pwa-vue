import { createRecordBase } from '~/lib/db/newRecord'
import { db } from '~/lib/db/schema'
import type { BackgroundCategoryRecord, BackgroundImageRecord } from '~/types/database'

/** 同じ名前が他で使われていれば例外を投げる。更新のときは自分のIDを渡す */
const requireUnusedCategoryName = async (name: string, ownId?: string) => {
  const existing = await db.backgroundCategories.where('name').equals(name).first()
  if (existing && existing.id !== ownId) throw new Error('同じ名前のカテゴリーが既に存在します')
}

const findImage = (categoryId: string, name: string) => db.backgroundImages.where('[categoryId+name]').equals([categoryId, name]).first()

export const createCategory = async (name: string, description = ''): Promise<BackgroundCategoryRecord> => {
  await requireUnusedCategoryName(name)
  const category = { ...createRecordBase(), name, description }
  await db.backgroundCategories.add(category)
  return category
}

export const updateCategory = async (id: string, updates: Partial<Pick<BackgroundCategoryRecord, 'name' | 'description'>>): Promise<BackgroundCategoryRecord> => {
  if (updates.name) await requireUnusedCategoryName(updates.name, id)
  await db.backgroundCategories.update(id, { ...updates, updatedAt: Date.now() })
  const category = await db.backgroundCategories.get(id)
  if (!category) throw new Error('カテゴリーが見つかりません')
  return category
}

/** 画像も一緒に削除する */
export const deleteCategory = async (id: string): Promise<boolean> => {
  await db.transaction('rw', [db.backgroundCategories, db.backgroundImages], async () => {
    await db.backgroundImages.where('categoryId').equals(id).delete()
    await db.backgroundCategories.delete(id)
  })
  return true
}

export const addBackgroundImage = async (image: Omit<BackgroundImageRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<BackgroundImageRecord> => {
  if (!(await db.backgroundCategories.get(image.categoryId))) throw new Error('指定されたカテゴリーが見つかりません')
  if (await findImage(image.categoryId, image.name)) throw new Error('同じカテゴリーの同名画像が既に存在します')
  const record = { ...createRecordBase(), ...image }
  await db.backgroundImages.add(record)
  return record
}

export const getBackgroundByNames = async (categoryName: string, imageName: string): Promise<BackgroundImageRecord | null> => {
  const category = await db.backgroundCategories.where('name').equals(categoryName).first()
  return category ? ((await findImage(category.id, imageName)) ?? null) : null
}
