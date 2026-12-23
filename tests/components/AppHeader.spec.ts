import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { nextTick, reactive } from 'vue'
import { loadComponent, mount } from '../helpers/vueSfc'

const route = reactive({ path: '/' })
const push = mock((path: string) => {
  route.path = path
})
const createNewChat = mock()
mock.module('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push }),
}))
mock.module('~/composables/useHistoryManagement', () => ({
  useHistoryManagement: () => ({ createNewChat }),
}))

const { useNavigation } = await import('~/composables/useNavigation')
const AppHeader = await loadComponent('components/molecules/layout/AppHeader.vue')

const mountHeader = () => {
  const { root } = mount(AppHeader)
  const hasIcon = (icon: string) => root.findAll((node) => node.props['data-icon'] === icon).length > 0
  const mobileMenu = () => root.findAll((node) => node.tag === 'nav')[1]
  return {
    root,
    hasIcon,
    mobileMenu,
    isMobileMenuVisible: () => mobileMenu()?.style.display !== 'none',
  }
}

describe('AppHeader', () => {
  beforeEach(() => {
    route.path = '/'
    push.mockClear()
    createNewChat.mockClear()
  })

  it.each([
    ['chat', 'チャット'],
    ['history', 'チャット履歴'],
    ['settings', '設定'],
    ['data', 'データ管理'],
    ['image', '画像管理'],
  ])('%s ページでは見出しを「%s」にし、チャットだけに新規チャットボタンを出す', async (page, title) => {
    const { root, hasIcon } = mountHeader()
    useNavigation().navigateTo(page)
    await nextTick()
    expect(root.findAll((node) => node.tag === 'h1').map((node) => node.text.trim())).toEqual([title])
    expect(hasIcon('material-symbols:add')).toBe(page === 'chat')
  })

  it('新規チャットボタンで新しいチャットを始める', () => {
    mountHeader().root.click('material-symbols:add')
    expect(createNewChat.mock.calls).toEqual([[]])
  })

  it('ナビゲーションのボタンでページを移動する', () => {
    mountHeader().root.click('履歴')
    expect(push.mock.calls).toEqual([['/history']])
  })

  it('メニューボタンでモバイルメニューを開閉する', async () => {
    const { root, hasIcon, isMobileMenuVisible } = mountHeader()
    expect(isMobileMenuVisible()).toBe(false)

    root.click('material-symbols:menu')
    await nextTick()
    expect(isMobileMenuVisible()).toBe(true)
    expect(hasIcon('material-symbols:close')).toBe(true)

    root.click('material-symbols:close')
    await nextTick()
    expect(isMobileMenuVisible()).toBe(false)
  })

  it('モバイルメニューから移動するとメニューを閉じる', async () => {
    const { root, mobileMenu, isMobileMenuVisible } = mountHeader()
    root.click('material-symbols:menu')
    await nextTick()
    mobileMenu()?.click('設定')
    await nextTick()
    expect(push.mock.calls).toEqual([['/settings']])
    expect(isMobileMenuVisible()).toBe(false)
  })
})
