import { z } from 'zod'

const FREE_API_HOST = 'https://api-free.deepl.com'
const PRO_API_HOST = 'https://api.deepl.com'
/** 無料プランのAPIキーは末尾が `:fx` になる */
const FREE_KEY_SUFFIX = ':fx'
/** DeepLの上限はリクエスト全体で128KiB */
const MAX_TEXT_LENGTH = 100_000
const MAX_KEY_LENGTH = 200
/** nuxt.config.ts の maxDuration より短くし、関数が打ち切られる前に504を返す */
const DEEPL_TIMEOUT_MS = 20_000

const requestSchema = z.object({
  text: z
    .string('翻訳するテキストがありません')
    .max(MAX_TEXT_LENGTH, `テキストが長すぎます (最大${MAX_TEXT_LENGTH}文字)`)
    .refine((text) => text.trim() !== '', '翻訳するテキストがありません'),
  apiKey: z
    .string('DeepL APIキーが設定されていません')
    .trim()
    .min(1, 'DeepL APIキーが設定されていません')
    .max(MAX_KEY_LENGTH, 'DeepL APIキーの形式が正しくありません')
    // ヘッダーに使えない文字があると、fetch がキーを含む例外を投げる
    .regex(/^[\x21-\x7E]*$/, 'DeepL APIキーの形式が正しくありません'),
})

const responseSchema = z.object({
  translations: z.array(z.object({ text: z.string() })).min(1),
})

export interface DeeplProxyResult {
  status: number
  body: { text: string } | { error: string }
}

const failure = (status: number, error: string): DeeplProxyResult => ({ status, body: { error } })

export function getDeeplEndpoint(apiKey: string): string {
  return `${apiKey.endsWith(FREE_KEY_SUFFIX) ? FREE_API_HOST : PRO_API_HOST}/v2/translate`
}

/** DeepLのエラーを、応答本文を含めずに利用者向けのエラーへ変換する */
function mapDeeplError(status: number): DeeplProxyResult {
  switch (status) {
    case 401:
    case 403:
      return failure(401, 'DeepL APIキーが無効です')
    case 413:
      return failure(413, 'テキストが長すぎるため、DeepLで翻訳できません')
    case 429:
      return failure(429, 'DeepLへのリクエストが多すぎます。しばらく待ってから再試行してください')
    case 456:
      return failure(402, 'DeepLの翻訳文字数の上限に達しました')
    default:
      return failure(502, `DeepL APIでエラーが発生しました (${status})`)
  }
}

async function requestTranslation(text: string, apiKey: string): Promise<DeeplProxyResult> {
  const response = await fetch(getDeeplEndpoint(apiKey), {
    method: 'POST',
    headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: [text], target_lang: 'JA' }),
    signal: AbortSignal.timeout(DEEPL_TIMEOUT_MS),
  })
  if (!response.ok) return mapDeeplError(response.status)

  const parsed = responseSchema.safeParse(await response.json())
  if (!parsed.success) return failure(502, 'DeepL APIから想定外の応答がありました')
  return { status: 200, body: { text: parsed.data.translations.map((translation) => translation.text).join('\n') } }
}

/** リクエスト本文を検証してDeepLに翻訳を依頼する。例外の内容やAPIキーは応答に含めない */
export async function handleDeeplRequest(requestBody: unknown): Promise<DeeplProxyResult> {
  const parsed = requestSchema.safeParse(requestBody)
  if (!parsed.success) return failure(400, parsed.error.issues[0]?.message ?? 'リクエストの形式が正しくありません')

  try {
    return await requestTranslation(parsed.data.text, parsed.data.apiKey)
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') return failure(504, 'DeepL APIの応答がタイムアウトしました')
    return failure(502, 'DeepL APIに接続できませんでした')
  }
}
