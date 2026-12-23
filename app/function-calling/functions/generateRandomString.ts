/**
 * 指定された条件でランダムな文字列を生成する関数
 */

import { Type } from '@google/genai'
import type { FunctionCallArgs, FunctionDeclaration } from '~/types/function-calling'
import { CHARSETS, LIMITS } from '~/constants/constants'
import { getRandomString } from '~/function-calling/random'
import { defineTool, type ToolError } from '~/function-calling/tool'
import { isPositiveInteger } from '~/function-calling/validation'

const buildCharset = ({ useUppercase = true, useLowercase = true, useNumbers = true, useSymbols = false }: FunctionCallArgs): string =>
  [useUppercase && CHARSETS.UPPERCASE, useLowercase && CHARSETS.LOWERCASE, useNumbers && CHARSETS.DIGITS, useSymbols && CHARSETS.SYMBOLS].filter(Boolean).join('')

export const generateRandomString = defineTool<{ success: boolean; results: string[] } | ToolError>(
  'generateRandomString',
  (args) => {
    const { stringLength, stringCount = 1 } = args
    if (!isPositiveInteger(stringLength)) return { error: "引数 'stringLength' は1以上の整数である必要があります。" }
    if (stringLength > LIMITS.MAX_STRING_LENGTH) return { error: `一度に生成できる文字列の長さは${LIMITS.MAX_STRING_LENGTH}文字までです。` }
    if (!isPositiveInteger(stringCount)) return { error: "引数 'stringCount' は1以上の整数である必要があります。" }
    if (stringCount > LIMITS.MAX_STRING_COUNT) return { error: `一度に生成できる個数は${LIMITS.MAX_STRING_COUNT}個までです。` }

    const charset = buildCharset(args)
    if (!charset) return { error: '少なくとも1種類の文字セット（大文字、小文字、数字、記号）を有効にする必要があります。' }

    return { success: true, results: Array.from({ length: stringCount }, () => getRandomString(stringLength, charset)) }
  },
  (message) => ({ error: `ランダム文字列生成中にエラーが発生しました: ${message}` })
)

export const generateRandomStringDeclaration: FunctionDeclaration = {
  name: 'generateRandomString',
  description: '指定された条件でランダムな文字列を生成します。文字の種類（大文字、小文字、数字、記号）、長さ、生成個数を指定できます。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      stringLength: {
        type: Type.INTEGER,
        description: '生成する文字列の長さ（1-128文字）',
        minimum: 1,
        maximum: 128,
      },
      stringCount: {
        type: Type.INTEGER,
        description: '生成する文字列の個数（デフォルト: 1、最大: 100）',
        minimum: 1,
        maximum: 100,
      },
      useUppercase: {
        type: Type.BOOLEAN,
        description: '大文字英字を使用するか（デフォルト: true）',
      },
      useLowercase: {
        type: Type.BOOLEAN,
        description: '小文字英字を使用するか（デフォルト: true）',
      },
      useNumbers: {
        type: Type.BOOLEAN,
        description: '数字を使用するか（デフォルト: true）',
      },
      useSymbols: {
        type: Type.BOOLEAN,
        description: '記号を使用するか（デフォルト: false）',
      },
    },
    required: ['stringLength'],
  },
}
