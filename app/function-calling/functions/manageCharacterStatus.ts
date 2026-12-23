/**
 * キャラクターのステータス（HP, MPなど）を管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { openMemory, openSection } from '~/function-calling/memory'
import { defineTool, findNumberChange, toText, unknownAction, withDefault } from '~/function-calling/tool'

const describeChange = (action: unknown, value: number, newValue: number): string => {
  if (action === 'increase') return `が${value}上昇し、${newValue}になりました。`
  if (action === 'decrease') return `が${value}減少し、${newValue}になりました。`
  return `を${newValue}に設定しました。`
}

export const manageCharacterStatus = defineTool(
  'manageCharacterStatus',
  (args, context) => {
    const { characterName, action, statusKey, value } = args
    if (![characterName, action, statusKey].every(Boolean)) return { error: "引数 'characterName', 'action', 'statusKey' は必須です。" }

    const character = toText(characterName)
    const key = toText(statusKey)
    const openStatus = () => openSection(openMemory(context), `character_${character}`)

    const change = findNumberChange(action)
    if (change) {
      if (typeof value !== 'number') return { error: `アクション '${toText(action)}' には数値型の 'value' が必要です。` }
      const status = openStatus()
      const oldValue = withDefault(status[key], 0)
      const newValue = change(Number(oldValue), value)
      status[key] = newValue
      return { characterName, statusKey, action, oldValue, newValue, message: `${character}の${key}${describeChange(action, value, newValue)}` }
    }

    const currentValue = withDefault(openStatus()[key], 0)
    if (action === 'get') return { characterName, statusKey, action, value: currentValue, message: `${character}の現在の${key}は${toText(currentValue)}です。` }
    return { error: unknownAction(action) }
  },
  (message) => ({ error: `キャラクターステータス操作中にエラーが発生しました: ${message}` })
)

export const manageCharacterStatusDeclaration: FunctionDeclaration = {
  name: 'manageCharacterStatus',
  description: 'キャラクターのステータス（HP, MPなど）を管理します。設定、増加、減少、取得の操作が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      characterName: {
        type: Type.STRING,
        description: '操作対象のキャラクター名',
      },
      action: {
        type: Type.STRING,
        description: '実行するアクション。「set」で設定、「increase」で増加、「decrease」で減少、「get」で取得',
        enum: ['set', 'increase', 'decrease', 'get'],
      },
      statusKey: {
        type: Type.STRING,
        description: '操作対象のステータス名（例: "HP", "MP", "ATK", "DEF"）',
      },
      value: {
        type: Type.NUMBER,
        description: 'set、increase、decreaseアクションで使用する数値',
      },
    },
    required: ['characterName', 'action', 'statusKey'],
  },
}
