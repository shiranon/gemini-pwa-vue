import { createUserContent } from '@google/genai'
import { generateText } from '~/lib/gemini'
import { logger } from '~/lib/logger'

export interface SummaryOptions {
  apiKey: string
  model: string
  systemInstruction?: string
}

const DEFAULT_INSTRUCTION =
  'あなたは優秀な要約者です。与えられた会話履歴を簡潔で分かりやすい要約にまとめてください。重要なポイントや決定事項、次のアクションなどを明確に示してください。要約のみを出力し、余計な説明は不要です。'

/** チャット履歴をGeminiで要約する。要約できなかった場合は空文字を返す */
export async function summarizeChatHistory(messages: Array<{ role: string; content: string }> | null | undefined, { apiKey, model, systemInstruction = '' }: SummaryOptions): Promise<string> {
  if (!messages?.length) return ''

  logger.info('要約処理を実行', { component: 'summary', messageCount: messages.length, model })

  const chatHistory = messages.map(({ role, content }) => `${role === 'user' ? 'ユーザー' : 'アシスタント'}: ${content}`).join('\n\n')
  return await generateText({
    apiKey,
    model,
    prompt: `以下の会話履歴を要約してください:\n\n${chatHistory}`,
    config: { systemInstruction: createUserContent(systemInstruction.trim() || DEFAULT_INSTRUCTION), thinkingConfig: { includeThoughts: false } },
  })
}
