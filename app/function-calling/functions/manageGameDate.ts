/**
 * ゲーム内の経過日数を管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { openGameDay, openMemory } from '~/function-calling/memory'
import { defineTool, unknownAction } from '~/function-calling/tool'
import { isPositiveInteger } from '~/function-calling/validation'

export const manageGameDate = defineTool(
  'manageGameDate',
  ({ action, days = 1 }, context) => {
    if (!action) return { error: "引数 'action' は必須です。" }

    const memory = openMemory(context)
    const today = openGameDay(memory)

    switch (action) {
      case 'passDays': {
        if (!isPositiveInteger(days)) return { error: '経過させる日数(days)は1以上の整数である必要があります。' }
        const currentDay = today + days
        memory.gameDay = currentDay
        return { success: true, currentDay, message: `${days}日が経過し、${currentDay}日目になりました。` }
      }

      case 'getCurrentDay':
        return { success: true, currentDay: today, message: `現在は${today}日目です。` }

      default:
        return { error: unknownAction(action) }
    }
  },
  (message) => ({ error: `内部エラーが発生しました: ${message}` })
)

export const manageGameDateDeclaration: FunctionDeclaration = {
  name: 'manageGameDate',
  description: 'ゲーム内の経過日数を管理します。日数の経過、現在の日数取得が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: '実行するアクション（"passDays": 日数を経過させる、"getCurrentDay": 現在の日数を取得する）',
        enum: ['passDays', 'getCurrentDay'],
      },
      days: {
        type: Type.NUMBER,
        description: '経過させる日数（passDaysアクション時のみ使用、デフォルト: 1）',
        minimum: 1,
      },
    },
    required: ['action'],
  },
}
