import { expect, it, mock } from 'bun:test'

const images = Promise.withResolvers<{ success: boolean; data: { name: string; categoryId: string }[] }>()

mock.module('~/lib/database', () => ({
  dbGetAllBackgroundImages: () => images.promise,
  dbGetAllBackgroundCategories: () => Promise.resolve({ success: true, data: [{ id: 'c1', name: '街' }] }),
}))

const { useFunctionCalling } = await import('~/composables/useFunctionCalling')

it('背景画像を読み込む前に選択を反映しても、背景の関数が無効に戻らない', async () => {
  const { setFunctionEnablement, functionRegistry } = useFunctionCalling()
  setFunctionEnablement(['manageBackground'])

  images.resolve({ success: true, data: [{ name: '夕暮れ', categoryId: 'c1' }] })
  await Bun.sleep(5)

  expect(functionRegistry.get('manageBackground')?.declaration.description).toContain('"街/夕暮れ"')
  expect(functionRegistry.get('manageBackground')?.enabled).toBe(true)
})
