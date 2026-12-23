import { listChats, loadChat, saveChat } from '~/lib/db/chats'
import { generateChatId, generateMessageId } from '~/lib/ids'
import { logger } from '~/lib/logger'
import type { ChatSession } from '~/types/chat'

const LOG_CONTEXT = { component: 'useDatabase' }

/** チャットの保存と読み込み。会話を続けられるよう、失敗しても例外を投げない */
export const useDatabase = () => ({
  generateChatId,
  generateMessageId,

  saveChat: async (session: ChatSession): Promise<boolean> => {
    try {
      await saveChat(session)
      return true
    } catch (error) {
      logger.error('チャットの保存に失敗しました:', LOG_CONTEXT, error)
      return false
    }
  },

  loadChat: async (chatId: string): Promise<ChatSession | null> => {
    try {
      return await loadChat(chatId)
    } catch (error) {
      logger.error('チャットの読み込みに失敗しました:', LOG_CONTEXT, error)
      return null
    }
  },
})

export const useChatQuery = () => ({
  getRecentChats: (limit = 10): Promise<ChatSession[]> => listChats({ limit, includeArchived: false }),
})
