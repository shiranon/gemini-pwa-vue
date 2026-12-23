import { describe, expect, it } from 'bun:test'
import { Type } from '@google/genai'
import { parseToolArguments, toJsonSchema, toToolDefinitions, toToolPayload } from '~/lib/chat/toolSchema'

describe('toJsonSchema', () => {
  it('入れ子のスキーマも含めて、型名を小文字にする', () => {
    const schema = {
      type: Type.OBJECT,
      description: '持ち物',
      properties: {
        name: { type: Type.STRING, enum: ['剣', '盾'] },
        count: { type: Type.INTEGER },
        tags: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { isRare: { type: Type.BOOLEAN } } } },
      },
      required: ['name'],
    }

    expect(toJsonSchema(schema)).toEqual({
      type: 'object',
      description: '持ち物',
      properties: {
        name: { type: 'string', enum: ['剣', '盾'] },
        count: { type: 'integer' },
        tags: { type: 'array', items: { type: 'object', properties: { isRare: { type: 'boolean' } } } },
      },
      required: ['name'],
    })
  })

  it('「type」や「items」という名前の引数を、スキーマの項目と取り違えない', () => {
    const schema = { type: Type.OBJECT, properties: { type: { type: Type.STRING }, items: { type: Type.NUMBER } } }
    expect(toJsonSchema(schema)).toEqual({ type: 'object', properties: { type: { type: 'string' }, items: { type: 'number' } } })
  })
})

it('引数のない関数は、空のオブジェクトを受け取る定義にする', () => {
  expect(toToolDefinitions([{ name: 'roll', description: 'ダイス' }, { description: '名前なし' }])).toEqual([{ name: 'roll', description: 'ダイス', parameters: { type: 'object', properties: {} } }])
})

describe('toToolPayload', () => {
  it.each([
    [{ result: { total: 3 } }, { total: 3 }],
    [{ result: '成功' }, { result: '成功' }],
    [{ result: 0 }, { result: 0 }],
    [{ result: [1] }, { result: [1] }],
    [{ result: null, error: '失敗' }, { error: '失敗' }],
    [{ result: null }, {}],
  ])('%j を %j にする', (result, payload) => {
    expect(toToolPayload(result)).toEqual(payload)
  })
})

describe('parseToolArguments', () => {
  it.each([
    ['{"expression":"1d6"}', { expression: '1d6' }],
    ['', {}],
    ['{"expression":', {}],
    ['[1]', {}],
    ['null', {}],
  ])('%j を %j として読む', (json, args) => {
    expect(parseToolArguments(json)).toEqual(args)
  })
})
