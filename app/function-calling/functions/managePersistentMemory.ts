/**
 * 現在のチャットセッションに紐づく永続メモリを、AIが直接読み書きする関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { openMemory, type Memory } from '~/function-calling/memory'
import { defineTool, toText, unknownAction } from '~/function-calling/tool'

interface PersistentMemoryResult {
  success: boolean
  message?: string
  key?: unknown
  value?: unknown
  count?: number
  keys?: string[]
  error?: string
}

const fail = (error: string) => ({ success: false, error })

const notFound = (key: unknown) => ({ success: false, message: `キー「${toText(key)}」は見つかりませんでした。` })

const getValue = (memory: Memory, key: unknown) => {
  if (!key) return fail("getアクションには 'key' が必要です。")
  const name = toText(key)
  return name in memory ? { success: true, key, value: memory[name] } : notFound(key)
}

const deleteValue = (memory: Memory, key: unknown) => {
  if (!key) return fail("deleteアクションには 'key' が必要です。")
  const name = toText(key)
  if (!(name in memory)) return notFound(key)
  memory[name] = undefined
  return { success: true, message: `キー「${name}」を削除しました。` }
}

export const managePersistentMemory = defineTool<PersistentMemoryResult>(
  'managePersistentMemory',
  ({ action, key, value }, context) => {
    if (!action) return fail("引数 'action' は必須です。")
    const memory = openMemory(context)

    switch (action) {
      case 'add':
        if (!key || value === undefined) return fail("addアクションには 'key' と 'value' が必要です。")
        memory[toText(key)] = value
        return { success: true, message: `キー「${toText(key)}」に値を保存しました。` }

      case 'get':
        return getValue(memory, key)

      case 'delete':
        return deleteValue(memory, key)

      case 'list': {
        const keys = Object.keys(memory).filter((name) => memory[name] !== undefined)
        return { success: true, count: keys.length, keys }
      }

      default:
        return fail(unknownAction(action))
    }
  },
  (message) => fail(`内部エラーが発生しました: ${message}`)
)

export const managePersistentMemoryDeclaration: FunctionDeclaration = {
  name: 'managePersistentMemory',
  description: '現在のチャットセッションに紐づく永続メモリを管理します。キーと値のペアを追加、取得、削除、一覧表示が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: '実行するアクション。add（追加）、get（取得）、delete（削除）、list（一覧表示）のいずれか',
        enum: ['add', 'get', 'delete', 'list'],
      },
      key: {
        type: Type.STRING,
        description: '操作対象のキー（add、get、delete時に必須）',
      },
      value: {
        type: Type.STRING,
        description: '保存する値（add時に必須）。文字列、数値、真偽値など任意の型の値を文字列として保存',
      },
    },
    required: ['action'],
  },
}
