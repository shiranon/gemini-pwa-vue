import { beforeEach, describe, expect, it } from 'bun:test'
import Dexie from 'dexie'
import type { ChatSession } from '../../../app/types/chat'
import { installFakeIndexedDb } from '../../helpers/fakeIndexedDb'

installFakeIndexedDb()

/** 旧バージョンの利用者の端末にあるデータベース (バージョン3) */
const createVersion3 = async () => {
  const old = new Dexie('GeminiPWADatabase')
  old.version(1).stores({
    chats: 'id, title, createdAt, updatedAt, isArchived, isFavorite, [isArchived+updatedAt], messageCount',
    messages: 'id, chatId, role, createdAt, updatedAt, [chatId+order], order',
    attachedFiles: 'id, messageId, chatId, type, createdAt, size',
    settings: 'id, updatedAt, version',
    appMeta: 'key, updatedAt',
  })
  old.version(3).stores({ settingsProfiles: 'id, name, createdAt, updatedAt, isDefault' })
  await old.table('chats').add({ id: 'old', title: '旧版', systemPrompt: '', persistentMemory: '{}', createdAt: 1, updatedAt: 1, isArchived: false, isFavorite: false, messageCount: 1 })
  await old.table('messages').add({ id: 'old-1', chatId: 'old', role: 'user', content: '旧版の質問', createdAt: 1, order: 0, isProofread: false })
  old.close()
}
await createVersion3()

const { db } = await import('../../../app/lib/db/schema')
const chats = await import('../../../app/lib/db/chats')

const attachment = { id: 'file-1', name: 'map.png', type: 'image/png', size: 3, data: 'bWFw', createdAt: 10 }

const createChat = (id: string, overrides: Partial<ChatSession> = {}): ChatSession => ({
  id,
  title: `チャット${id}`,
  systemPrompt: 'あなたはGMです',
  persistentMemory: { hp: 10, flags: { door: true } },
  createdAt: 100,
  updatedAt: 200,
  isArchived: false,
  isFavorite: false,
  messages: [
    { id: `${id}-1`, role: 'user', content: '地図を見る', createdAt: 100, updatedAt: undefined, attachments: [{ ...attachment, id: `${id}-file` }] },
    {
      id: `${id}-2`,
      role: 'assistant',
      content: '出目は3です',
      createdAt: 101,
      updatedAt: 102,
      thoughts: 'think',
      translatedThoughts: '考える',
      functionCalls: [{ name: 'rollDice', args: { expression: '1d6' } }],
      functionResults: [{ name: 'rollDice', args: { expression: '1d6' }, result: { total: 3 }, executionTime: 5 }],
      citations: [{ id: 'c', url: 'https://example.com', title: '出典', snippet: '抜粋' }],
      originalContent: '出目わ3です',
      isProofread: true,
      isSummary: true,
    },
    { id: `${id}-3`, role: 'system', content: '案内', createdAt: 103, updatedAt: undefined },
  ],
  ...overrides,
})

const contentsOf = async (id: string) => (await chats.loadChat(id))?.messages.map(({ content }) => content)

describe('旧バージョンのデータベース', () => {
  it('バージョン7へ更新しても、チャットとメッセージが残る', async () => {
    await db.open()
    expect(db.verno).toBe(7)
    expect(await contentsOf('old')).toEqual(['旧版の質問'])
    expect((await db.messages.get('old-1'))?.isSummary).toBe(false)
  })
})

describe('チャットの保存と読み込み', () => {
  beforeEach(chats.clearAllChats)

  it('添付ファイル・関数の結果・思考・記憶をそのまま復元する', async () => {
    const chat = createChat('a')
    await chats.saveChat(chat)
    const [user, ...others] = chat.messages
    expect(await chats.loadChat('a')).toEqual({ ...chat, messages: [{ ...user!, attachments: [{ ...attachment, id: 'a-file', messageId: 'a-1', chatId: 'a' }] }, ...others] } as ChatSession)
  })

  it('保存する形式は旧バージョンと同じ', async () => {
    await chats.saveChat(createChat('a'))
    expect(await db.chats.get('a')).toEqual({
      id: 'a',
      title: 'チャットa',
      systemPrompt: 'あなたはGMです',
      persistentMemory: '{"hp":10,"flags":{"door":true}}',
      createdAt: 100,
      updatedAt: 200,
      isArchived: false,
      isFavorite: false,
      messageCount: 3,
    })
    expect(await db.messages.get('a-2')).toEqual({
      id: 'a-2',
      chatId: 'a',
      role: 'assistant',
      content: '出目は3です',
      createdAt: 101,
      updatedAt: 102,
      order: 1,
      isProofread: true,
      isSummary: true,
      thoughts: 'think',
      translatedThoughts: '考える',
      functionCalls: '[{"name":"rollDice","args":{"expression":"1d6"}}]',
      functionResults: '[{"name":"rollDice","args":{"expression":"1d6"},"result":{"total":3},"executionTime":5}]',
      citations: '[{"id":"c","url":"https://example.com","title":"出典","snippet":"抜粋"}]',
      originalContent: '出目わ3です',
    })
    expect(await db.attachedFiles.toArray()).toEqual([{ ...attachment, id: 'a-file', messageId: 'a-1', chatId: 'a' }])
  })

  it('このページでしか使えないプレビュー用のURLは保存しない', async () => {
    await chats.saveChat(createChat('a', { messages: [{ id: 'm', role: 'user', content: '', createdAt: 1, attachments: [{ ...attachment, previewUrl: 'blob:x' }] }] }))
    expect(await db.attachedFiles.get('file-1')).not.toHaveProperty('previewUrl')
  })

  it('保存し直すと、消したメッセージと添付ファイルも消え、順番が保たれる', async () => {
    const chat = createChat('a')
    await chats.saveChat(chat)
    await chats.saveChat({ ...chat, messages: [chat.messages[2]!, chat.messages[1]!] })
    expect(await contentsOf('a')).toEqual(['案内', '出目は3です'])
    expect(await db.attachedFiles.count()).toBe(0)
  })

  it('保存に失敗したら、前に保存した内容が残る', async () => {
    await chats.saveChat(createChat('a'))
    const broken = createChat('a', { messages: [{ id: undefined as unknown as string, role: 'user', content: '壊れている', createdAt: 1 }] })
    await expect(chats.saveChat(broken)).rejects.toThrow()
    expect(await contentsOf('a')).toEqual(['地図を見る', '出目は3です', '案内'])
  })

  it('存在しないチャットは null を返す', async () => {
    expect(await chats.loadChat('none')).toBeNull()
  })

  it('壊れた関数の記録があっても、メッセージの本文は読める', async () => {
    await chats.saveChat(createChat('a'))
    await db.messages.update('a-2', { functionCalls: '{壊れたJSON', functionResults: '"文字列"' })
    const message = (await chats.loadChat('a'))?.messages[1]
    expect(message).toMatchObject({ content: '出目は3です', functionCalls: undefined, functionResults: undefined })
  })

  it('壊れた記憶があっても、チャットを読み込める', async () => {
    await chats.saveChat(createChat('a'))
    await db.chats.update('a', { persistentMemory: '{壊れたJSON' })
    expect(await chats.loadChat('a')).toMatchObject({ title: 'チャットa', persistentMemory: {} })
  })
})

describe('チャットの一覧と変更', () => {
  beforeEach(async () => {
    await chats.clearAllChats()
    await chats.saveChat(createChat('old', { updatedAt: 1 }))
    await chats.saveChat(createChat('archived', { updatedAt: 3, isArchived: true }))
    await chats.saveChat(createChat('new', { updatedAt: 2 }))
  })

  const listIds = async (options: Parameters<typeof chats.listChats>[0]) => (await chats.listChats(options)).map(({ id }) => id)

  it('更新日時が新しい順に、メッセージを含めて返す', async () => {
    expect(await listIds({ limit: 10 })).toEqual(['archived', 'new', 'old'])
    expect((await chats.listChats({ limit: 1 }))[0]?.messages).toHaveLength(3)
  })

  it('アーカイブ済みを除いてから件数を絞る', async () => {
    expect(await listIds({ limit: 1, includeArchived: false })).toEqual(['new'])
  })

  it('タイトルとアーカイブ状態だけを変え、メッセージには触れない', async () => {
    await chats.updateChats(['old', 'new'], { isArchived: true, updatedAt: 9 })
    expect(await db.chats.bulkGet(['old', 'new'])).toMatchObject([
      { title: 'チャットold', isArchived: true, updatedAt: 9 },
      { title: 'チャットnew', isArchived: true, updatedAt: 9 },
    ])
    expect(await contentsOf('old')).toHaveLength(3)
  })

  it('選んだチャットだけを、メッセージと添付ファイルごと削除する', async () => {
    await chats.deleteChats(['old', 'archived'])
    expect(await listIds({ limit: 10 })).toEqual(['new'])
    expect(await db.messages.count()).toBe(3)
    expect(await db.attachedFiles.count()).toBe(1)
  })

  it('件数とデータの大きさを数える', async () => {
    expect(await chats.getChatStats()).toEqual({ totalChats: 3, totalMessages: 9 })
    const size = await chats.getChatDataSize()
    expect(size).toBeGreaterThan(0)
    await chats.saveChat(createChat('big', { title: 'あ'.repeat(1000) }))
    expect((await chats.getChatDataSize()) - size).toBeGreaterThan(3000)
  })

  it('入れ替えに失敗したら、元のチャットが残る', async () => {
    const broken = createChat('b', { id: undefined })
    await expect(chats.replaceAllChats([createChat('a'), broken])).rejects.toThrow()
    expect(await listIds({ limit: 10 })).toEqual(['archived', 'new', 'old'])
    expect(await contentsOf('old')).toHaveLength(3)
  })

  it('まとめて保存する途中で失敗したら、1件も保存しない', async () => {
    await expect(chats.saveChats([createChat('a'), createChat('b', { id: undefined })])).rejects.toThrow()
    expect(await chats.hasChat('a')).toBe(false)
  })

  it('全データの削除では、チャットと設定を消し、画像とプロファイルは残す', async () => {
    await db.settings.put({ id: 'app-settings', data: '{}', updatedAt: 1, version: 1 })
    await db.characters.put({ id: 'c', name: 'アリス', createdAt: 1, updatedAt: 1 })
    await chats.clearAllData()
    expect(await Promise.all([db.chats, db.messages, db.attachedFiles, db.settings, db.appMeta, db.characters].map((table) => table.count()))).toEqual([0, 0, 0, 0, 0, 1])
  })
})
