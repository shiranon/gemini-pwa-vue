import { beforeEach, describe, expect, it } from 'bun:test'
import { applyAppearanceVariables, getBubbleStyle, getImageMargins, toMessageAppearance } from '~/lib/appearance'
import { DEFAULT_SETTINGS } from '~/types/settings'

const variables = new Map<string, string>()
Object.assign(document.documentElement.style, { setProperty: (name: string, value: string) => void variables.set(name, value) })

describe('メッセージの見た目', () => {
  beforeEach(() => variables.clear())

  it('設定をCSS変数にする', () => {
    applyAppearanceVariables({ ...DEFAULT_SETTINGS, messageFontSize: 20, messageBubbleRadius: 0, messageImageWidthPercent: 40, messageImageJustify: 'end', userBubbleColor: '#112233' })

    expect(Object.fromEntries(variables)).toEqual({
      '--message-font-family': DEFAULT_SETTINGS.fontFamily,
      '--message-font-size': '20px',
      '--message-function-font-size': '14px',
      '--message-thought-font-size': '13px',
      '--message-bubble-radius': '0px',
      '--message-bubble-padding-x': '20px',
      '--message-bubble-padding-y': '16px',
      '--message-image-width': '40%',
      '--message-image-margin-inline-start': 'auto',
      '--message-image-margin-inline-end': '0',
      '--message-user-bg': '#112233',
      '--message-assistant-bg': '#ffffff',
    })
  })

  it('画像の幅が未指定なら100%、フォントが空なら変更しない', () => {
    applyAppearanceVariables({ ...DEFAULT_SETTINGS, fontFamily: '', messageImageWidthPercent: null })

    expect(variables.get('--message-image-width')).toBe('100%')
    expect(variables.has('--message-font-family')).toBe(false)
  })

  it('画像の配置を左右の余白にする', () => {
    expect(getImageMargins('start')).toEqual({ start: '0', end: 'auto' })
    expect(getImageMargins('center')).toEqual({ start: 'auto', end: 'auto' })
    expect(getImageMargins('end')).toEqual({ start: 'auto', end: '0' })
  })

  it('プレビューのバブルに不透明度を反映する', () => {
    expect(getBubbleStyle(toMessageAppearance({ ...DEFAULT_SETTINGS, messageOpacity: 0.5 }), '#102030', 0.45)).toEqual({
      fontFamily: DEFAULT_SETTINGS.fontFamily,
      borderRadius: '16px',
      padding: '16px 20px',
      backgroundColor: 'rgba(16, 32, 48, 0.5)',
      borderColor: 'rgba(16, 32, 48, 0.45)',
      color: 'var(--foreground)',
    })
  })
})
