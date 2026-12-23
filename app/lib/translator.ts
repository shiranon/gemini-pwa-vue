import { z } from 'zod'
import { generateText } from '~/lib/gemini'

/** サーバー側の関数の実行時間上限 (30秒) に合わせる */
const DEEPL_PROXY_TIMEOUT_MS = 30_000

const DEFAULT_MODEL = 'gemini-2.0-flash-lite'

const deeplSuccessSchema = z.object({ text: z.string() })
const deeplErrorSchema = z.object({ error: z.string() })

export interface TranslateThoughtsOptions {
  provider: 'gemini' | 'deepl'
  text: string
  settings: { apiKey: string; thoughtTranslationModel?: string; deeplApiKey?: string }
}

/**
 * DeepLはブラウザからの直接呼び出し (CORS) を許可しないため、同一オリジンのサーバーAPIを経由する。
 * APIキーは利用者のブラウザに保存されたものをリクエスト本文で送っており、秘匿にはならない。
 */
async function translateWithDeepl(text: string, apiKey: string | undefined): Promise<string> {
  const response = await fetch('/api/translate/deepl', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, apiKey }),
    signal: AbortSignal.timeout(DEEPL_PROXY_TIMEOUT_MS),
  })
  // 関数に届かなかった場合など、JSON以外が返ることもある
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const failure = deeplErrorSchema.safeParse(body)
    throw new Error(failure.success ? failure.data.error : `DeepL翻訳に失敗しました (HTTP ${response.status})`)
  }
  const success = deeplSuccessSchema.safeParse(body)
  if (!success.success) throw new Error('DeepL翻訳の応答が想定外の形式でした')
  return success.data.text
}

/** 思考プロセスを日本語に翻訳する */
export async function translateThoughts({ provider, text, settings }: TranslateThoughtsOptions): Promise<string> {
  if (!text.trim()) return ''
  const { apiKey, thoughtTranslationModel = '', deeplApiKey } = settings
  if (provider === 'deepl') return await translateWithDeepl(text, deeplApiKey)

  return await generateText({
    apiKey,
    model: thoughtTranslationModel || DEFAULT_MODEL,
    prompt: `Translate the following text into natural Japanese. Only output the translation without explanations or quotes.\n\n${text}`,
  })
}
