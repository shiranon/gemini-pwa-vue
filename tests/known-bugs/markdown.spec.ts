/** 再現できるが、まだ直していない Markdown 表示の不具合。直したら it に変えて、通常のテストへ移す */
import { describe, expect, it, mock } from 'bun:test'
import { nextTick } from 'vue'
import { loadComponent, mount, renderHtml } from '../helpers/vueSfc'
import { parseMarkdown } from '~/lib/markdown'

mock.module('#app', () => ({ defineNuxtPlugin: (setup: unknown) => setup }))

const MarkdownRenderer = await loadComponent('components/common/MarkdownRenderer.vue')
const { default: installPrism } = await import('~/plugins/prism.client')
const withPrism = (vueApp: unknown) => Reflect.apply(installPrism, undefined, [{ vueApp }])

const paragraphOf = (markdown: string) => {
  const [node] = parseMarkdown(markdown)
  return node?.type === 'paragraph' ? node.children : []
}

describe('Markdown 表示の未修正の不具合', () => {
  // vue-prism-component は、登録していない言語で例外を投げる
  it.failing('登録していない言語のコードブロックも表示する', async () => {
    const html = await renderHtml(MarkdownRenderer, { content: '```rust\nfn main() {}\n```' }, withPrism)
    expect(html).toContain('fn main() {}')
  })

  // vue-prism-component は、最初に受け取ったコードしか表示しない
  it.failing('受信中に伸びたコードブロックの続きを表示する', async () => {
    const { root, props } = mount(MarkdownRenderer, { content: '```js\nfirst' }, withPrism)
    props.content = '```js\nfirst\nsecond\n```'
    await nextTick()
    const [code] = root.findAll((node) => node.tag === 'code')
    expect(code?.props.innerHTML).toContain('second')
  })

  it.failing('文より先に書かれた背景の指定を、文より先に表示する', () => {
    expect(paragraphOf('(!BG: background/森/夜) 着いた').map((node) => node.type)).toEqual(['backgroundDirective', 'text'])
  })

  it.failing('空白を含む名前のキャラクター画像で、タイトルを表情名に含めない', () => {
    expect(paragraphOf('![C-](:character/Alice Smith/School Wear/smile "image")')).toMatchObject([{ type: 'characterImage', expression: 'smile' }])
  })

  // 相対URLの判定に使う仮のドメインと同じため、相対リンクとして扱われる
  it.failing('http://example.com へのリンクを保持する', () => {
    expect(paragraphOf('[a](http://example.com/x)')).toMatchObject([{ type: 'link', href: 'http://example.com/x' }])
  })
})
