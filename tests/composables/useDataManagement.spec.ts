import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { answerConfirm, clearDatabase, createChat, db, downloads, toJsonFile, useChatStore, useSettingsProfilesStore, useSettingsStore } from '../helpers/pageHarness'

const { useDataManagement } = await import('../../app/composables/useDataManagement')
const { loadChat, saveChat, saveChats } = await import('../../app/lib/db/chats')

const createBackup = (data: object) => ({ version: '1.0.1', exportedAt: 1, application: 'Gemini Pwa Assistant', data })

beforeEach(async () => {
  await clearDatabase()
  await Promise.all([useSettingsStore().initialize(), useSettingsProfilesStore().initialize()])
  useChatStore().createNewSession()
})

describe('バックアップと復元', () => {
  const chat = createChat('a', {
    title: '冒険',
    systemPrompt: 'あなたはGMです',
    persistentMemory: { hp: 10 },
    messages: [
      { id: 'm1', role: 'user', content: '振る', createdAt: 1, attachments: [{ id: 'f', name: 'map.txt', type: 'text/plain', size: 3, data: 'bWFw', createdAt: 1 }] },
      { id: 'm2', role: 'assistant', content: '3', createdAt: 2, functionCalls: [{ name: 'rollDice', args: {} }], functionResults: [{ name: 'rollDice', args: {}, result: { total: 3 } }] },
    ],
  })

  it('書き出したファイルから、すべてのチャットを元どおりに復元する', async () => {
    await saveChats([chat, createChat('b', { isArchived: true, isFavorite: true })])
    const before = await Promise.all([db.chats.toArray(), db.messages.toArray(), db.attachedFiles.toArray()])
    const page = useDataManagement()
    await page.exportFullBackup()
    expect(downloads[0]?.data).toMatchObject({ version: '1.0.1', application: 'Gemini Pwa Assistant', data: { stats: { totalChats: 2, totalMessages: 3 } } })
    await Promise.all([db.chats, db.messages, db.attachedFiles].map((table) => table.clear()))

    await page.importFile(toJsonFile(downloads[0]?.data))
    expect(page.importResult.value).toEqual({ success: true, imported: { chats: 2, settings: true }, errors: [], warnings: [] })
    expect(page.dialogs.alert.message).toBe('データのインポートが完了しました')
    expect(await Promise.all([db.chats.toArray(), db.messages.toArray(), db.attachedFiles.toArray()])).toEqual(before)
  })

  it('既にあるチャットは上書きせず、無効なチャットは飛ばして、残りを取り込む', async () => {
    await saveChat(createChat('a', { title: '今のチャット' }))
    const page = useDataManagement()
    const chats = [chat, null, { id: 'x', title: '題名だけ' }, createChat('b'), { id: 'c', title: '旧版', messages: [{ id: 'c1', role: 'user', content: 'x' }] }]
    await page.importFile(toJsonFile(createBackup({ chats })))
    expect(page.importResult.value).toMatchObject({
      success: true,
      imported: { chats: 2, settings: false },
      warnings: ['無効なチャットデータをスキップしました: 不明', '無効なチャットデータをスキップしました: 題名だけ', 'チャット「冒険」は既に存在するためスキップしました'],
    })
    expect((await loadChat('a'))?.title).toBe('今のチャット')
    expect(await loadChat('c')).toMatchObject({ persistentMemory: {}, messages: [{ content: 'x' }] })
  })

  it('保存できなかったチャットを、取り込んだ件数に含めない', async () => {
    const page = useDataManagement()
    const put = db.chats.put.bind(db.chats)
    db.chats.put = (record) => {
      if (record.id === 'a') throw new Error('容量不足')
      return put(record)
    }
    await page.importFile(toJsonFile(createBackup({ chats: [chat, createChat('b')] })))
    db.chats.put = put
    expect(page.importResult.value).toMatchObject({ success: false, imported: { chats: 1 }, errors: ['チャット「冒険」の保存に失敗しました: 容量不足'] })
  })

  it('置き換えを選ぶと、今のチャットを消してから取り込み、開いていたチャットも閉じる', async () => {
    await saveChat(createChat('old'))
    await useChatStore().loadSession('old')
    const page = useDataManagement()
    page.importOptions.replaceExisting = true
    await page.importFile(toJsonFile(createBackup({ chats: [chat] })))
    await useChatStore().saveSession()
    expect(await loadChat('old')).toBeNull()
    expect(await loadChat('a')).toMatchObject({ title: '冒険' })
    expect(page.importResult.value).toMatchObject({ imported: { chats: 1 }, warnings: ['既存のチャットデータを削除しました'] })
  })

  it('置き換えに失敗したとき、または取り込めるチャットがないときは、今のチャットを残す', async () => {
    await saveChat(createChat('old'))
    const page = useDataManagement()
    page.importOptions.replaceExisting = true
    await page.importFile(toJsonFile(createBackup({ chats: [null] })))
    expect(await loadChat('old')).not.toBeNull()

    const { bulkPut } = db.messages
    db.messages.bulkPut = () => {
      throw new Error('容量不足')
    }
    await page.importFile(toJsonFile(createBackup({ chats: [chat] })))
    db.messages.bulkPut = bulkPut
    expect(page.importResult.value).toMatchObject({ success: false, errors: ['チャットデータのインポートに失敗しました: 容量不足'] })
    expect((await loadChat('old'))?.messages).toHaveLength(1)
  })

  it('選ばなかった種類のデータは取り込まない', async () => {
    const page = useDataManagement()
    Object.assign(page.importOptions, { importChats: false, importSettings: false })
    await page.importFile(toJsonFile(createBackup({ chats: [chat], settings: { maxRetries: 9 } })))
    expect(page.importResult.value?.imported).toEqual({ chats: 0, settings: false })
    expect(await db.chats.count()).toBe(0)
    expect(useSettingsStore().settings.maxRetries).not.toBe(9)
  })

  it('旧バージョンの、バージョン情報や設定のないファイルも取り込む', async () => {
    const page = useDataManagement()
    await page.importFile(toJsonFile({ exportedAt: 1, data: { chats: [chat] } }))
    expect(page.importResult.value).toEqual({ success: true, imported: { chats: 1, settings: false }, errors: [], warnings: ['バックアップデータのバージョン情報がありません'] })
  })

  it('読めないファイルを断る', async () => {
    const page = useDataManagement()
    const alertFor = async (file: File) => {
      await page.importFile(file)
      return page.dialogs.alert.message
    }
    expect(await alertFor(toJsonFile({}, 'backup.txt'))).toBe('JSONファイルのみ対応しています')
    for (const data of [null, [], { data: {} }, { exportedAt: 1 }, { exportedAt: 1, data: { chats: 'x' } }]) {
      expect(await alertFor(toJsonFile(data))).toBe('ファイルの処理に失敗しました: 無効なバックアップファイルです')
    }
    expect(await alertFor(toJsonFile('{'))).toStartWith('ファイルの処理に失敗しました: バックアップファイルの読み込みに失敗しました: ')
    expect(page.importResult.value).toBeNull()
  })
})

describe('設定の復元', () => {
  it('バックアップにAPIキーを書き出さない', async () => {
    useSettingsStore().importSettings({ apiKey: 'g', claudeApiKey: 'c', openaiApiKey: 'o', ollamaApiKey: 'l', deeplApiKey: 'd' })
    await saveChat(createChat('a'))
    await useDataManagement().exportFullBackup()
    expect(downloads[0]?.data).toMatchObject({ data: { settings: { apiKey: '', claudeApiKey: '', openaiApiKey: '', ollamaApiKey: '', deeplApiKey: '' } } })
  })

  it('設定を取り込んでも、今のAPIキーは消えない', async () => {
    const store = useSettingsStore()
    store.importSettings({ apiKey: '今のキー' })
    const page = useDataManagement()
    await page.importFile(toJsonFile(createBackup({ settings: { apiKey: '', maxRetries: 9 } })))
    expect(store.settings).toMatchObject({ apiKey: '今のキー', maxRetries: 9 })
    expect(page.importResult.value?.warnings).toEqual([])
    await page.importFile(toJsonFile(createBackup({ settings: { apiKey: '他人のキー' } })))
    expect(store.settings.apiKey).toBe('今のキー')
    expect(page.importResult.value?.warnings).toEqual(['セキュリティのためAPIキーはインポートされませんでした'])
  })

  it('取り込んだ設定が、アプリを開き直しても残る', async () => {
    const store = useSettingsStore()
    await useDataManagement().importFile(toJsonFile(createBackup({ settings: { maxRetries: 9, modelName: '取り込んだモデル' } })))
    await store.initialize()
    expect(store.settings).toMatchObject({ maxRetries: 9, modelName: '取り込んだモデル' })
  })
})

describe('削除', () => {
  it('確認してからすべてのチャットを削除し、開いていたチャットも閉じる', async () => {
    await saveChat(createChat('a'))
    await useChatStore().loadSession('a')
    const page = useDataManagement()
    const cleared = page.clearChats()
    expect(await answerConfirm(page.dialogs.confirmation, true)).toBe('すべてのチャットデータを削除しますか？')
    await cleared
    await useChatStore().saveSession()
    expect(await loadChat('a')).toBeNull()
    expect(page.stats.value?.totalChats).toBe(0)
  })

  it('全データの削除は、2回確認してから行う', async () => {
    const reload = mock(() => {})
    Object.assign(globalThis, { window: { location: { reload } } })
    await saveChat(createChat('a'))
    const page = useDataManagement()

    const canceled = page.clearEverything()
    await answerConfirm(page.dialogs.confirmation, true)
    expect(await answerConfirm(page.dialogs.confirmation, false)).toBe('本当にすべてのデータを削除しますか？')
    await canceled
    expect(await db.chats.count()).toBe(1)

    const cleared = page.clearEverything()
    await answerConfirm(page.dialogs.confirmation, true)
    await answerConfirm(page.dialogs.confirmation, true)
    await cleared
    expect([await db.chats.count(), await db.settings.count()]).toEqual([0, 0])
    expect(reload).toHaveBeenCalled()
  })
})

describe('統計', () => {
  it('件数とデータの大きさを表示する', async () => {
    await saveChat(createChat('a'))
    const page = useDataManagement()
    await page.initialize()
    expect(page.stats.value).toEqual({ totalChats: 1, totalMessages: 1 })
    expect(page.databaseSize.value).toMatch(/^[\d.]+ B$/)
    expect(page.databaseSize.value).not.toBe('0 B')
  })
})
