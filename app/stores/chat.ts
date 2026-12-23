/**
 * チャットストア
 * 開いているチャットと、その保存を管理する
 */

import { defineStore } from 'pinia'
import { computed, readonly, ref, watch, type Ref } from 'vue'
import { useChatQuery, useDatabase } from '~/composables/useDatabase'
import { useNotificationSound } from '~/composables/useNotificationSound'
import { createSession, getMessagesSinceSummary, getTitle, isAssistantMessage, toChatMessage } from '~/lib/chat/session'
import { generateMessageId } from '~/lib/ids'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'
import type { ApiError, AssistantMessage, AttachedFile, ChatSession, StreamingState, UserMessage } from '~/types/chat'

const LOG_CONTEXT = { component: 'useChatStore' }

/** チャットを1件ずつ順番に保存する。保存中に呼ばれたら、終わってから最新の内容を保存する */
const useSessionSaver = () => {
  const database = useDatabase()
  const isSaving = ref(false)
  let lastSave: Promise<boolean> = Promise.resolve(true)

  const save = async (session: ChatSession): Promise<boolean> => {
    isSaving.value = true
    try {
      session.title = getTitle(session)
      session.updatedAt = Date.now()
      return await database.saveChat(session)
    } catch (error) {
      logger.error('チャットの保存に失敗しました', LOG_CONTEXT, error)
      return false
    } finally {
      isSaving.value = false
    }
  }

  const enqueueSave = (session: ChatSession): Promise<boolean> => {
    lastSave = lastSave.then(() => save(session))
    return lastSave
  }

  return { isSaving: readonly(isSaving), enqueueSave }
}

/** メッセージの追加・編集・削除 */
const useMessages = (session: Ref<ChatSession | null>, saveSession: () => Promise<boolean>) => {
  const { playReplySound } = useNotificationSound()
  const messages = computed(() => session.value?.messages ?? [])

  const addUserMessage = (content: string, attachments: AttachedFile[] = []): UserMessage => {
    const message: UserMessage = { id: generateMessageId(), role: 'user', content, attachments, createdAt: Date.now() }
    messages.value.push(message)
    return message
  }

  const addAssistantMessage = (content: string, additionalData: Partial<AssistantMessage> = {}): AssistantMessage => {
    const message: AssistantMessage = { id: generateMessageId(), role: 'assistant', content, createdAt: Date.now(), ...additionalData }
    messages.value.push(message)
    void playReplySound()
    return message
  }

  const editMessage = async (messageId: string, content: string): Promise<void> => {
    const message = messages.value.find(({ id }) => id === messageId)
    if (!message) return
    Object.assign(message, { content, updatedAt: Date.now() })
    await saveSession()
  }

  const deleteMessage = async (messageId: string): Promise<void> => {
    const index = messages.value.findIndex(({ id }) => id === messageId)
    if (index === -1) return
    messages.value.splice(index, 1)
    await saveSession()
  }

  /** 指定したメッセージを残し、それより後をすべて削除する */
  const deleteMessagesAfter = async (messageId: string): Promise<void> => {
    const index = messages.value.findIndex(({ id }) => id === messageId)
    if (index === -1) return
    messages.value.splice(index + 1)
    await saveSession()
  }

  /**
   * 返事を書き込むメッセージを用意し、そのIDを返す。
   * 直前の返事が失敗していれば、新しく追加せずに書き直す
   */
  const beginReply = (): string => {
    const lastMessage = messages.value.at(-1)
    if (!isAssistantMessage(lastMessage) || !lastMessage.error) return addAssistantMessage('').id
    const { id, role, createdAt } = lastMessage
    messages.value.splice(-1, 1, { id, role, createdAt, content: '' })
    return id
  }

  /** 返事を更新する。別のチャットへの切り替えや削除で、書き込む先がなくなっていれば false を返す */
  const updateReply = (messageId: string, updates: Partial<AssistantMessage>): boolean => {
    const message = messages.value.find(({ id }) => id === messageId)
    if (!isAssistantMessage(message)) return false
    Object.assign(message, updates, { updatedAt: Date.now() })
    return true
  }

  return { visibleMessages: messages, addUserMessage, addAssistantMessage, editMessage, deleteMessage, deleteMessagesAfter, beginReply, updateReply }
}

/** 入力欄に添付されているファイル。別の画面へ移動しても残す */
const useAttachedFiles = () => {
  const attachedFiles = ref<AttachedFile[]>([])
  const attachFile = (file: AttachedFile) => attachedFiles.value.push(file)
  const removeAttachment = (fileId: string) => (attachedFiles.value = attachedFiles.value.filter(({ id }) => id !== fileId))
  const clearAttachments = () => (attachedFiles.value = [])
  return { attachedFiles, attachFile, removeAttachment, clearAttachments }
}

export const useChatStore = defineStore('chat', () => {
  const database = useDatabase()
  const settingsStore = useSettingsStore()
  const { isSaving, enqueueSave } = useSessionSaver()

  const currentSession = ref<ChatSession | null>(null)
  const sessionId = computed(() => currentSession.value?.id ?? null)
  const systemPrompt = computed(() => currentSession.value?.systemPrompt ?? '')

  const streamingState = ref<StreamingState>('idle')
  const currentError = ref<ApiError | null>(null)

  const saveSession = async (): Promise<boolean> => (currentSession.value ? await enqueueSave(currentSession.value) : false)
  const messages = useMessages(currentSession, saveSession)
  const attachments = useAttachedFiles()

  /** AIに送るメッセージ。要約が有効なら、最後の要約から始める */
  const currentMessages = computed(() => {
    const allMessages = messages.visibleMessages.value
    return (settingsStore.settings.enableSummary ? getMessagesSinceSummary(allMessages) : allMessages).map(toChatMessage)
  })

  const setError = (error: ApiError | null) => {
    currentError.value = error
    if (error) streamingState.value = 'error'
  }

  const isReceiving = () => streamingState.value === 'connecting' || streamingState.value === 'streaming'

  const openSession = (session: ChatSession) => {
    // 返事を受信している途中なら、受信済みの内容を元のチャットに残す
    if (currentSession.value && isReceiving()) void enqueueSave(currentSession.value)
    currentSession.value = session
    attachments.clearAttachments()
    streamingState.value = 'idle'
    setError(null)
  }

  const createNewSession = () => openSession(createSession(settingsStore.settings.systemPrompt))

  const loadSession = async (id: string): Promise<boolean> => {
    // 返事を受信している途中のチャットを読み直すと、受信中の内容が消える
    if (sessionId.value === id && isReceiving()) return true
    const session = await database.loadChat(id)
    if (session) openSession(session)
    return session !== null
  }

  /** 最新のチャットを開く。なければ新規チャットを作る */
  const initialize = async () => {
    if (currentSession.value) return
    try {
      const [latestChat] = await useChatQuery().getRecentChats(1)
      if (latestChat && (await loadSession(latestChat.id))) return
    } catch (error) {
      logger.error('最新のチャットを読み込めませんでした', LOG_CONTEXT, error)
    }
    createNewSession()
  }

  const setSystemPrompt = (prompt: string) => {
    if (currentSession.value) currentSession.value.systemPrompt = prompt
  }
  watch(() => settingsStore.settings.systemPrompt, setSystemPrompt)

  const setStreamingState = (state: StreamingState) => (streamingState.value = state)

  return {
    ...messages,
    ...attachments,
    currentSession,
    sessionId,
    systemPrompt,
    currentMessages,
    streamingState,
    currentError,
    isSaving,
    createNewSession,
    loadSession,
    saveSession,
    initialize,
    setSystemPrompt,
    setStreamingState,
    setError,
  }
})
