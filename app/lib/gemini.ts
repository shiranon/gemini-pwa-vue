/**
 * チャット以外で使う Gemini の機能
 */

import { createUserContent, FinishReason, GoogleGenAI, type GenerateContentConfig } from '@google/genai'
import { logger } from '~/lib/logger'

export interface GenerateTextOptions {
  apiKey: string
  model: string
  prompt: string
  config?: GenerateContentConfig
}

/** 指示を1回送り、返ってきた文章を返す。途中で切れた文章は使わず、空文字を返す */
export const generateText = async ({ apiKey, model, prompt, config }: GenerateTextOptions): Promise<string> => {
  const { models } = new GoogleGenAI({ apiKey })
  const { candidates } = await models.generateContent({ model, contents: [createUserContent(prompt)], config })
  const [candidate] = candidates ?? []
  const parts = candidate?.content?.parts ?? []

  if (parts.length === 0 || candidate?.finishReason === FinishReason.MAX_TOKENS) {
    logger.warn('Geminiの応答が不完全です', { component: 'gemini', model, finishReason: candidate?.finishReason, partCount: parts.length })
    return ''
  }
  return parts
    .map(({ text }) => text ?? '')
    .join('')
    .trim()
}

/** 利用できる Gemini のモデル名を取得する */
export const listGeminiModels = async (apiKey: string): Promise<string[]> => {
  const { models } = new GoogleGenAI({ apiKey })
  const names = new Set<string>()
  for await (const { name } of await models.list()) {
    if (name?.includes('gemini')) names.add(name.replace(/^models\//, ''))
  }
  return [...names]
}
