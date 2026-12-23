import { beforeEach, describe, expect, it } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import * as vue from 'vue'
import { loadComponent, renderHtml } from '../helpers/vueSfc'

// 自動importの再現
Object.assign(globalThis, vue)

const { useSettingsStore } = await import('~/stores/settings')
const FunctionCallDisplay = await loadComponent('components/molecules/page-chat/FunctionCallDisplay.vue')
const ThoughtProcessDisplay = await loadComponent('components/molecules/page-chat/ThoughtProcessDisplay.vue')

const toText = (html: string) =>
  html
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll('&quot;', '"')
    .replaceAll(/\s+/g, ' ')
    .trim()

describe('FunctionCallDisplay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const render = (props: Record<string, unknown>) => renderHtml(FunctionCallDisplay, props)
  const rollDice = { name: 'rollDice', args: { expression: '1d6' } }

  it('引数と、同じ順番の実行結果を表示する', async () => {
    const html = await render({
      functionCalls: [rollDice, { name: 'getTime', args: {} }],
      functionResults: [
        { ...rollDice, result: { total: 3 }, executionTime: 12 },
        { name: 'getTime', args: {}, result: '正午' },
      ],
    })
    expect(toText(html)).toBe('ツール使用 (2件) rollDice 12ms 引数: { "expression": "1d6" } { "total": 3 } getTime 正午')
  })

  it('エラーのときは結果の代わりにエラーを表示する', async () => {
    const html = await render({
      functionCalls: [rollDice],
      functionResults: [{ ...rollDice, result: null, error: '式が不正です' }],
    })
    expect(toText(html)).toBe('ツール使用 (1件) rollDice 引数: { "expression": "1d6" } エラー: 式が不正です')
  })

  it('結果がまだないときは引数だけを表示する', async () => {
    expect(toText(await render({ functionCalls: [rollDice] }))).toBe('ツール使用 (1件) rollDice 引数: { "expression": "1d6" }')
  })

  it('open を指定したときだけ開いておく', async () => {
    expect(await render({ functionCalls: [rollDice] })).not.toMatch(/<details[^>]* open/)
    expect(await render({ functionCalls: [rollDice], open: true })).toMatch(/<details[^>]* open/)
  })

  it('文字サイズは props、設定の順で決め、コードは1px小さく (最小10px) する', async () => {
    useSettingsStore().settings.functionCallFontSize = 14
    const fontSizes = async (props: object) => (await render({ functionCalls: [rollDice], ...props })).match(/font-size:\d+px/g)
    expect(await fontSizes({})).toEqual(['font-size:14px', 'font-size:13px'])
    expect(await fontSizes({ fontSize: 10 })).toEqual(['font-size:10px', 'font-size:10px'])
  })
})

describe('ThoughtProcessDisplay', () => {
  it('思考の内容を、閉じた状態でそのままの文字列として表示する', async () => {
    const html = await renderHtml(ThoughtProcessDisplay, {
      text: '**a**\n<b>',
      fontSize: 11,
    })
    expect(html).toContain('>**a**\n&lt;b&gt;</div>')
    expect(html).toContain('思考プロセス')
    expect(html).not.toMatch(/<details[^>]* open/)
    expect(html.match(/font-size:\d+px/g)).toEqual(['font-size:11px', 'font-size:11px'])
  })
})
