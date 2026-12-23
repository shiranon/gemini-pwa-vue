import { afterEach, beforeEach, describe, expect, it, setSystemTime, spyOn } from 'bun:test'
import { functionToolDefinitions } from '~/function-calling/registry'
import { manageBackground } from '~/function-calling/functions/manageBackground'
import type { FunctionCallArgs, FunctionExecutionContext, FunctionHandler } from '~/types/function-calling'

const handlers = new Map<string | undefined, FunctionHandler>([
  ...functionToolDefinitions.map(({ declaration, handler }): [string | undefined, FunctionHandler] => [declaration.name, handler]),
  ['manageBackground', manageBackground],
])

/** 同じチャットの中で続けて呼び、それぞれの結果と最後に残る記憶を返す */
const runInSequence = async (name: string, calls: FunctionCallArgs[], persistentMemory?: Record<string, unknown>) => {
  const context: FunctionExecutionContext = { timestamp: 0, persistentMemory }
  const results: unknown[] = []
  for (const args of calls) results.push(structuredClone(await handlers.get(name)!(args, context)))
  return { results, persistentMemory: context.persistentMemory }
}

// AIに渡す定義、AIと画面に返す結果、保存される記憶の形は、既存のチャットと互換でなければならない
describe('関数の定義', () => {
  it('AIに渡す宣言と画面に出す説明が変わらない', () => {
    expect(functionToolDefinitions.map(({ declaration, meta }) => ({ declaration, meta }))).toMatchSnapshot()
  })
})

describe('記憶を使う関数の結果と保存内容', () => {
  const invalidNames = [undefined, '', 0, null]

  it('manageInventory', async () => {
    const base = { characterName: '勇者', itemName: '薬草' }
    expect(
      await runInSequence('manageInventory', [
        {},
        ...invalidNames.map((characterName) => ({ ...base, action: 'add', characterName })),
        ...invalidNames.map((itemName) => ({ ...base, action: 'add', itemName })),
        { ...base },
        { ...base, action: 'add', quantity: -1 },
        { ...base, action: 'add', quantity: '3' },
        { ...base, action: 'remove', quantity: '3' },
        { ...base, action: 'use' },
        { ...base, action: 'constructor' },
        { ...base, action: 'check' },
        { ...base, action: 'remove' },
        { ...base, action: 'add' },
        { ...base, action: 'add', quantity: 0 },
        { ...base, action: 'add', quantity: 3 },
        { ...base, action: 'add', quantity: 0.5 },
        { ...base, action: 'check', quantity: -1 },
        { ...base, action: 'remove', quantity: 2 },
        { ...base, action: 'remove', quantity: 100 },
        { ...base, action: 'check' },
        { ...base, action: 'remove', quantity: 1 },
        { ...base, action: 'add', itemName: '剣' },
        { ...base, action: 'add', characterName: '魔王' },
        { characterName: 7, itemName: 8, action: 'add' },
      ])
    ).toMatchSnapshot()
  })

  it('manageCharacterStatus', async () => {
    const base = { characterName: '勇者', statusKey: 'HP' }
    expect(
      await runInSequence('manageCharacterStatus', [
        {},
        ...invalidNames.map((characterName) => ({ ...base, action: 'get', characterName })),
        ...invalidNames.map((statusKey) => ({ ...base, action: 'get', statusKey })),
        { ...base },
        ...['set', 'increase', 'decrease'].flatMap((action) => [
          { ...base, action },
          { ...base, action, value: '10' },
        ]),
        { ...base, action: 'heal', value: 1 },
        { ...base, action: 'toString' },
        { ...base, action: 'get' },
        { ...base, action: 'increase', value: 5 },
        { ...base, action: 'set', value: 100 },
        { ...base, action: 'increase', value: 20 },
        { ...base, action: 'decrease', value: 150 },
        { ...base, action: 'set', value: 0 },
        { ...base, action: 'get', value: 'x' },
        { ...base, action: 'set', statusKey: 'MP', value: 1.5 },
        { ...base, action: 'decrease', characterName: '魔王', value: 3 },
      ])
    ).toMatchSnapshot()
  })

  it('manageFlags', async () => {
    const key = 'door'
    expect(
      await runInSequence('manageFlags', [
        {},
        { action: 'get' },
        { action: 'get', key: '' },
        { key },
        { action: 'set', key },
        { action: 'open', key },
        { action: 'get', key },
        { action: 'delete', key },
        { action: 'set', key, value: 'open' },
        { action: 'get', key, ttlMinutes: 5 },
        { action: 'toggle', key },
        { action: 'toggle', key },
        { action: 'set', key, value: { a: 1 } },
        { action: 'set', key, value: null },
        { action: 'set', key, value: false, ttlMinutes: 5 },
        { action: 'set', key, value: 'x', ttlMinutes: 0 },
        { action: 'set', key, value: 'x', ttlMinutes: '5' },
        { action: 'delete', key, ttlMinutes: 5 },
        { action: 'get', key },
        { action: 'increase', key: 'count' },
        { action: 'increase', key: 'count', value: '1' },
        { action: 'decrease', key: 'count', value: '1' },
        { action: 'increase', key: 'count', value: 3, ttlMinutes: 10 },
        { action: 'decrease', key: 'count', value: 5 },
        { action: 'set', key: 'text', value: 'x' },
        { action: 'increase', key: 'text', value: 2 },
        { action: 'set', key: 'text2', value: 'x' },
        { action: 'decrease', key: 'text2', value: 2 },
      ])
    ).toMatchSnapshot()
  })

  it('managePersistentMemory', async () => {
    expect(
      await runInSequence('managePersistentMemory', [
        {},
        { action: 'list' },
        { action: 'add' },
        { action: 'add', key: 'a' },
        { action: 'add', value: 1 },
        { action: 'get' },
        { action: 'delete' },
        { action: 'clear', key: 'a' },
        { action: 'add', key: 'a', value: 1 },
        { action: 'add', key: 'a', value: 'x' },
        { action: 'add', key: 'b', value: { c: [1] } },
        { action: 'add', key: 'n', value: null },
        { action: 'get', key: 'a' },
        { action: 'get', key: 'b' },
        { action: 'get', key: 'none' },
        { action: 'delete', key: 'none' },
        { action: 'list' },
        { action: 'delete', key: 'a' },
        { action: 'get', key: 'a' },
        { action: 'delete', key: 'a' },
        { action: 'list' },
      ])
    ).toMatchSnapshot()
  })

  it('manageScene', async () => {
    expect(
      await runInSequence('manageScene', [
        {},
        { action: 'jump' },
        { action: 'get' },
        { action: 'pop' },
        { action: 'set', location: '森', mood: 'dark', notes: undefined },
        { action: 'set' },
        { action: 'set', extra: 'そのまま残る' },
        { action: 'push', location: '城', timeOfDay: 'night' },
        { action: 'push' },
        { action: 'set', location: '' },
        { action: 'get' },
        { action: 'pop' },
        { action: 'pop' },
        { action: 'pop' },
        { action: 'push', location: undefined },
        { action: 'push', sceneId: 'end' },
        { action: 'pop' },
      ])
    ).toMatchSnapshot()
  })

  it('manageStyleProfile', async () => {
    const characterName = 'アリス'
    expect(
      await runInSequence('manageStyleProfile', [
        {},
        { action: 'set' },
        { action: 'get' },
        { action: 'remove' },
        { action: 'list' },
        { action: 'get', characterName },
        { action: 'set', characterName, profileName: 'pirate' },
        { action: 'set', characterName },
        { action: 'set', characterName, profileName: 'samurai' },
        { action: 'set', characterName, overrides: { firstPerson: '僕' } },
        { action: 'get', characterName },
        { action: 'set', characterName, profileName: 'polite', overrides: { politeness: 0.1, profileName: '独自' } },
        { action: 'set', characterName: 'ボブ', profileName: 'neutralNarration' },
        { action: 'set', characterName: 'ボブ', overrides: null },
      ])
    ).toMatchSnapshot()
  })

  it('manageGameDate', async () => {
    expect(
      await runInSequence('manageGameDate', [
        {},
        { action: 'rewind' },
        { action: 'getCurrentDay', days: 'x' },
        { action: 'passDays', days: 0 },
        { action: 'passDays', days: 1.5 },
        { action: 'passDays', days: '2' },
        { action: 'passDays', days: null },
        { action: 'passDays' },
        { action: 'passDays', days: 10 },
        { action: 'getCurrentDay' },
      ])
    ).toMatchSnapshot()
  })

  it('manageRelationship', async () => {
    const base = { sourceCharacter: '勇者', targetCharacter: '姫' }
    expect(
      await runInSequence('manageRelationship', [
        {},
        { action: 1, sourceCharacter: '勇者' },
        { action: 'get' },
        { action: 'get', sourceCharacter: 1, targetCharacter: '姫' },
        ...['get', 'set', 'increase', 'decrease', 'getAllAxes'].flatMap((action) => [
          { action, sourceCharacter: '勇者', value: 1 },
          { action, sourceCharacter: '勇者', targetCharacter: 1, value: 1 },
        ]),
        ...['set', 'increase', 'decrease'].map((action) => ({ ...base, action, value: '5' })),
        { ...base, action: 'hate' },
        { action: 'hate', sourceCharacter: '勇者' },
        { ...base, action: 'getAllAxes' },
        { action: 'getAllFromSource', sourceCharacter: '勇者' },
        { ...base, action: 'get' },
        { ...base, action: 'increase', value: 30 },
        { ...base, action: 'decrease', value: 50, clampMin: -10 },
        { ...base, action: 'set', value: 500, clampMax: 100 },
        { ...base, action: 'set', value: 500, clampMin: 200, clampMax: 100 },
        { ...base, action: 'set', axis: '信頼度', value: 5 },
        { ...base, action: 'set', axis: 3, value: 5 },
        { ...base, action: 'get', axis: '緊張度' },
        { ...base, action: 'set', targetCharacter: '魔王', value: -5, clampMin: '0' },
        { ...base, action: 'getAllAxes' },
        { ...base, action: 'getAllAxes', targetCharacter: '村人' },
        { action: 'getAllFromSource', sourceCharacter: '勇者' },
        { action: 'getAllFromSource', sourceCharacter: '姫' },
      ])
    ).toMatchSnapshot()
  })

  it('manageRelationship は日数の経過で減衰した値を返し、増減と設定のときだけ保存する', async () => {
    const base = { sourceCharacter: '勇者', targetCharacter: '姫', daysToDecay: 3, decayValue: -2 }
    const memory = {
      gameDay: 10,
      relationships: { 勇者: { 姫: { 好感度: { value: 50, lastUpdatedDay: 1 }, 信頼度: { value: 20, lastUpdatedDay: 7 } }, 魔王: { 好感度: { value: 1, lastUpdatedDay: 2 } } } },
    }
    expect(
      await runInSequence(
        'manageRelationship',
        [
          { ...base, action: 'get' },
          { ...base, action: 'get', axis: '信頼度' },
          { ...base, action: 'get', decayValue: undefined },
          { ...base, action: 'get', daysToDecay: '3' },
          { ...base, action: 'getAllAxes' },
          { ...base, action: 'getAllFromSource' },
          { ...base, action: 'increase', value: 10 },
          { ...base, action: 'get' },
          { ...base, action: 'decrease', targetCharacter: '魔王', value: 1 },
          { ...base, action: 'set', axis: '信頼度', value: 7 },
        ],
        memory
      )
    ).toMatchSnapshot()
  })

  it('保存済みの記憶が別の形でも、gameDayとsceneStackは初期値から始める', async () => {
    expect(await runInSequence('manageGameDate', [{ action: 'passDays' }], { gameDay: '5' })).toMatchSnapshot()
    expect(await runInSequence('manageScene', [{ action: 'get' }], { sceneStack: '森' })).toMatchSnapshot()
    expect(await runInSequence('manageRelationship', [{ action: 'getAllFromSource', sourceCharacter: '勇者' }], { gameDay: null })).toMatchSnapshot()
  })
})

describe('記憶を使わない関数の結果', () => {
  // 0, 0.1, ..., 0.9 を順に返し、乱数を引く順番と回数も固定する
  let randomCalls = 0
  let random: ReturnType<typeof spyOn<Math, 'random'>>

  beforeEach(() => {
    randomCalls = 0
    random = spyOn(Math, 'random').mockImplementation(() => (randomCalls++ % 10) / 10)
    setSystemTime(new Date('2025-01-02T15:04:05Z'))
  })

  afterEach(() => {
    random.mockRestore()
    setSystemTime()
  })

  it('getCurrentDateTime', async () => {
    expect(await runInSequence('getCurrentDateTime', [{}])).toMatchSnapshot()
  })

  it('rollDice', async () => {
    const expressions = [undefined, '', 'abc', '1d', '1d6+', '0d6', '101d6', '1d0', '1d1001', '1d6+10001', '1d6-10001', '3d6', ' 2D10+05 ', '1d6-0', '4d20-3', '10d1000+10000']
    expect(
      await runInSequence(
        'rollDice',
        expressions.map((expression) => ({ expression }))
      )
    ).toMatchSnapshot()
  })

  it('getRandomInteger', async () => {
    const range = { min: 1, max: 100 }
    expect(
      await runInSequence('getRandomInteger', [
        {},
        { min: 1 },
        { min: '1', max: 2 },
        { min: 2, max: 1 },
        ...[0, -1, 1.5, '2', null, 101].map((count) => ({ ...range, count })),
        range,
        { ...range, count: 12 },
        { min: -5, max: -5 },
      ])
    ).toMatchSnapshot()
  })

  it('getRandomChoice', async () => {
    const choiceList = ['a', 2, null, { b: 1 }]
    expect(
      await runInSequence('getRandomChoice', [
        {},
        { choiceList: [] },
        { choiceList: 'abc' },
        ...[0, -1, 1.5, '2', null, 101].map((choiceCount) => ({ choiceList, choiceCount })),
        { choiceList },
        { choiceList, choiceCount: 6 },
      ])
    ).toMatchSnapshot()
  })

  it('generateRandomString', async () => {
    expect(
      await runInSequence('generateRandomString', [
        {},
        ...[0, 1.5, '8', 129].map((stringLength) => ({ stringLength })),
        ...[0, 1.5, '8', null, 101].map((stringCount) => ({ stringLength: 5, stringCount })),
        { stringLength: 5, useUppercase: false, useLowercase: false, useNumbers: false },
        { stringLength: 10 },
        { stringLength: 10, stringCount: 2, useUppercase: false, useSymbols: true },
        { stringLength: 10, useLowercase: null, useNumbers: false },
      ])
    ).toMatchSnapshot()
  })

  it('manageTimer', async () => {
    const timerName = '契約テスト'
    expect(
      await runInSequence('manageTimer', [
        {},
        { action: 'check' },
        { timerName },
        { action: 'pause', timerName },
        { action: 'check', timerName },
        { action: 'stop', timerName },
        ...[undefined, 0, -1, '5'].map((durationMinutes) => ({ action: 'start', timerName, durationMinutes })),
        { action: 'start', timerName, durationMinutes: 1.5 },
        { action: 'check', timerName },
        { action: 'start', timerName, durationMinutes: 10 },
        { action: 'check', timerName },
      ])
    ).toMatchSnapshot()
    setSystemTime(new Date('2025-01-02T15:14:05Z'))
    expect(
      await runInSequence('manageTimer', [
        { action: 'check', timerName },
        { action: 'stop', timerName },
        { action: 'stop', timerName },
      ])
    ).toMatchSnapshot()
  })

  it('manageBackground', async () => {
    const image = { categoryName: '街', imageName: '夕暮れ' }
    expect(
      await runInSequence('manageBackground', [{}, image, { scene: '街' }, { ...image, scene: '街', imageName: '' }, { scene: '街', imageName: '夕暮れ' }, { ...image, scene: '街の夕方' }])
    ).toMatchSnapshot()
  })
})
