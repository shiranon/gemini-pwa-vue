/**
 * タイマーの開始・確認・停止を管理する関数。タイマーは保存せず、画面を閉じるまで保持する
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { defineTool, toText, unknownAction } from '~/function-calling/tool'

const MINUTE = 60 * 1000

const timers = new Map<unknown, { endTime: number; duration: number }>()

export const manageTimer = defineTool(
  'manageTimer',
  ({ action, timerName, durationMinutes }) => {
    if (!timerName) return { error: 'タイマー名(timerName)は必須です。' }
    const notFound = { error: `タイマー "${toText(timerName)}" が見つかりません。` }

    switch (action) {
      case 'start':
        if (typeof durationMinutes !== 'number' || durationMinutes <= 0) return { error: 'タイマーを開始するには、0より大きい分数(durationMinutes)が必要です。' }
        timers.set(timerName, { endTime: Date.now() + durationMinutes * MINUTE, duration: durationMinutes })
        return { action, timerName, status: '開始しました', duration: durationMinutes }

      case 'check': {
        const timer = timers.get(timerName)
        if (!timer) return notFound
        const remaining = Math.max(0, timer.endTime - Date.now())
        return { action, timerName, status: remaining > 0 ? '実行中' : '終了', remainingTime: Math.ceil(remaining / MINUTE), duration: timer.duration }
      }

      case 'stop':
        return timers.delete(timerName) ? { action, timerName, status: '停止しました' } : notFound

      default:
        return { error: unknownAction(action) }
    }
  },
  (message) => ({ error: `タイマー操作中にエラーが発生しました: ${message}` })
)

export const manageTimerDeclaration: FunctionDeclaration = {
  name: 'manageTimer',
  description: 'タイマーを管理します。開始、確認、停止の操作が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: '実行するアクション。「start」でタイマー開始、「check」で状態確認、「stop」で停止',
        enum: ['start', 'check', 'stop'],
      },
      timerName: {
        type: Type.STRING,
        description: 'タイマーを識別するための一意の名前',
      },
      durationMinutes: {
        type: Type.NUMBER,
        description: 'タイマーの期間（分単位）。startアクションで必須',
      },
    },
    required: ['action', 'timerName'],
  },
}
