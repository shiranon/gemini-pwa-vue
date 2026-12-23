/**
 * ダイス式（例: 2d10+5）を読み取り、ダイスロールを実行する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { LIMITS } from '~/constants/constants'
import { getRandomInt } from '~/function-calling/random'
import { defineTool, toText } from '~/function-calling/tool'
import { isIntegerInRange } from '~/function-calling/validation'

const DICE_PATTERN = /^(\d+)d(\d+)(?:([+-])(\d+))?$/i

const parseDice = (expression: string) => {
  const match = DICE_PATTERN.exec(expression.trim())
  if (!match) return undefined
  const [, count, sides, operator = '', amount = '0'] = match
  return { count: Number(count), sides: Number(sides), operator, amount: Number(amount) }
}

export const rollDice = defineTool(
  'rollDice',
  ({ expression }) => {
    if (!expression) return { error: 'ダイス式が指定されていません。' }

    const dice = parseDice(toText(expression))
    if (!dice) return { error: '無効なダイス形式です。「(個数)d(面数)+(補正値)」の形式で指定してください。(例: 1d6, 2d10+5)' }

    const { count, sides, operator, amount } = dice
    if (!isIntegerInRange(count, 1, LIMITS.MAX_DICE_COUNT)) return { error: `ダイスの個数は1個から${LIMITS.MAX_DICE_COUNT}個までです。` }
    if (!isIntegerInRange(sides, 1, LIMITS.MAX_DICE_SIDES)) return { error: `ダイスの面数は1面から${LIMITS.MAX_DICE_SIDES}面までです。` }
    if (amount > LIMITS.MAX_DICE_MODIFIER) return { error: `補正値は${LIMITS.MAX_DICE_MODIFIER}までです。` }

    const rolls = Array.from({ length: count }, () => getRandomInt(1, sides))
    const sum = rolls.reduce((total, roll) => total + roll, 0)
    return { expression, rolls, sum, modifier: operator ? `${operator}${amount}` : 'なし', total: operator === '-' ? sum - amount : sum + amount }
  },
  (message) => ({ error: `ダイスロール中に予期せぬエラーが発生しました: ${message}` })
)

export const rollDiceDeclaration: FunctionDeclaration = {
  name: 'rollDice',
  description: 'ダイスロールを実行します。「(個数)d(面数)+(補正値)」の形式でダイス式を指定してください。例: 1d6, 2d10+5',
  parameters: {
    type: Type.OBJECT,
    properties: {
      expression: {
        type: Type.STRING,
        description: 'ダイスロールの式。「(個数)d(面数)+(補正値)」の形式。例: 1d6, 2d10+5',
      },
    },
    required: ['expression'],
  },
}
