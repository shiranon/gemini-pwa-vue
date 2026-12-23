/**
 * `.vue` ファイルをテストから読み込み、描画するための土台。
 *
 * コンポーネントは `loadComponent` で読み込む。`mock.module` を使う場合はその後に呼ぶこと。
 */
import { plugin } from 'bun'
import { mock } from 'bun:test'
import { join } from 'node:path'
import { compileScript, parse } from 'vue/compiler-sfc'
import { createRenderer, createSSRApp, h, shallowReactive, type App, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

// setup.ts の仮の document があると、Prism などがブラウザ上だと判断して失敗する
Object.assign(globalThis, { document: undefined })

// 本物の Icon はアイコンをネットワークから取得する
mock.module('@iconify/vue', () => ({
  Icon: {
    props: ['icon'],
    setup: (props: { icon: string }) => () => h('i', { 'data-icon': props.icon }),
  },
}))

plugin({
  name: 'vue-sfc',
  setup(build) {
    build.onLoad({ filter: /\.vue$/ }, async ({ path }) => {
      const { descriptor } = parse(await Bun.file(path).text(), {
        filename: path,
      })
      const { content } = compileScript(descriptor, {
        id: path,
        inlineTemplate: true,
      })
      return { contents: content, loader: 'ts' }
    })
  },
})

/** app/ からの相対パスで、コンポーネントをコンパイルして読み込む */
export const loadComponent = async (path: string): Promise<Component> => {
  const loaded: { default: Component } = await import(join(import.meta.dir, '../../app', path))
  return loaded.default
}

type Props = Record<string, unknown>
type Configure = (app: App<unknown>) => void

/** コンポーネントを描画し、Vue が付ける目印のコメントを除いた HTML を返す */
export const renderHtml = async (component: Component, props: Props = {}, configure?: Configure): Promise<string> => {
  const app = createSSRApp(component, props)
  configure?.(app)
  const html = await renderToString(app)
  return html.replaceAll(/<!--.*?-->/g, '')
}

/** DOM の代わりに使う要素 */
class FakeNode {
  parent: FakeNode | null = null
  children: FakeNode[] = []
  props: Record<string, unknown> = {}
  style: Record<string, unknown> = {}

  constructor(
    readonly tag: string,
    public ownText = ''
  ) {}

  get text(): string {
    return this.ownText + this.children.map((child) => child.text).join('')
  }

  findAll(predicate: (node: FakeNode) => boolean): FakeNode[] {
    return this.children.flatMap((child) => [...(predicate(child) ? [child] : []), ...child.findAll(predicate)])
  }

  /** 指定した文字かアイコンを持つボタンを押す */
  click(label: string): void {
    const [button] = this.findAll((node) => node.tag === 'button' && (node.text.trim() === label || node.findAll((child) => child.props['data-icon'] === label).length > 0))
    const onClick = button?.props.onClick
    if (typeof onClick !== 'function') throw new Error(`ボタンが見つかりません: ${label}`)
    onClick({})
  }
}

const detach = (node: FakeNode) => {
  if (node.parent) node.parent.children = node.parent.children.filter((child) => child !== node)
  node.parent = null
}

const { createApp } = createRenderer<FakeNode, FakeNode>({
  createElement: (tag) => new FakeNode(tag),
  createText: (text) => new FakeNode('#text', text),
  createComment: () => new FakeNode('#comment'),
  setText: (node, text) => {
    node.ownText = text
  },
  setElementText: (node, text) => {
    node.children = []
    node.ownText = text
  },
  patchProp: (node, key, _previous, value) => {
    node.props[key] = value
  },
  insert: (node, parent, anchor) => {
    detach(node)
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, node)
    node.parent = parent
  },
  remove: detach,
  parentNode: (node) => node.parent,
  nextSibling: (node) => {
    const siblings = node.parent?.children ?? []
    return siblings[siblings.indexOf(node) + 1] ?? null
  },
})

/** コンポーネントを操作・更新できる形で描画する。返り値の props を書き換えると再描画される */
export const mount = (component: Component, initialProps: Props = {}, configure?: Configure) => {
  const root = new FakeNode('root')
  const props = shallowReactive({ ...initialProps })
  const app = createApp({ render: () => h(component, props) })
  configure?.(app)
  app.mount(root)
  return { root, props, unmount: () => app.unmount() }
}
