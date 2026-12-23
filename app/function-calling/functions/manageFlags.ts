/**
 * 物語のフラグやカウンターを管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { openMemory } from '~/function-calling/memory'
import { defineTool, findNumberChange, toText, unknownAction, withDefault } from '~/function-calling/tool'

interface FlagResult {
  success: boolean
  key: unknown
  oldValue?: unknown
  newValue?: unknown
  message: string
  error?: string
}

const fail = (key: unknown, message: string) => ({ success: false, key: withDefault(key, ''), message, error: message })

const describeFlag = (flag: string, value: unknown): string => (value === undefined ? `フラグ「${flag}」は設定されていません。` : `フラグ「${flag}」の現在の値は「${toText(value)}」です。`)

// 期限が来ても消す処理はなく、AIへの案内だけを付ける
const describeTtl = (minutes: unknown): string => (typeof minutes === 'number' && minutes > 0 ? ` (${minutes}分後に自動消滅します)` : '')

const changeCounter = (action: unknown, currentValue: unknown, value: unknown) => {
  const change = findNumberChange(action)
  if (!change || typeof value !== 'number') return undefined
  const oldValue = typeof currentValue === 'number' ? currentValue : 0
  const newValue = change(oldValue, value)
  return { oldValue, newValue, summary: `${value}${action === 'increase' ? '増加' : '減少'}し、「${newValue}」になりました。` }
}

export const manageFlags = defineTool<FlagResult>(
  'manageFlags',
  ({ action, key, value, ttlMinutes }, context) => {
    if (!key || !action) return fail(key, "引数 'key' と 'action' は必須です。")

    const memory = openMemory(context)
    const flag = toText(key)
    const currentValue = memory[flag]
    const succeed = (oldValue: unknown, newValue: unknown, message: string) => ({ success: true, key, oldValue, newValue, message: message + describeTtl(ttlMinutes) })

    switch (action) {
      case 'set':
        if (value === undefined) return fail(key, "アクション 'set' には 'value' が必要です。")
        memory[flag] = value
        return succeed(currentValue, value, `フラグ「${flag}」を「${toText(value)}」に設定しました。`)

      case 'get':
        return { success: true, key, oldValue: currentValue, newValue: currentValue, message: describeFlag(flag, currentValue) }

      case 'toggle': {
        const newValue = currentValue !== true
        memory[flag] = newValue
        return succeed(currentValue, newValue, `フラグ「${flag}」を「${newValue}」に切り替えました。`)
      }

      case 'increase':
      case 'decrease': {
        const counter = changeCounter(action, currentValue, value)
        if (!counter) return fail(key, `アクション '${toText(action)}' には数値型の 'value' が必要です。`)
        memory[flag] = counter.newValue
        return succeed(counter.oldValue, counter.newValue, `カウンター「${flag}」が${counter.summary}`)
      }

      case 'delete':
        if (!(flag in memory)) return { success: false, key, message: `フラグ「${flag}」は存在しません。` }
        Reflect.deleteProperty(memory, flag)
        return succeed(currentValue, undefined, `フラグ「${flag}」を削除しました。`)

      default:
        return fail(key, unknownAction(action))
    }
  },
  (message, { key }) => fail(key, `内部エラーが発生しました: ${message}`)
)

export const manageFlagsDeclaration: FunctionDeclaration = {
  name: 'manageFlags',
  description: '物語のフラグやカウンターを管理します。フラグの設定・取得・切り替え、カウンターの増減、削除が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: '実行するアクション。set（設定）、get（取得）、toggle（切り替え）、increase（増加）、decrease（減少）、delete（削除）のいずれか',
        enum: ['set', 'get', 'toggle', 'increase', 'decrease', 'delete'],
      },
      key: {
        type: Type.STRING,
        description: 'フラグを識別するための一意のキー',
      },
      value: {
        type: Type.STRING,
        description: 'set、increase、decreaseで使用する値。setの場合は任意の型、increase/decreaseの場合は数値である必要があります',
      },
      ttlMinutes: {
        type: Type.NUMBER,
        description: 'フラグが自動的に消滅するまでの時間（分単位）。省略可能',
      },
    },
    required: ['action', 'key'],
  },
}
