import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { loadComponent, mount, renderHtml } from '../helpers/vueSfc'

const getCharacterImageByNames = mock(async (_character: string, _outfit: string, expression: string) => (expression === 'なし' ? null : { mimeType: 'image/png', base64Data: `data-${expression}` }))
mock.module('~/composables/useCharacterImages', () => ({
  useCharacterImages: () => ({ getCharacterImageByNames }),
}))
mock.module('#app', () => ({ defineNuxtPlugin: (setup: unknown) => setup }))

const CharacterImageRenderer = await loadComponent('components/common/CharacterImageRenderer.vue')
const MarkdownRenderer = await loadComponent('components/common/MarkdownRenderer.vue')
const { default: installPrism } = await import('~/plugins/prism.client')

const names = {
  characterName: 'アリス',
  outfitName: '制服',
  expression: '笑顔',
}

const mountLoaded = async (props: Record<string, unknown>) => {
  const { root } = mount(CharacterImageRenderer, props)
  await Bun.sleep(0)
  const [image] = root.findAll((node) => node.tag === 'img')
  return { root, image }
}

describe('CharacterImageRenderer', () => {
  beforeEach(() => {
    getCharacterImageByNames.mockClear()
  })

  it('読み込み中はローディング表示になる', async () => {
    expect(await renderHtml(CharacterImageRenderer, names)).toContain('data-icon="material-symbols:loading"')
  })

  it('名前で探した画像を data URL で表示する', async () => {
    const { image } = await mountLoaded(names)
    expect(getCharacterImageByNames.mock.calls).toEqual([['アリス', '制服', '笑顔']])
    expect(image?.props).toMatchObject({
      src: 'data:image/png;base64,data-笑顔',
      alt: 'アリス - 制服 - 笑顔',
      title: 'アリス - 制服 - 笑顔',
    })
  })

  it('alt を指定したときは、それを使う', async () => {
    const { image } = await mountLoaded({ ...names, alt: 'C-' })
    expect(image?.props).toMatchObject({
      alt: 'C-',
      title: 'アリス - 制服 - 笑顔',
    })
  })

  it('画像が見つからないときは、その旨を表示する', async () => {
    const { root, image } = await mountLoaded({ ...names, expression: 'なし' })
    expect(image).toBeUndefined()
    expect(root.text).toContain('画像が見つかりません')
  })

  it('メッセージの編集で画像の指定が変わったら、新しい画像を読み込む', async () => {
    const { root, props } = mount(MarkdownRenderer, { content: '![C-](:character/アリス/制服/笑顔 "image")' }, (vueApp) => Reflect.apply(installPrism, undefined, [{ vueApp }]))
    await Bun.sleep(0)
    props.content = '![C-](:character/アリス/制服/怒り "image")'
    await Bun.sleep(0)
    expect(root.findAll((node) => node.tag === 'img').map((node) => node.props.src)).toEqual(['data:image/png;base64,data-怒り'])
  })
})
