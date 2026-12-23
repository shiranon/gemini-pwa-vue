import { beforeEach, describe, expect, it, mock } from 'bun:test'

const images: { name: string; categoryId: string }[] = []
const categories: { id: string; name: string }[] = []
const readImages = mock(() => Promise.resolve({ success: true, data: images }))

mock.module('~/lib/database', () => ({
  dbGetAllBackgroundImages: readImages,
  dbGetAllBackgroundCategories: () => Promise.resolve({ success: true, data: categories }),
}))

const { useFunctionCalling } = await import('~/composables/useFunctionCalling')
const functionCalling = useFunctionCalling()

const context = () => ({ timestamp: 0, persistentMemory: {} as Record<string, unknown> })
const enabledNames = () => functionCalling.getEnabledFunctionDeclarations().map(({ name }) => name)
const backgroundDeclaration = () => functionCalling.functionRegistry.get('manageBackground')?.declaration

describe('useFunctionCalling', () => {
  beforeEach(async () => {
    images.length = 0
    categories.length = 0
    readImages.mockClear()
    await functionCalling.refreshManageBackgroundDeclaration()
    functionCalling.setFunctionEnablement([])
  })

  it('全ての関数を決まった順番で登録する', () => {
    expect(functionCalling.getFunctionRegistryEntries().map(({ name }) => name)).toEqual([
      'getCurrentDateTime',
      'rollDice',
      'manageTimer',
      'managePersistentMemory',
      'manageCharacterStatus',
      'manageInventory',
      'manageScene',
      'manageFlags',
      'manageGameDate',
      'getRandomInteger',
      'getRandomChoice',
      'generateRandomString',
      'manageRelationship',
      'manageStyleProfile',
      'manageBackground',
    ])
  })

  it('画面に出す説明を登録内容に持つ', () => {
    expect(functionCalling.functionRegistry.get('manageBackground')?.meta).toMatchSnapshot()
  })

  it('選んだ関数だけをAIに渡し、知らない名前は無視する', () => {
    functionCalling.setFunctionEnablement(['manageScene', 'rollDice', '存在しない関数'])
    expect(enabledNames()).toEqual(['rollDice', 'manageScene'])

    functionCalling.setFunctionEnablement(['manageFlags'])
    expect(enabledNames()).toEqual(['manageFlags'])
  })

  it('関数を実行し、書き換えた記憶を結果と一緒に返す', async () => {
    functionCalling.setFunctionEnablement(['manageGameDate'])
    const call = { name: 'manageGameDate', args: { action: 'passDays', days: 2 } }
    const executionContext = context()

    const result = await functionCalling.executeFunction(call, executionContext)

    expect(result).toEqual({
      name: call.name,
      args: call.args,
      result: { success: true, currentDay: 3, message: '2日が経過し、3日目になりました。' },
      executionTime: expect.any(Number),
      context: { timestamp: 0, persistentMemory: { gameDay: 3 } },
    })
    expect(result.context).toBe(executionContext)
  })

  it('存在しない関数と無効な関数は、実行せずに理由を返す', async () => {
    const run = (name: string) => functionCalling.executeFunction({ name, args: { expression: '1d6' } }, context())

    expect(await run('存在しない関数')).toEqual({
      name: '存在しない関数',
      args: { expression: '1d6' },
      result: null,
      error: '関数が見つかりません: 存在しない関数',
      executionTime: expect.any(Number),
      context: context(),
    })
    expect(await run('rollDice')).toMatchObject({ result: null, error: '関数が無効化されています: rollDice' })
  })

  it('背景画像の一覧を宣言に反映し、有効・無効は変えない', async () => {
    expect(backgroundDeclaration()).toMatchSnapshot()

    functionCalling.setFunctionEnablement(['manageBackground'])
    categories.push({ id: 'c1', name: '街' })
    images.push({ name: '夕暮れ', categoryId: 'c1' }, { name: '森', categoryId: '消えたカテゴリー' })
    await functionCalling.refreshManageBackgroundDeclaration()

    expect(backgroundDeclaration()).toMatchSnapshot()
    expect(enabledNames()).toEqual(['manageBackground'])
  })

  it('背景画像を読み込めないときは、画像なしの宣言にする', async () => {
    readImages.mockRejectedValueOnce(new Error('DBを開けません'))
    await functionCalling.refreshManageBackgroundDeclaration()
    expect(backgroundDeclaration()?.description).toContain('現在利用可能な背景画像はありません')

    readImages.mockResolvedValueOnce({ success: false, data: images })
    await functionCalling.refreshManageBackgroundDeclaration()
    expect(backgroundDeclaration()?.description).toContain('現在利用可能な背景画像はありません')
  })
})
