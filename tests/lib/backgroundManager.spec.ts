import { beforeEach, describe, expect, it, mock } from 'bun:test'
import type { ChatMessage } from '~/types/chat'
import type { BackgroundImageRecord, DatabaseOperationResult } from '~/types/database'

const findImage = mock(async (_category: string, _name: string): Promise<DatabaseOperationResult<BackgroundImageRecord | null>> => ({ success: true, data: null }))
mock.module('~/lib/database', () => ({ dbGetBackgroundImageByNames: findImage }))

const { extractBackgroundSelectionFromMessage, getBackgroundImageDataUrl, getLatestAssistantMessage } = await import('~/lib/backgroundManager')

const message = (overrides: Partial<ChatMessage> = {}): ChatMessage => ({ role: 'assistant', content: '', timestamp: 1, ...overrides })
const functionResult = (result: unknown, name = 'manageBackground') => ({ name, args: {}, result })
const selection = (value: unknown) => functionResult({ success: true, data: { selectionResult: value } })
const image = (base64Data: string): BackgroundImageRecord => ({ id: 'i', categoryId: 'c', name: '森', mimeType: 'image/png', base64Data, size: 1, createdAt: 1, updatedAt: 1 })

beforeEach(() => {
  findImage.mockReset()
})

describe('extractBackgroundSelectionFromMessage', () => {
  const chosen = { categoryName: '屋外', imageName: '森', selectionResult: '屋外/森' }

  it('manageBackground の結果からカテゴリー名と画像名を取り出す', () => {
    expect(extractBackgroundSelectionFromMessage(message({ functionResults: [selection(chosen)] }))).toEqual({ categoryName: '屋外', imageName: '森' })
  })

  it('他の関数や失敗した結果は飛ばして探す', () => {
    const functionResults = [functionResult({ data: { selectionResult: chosen } }, 'rollDice'), functionResult(null), functionResult({ success: false }), selection(chosen)]
    expect(extractBackgroundSelectionFromMessage(message({ functionResults }))).toEqual({ categoryName: '屋外', imageName: '森' })
  })

  it.each([
    ['結果がない', []],
    ['data がない', [functionResult({ success: true })]],
    ['選択結果がオブジェクトではない', [selection('屋外/森')]],
    ['画像名が文字列ではない', [selection({ categoryName: '屋外', imageName: 1 })]],
  ])('%s場合は null を返す', (_label, functionResults) => {
    expect(extractBackgroundSelectionFromMessage(message({ functionResults }))).toBeNull()
  })

  it('assistant 以外のメッセージ・関数の結果がないメッセージでは null を返す', () => {
    expect(extractBackgroundSelectionFromMessage(message({ role: 'user', functionResults: [selection(chosen)] }))).toBeNull()
    expect(extractBackgroundSelectionFromMessage(message())).toBeNull()
  })
})

describe('getBackgroundImageDataUrl', () => {
  it('保存された画像の Data URL を返す', async () => {
    findImage.mockResolvedValue({ success: true, data: image('AAAA') })
    expect(await getBackgroundImageDataUrl('屋外', '森')).toBe('data:image/png;base64,AAAA')
    expect(findImage).toHaveBeenCalledWith('屋外', '森')
  })

  it('存在しない画像・取得エラー・例外では null を返す', async () => {
    findImage.mockResolvedValueOnce({ success: true, data: null })
    expect(await getBackgroundImageDataUrl('屋外', '海')).toBeNull()
    findImage.mockResolvedValueOnce({ success: false, error: 'DBエラー' })
    expect(await getBackgroundImageDataUrl('屋外', '森')).toBeNull()
    findImage.mockRejectedValueOnce(new Error('DBエラー'))
    expect(await getBackgroundImageDataUrl('屋外', '森')).toBeNull()
  })

  it('大きすぎる画像では null を返す', async () => {
    findImage.mockResolvedValueOnce({ success: true, data: image('A'.repeat(13_107_200)) })
    expect(await getBackgroundImageDataUrl('屋外', '森')).not.toBeNull()
    findImage.mockResolvedValueOnce({ success: true, data: image('A'.repeat(13_107_201)) })
    expect(await getBackgroundImageDataUrl('屋外', '森')).toBeNull()
  })
})

describe('getLatestAssistantMessage', () => {
  it('最後の assistant メッセージを返す', () => {
    const messages = [message({ content: '1' }), message({ content: '2' }), message({ content: '3', role: 'user' })]
    expect(getLatestAssistantMessage(messages)?.content).toBe('2')
  })

  it('assistant メッセージがなければ null を返す', () => {
    expect(getLatestAssistantMessage([message({ role: 'user' })])).toBeNull()
    expect(getLatestAssistantMessage([])).toBeNull()
  })
})
