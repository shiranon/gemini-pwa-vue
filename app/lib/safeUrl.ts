/** 相対URLを見分けるための、実在しないドメイン */
const PLACEHOLDER_ORIGIN = 'https://relative.invalid'

/**
 * AIが書いたリンク先・画像URLのうち、http(s) と相対URLだけを通す。
 * javascript: や data: などは null を返す。
 */
export const toSafeUrl = (url: string): string | null => {
  if (!url) return null
  if (url.startsWith('#')) return url

  const parsed = parseUrl(url)
  if (parsed?.origin === PLACEHOLDER_ORIGIN) return `${parsed.pathname}${parsed.search}${parsed.hash}`
  return parsed && ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null
}

const parseUrl = (url: string): URL | null => {
  try {
    return new URL(url, PLACEHOLDER_ORIGIN)
  } catch {
    return null
  }
}
