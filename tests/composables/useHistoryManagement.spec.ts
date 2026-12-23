import { beforeEach, describe, expect, it } from 'bun:test'
import { answerConfirm, clearDatabase, createChat, db, downloads, toJsonFile, useChatStore, visitedPages } from '../helpers/pageHarness'

const { useHistoryManagement } = await import('../../app/composables/useHistoryManagement')
const { loadChat, saveChat, saveChats } = await import('../../app/lib/db/chats')

const openHistory = async () => {
  const history = useHistoryManagement()
  await history.loadChats()
  const find = (id: string) => history.chats.value.find((chat) => chat.id === id)!
  const titles = () => history.visibleChats.value.map(({ title }) => title)
  return { ...history, find, titles }
}

beforeEach(async () => {
  await clearDatabase()
  useChatStore().createNewSession()
})

describe('一覧', () => {
  it('絞り込んだ件数からページ数を決め、条件を変えたら1ページ目に戻る', async () => {
    await saveChats(Array.from({ length: 45 }, (_, i) => createChat(String(i), { updatedAt: i, isArchived: i >= 25 })))
    const history = await openHistory()
    expect(history.totalPages.value).toBe(2)
    history.currentPage.value = 2
    expect(history.titles()).toEqual(['チャット4', 'チャット3', 'チャット2', 'チャット1', 'チャット0'])
    history.showArchived.value = null
    await Promise.resolve()
    expect(history.currentPage.value).toBe(1)
    expect(history.totalPages.value).toBe(3)
    expect(history.stats.value).toEqual({ totalChats: 45, totalMessages: 45 })
  })

  it('最後のページのチャットがなくなったら、前のページを表示する', async () => {
    await saveChats(Array.from({ length: 21 }, (_, i) => createChat(String(i), { updatedAt: i })))
    const history = await openHistory()
    history.currentPage.value = 2
    await history.toggleArchive(history.find('0'))
    expect(history.currentPage.value).toBe(1)
    expect(history.titles()).toHaveLength(20)
  })

  it('読み込みに失敗したら、空の一覧ではなくエラーを表示する', async () => {
    const history = await openHistory()
    const { orderBy } = db.chats
    db.chats.orderBy = () => {
      throw new Error('読めません')
    }
    await history.loadChats()
    db.chats.orderBy = orderBy
    expect(history.error.value).toBe('読めません')
    expect(history.loading.value).toBe(false)
  })
})

describe('1件の操作', () => {
  it('タイトルを変えて知らせる。同じタイトルなら何もしない', async () => {
    await saveChat(createChat('a'))
    const history = await openHistory()
    history.editingChat.value = history.find('a')
    await history.renameChat('チャットa')
    expect(history.dialogs.alert.isOpen).toBe(false)
    await history.renameChat('新しい名前')
    expect(history.titles()).toEqual(['新しい名前'])
    expect(history.dialogs.alert).toEqual({ isOpen: true, title: '成功', message: 'タイトルを更新しました' })
  })

  it('一覧を開いた後に届いた返事を、タイトルの変更やアーカイブで消さない', async () => {
    await saveChat(createChat('a'))
    const history = await openHistory()
    const reply = { id: 'reply', role: 'assistant' as const, content: '後から届いた返事', createdAt: 2 }
    await saveChat(createChat('a', { messages: [...createChat('a').messages, reply] }))
    await history.toggleArchive(history.find('a'))
    expect(await loadChat('a')).toMatchObject({ isArchived: true, messages: [{ content: '質問a' }, { content: '後から届いた返事' }] })
  })

  it('確認してから削除する。取り消したら残す', async () => {
    await saveChats([createChat('a'), createChat('b')])
    const history = await openHistory()
    const canceled = history.deleteChat(history.find('a'))
    expect(await answerConfirm(history.dialogs.confirmation, false)).toBe('「チャットa」を削除してもよろしいですか？')
    await canceled
    expect(await db.chats.count()).toBe(2)

    const deleted = history.deleteChat(history.find('a'))
    await answerConfirm(history.dialogs.confirmation, true)
    await deleted
    expect(history.titles()).toEqual(['チャットb'])
    expect(history.dialogs.alert.message).toBe('チャットを削除しました')
  })

  it('削除に失敗したら、成功ではなく失敗を知らせる', async () => {
    await saveChat(createChat('a'))
    const history = await openHistory()
    const { bulkDelete } = db.chats
    db.chats.bulkDelete = () => {
      throw new Error('書き込めません')
    }
    const deleted = history.deleteChat(history.find('a'))
    await answerConfirm(history.dialogs.confirmation, true)
    await deleted
    db.chats.bulkDelete = bulkDelete
    expect(history.dialogs.alert).toEqual({ isOpen: true, title: 'エラー', message: 'チャットの削除に失敗しました: 書き込めません' })
  })

  it('チャットを開いて、チャットのページへ移る', async () => {
    await saveChat(createChat('a'))
    const history = await openHistory()
    await history.selectChat(history.find('a'))
    expect(useChatStore().currentSession?.title).toBe('チャットa')
    expect(visitedPages).toEqual(['chat'])
    await db.chats.clear()
    await history.selectChat(createChat('b'))
    expect(history.dialogs.alert.message).toBe('チャットの読み込みに失敗しました: チャットが見つかりません')
  })
})

describe('開いているチャットの変更', () => {
  const openChat = async (id: string) => {
    await saveChat(createChat(id))
    await useChatStore().loadSession(id)
    return useChatStore()
  }

  it('タイトルとアーカイブ状態の変更が、次の保存で元に戻らない', async () => {
    const chat = await openChat('a')
    const history = await openHistory()
    history.editingChat.value = history.find('a')
    await history.renameChat('新しい名前')
    await history.toggleArchive(history.find('a'))
    await chat.saveSession()
    expect(await loadChat('a')).toMatchObject({ title: '新しい名前', isArchived: true })
  })

  it('削除したチャットが、次の保存や受信中の返事で復活しない', async () => {
    const chat = await openChat('a')
    chat.streamingState = 'streaming'
    const history = await openHistory()
    const deleted = history.deleteChat(history.find('a'))
    await answerConfirm(history.dialogs.confirmation, true)
    await deleted
    expect(chat.sessionId).not.toBe('a')
    await chat.saveSession()
    expect(await loadChat('a')).toBeNull()
  })

  it('一括で削除したチャットも復活しない', async () => {
    const chat = await openChat('a')
    const history = await openHistory()
    history.toggleBatchMode()
    history.selectAll()
    const deleted = history.batchDelete()
    await answerConfirm(history.dialogs.confirmation, true)
    await deleted
    await chat.saveSession()
    expect(await loadChat('a')).toBeNull()
  })

  it('他のチャットを変更しても、開いているチャットはそのまま', async () => {
    const chat = await openChat('a')
    await saveChat(createChat('b'))
    const history = await openHistory()
    const deleted = history.deleteChat(history.find('b'))
    await answerConfirm(history.dialogs.confirmation, true)
    await deleted
    expect(chat.sessionId).toBe('a')
  })
})

describe('複数選択', () => {
  it('表示中のチャットをまとめて選択し、個別に外せる', async () => {
    await saveChats([createChat('a'), createChat('b')])
    const history = await openHistory()
    history.toggleBatchMode()
    history.selectAll()
    expect(history.isAllSelected.value).toBe(true)
    history.toggleSelection('a')
    expect([...history.selectedIds.value]).toEqual(['b'])
    expect(history.isAllSelected.value).toBe(false)
    history.toggleBatchMode()
    expect(history.selectedIds.value.size).toBe(0)
  })

  it('選んだチャットだけをまとめてアーカイブ・エクスポートし、選択を終える', async () => {
    await saveChats([createChat('a'), createChat('b'), createChat('c')])
    const history = await openHistory()
    history.toggleBatchMode()
    history.toggleSelection('a')
    history.toggleSelection('b')
    await history.batchExport()
    expect(downloads[0]).toMatchObject({ name: expect.stringMatching(/^gemini-chats-batch-\d{4}-\d\d-\d\d\.json$/), data: { totalChats: 2 } })
    expect(history.batchMode.value).toBe(false)

    history.toggleBatchMode()
    history.toggleSelection('a')
    history.toggleSelection('b')
    const archived = history.batchArchive()
    expect(await answerConfirm(history.dialogs.confirmation, true)).toBe('2件のチャットをアーカイブしますか？')
    await archived
    expect(history.titles()).toEqual(['チャットc'])
    expect(history.dialogs.alert.message).toBe('2件のチャットをアーカイブしました')
  })
})

describe('インポートとエクスポート', () => {
  const attachment = { id: 'file', name: 'map.txt', type: 'text/plain', size: 3, data: 'bWFw', createdAt: 1 }

  it('エクスポートしたファイルを取り込んでも、元のチャットの添付ファイルが消えない', async () => {
    await saveChat(createChat('a', { messages: [{ id: 'm', role: 'user', content: '地図', createdAt: 1, attachments: [attachment] }] }))
    const history = await openHistory()
    await history.exportChat(history.find('a'))
    expect(downloads[0]?.name).toMatch(/^gemini-chat-チャットa-\d{4}-\d\d-\d\d\.json$/)
    await history.importChats(toJsonFile(downloads[0]?.data))
    expect(history.dialogs.alert.message).toBe('1件のチャットをインポートしました')
    expect(history.chats.value).toHaveLength(2)
    for (const chat of history.chats.value) expect(chat.messages[0]).toMatchObject({ content: '地図', attachments: [{ name: 'map.txt', data: 'bWFw' }] })
  })

  it('壊れたファイルは何も取り込まず、理由を知らせる', async () => {
    const history = await openHistory()
    await history.importChats(toJsonFile({ a: 1 }))
    expect(history.dialogs.alert).toMatchObject({ title: 'エラー', message: 'インポートに失敗しました: 認識できないファイル形式です' })
    await history.importChats(toJsonFile('{'))
    expect(history.dialogs.alert.message).toStartWith('インポートに失敗しました: ')
    expect(await db.chats.count()).toBe(0)
  })
})
