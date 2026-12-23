/** メッセージの見た目 (設定値から CSS への変換) */
import { hexToRgba } from '~/lib/color'
import type { AppSettings } from '~/types/settings'

export type ImageJustify = AppSettings['messageImageJustify']

export const toMessageAppearance = (settings: AppSettings) => ({
  fontFamily: settings.fontFamily,
  messageFontSize: settings.messageFontSize,
  functionCallFontSize: settings.functionCallFontSize,
  thoughtFontSize: settings.thoughtFontSize,
  bubbleRadius: settings.messageBubbleRadius,
  bubblePaddingX: settings.messageBubblePaddingX,
  bubblePaddingY: settings.messageBubblePaddingY,
  imageWidthPercent: settings.messageImageWidthPercent,
  imageJustify: settings.messageImageJustify,
  userBubbleColor: settings.userBubbleColor,
  assistantBubbleColor: settings.assistantBubbleColor,
  opacity: settings.messageOpacity,
})

export type MessageAppearance = ReturnType<typeof toMessageAppearance>

export const getImageMargins = (justify: ImageJustify) => ({
  start: justify === 'center' || justify === 'end' ? 'auto' : '0',
  end: justify === 'end' ? '0' : 'auto',
})

/** 見た目のプレビューで使う、メッセージバブルのスタイル */
export const getBubbleStyle = (appearance: MessageAppearance, color: string, borderAlpha: number) => ({
  fontFamily: appearance.fontFamily || 'var(--message-font-family)',
  borderRadius: `${appearance.bubbleRadius}px`,
  padding: `${appearance.bubblePaddingY}px ${appearance.bubblePaddingX}px`,
  backgroundColor: hexToRgba(color, appearance.opacity),
  borderColor: hexToRgba(color, borderAlpha),
  color: 'var(--foreground)',
})

/** 設定をCSS変数として画面全体に反映する */
export const applyAppearanceVariables = (settings: AppSettings) => {
  const appearance = toMessageAppearance(settings)
  const margins = getImageMargins(appearance.imageJustify)
  const variables = {
    ...(appearance.fontFamily && { '--message-font-family': appearance.fontFamily }),
    '--message-font-size': `${appearance.messageFontSize}px`,
    '--message-function-font-size': `${appearance.functionCallFontSize}px`,
    '--message-thought-font-size': `${appearance.thoughtFontSize}px`,
    '--message-bubble-radius': `${appearance.bubbleRadius}px`,
    '--message-bubble-padding-x': `${appearance.bubblePaddingX}px`,
    '--message-bubble-padding-y': `${appearance.bubblePaddingY}px`,
    '--message-image-width': `${appearance.imageWidthPercent ?? 100}%`,
    '--message-image-margin-inline-start': margins.start,
    '--message-image-margin-inline-end': margins.end,
    '--message-user-bg': appearance.userBubbleColor,
    '--message-assistant-bg': appearance.assistantBubbleColor,
  }
  for (const [name, value] of Object.entries(variables)) document.documentElement.style.setProperty(name, value)
}

/** 保存されているアップロード済みフォントを使えるようにする */
export const registerUploadedFont = ({ name, dataUrl }: { name: string; dataUrl: string }) => {
  const styleId = `uploaded-font-${name}`
  if (!name || !dataUrl || document.getElementById(styleId)) return
  const style = document.createElement('style')
  style.id = styleId
  style.textContent = `@font-face { font-family: "${name}"; src: url("${dataUrl}"); font-display: swap; }`
  document.head.appendChild(style)
}
