/** メッセージのフォント */
import { readAsDataUrl } from '~/lib/file'
import { logger } from '~/lib/logger'

const GOTHIC = '"Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, sans-serif'
const SYSTEM_STACK = 'system-ui, -apple-system, "Segoe UI", sans-serif'

interface FontPreset {
  label: string
  value: string
  stack: string
  /** Google Fonts から読み込むスタイルシート */
  url?: string
}

export const FONT_PRESETS: readonly FontPreset[] = [
  { label: '標準（システムUI）', value: 'system', stack: SYSTEM_STACK },
  {
    label: 'Noto Sans JP',
    value: 'noto-sans-jp',
    stack: `"Noto Sans JP", ${GOTHIC}`,
    url: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600&display=swap',
  },
  {
    label: 'Noto Serif JP（明朝）',
    value: 'noto-serif-jp',
    stack: '"Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif',
    url: 'https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@400;500;600&display=swap',
  },
  {
    label: 'M PLUS 1p',
    value: 'm-plus-1p',
    stack: `"M PLUS 1p", ${GOTHIC}`,
    url: 'https://fonts.googleapis.com/css2?family=M+PLUS+1p:wght@400;500;700&display=swap',
  },
  {
    label: 'BIZ UDPGothic',
    value: 'biz-udpgothic',
    stack: `"BIZ UDPGothic", ${GOTHIC}`,
    url: 'https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&display=swap',
  },
]

/** プリセットがWebフォントなら読み込む。読み込めるまでと失敗した場合は、端末のフォントで表示される */
export const loadPresetFont = (presetValue: string) => {
  const url = FONT_PRESETS.find(({ value }) => value === presetValue)?.url
  if (!url || document.querySelector(`link[href="${url}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = url
  link.crossOrigin = 'anonymous'
  link.onerror = () => {
    logger.warn('Webフォントの読み込みに失敗しました', { component: 'fonts' })
    // 選び直したときに、もう一度読み込めるようにする
    link.remove()
  }
  document.head.appendChild(link)
}

/** 名前を指定したフォントを優先し、使えない場合は標準のフォントで表示する */
export const toFontStack = (fontName: string) => `"${fontName}", ${SYSTEM_STACK}`

interface UploadedFont {
  name: string
  dataUrl: string
}

/** アップロードされたフォントを使えるようにする。同じ名前のフォントは置き換える */
export const registerUploadedFont = ({ name, dataUrl }: UploadedFont) => {
  if (!name || !dataUrl) return
  const styleId = `uploaded-font-${name}`
  document.getElementById(styleId)?.remove()
  const style = document.createElement('style')
  style.id = styleId
  style.textContent = `@font-face { font-family: "${name}"; src: url("${dataUrl}"); font-display: swap; }`
  document.head.appendChild(style)
}

const FONT_EXTENSION = /\.(?:woff2?|ttf|otf)$/i

export const readFontFile = async (file: File): Promise<UploadedFont> => {
  if (!FONT_EXTENSION.test(file.name)) throw new Error('対応形式: .woff2, .woff, .ttf, .otf')
  return { name: file.name.replace(FONT_EXTENSION, ''), dataUrl: await readAsDataUrl(file) }
}
