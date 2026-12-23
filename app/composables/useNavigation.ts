import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** メニューに並べる順のページ */
export const PAGES = [
  { id: 'chat', path: '/', label: 'チャット', title: 'チャット', icon: 'material-symbols:chat' },
  { id: 'data', path: '/data', label: 'データ', title: 'データ管理', icon: 'material-symbols:data-object' },
  { id: 'history', path: '/history', label: '履歴', title: 'チャット履歴', icon: 'material-symbols:schedule' },
  { id: 'image', path: '/image', label: '画像', title: '画像管理', icon: 'material-symbols:image' },
  { id: 'settings', path: '/settings', label: '設定', title: '設定', icon: 'material-symbols:settings' },
] as const

type Page = (typeof PAGES)[number]
export type PageId = Page['id']

const DEFAULT_PAGE: Page = PAGES[0]

/** 今開いているページと、ページの移動 */
export const useNavigation = () => {
  const route = useRoute()
  const router = useRouter()

  const page = computed(() => PAGES.find(({ path }) => path === route.path) ?? DEFAULT_PAGE)

  const navigateTo = async (pageId: PageId) => {
    await router.push((PAGES.find(({ id }) => id === pageId) ?? DEFAULT_PAGE).path)
  }

  return {
    currentPage: computed(() => page.value.id),
    pageTitle: computed(() => page.value.title),
    navigateTo,
  }
}
