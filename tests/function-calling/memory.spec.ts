import { describe, expect, it } from 'bun:test'
import { isReactive, reactive } from 'vue'
import { manageCharacterStatus } from '~/function-calling/functions/manageCharacterStatus'
import { manageInventory } from '~/function-calling/functions/manageInventory'
import { managePersistentMemory } from '~/function-calling/functions/managePersistentMemory'
import { manageRelationship } from '~/function-calling/functions/manageRelationship'
import { manageScene } from '~/function-calling/functions/manageScene'
import { manageStyleProfile } from '~/function-calling/functions/manageStyleProfile'
import { rollDice } from '~/function-calling/functions/rollDice'
import { openMemory, openSection } from '~/function-calling/memory'

const createContext = (persistentMemory: Record<string, unknown> = {}) => ({ timestamp: 0, persistentMemory })

describe('記憶の読み書き', () => {
  it('無い区画は初期値で作り、有る区画はそのまま返す', () => {
    const memory = openMemory({ timestamp: 0 })
    openSection(memory, '新規', { a: 1 }).b = 2
    openSection(memory, '新規', { a: 9 }).c = 3
    expect(memory).toEqual({ 新規: { a: 1, b: 2, c: 3 } })
  })

  it('リアクティブな記憶に区画を作っても、以後の変更を追跡できる', () => {
    expect(isReactive(openSection(reactive({}), '新規'))).toBe(true)
  })
})

describe('AIが決まった形と違う値を渡したとき', () => {
  const add = (context: ReturnType<typeof createContext>, key: string, value: unknown) => managePersistentMemory({ action: 'add', key, value }, context)

  it('文字列で保存された数にも、文字の連結ではなく足し算をする', async () => {
    const context = createContext()
    await add(context, 'inventories', { 勇者: { 薬草: '3' } })
    await add(context, 'character_勇者', { HP: '10' })

    expect(await manageInventory({ characterName: '勇者', action: 'add', itemName: '薬草' }, context)).toMatchObject({ newQuantity: 4 })
    expect(await manageCharacterStatus({ characterName: '勇者', action: 'increase', statusKey: 'HP', value: 5 }, context)).toMatchObject({ newValue: 15 })
  })

  it('区画が文字列で上書きされていたら、0と答えずにエラーを返す', async () => {
    const context = createContext()
    await add(context, 'character_勇者', '元気')

    expect(await manageCharacterStatus({ characterName: '勇者', action: 'get', statusKey: 'HP' }, context)).toEqual({
      error: 'キャラクターステータス操作中にエラーが発生しました: 保存済みの「character_勇者」を読み取れません。',
    })
    expect(context.persistentMemory).toEqual({ character_勇者: '元気' })
  })

  it('空のシーン履歴は、初期のシーンから始める', async () => {
    const context = createContext({ sceneStack: [] })
    expect(await manageScene({ action: 'set', location: '森' }, context)).toMatchObject({ success: true, currentScene: { location: '森' } })
  })

  it('文字列の overrides を1文字ずつ保存しない', async () => {
    const context = createContext()
    await manageStyleProfile({ action: 'set', characterName: 'アリス', profileName: 'polite', overrides: '{"firstPerson":"僕"}' }, context)
    expect(context.persistentMemory.styleProfiles).toEqual({ アリス: { firstPerson: '私', politeness: 0.8, sentenceEnder: 'です,ます', dialect: 'standard', description: '丁寧語' } })
  })

  it('壊れた関係値は一覧から除く', async () => {
    const context = createContext({ relationships: { 勇者: { 姫: { 好感度: 50, 信頼度: { value: 3, lastUpdatedDay: 1 } } } } })
    expect(await manageRelationship({ action: 'getAllAxes', sourceCharacter: '勇者', targetCharacter: '姫' }, context)).toMatchObject({ relations: { 信頼度: 3 } })
  })

  it('ダイス式が数値でも、例外ではなく形式の説明を返す', async () => {
    expect(await rollDice({ expression: 6 }, createContext())).toEqual({ error: expect.stringContaining('無効なダイス形式です') })
  })
})

describe('返した結果', () => {
  it('後の呼び出しでシーンが変わっても、先に返した結果は変わらない', async () => {
    const context = createContext()
    const before = await manageScene({ action: 'get' }, context)
    await manageScene({ action: 'set', location: '森' }, context)
    expect(before).toMatchObject({ currentScene: { location: '不明な場所' } })
  })
})
