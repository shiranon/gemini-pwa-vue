import { useNavigation } from '~/composables/useNavigation'
import { useChatStore } from '~/stores/chat'
import type { ChatSession } from '~/types/chat'

/**
 * チャット画面で開いているチャットの操作。
 * 開いているチャットはメモリ上の内容でデータベースに上書き保存されるため、
 * 他の画面でデータベースを変更したら、ここで開いているチャットにも反映する
 */
export const useOpenChat = () => {
  const chatStore = useChatStore()
  const { navigateTo } = useNavigation()

  const createNewChat = async () => {
    chatStore.createNewSession()
    await navigateTo('chat')
  }

  const openChat = async (chatId: string) => {
    if (!(await chatStore.loadSession(chatId))) throw new Error('チャットが見つかりません')
    await navigateTo('chat')
  }

  const isOpen = (chatIds: string[]) => chatStore.sessionId !== null && chatIds.includes(chatStore.sessionId)

  const applyToOpenChat = (chatIds: string[], changes: Partial<ChatSession>) => {
    if (chatStore.currentSession && isOpen(chatIds)) Object.assign(chatStore.currentSession, changes)
  }

  /** 先に空にしないと、受信中の返事を残すための保存が働き、削除したチャットが復活する */
  const discardOpenChat = () => {
    chatStore.currentSession = null
    chatStore.createNewSession()
  }

  const discardIfOpen = (chatIds: string[]) => {
    if (isOpen(chatIds)) discardOpenChat()
  }

  return { createNewChat, openChat, applyToOpenChat, discardOpenChat, discardIfOpen }
}
