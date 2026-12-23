import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'
import { getMessagesSinceSummary, isAssistantMessage } from '~/lib/chat/session'
import { logger } from '~/lib/logger'
import { summarizeChatHistory } from '~/lib/summary'
import { useChatStore } from '~/stores/chat'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'

/** 会話を要約し、以降の送信では要約から始められるようにする */
export const useChatSummary = () => {
  const chatStore = useChatStore()
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()

  const isSummarizing = ref(false)
  const canSummarize = computed(() => {
    const isOllama = profilesStore.activeProfile?.settings.apiProvider === 'ollama'
    return !isOllama && settingsStore.settings.enableSummary && chatStore.visibleMessages.length > 0 && !isSummarizing.value
  })

  const createSummary = async (): Promise<boolean> => {
    const { sessionId } = chatStore
    const { apiKey, summaryModelName, summarySystemInstruction } = settingsStore.settings
    const summary = await summarizeChatHistory(getMessagesSinceSummary(chatStore.visibleMessages), { apiKey, model: summaryModelName, systemInstruction: summarySystemInstruction })
    // 待っている間に別のチャットへ切り替わっていたら、追加しない
    if (!summary || chatStore.sessionId !== sessionId) return false
    chatStore.addAssistantMessage(summary, { isSummary: true })
    return await chatStore.saveSession()
  }

  const summarize = async () => {
    if (!canSummarize.value) return
    const lastMessage = chatStore.visibleMessages.at(-1)
    if (isAssistantMessage(lastMessage) && lastMessage.isSummary) {
      toast.info('要約するメッセージがありません')
      return
    }

    isSummarizing.value = true
    try {
      if (await createSummary()) toast.success('チャットを要約しました')
      else toast.error('要約に失敗しました')
    } catch (error) {
      logger.error('要約に失敗しました', { component: 'useChatSummary' }, error)
      toast.error('要約に失敗しました')
    } finally {
      isSummarizing.value = false
    }
  }

  return { canSummarize, isSummarizing, summarize }
}
