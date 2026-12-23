import { computed, shallowRef } from 'vue'
import { useEventListener } from '@vueuse/core'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent
  }
}

/** ブラウザ標準のインストール案内を止め、アプリ内の案内から呼び出せるようにする */
export const useInstallPrompt = () => {
  const promptEvent = shallowRef<BeforeInstallPromptEvent | null>(null)
  const canInstall = computed(() => promptEvent.value !== null)

  useEventListener(window, 'beforeinstallprompt', (event) => {
    event.preventDefault()
    promptEvent.value = event
  })

  const cancelInstall = () => {
    promptEvent.value = null
  }

  const install = async () => {
    const event = promptEvent.value
    if (!event) return
    await event.prompt()
    try {
      await event.userChoice
    } finally {
      cancelInstall()
    }
  }

  return { canInstall, install, cancelInstall }
}
