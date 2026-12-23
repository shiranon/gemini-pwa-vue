import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { useDialogs } from '~/composables/useDialogs'
import { useOpenChat } from '~/composables/useOpenChat'
import { deleteChats, getChatStats, listChats, saveChats, updateChats } from '~/lib/db/chats'
import { getErrorMessage } from '~/lib/errorMessage'
import { downloadJson } from '~/lib/file'
import { buildChatExportData, buildChatsExportData, filterChats, parseImportData, type HistorySortOrder } from '~/lib/history'
import { logger } from '~/lib/logger'
import type { ChatSession } from '~/types/chat'
import type { DatabaseStats } from '~/types/database'

const LOG_CONTEXT = { component: 'useHistoryManagement' }
const ITEMS_PER_PAGE = 20
const MAX_CHATS = 1000

const today = () => new Date().toISOString().slice(0, 10)

/** 一覧の読み込みと、検索・絞り込み・並び替え・ページ分け */
const useChatList = () => {
  const chats = shallowRef<ChatSession[]>([])
  const stats = shallowRef<DatabaseStats | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const searchQuery = ref('')
  const sortOrder = ref<HistorySortOrder>('updatedAt')
  /** null ならアーカイブ済みも含めてすべて表示する */
  const showArchived = ref<boolean | null>(false)
  const selectedPage = ref(1)

  const filteredChats = computed(() => filterChats(chats.value, { searchQuery: searchQuery.value, sortOrder: sortOrder.value, showArchived: showArchived.value }))
  const totalPages = computed(() => Math.max(1, Math.ceil(filteredChats.value.length / ITEMS_PER_PAGE)))
  // 削除やアーカイブでページ数が減ったら、最後のページを表示する
  const currentPage = computed({ get: () => Math.min(selectedPage.value, totalPages.value), set: (page) => (selectedPage.value = page) })
  const visibleChats = computed(() => filteredChats.value.slice((currentPage.value - 1) * ITEMS_PER_PAGE, currentPage.value * ITEMS_PER_PAGE))

  watch([searchQuery, sortOrder, showArchived], () => (selectedPage.value = 1))

  const loadChats = async () => {
    loading.value = true
    error.value = null
    try {
      ;[chats.value, stats.value] = await Promise.all([listChats({ limit: MAX_CHATS }), getChatStats()])
    } catch (loadError) {
      error.value = getErrorMessage(loadError)
      logger.error('履歴の読み込みに失敗しました', LOG_CONTEXT, loadError)
    } finally {
      loading.value = false
    }
  }

  return { chats, stats, loading, error, searchQuery, sortOrder, showArchived, totalPages, currentPage, visibleChats, loadChats }
}

/** 複数選択 */
const useChatSelection = (visibleChats: Ref<ChatSession[]>) => {
  const batchMode = ref(false)
  const selectedIds = ref(new Set<string>())
  const isAllSelected = computed(() => visibleChats.value.length > 0 && visibleChats.value.every(({ id }) => selectedIds.value.has(id)))

  const selectAll = () => visibleChats.value.forEach(({ id }) => selectedIds.value.add(id))
  const clearSelection = () => selectedIds.value.clear()

  const toggleBatchMode = () => {
    batchMode.value = !batchMode.value
    clearSelection()
  }

  const toggleSelection = (chatId: string) => {
    if (!selectedIds.value.delete(chatId)) selectedIds.value.add(chatId)
  }

  return { batchMode, selectedIds, isAllSelected, toggleBatchMode, toggleSelection, selectAll, clearSelection }
}

/** データベースの変更と、結果の通知 */
const useChatChanges = (loadChats: () => Promise<void>) => {
  const dialogs = useDialogs()
  const { applyToOpenChat, discardIfOpen } = useOpenChat()

  /** 操作を実行し、結果を知らせる。操作が成功時の文言を返さなければ、失敗したときだけ知らせる */
  const run = async (failureMessage: string, action: () => Promise<string | null> | null) => {
    try {
      const message = await action()
      if (message) dialogs.showAlert(message, '成功')
    } catch (error) {
      logger.error(failureMessage, LOG_CONTEXT, error)
      dialogs.showAlert(`${failureMessage}: ${getErrorMessage(error)}`, 'エラー')
    }
  }

  const changeChats = async (chatIds: string[], changes: { title?: string; isArchived?: boolean }) => {
    const datedChanges = { ...changes, updatedAt: Date.now() }
    await updateChats(chatIds, datedChanges)
    applyToOpenChat(chatIds, datedChanges)
    await loadChats()
  }

  const removeChats = async (chatIds: string[]) => {
    await deleteChats(chatIds)
    discardIfOpen(chatIds)
    await loadChats()
  }

  return { dialogs, run, changeChats, removeChats }
}

type ChatChanges = ReturnType<typeof useChatChanges>

/** 1件のチャットへの操作 */
const useChatActions = ({ dialogs, run, changeChats, removeChats }: ChatChanges) => {
  const { openChat } = useOpenChat()
  const editingChat = shallowRef<ChatSession | null>(null)

  const selectChat = (chat: ChatSession) =>
    run('チャットの読み込みに失敗しました', async () => {
      await openChat(chat.id)
      return null
    })

  const renameChat = async (title: string) => {
    const chat = editingChat.value
    if (!chat || title === chat.title) return
    await run('タイトルの更新に失敗しました', async () => {
      await changeChats([chat.id], { title })
      return 'タイトルを更新しました'
    })
  }

  const toggleArchive = (chat: ChatSession) =>
    run('アーカイブ状態の変更に失敗しました', async () => {
      await changeChats([chat.id], { isArchived: !chat.isArchived })
      return null
    })

  const deleteChat = async (chat: ChatSession) => {
    const message = `「${chat.title}」を削除してもよろしいですか？`
    if (!(await dialogs.showConfirm({ title: 'チャット削除', message, description: 'この操作は取り消せません', confirmText: '削除', isDangerous: true }))) return
    await run('チャットの削除に失敗しました', async () => {
      await removeChats([chat.id])
      return 'チャットを削除しました'
    })
  }

  const exportChat = (chat: ChatSession) =>
    run('エクスポートに失敗しました', () => {
      downloadJson({ ...buildChatExportData(chat), exportedAt: Date.now() }, `gemini-chat-${chat.title}-${today()}.json`)
      return null
    })

  return { editingChat, selectChat, renameChat, toggleArchive, deleteChat, exportChat }
}

/** 選択中のチャットへの一括操作 */
const useBatchActions = (chats: Ref<ChatSession[]>, { selectedIds, toggleBatchMode }: ReturnType<typeof useChatSelection>, { dialogs, run, changeChats, removeChats }: ChatChanges) => {
  const batchExport = () =>
    run('バッチエクスポートに失敗しました', () => {
      downloadJson(buildChatsExportData(chats.value.filter(({ id }) => selectedIds.value.has(id))), `gemini-chats-batch-${today()}.json`)
      toggleBatchMode()
      return null
    })

  const batchArchive = async () => {
    const chatIds = [...selectedIds.value]
    const message = `${chatIds.length}件のチャットをアーカイブしますか？`
    if (!(await dialogs.showConfirm({ title: 'バッチアーカイブ', message, description: 'この操作は取り消せません', confirmText: 'アーカイブ' }))) return
    await run('バッチアーカイブに失敗しました', async () => {
      await changeChats(chatIds, { isArchived: true })
      toggleBatchMode()
      return `${chatIds.length}件のチャットをアーカイブしました`
    })
  }

  const batchDelete = async () => {
    const chatIds = [...selectedIds.value]
    const message = `${chatIds.length}件のチャットを削除しますか？`
    const description = 'この操作は取り消せません。削除されたデータは復元できません'
    if (!(await dialogs.showConfirm({ title: 'バッチ削除', message, description, confirmText: '削除', isDangerous: true }))) return
    await run('バッチ削除に失敗しました', async () => {
      await removeChats(chatIds)
      toggleBatchMode()
      return `${chatIds.length}件のチャットを削除しました`
    })
  }

  return { batchExport, batchArchive, batchDelete }
}

/** 履歴ページの状態と操作 */
export const useHistoryManagement = () => {
  const list = useChatList()
  const selection = useChatSelection(list.visibleChats)
  const changes = useChatChanges(list.loadChats)

  const isImportDialogOpen = ref(false)
  const importChats = (file: File) =>
    changes.run('インポートに失敗しました', async () => {
      const imported = parseImportData(JSON.parse(await file.text()))
      await saveChats(imported)
      await list.loadChats()
      return `${imported.length}件のチャットをインポートしました`
    })

  return {
    ...list,
    ...selection,
    ...useChatActions(changes),
    ...useBatchActions(list.chats, selection, changes),
    dialogs: changes.dialogs,
    isImportDialogOpen,
    importChats,
    createNewChat: useOpenChat().createNewChat,
  }
}

const historyKey: InjectionKey<ReturnType<typeof useHistoryManagement>> = Symbol('history')

/** 履歴ページで呼び、状態をページ内の部品と共有する */
export const provideHistory = () => {
  const history = useHistoryManagement()
  provide(historyKey, history)
  return history
}

/** 履歴ページの部品で使う */
export const useHistory = () => {
  const history = inject(historyKey)
  if (!history) throw new Error('useHistory は履歴ページの中で使ってください')
  return history
}
