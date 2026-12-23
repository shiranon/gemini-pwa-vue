import { describe, expect, it, mock } from 'bun:test'
import { h, nextTick } from 'vue'
import { loadComponent, mount, renderHtml } from '../helpers/vueSfc'

mock.module('~/components/common/CharacterImageRenderer.vue', () => ({
  default: {
    inheritAttrs: false,
    setup:
      (_props: object, { attrs }: { attrs: object }) =>
      () =>
        h('character-image', attrs),
  },
}))

const MarkdownRenderer = await loadComponent('components/common/MarkdownRenderer.vue')

const render = async (content?: string) => {
  const html = await renderHtml(MarkdownRenderer, { content })
  return html.replace(/^<div class="markdown-body[^"]*">/, '').replace(/<\/div>$/, '')
}

/** AIの出力を表示するため、出力される HTML を1文字単位で固定する: [内容, Markdown, HTML] */
const cases: Array<[string, string, string]> = [
  ['段落', 'Hello world\n\nsecond', '<p>Hello world</p><p>second</p>'],
  ['段落内の改行と行末の空白', 'line 1\nline 2  \nline 3', '<p>line 1<br>line 2<br>line 3</p>'],
  ['見出し', '# a\n###### f\n####### g\n\nTitle\n===', '<h1>a</h1><h6>f</h6><p>####### g</p><h1>Title</h1>'],
  ['強調・取り消し線・インラインコード', '**b *i* b** _e_ ~~d~~ `<b>&amp;`', '<p><strong>b <em>i</em> b</strong> <em>e</em> <del>d</del> <code>&lt;b&gt;&amp;amp;</code></p>'],
  ['エスケープと文字参照', '\\*a\\* &lt;b&gt; &amp; & <', '<p>*a* &amp;lt;b&amp;gt; &amp;amp; &amp; &lt;</p>'],
  [
    'コードブロック (js)',
    '```js\nconst a = "</code><script>" // c\n```',
    '<pre class="prism-code language-js"><code class="prism-code language-js"><span class="token keyword">const</span> a <span class="token operator">=</span> <span class="token string">"&lt;/code>&lt;script>"</span> <span class="token comment">// c</span></code></pre>',
  ],
  [
    'コードブロック (json)',
    '```json\n{"a": [1, true]}\n```',
    '<pre class="prism-code language-json"><code class="prism-code language-json"><span class="token punctuation">{</span><span class="token property">"a"</span><span class="token operator">:</span> <span class="token punctuation">[</span><span class="token number">1</span><span class="token punctuation">,</span> <span class="token boolean">true</span><span class="token punctuation">]</span><span class="token punctuation">}</span></code></pre>',
  ],
  [
    'コードブロック (言語なし)',
    '```\n<img src=x onerror=alert(1)>\n```',
    '<pre class="prism-code language-plaintext"><code class="prism-code language-plaintext">&lt;img src=x onerror=alert(1)></code></pre>',
  ],
  [
    'コードブロック (html)',
    '```html\n<a title="&quot; onclick=1" href=\'x\'>&amp;</a>\n```',
    '<pre class="prism-code language-html"><code class="prism-code language-html"><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span>a</span> <span class="token attr-name">title</span><span class="token attr-value"><span class="token punctuation attr-equals">=</span><span class="token punctuation">"</span><span class="token entity named-entity" title="&quot;">&amp;quot;</span> onclick=1<span class="token punctuation">"</span></span> <span class="token attr-name">href</span><span class="token attr-value"><span class="token punctuation attr-equals">=</span><span class="token punctuation">\'</span>x<span class="token punctuation">\'</span></span><span class="token punctuation">></span></span><span class="token entity named-entity" title="&amp;">&amp;amp;</span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;/</span>a</span><span class="token punctuation">></span></span></code></pre>',
  ],
  ['コードブロック (字下げ)', '    <i>x</i>\n    y', '<pre class="prism-code language-plaintext"><code class="prism-code language-plaintext">&lt;i>x&lt;/i>\ny</code></pre>'],
  [
    'コードブロック (色分けに対応していない言語)',
    '```rust\nfn main() { "<b>" }\n```\n\n```extend\nx\n```',
    '<pre class="prism-code language-rust"><code class="prism-code language-rust">fn main() { "&lt;b>" }</code></pre><pre class="prism-code language-extend"><code class="prism-code language-extend">x</code></pre>',
  ],
  ['コードブロック (空)', '```js\n```', '<pre class="prism-code language-js"><code class="prism-code language-js"></code></pre>'],
  ['表', '| a | b |\n|---|:-:|\n| <b> | `2` |\n\nafter', '<p>| a | b |\n|---|:-:|\n| &lt;b&gt; | `2` |</p><p>after</p>'],
  [
    '入れ子のリスト',
    '- a\n  - b\n    1. c\n- d',
    '<ul class="markdown-list"><li><p>a</p><ul class="markdown-list"><li><p>b</p><ol class="markdown-list"><li><p>c</p></li></ol></li></ul></li><li><p>d</p></li></ul>',
  ],
  [
    '番号付きリストと空行入りリスト',
    '3. a\n4. b\n\n- x\n\n- y\n\n  z',
    '<ol class="markdown-list"><li><p>a</p></li><li><p>b</p></li></ol><ul class="markdown-list markdown-list--loose"><li><p>x</p></li><li><p>y</p><p>z</p></li></ul>',
  ],
  ['タスクリスト', '- [ ] todo\n- [x] **done**', '<ul class="markdown-list"><li><p>[ ]</p><p>todo</p></li><li><p>[x]</p><p><strong>done</strong></p></li></ul>'],
  ['引用', '> a\n> > b\n> - c', '<blockquote><p>a</p><blockquote><p>b</p></blockquote><ul class="markdown-list"><li><p>c</p></li></ul></blockquote>'],
  ['水平線', 'a\n\n---\n\nb', '<p>a</p><hr class="markdown-hr"><p>b</p>'],
  [
    '参照リンクと定義',
    '[a][1]\n\n[1]: https://example.org/x "t"',
    '<p><a href="https://example.org/x" title="t" target="_blank" rel="noopener noreferrer">a</a></p><p>[1]: https://example.org/x &quot;t&quot;</p>',
  ],
  [
    'リンク',
    '[a **b**](https://example.org/p?q=1#h "t\\"i") <https://example.org> https://example.org/z www.example.org a@example.org',
    '<p><a href="https://example.org/p?q=1#h" title="t&quot;i" target="_blank" rel="noopener noreferrer">a <strong>b</strong></a> <a href="https://example.org/" target="_blank" rel="noopener noreferrer">https://example.org</a> <a href="https://example.org/z" target="_blank" rel="noopener noreferrer">https://example.org/z</a> <a href="http://www.example.org/" target="_blank" rel="noopener noreferrer">www.example.org</a> a@example.org</p>',
  ],
  [
    '相対リンクとアンカー',
    '[a](/x/y?z=1#w) [b](x/../y) [c](#frag) [d](?q)',
    '<p><a href="/x/y?z=1#w" target="_blank" rel="noopener noreferrer">a</a> <a href="/y" target="_blank" rel="noopener noreferrer">b</a> <a href="#frag" target="_blank" rel="noopener noreferrer">c</a> <a href="/?q" target="_blank" rel="noopener noreferrer">d</a></p>',
  ],
  [
    'javascript: のリンク',
    '[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](<java\nscript:alert(1)>) [d](<java\tscript:alert(1)>) [e](< javascript:alert(1)>)',
    '<p>a b [c](&lt;java<br>script:alert(1)&gt;) d e</p>',
  ],
  [
    '文字参照で隠した javascript: のリンク',
    '[a](&#106;avascript:alert(1)) [b](javascript&colon;alert(1)) [c](java&Tab;script:alert(1)) [d](javascript&#58;alert(1)) [e](\\javascript:alert(1)) [f](%6aavascript:alert(1)) [g](\u0001javascript:alert(1))',
    '<p><a href="/&amp;#106;avascript:alert(1)" target="_blank" rel="noopener noreferrer">a</a> <a href="/javascript&amp;colon;alert(1)" target="_blank" rel="noopener noreferrer">b</a> <a href="/java&amp;Tab;script:alert(1)" target="_blank" rel="noopener noreferrer">c</a> <a href="/javascript&amp;#58;alert(1)" target="_blank" rel="noopener noreferrer">d</a> <a href="/javascript:alert(1)" target="_blank" rel="noopener noreferrer">e</a> <a href="/%6aavascript:alert(1)" target="_blank" rel="noopener noreferrer">f</a> [g](\u0001javascript:alert(1))</p>',
  ],
  [
    '危険なスキームのリンク',
    '[a](data:text/html,<script>alert(1)</script>) [b](DATA:text/html;base64,PHNjcmlwdD4=) [c](vbscript:msgbox(1)) [d](file:///etc/passwd) [e](blob:https://example.org/1) [f](mailto:a@example.org) [g](view-source:javascript:alert(1)) <javascript:alert(1)>',
    '<p>a b c d e f g javascript:alert(1)</p>',
  ],
  [
    'プロトコル相対のリンク',
    '[a](//evil.example.org/x) [b](/\\\\evil.example.org) [c](\\\\\\\\evil.example.org) [d](https:evil.example.org)',
    '<p><a href="https://evil.example.org/x" target="_blank" rel="noopener noreferrer">a</a> <a href="https://evil.example.org/" target="_blank" rel="noopener noreferrer">b</a> <a href="https://evil.example.org/" target="_blank" rel="noopener noreferrer">c</a> <a href="/evil.example.org" target="_blank" rel="noopener noreferrer">d</a></p>',
  ],
  ['参照リンクの危険な定義', '[a][1] ![b][1]\n\n[1]: javascript:alert(1)', '<p>a </p><p>[1]: javascript:alert(1)</p>'],
  [
    '生のHTMLブロック',
    '<div onclick="alert(1)">\n<img src=x onerror=alert(1)>\n</div>\n\n<!-- c -->\n\n<script>alert(1)</script>',
    '<p>&lt;div onclick=&quot;alert(1)&quot;&gt;\n&lt;img src=x onerror=alert(1)&gt;\n&lt;/div&gt;</p><p>&lt;!-- c --&gt;</p><p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
  ],
  [
    '生のインラインHTML',
    'a <b onmouseover="alert(1)">b</b> <svg/onload=alert(1)> <iframe src="javascript:alert(1)"></iframe>',
    '<p>a &lt;b onmouseover=&quot;alert(1)&quot;&gt;b&lt;/b&gt; &lt;svg/onload=alert(1)&gt; &lt;iframe src=&quot;javascript:alert(1)&quot;&gt;&lt;/iframe&gt;</p>',
  ],
  [
    'title と alt の属性からの脱出',
    '[a](https://example.org \'" onmouseover="alert(1)\') ![" onerror="alert(1)](https://example.org/a.png \'"><script>alert(1)</script>\')',
    '<p><a href="https://example.org/" title="&quot; onmouseover=&quot;alert(1)" target="_blank" rel="noopener noreferrer">a</a> <img class="markdown-inline-image" src="https://example.org/a.png" alt="&quot; onerror=&quot;alert(1)" title="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;" loading="lazy" decoding="async"></p>',
  ],
  [
    'リンク先からの属性の脱出',
    '[a](https://example.org/"onmouseover="alert(1)) ![b](x"onerror="alert(1))',
    '<p><a href="https://example.org/%22onmouseover=%22alert(1)" target="_blank" rel="noopener noreferrer">a</a> <img class="markdown-inline-image" src="/x%22onerror=%22alert(1)" alt="b" loading="lazy" decoding="async"></p>',
  ],
  [
    '単独の画像',
    '![alt](https://example.org/a.png "title")',
    '<figure class="message-image"><img class="rounded-[inherit]" src="https://example.org/a.png" alt="alt" title="title" loading="lazy" decoding="async"><figcaption class="message-image__caption">title</figcaption></figure>',
  ],
  [
    '文中の画像',
    'a ![alt](https://example.org/a.png "title") b ![](rel.png)',
    '<p>a <img class="markdown-inline-image" src="https://example.org/a.png" alt="alt" title="title" loading="lazy" decoding="async"> b <img class="markdown-inline-image" src="/rel.png" alt loading="lazy" decoding="async"></p>',
  ],
  [
    '複数の画像とリンク付き画像',
    '![a](/a.png)\n![b](/b.png)\n\n[![c](/c.png)](https://example.org)',
    '<p><img class="markdown-inline-image" src="/a.png" alt="a" loading="lazy" decoding="async"><br><img class="markdown-inline-image" src="/b.png" alt="b" loading="lazy" decoding="async"></p><p><a href="https://example.org/" target="_blank" rel="noopener noreferrer"><img class="markdown-inline-image" src="/c.png" alt="c" loading="lazy" decoding="async"></a></p>',
  ],
  ['危険な画像', '![a](javascript:alert(1)) ![b](data:image/svg+xml;base64,PHN2Zz4=) ![c](vbscript:x)', '<p>  </p>'],
  ['キャラクター画像', '![C-](:character/アリス/制服/笑顔 "image")', '<p><character-image characterName="アリス" outfitName="制服" expression="笑顔" alt="C-"></character-image></p>'],
  [
    '文中のキャラクター画像',
    'やあ ![C-](:character/アリス/制服/笑顔 "image") 元気? ![](:character/B/C/D)',
    '<p>やあ <character-image characterName="アリス" outfitName="制服" expression="笑顔" alt="C-"></character-image> 元気? <character-image characterName="B" outfitName="C" expression="D"></character-image></p>',
  ],
  [
    '空白を含む名前のキャラクター画像',
    '前 ![C-](:character/Alice Smith/School Wear/smile) 中 ![x](:character/A B/ C /D) 後',
    '<p>前 <character-image characterName="Alice Smith" outfitName="School Wear" expression="smile" alt="C-"></character-image> 中 <character-image characterName="A B" outfitName="C" expression="D" alt="x"></character-image> 後</p>',
  ],
  [
    '空白を含む名前とタイトルのキャラクター画像',
    '![C-](:character/Alice Smith/School Wear/smile "image")',
    '<p><character-image characterName="Alice Smith" outfitName="School Wear" expression="smile" alt="C-"></character-image></p>',
  ],
  [
    '括弧と余分な区切りを含むキャラクター画像',
    '![C](:character/A/B/C(x)) ![C](:character/A/B/C/D) ![a\\]b](:character/A/B/C)',
    '<p><character-image characterName="A" outfitName="B" expression="C(x" alt="C"></character-image> <character-image characterName="A" outfitName="B" expression="C/D" alt="C"></character-image> <img class="markdown-inline-image" src="/:character/A/B/C" alt="a]b" loading="lazy" decoding="async"></p>',
  ],
  [
    '形式の誤ったキャラクター画像',
    '![C-](:character/アリス/制服) ![C-](:character/アリス) ![C-](:character///) ![C-](:characterA/B/C) ![C-](:character/A/ /C) ![C-](:character/A B/C) ![C-](:character/A/B/C',
    '<p><img class="markdown-inline-image" src="/:character/%E3%82%A2%E3%83%AA%E3%82%B9/%E5%88%B6%E6%9C%8D" alt="C-" loading="lazy" decoding="async"> <img class="markdown-inline-image" src="/:character/%E3%82%A2%E3%83%AA%E3%82%B9" alt="C-" loading="lazy" decoding="async"> <img class="markdown-inline-image" src="/:character///" alt="C-" loading="lazy" decoding="async"> <img class="markdown-inline-image" src="/:characterA/B/C" alt="C-" loading="lazy" decoding="async"> <character-image characterName="A" outfitName expression="C" alt="C-"></character-image> ![C-](:character/A B/C) ![C-](:character/A/B/C</p>',
  ],
  [
    'HTMLを含むキャラクター画像',
    '![<b>](:character/<script>/"x"/<img>)',
    '<p><character-image characterName="&lt;script&gt;" outfitName="&quot;x&quot;" expression="&lt;img&gt;" alt="&lt;b&gt;"></character-image></p>',
  ],
  ['背景の指定', '(!BG: background/森/夜)', '<p><span class="text-muted-foreground text-sm">[背景: 森/夜]</span></p>'],
  [
    '文の前後の背景の指定',
    'a (!BG :background/森/夜) b (!BG:background/ 城 / 昼 ) c',
    '<p>a <span class="text-muted-foreground text-sm">[背景: 森/夜]</span> b <span class="text-muted-foreground text-sm">[背景: 城/昼]</span> c</p>',
  ],
  ['文より先の背景の指定', '(!BG: background/森/夜) 森に着いた', '<p><span class="text-muted-foreground text-sm">[背景: 森/夜]</span> 森に着いた</p>'],
  [
    '背景の指定とキャラクター画像',
    '(!BG: background/森/夜) ![C-](:character/A B/C/D) と **(!BG: background/城/昼)**',
    '<p><span class="text-muted-foreground text-sm">[背景: 森/夜]</span> <character-image characterName="A B" outfitName="C" expression="D" alt="C-"></character-image> と <strong><span class="text-muted-foreground text-sm">[背景: 城/昼]</span></strong></p>',
  ],
  [
    '形式の誤った背景の指定',
    'a (!BG: background/森) (!BG: background/ /夜) (!BG background/森/夜) (!bg: background/森/夜) (!BG: background//夜)',
    '<p>a <span class="text-muted-foreground text-sm">[背景: 森) (!BG: background//夜]</span> (!BG background/森/夜) (!bg: background/森/夜) (!BG: background//夜)</p>',
  ],
  ['有効な指定と誤った指定の混在', 'x (!BG: background/ /夜) y (!BG: background/森/夜) z', '<p>x  y <span class="text-muted-foreground text-sm">[背景: 森/夜]</span> z</p>'],
  ['HTMLを含む背景の指定', '(!BG: background/<b>/x)', '<p>(!BG: background/&lt;b&gt;/x)</p>'],
  ['書きかけの強調・リンク', '**bold [link](https://example.org/a', '<p>**bold [link](<a href="https://example.org/a" target="_blank" rel="noopener noreferrer">https://example.org/a</a></p>'],
  [
    '書きかけのコードブロック',
    'a\n```js\nconst a = `x',
    '<p>a</p><pre class="prism-code language-js"><code class="prism-code language-js"><span class="token keyword">const</span> a <span class="token operator">=</span> `x</code></pre>',
  ],
  ['書きかけのキャラクター画像', '![C-](:character/アリス/制', '<p>![C-](:character/アリス/制</p>'],
  ['書きかけの背景の指定', 'a (!BG: background/森/', '<p>a (!BG: background/森/</p>'],
  ['書きかけのリスト・表・見出し', '- a\n-\n\n| a |\n|-\n\n#', '<ul class="markdown-list"><li><p>a</p></li><li></li></ul><p>| a |\n|-</p><h1></h1>'],
  ['空文字', '', ''],
  ['空白のみ', '  \n\n ', ''],
]

describe('MarkdownRenderer', () => {
  it.each(cases)('%s', async (_name, markdown, html) => {
    expect(await render(markdown)).toBe(html)
  })

  it('content を渡さないときは何も表示しない', async () => {
    expect(await render()).toBe('')
  })

  it('入れ子のないリストだけに行頭記号を付ける', async () => {
    const html = await renderHtml(MarkdownRenderer, { content: '- a' })
    expect(html).toContain('[&amp;&gt;ol]:list-decimal')
    expect(html).toContain('[&amp;&gt;ul]:list-disc')
  })

  it('受信中に伸びたコードブロックの続きを表示する', async () => {
    const { root, props } = mount(MarkdownRenderer, { content: '```js\nfirst' })
    props.content = '```js\nfirst\nsecond\n```'
    await nextTick()
    expect(root.findAll((node) => node.tag === 'code')[0]?.props.innerHTML).toBe('first\nsecond')
  })
})
