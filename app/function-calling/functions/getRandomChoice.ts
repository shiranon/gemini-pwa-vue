/**
 * リストの中からランダムに項目を選択する関数（重複あり）
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { LIMITS } from '~/constants/constants'
import { getRandomElement } from '~/function-calling/random'
import { defineTool, type ToolError } from '~/function-calling/tool'
import { isNonEmptyArray, isPositiveInteger } from '~/function-calling/validation'

export const getRandomChoice = defineTool<{ success: boolean; results: unknown[] } | ToolError>(
  'getRandomChoice',
  ({ choiceList, choiceCount = 1 }) => {
    if (!isNonEmptyArray<unknown>(choiceList)) return { error: "引数 'choiceList' は空でない配列である必要があります。" }
    if (!isPositiveInteger(choiceCount)) return { error: "引数 'choiceCount' は1以上の整数である必要があります。" }
    if (choiceCount > LIMITS.MAX_CHOICE_COUNT) return { error: `一度に選択できる個数は${LIMITS.MAX_CHOICE_COUNT}個までです。` }

    return { success: true, results: Array.from({ length: choiceCount }, () => getRandomElement(choiceList)) }
  },
  (message) => ({ error: `ランダム選択中にエラーが発生しました: ${message}` })
)

export const getRandomChoiceDeclaration: FunctionDeclaration = {
  name: 'getRandomChoice',
  description: '提供されたリストの中からランダムに項目を選択します。選択する個数も指定可能で、重複を許可して選択します。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      choiceList: {
        type: Type.ARRAY,
        description: '選択肢となる配列',
        items: {
          type: Type.STRING,
        },
      },
      choiceCount: {
        type: Type.INTEGER,
        description: '選択する項目の個数（デフォルト: 1、最大: 100）',
        minimum: 1,
        maximum: 100,
      },
    },
    required: ['choiceList'],
  },
}
