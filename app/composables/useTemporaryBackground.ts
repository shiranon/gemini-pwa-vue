import { computed, onScopeDispose, shallowRef } from 'vue'
import { useSettingsStore } from '~/stores/settings'
import { logger } from '~/lib/logger'

/** 大きな Data URL を style に入れると重いため、Object URL に変換する */
const toObjectUrl = async (dataUrl: string): Promise<string> => {
  try {
    const response = await fetch(dataUrl)
    return URL.createObjectURL(await response.blob())
  } catch (error) {
    logger.error('[TemporaryBackground] Object URL作成に失敗しました', { component: 'useTemporaryBackground' }, error)
    return dataUrl
  }
}

const releaseUrl = (url: string | null) => {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
}

/**
 * AIが選択した背景画像を、設定を変えずに一時的に表示するためのComposable
 */
export function useTemporaryBackground() {
  const settingsStore = useSettingsStore()
  const temporaryBackgroundUrl = shallowRef<string | null>(null)

  const setTemporaryBackground = async (imageUrl: string) => {
    const url = imageUrl.startsWith('data:') ? await toObjectUrl(imageUrl) : imageUrl
    releaseUrl(temporaryBackgroundUrl.value)
    temporaryBackgroundUrl.value = url
  }

  /** 一時的な背景がなければ設定の背景を使う */
  const currentBackgroundUrl = computed(() => temporaryBackgroundUrl.value ?? settingsStore.settings.backgroundImageDataUrl)

  onScopeDispose(() => releaseUrl(temporaryBackgroundUrl.value))

  return { currentBackgroundUrl, setTemporaryBackground }
}
