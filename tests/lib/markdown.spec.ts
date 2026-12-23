import { describe, expect, it } from 'bun:test'
import { parseMarkdown } from '~/lib/markdown'

describe('parseMarkdown', () => {
  it('プレーンテキストを段落ノードにパースする', () => {
    const nodes = parseMarkdown('Hello world')
    expect(nodes).toHaveLength(1)
    expect(nodes[0]).toMatchObject({
      type: 'paragraph',
      children: [{ type: 'text', value: 'Hello world' }],
    })
  })

  it('言語メタデータ付きのフェンスコードブロックをパースする', () => {
    const markdown = ['```ts', 'const greet = (name: string) => {', "  console.log('Hello ' + name)", '}', '```'].join('\n')
    const nodes = parseMarkdown(markdown)

    expect(nodes[0]).toMatchObject({
      type: 'code',
      language: 'ts',
    })
    expect(nodes[0]?.type === 'code' ? nodes[0].value : '').toContain('const greet')
  })

  it('スタンドアロン画像をオプションのキャプション付きfigureノードに変換する', () => {
    const nodes = parseMarkdown('![Altだけ](https://example.com/sample.png "画像")')

    expect(nodes).toHaveLength(1)
    expect(nodes[0]).toMatchObject({
      type: 'figure',
      src: 'https://example.com/sample.png',
      alt: 'Altだけ',
      title: '画像',
    })
  })

  it('生のHTMLコンテンツをテキストノードにエスケープする', () => {
    const nodes = parseMarkdown('<script>alert(1)</script>')

    expect(nodes).toHaveLength(1)
    expect(nodes[0]).toMatchObject({
      type: 'paragraph',
      children: [{ type: 'text', value: '<script>alert(1)</script>' }],
    })
  })

  it('安全なリンクを保持しながら危険なリンクをフィルタリングする', () => {
    const nodes = parseMarkdown('[safe](https://example.com) [bad](javascript:alert(1))')

    expect(nodes).toHaveLength(1)
    expect(nodes[0]?.type).toBe('paragraph')
    if (nodes[0]?.type === 'paragraph') {
      const link = nodes[0]?.children.find((child) => child.type === 'link')
      const text = nodes[0]?.children.filter((child) => child.type === 'text')

      expect(link).toMatchObject({ href: 'https://example.com/' })
      expect(text.some((child) => child.type === 'text' && child.value.includes('bad'))).toBe(true)
    }
  })

  it('外部リンクの完全なURLを保持する', () => {
    const nodes = parseMarkdown('[external](https://example.computer.dev/foo/bar?x=1#frag)')

    expect(nodes).toHaveLength(1)
    expect(nodes[0]?.type).toBe('paragraph')
    if (nodes[0]?.type === 'paragraph') {
      const link = nodes[0]?.children.find((child) => child.type === 'link')
      expect(link).toMatchObject({
        href: 'https://example.computer.dev/foo/bar?x=1#frag',
      })
    }
  })

  it('相対リンクをプレースホルダーの影響なしに保持する', () => {
    const nodes = parseMarkdown('[docs](/guide/start?from=chat#section)')

    expect(nodes).toHaveLength(1)
    expect(nodes[0]?.type).toBe('paragraph')
    if (nodes[0]?.type === 'paragraph') {
      const link = nodes[0]?.children.find((child) => child.type === 'link')
      expect(link).toMatchObject({ href: '/guide/start?from=chat#section' })
    }
  })

  it('受信途中のどの時点でも、危険なURLを含むノードを作らない', () => {
    const markdown = [
      '[a](javascript:alert(1)) ![b](JAVASCRIPT:alert(1) "t") <vbscript:x>',
      '- [c][1]\n- [d](data:text/html,x)\n\n> [e](//example.org/x) ![f](https://example.org/a.png)',
      '[1]: javascript:alert(1)',
    ].join('\n\n')

    const urls = Array.from(markdown, (_, index) => JSON.stringify(parseMarkdown(markdown.slice(0, index + 1)))).flatMap((json) =>
      Array.from(json.matchAll(/"(?:href|src)":"([^"]*)"/g), ([, url]) => url)
    )

    expect(urls.length).toBeGreaterThan(0)
    expect(urls.filter((url) => !/^(?:https?:\/\/|\/|#)/.test(url ?? ''))).toEqual([])
  })

  it('とても長い入力も解析できる', () => {
    const nodes = parseMarkdown('**a** ![C-](:character/A/B/C "image") (!BG: background/D/E)\n\n'.repeat(5000))
    expect(nodes).toHaveLength(5000)
  })
})

it('http://example.com へのリンクを相対リンクにしない', () => {
  expect(parseMarkdown('[a](http://example.com/x)')).toMatchObject([{ children: [{ type: 'link', href: 'http://example.com/x' }] }])
})
