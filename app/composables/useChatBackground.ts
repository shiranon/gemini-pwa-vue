import { storeToRefs } from 'pinia'
import { computed, watch } from 'vue'
import { useTemporaryBackground } from '~/composables/useTemporaryBackground'
import { backgroundDirectiveExtractor } from '~/lib/backgroundDirectiveExtractor'
import { extractBackgroundSelectionFromMessage, getBackgroundImageDataUrl } from '~/lib/backgroundManager'
import { isAssistantMessage, toChatMessage } from '~/lib/chat/session'
import { hexToRgba } from '~/lib/color'
import { logger } from '~/lib/logger'
import { useChatStore } from '~/stores/chat'
import { useChatSenderStore } from '~/stores/chatSender'
import { useSettingsStore } from '~/stores/settings'
import type { AssistantMessage } from '~/types/chat'

const LOG_CONTEXT = { component: 'useChatBackground' }

/** チャットの背景画像。AIの返事に背景の指定があれば、一時的に切り替える */
export const useChatBackground = () => {
  const chatStore = useChatStore()
  const settingsStore = useSettingsStore()
  const { isSending } = storeToRefs(useChatSenderStore())
  const { currentBackgroundUrl, setTemporaryBackground } = useTemporaryBackground()
  const { extractDirectiveFromContent } = backgroundDirectiveExtractor()

  const backgroundStyle = computed(() => {
    const url = currentBackgroundUrl.value
    return url ? { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' } : undefined
  })

  const overlayStyle = computed(() => {
    const { backgroundImageDataUrl, overlayColor, overlayOpacity } = settingsStore.settings
    return backgroundImageDataUrl ? { backgroundColor: hexToRgba(overlayColor || '#000000', overlayOpacity) } : undefined
  })

  /** 関数呼び出しで選んだ背景を優先し、なければ本文中の指定を使う */
  const applyBackground = async (message: AssistantMessage) => {
    const selection = extractBackgroundSelectionFromMessage(toChatMessage(message)) ?? extractDirectiveFromContent(message.content)
    if (!selection) return
    const dataUrl = await getBackgroundImageDataUrl(selection.categoryName, selection.imageName)
    if (dataUrl) await setTemporaryBackground(dataUrl)
    else logger.warn('背景画像が見つかりませんでした', { ...LOG_CONTEXT, categoryName: selection.categoryName, imageName: selection.imageName })
  }

  const latestReply = computed(() => chatStore.visibleMessages.findLast(isAssistantMessage))
  let appliedId = latestReply.value?.id

  // 受信中は指定が途中までしか届いていないため、終わってから反映する
  watch([() => latestReply.value?.id, isSending], async () => {
    const reply = latestReply.value
    if (isSending.value || !reply || reply.id === appliedId) return
    appliedId = reply.id
    try {
      await applyBackground(reply)
    } catch (error) {
      logger.error('背景画像を設定できませんでした', LOG_CONTEXT, error)
    }
  })

  return { backgroundStyle, overlayStyle }
}
