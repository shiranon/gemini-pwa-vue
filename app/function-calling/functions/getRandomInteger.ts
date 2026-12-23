/**
 * 指定された範囲内のランダムな整数を生成する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { LIMITS } from '~/constants/constants'
import { getRandomInt } from '~/function-calling/random'
import { defineTool, type ToolError } from '~/function-calling/tool'
import { isInteger, isPositiveInteger } from '~/function-calling/validation'

export const getRandomInteger = defineTool<{ success: boolean; results: number[] } | ToolError>(
  'getRandomInteger',
  ({ min, max, count = 1 }) => {
    if (!isInteger(min) || !isInteger(max)) return { error: "引数 'min' と 'max' は整数である必要があります。" }
    if (min > max) return { error: "引数 'min' は 'max' 以下である必要があります。" }
    if (!isPositiveInteger(count)) return { error: "引数 'count' は1以上の整数である必要があります。" }
    if (count > LIMITS.MAX_INTEGER_COUNT) return { error: `一度に生成できる個数は${LIMITS.MAX_INTEGER_COUNT}個までです。` }

    return { success: true, results: Array.from({ length: count }, () => getRandomInt(min, max)) }
  },
  (message) => ({ error: `内部エラーが発生しました: ${message}` })
)

export const getRandomIntegerDeclaration: FunctionDeclaration = {
  name: 'getRandomInteger',
  description: '指定された範囲内のランダムな整数を生成します。最小値、最大値、生成個数を指定できます。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      min: {
        type: Type.NUMBER,
        description: '乱数の最小値（整数）',
      },
      max: {
        type: Type.NUMBER,
        description: '乱数の最大値（整数）',
      },
      count: {
        type: Type.NUMBER,
        description: '生成する乱数の個数（デフォルト: 1、最大: 100）',
        minimum: 1,
        maximum: 100,
      },
    },
    required: ['min', 'max'],
  },
}
