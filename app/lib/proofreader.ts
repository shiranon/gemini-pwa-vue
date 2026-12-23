import { createUserContent } from '@google/genai'
import { generateText } from '~/lib/gemini'
import { logger } from '~/lib/logger'

export interface ProofreadOptions {
  apiKey: string
  model: string
  systemInstruction?: string
}

const DEFAULT_INSTRUCTION =
  'あなたは優れた日本語の校正者です。以下のテキストの誤字脱字、文法、語彙、読みやすさを改善し、意味を変えずに自然で明瞭な日本語に整えてください。出力は校正後の本文のみを返し、余計な説明は含めないでください。'

/** 日本語の文章をGeminiで校正する。校正できなかった場合は元の文章を返す */
export async function proofreadText(text: string, { apiKey, model, systemInstruction = '' }: ProofreadOptions): Promise<string> {
  const trimmed = text.trim()
  if (!trimmed) return ''

  logger.info('校正処理を実行', { component: 'proofreader', textLength: trimmed.length, model })

  const proofread = await generateText({
    apiKey,
    model,
    prompt: `以下のテキストを校正してください。出力は校正後の本文のみ:\n\n${trimmed}`,
    config: { systemInstruction: createUserContent(systemInstruction.trim() || DEFAULT_INSTRUCTION), thinkingConfig: { includeThoughts: false } },
  })
  return proofread || text
}
