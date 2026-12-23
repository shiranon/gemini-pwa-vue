import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { buildChatExportData, buildChatsExportData, filterChats, parseImportData } from '../../app/lib/history'
import type { ChatSession, Message, PersistentMemory } from '../../app/types/chat'

// モックデータの準備
const mockMessage: Message = {
  id: 'msg-1',
  role: 'user',
  content: 'Hello, world!',
  createdAt: Date.now(),
}

const mockPersistentMemory: PersistentMemory = {
  characters: [],
  flags: [],
  gameDate: '',
  scenes: [],
  relationships: [],
}

const mockChatSession: ChatSession = {
  id: 'chat-1',
  title: 'Test Chat',
  systemPrompt: 'You are a helpful assistant.',
  messages: [mockMessage],
  persistentMemory: mockPersistentMemory,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  isArchived: false,
}

const mockChatSessions: ChatSession[] = [
  mockChatSession,
  {
    ...mockChatSession,
    id: 'chat-2',
    title: 'Another Chat',
    createdAt: Date.now() - 1000,
  },
]

// crypto.randomUUIDのモック
const mockUUID = mock()
Object.defineProperty(global, 'crypto', {
  value: {
    randomUUID: mockUUID,
  },
})

describe('history.ts', () => {
  beforeEach(() => {
    mockUUID.mockReturnValue('mocked-uuid')
  })

  describe('buildChatExportData', () => {
    it('チャットセッションを正しくエクスポートデータに変換する', () => {
      const result = buildChatExportData(mockChatSession)

      expect(result).toEqual({
        title: mockChatSession.title,
        messages: mockChatSession.messages,
        createdAt: mockChatSession.createdAt,
        updatedAt: mockChatSession.updatedAt,
        isArchived: false,
        systemPrompt: mockChatSession.systemPrompt,
        persistentMemory: mockChatSession.persistentMemory,
      })
    })

    it('isArchivedがundefinedの場合はfalseを設定する', () => {
      const chatWithoutArchived = { ...mockChatSession, isArchived: undefined }
      const result = buildChatExportData(chatWithoutArchived)

      expect(result.isArchived).toBe(false)
    })

    it('isArchivedがtrueの場合はtrueを保持する', () => {
      const archivedChat = { ...mockChatSession, isArchived: true }
      const result = buildChatExportData(archivedChat)

      expect(result.isArchived).toBe(true)
    })
  })

  describe('buildChatsExportData', () => {
    it('複数のチャットセッションを正しくエクスポートデータに変換する', () => {
      const result = buildChatsExportData(mockChatSessions)

      expect(result).toEqual({
        exportedAt: expect.any(Number),
        totalChats: 2,
        chats: [buildChatExportData(mockChatSessions[0]!), buildChatExportData(mockChatSessions[1]!)],
      })
    })

    it('空の配列でも正しく動作する', () => {
      const result = buildChatsExportData([])

      expect(result).toEqual({
        exportedAt: expect.any(Number),
        totalChats: 0,
        chats: [],
      })
    })

    it('exportedAtは現在時刻を設定する', () => {
      const before = Date.now()
      const result = buildChatsExportData(mockChatSessions)
      const after = Date.now()

      expect(result.exportedAt).toBeGreaterThanOrEqual(before)
      expect(result.exportedAt).toBeLessThanOrEqual(after)
    })
  })

  describe('parseImportData のファイル形式の確認', () => {
    it('有効な単一チャットデータを認識する', () => {
      const validSingleData = {
        title: 'Test Chat',
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      expect(parseImportData(validSingleData)).toHaveLength(1)
    })

    it('有効なバッチチャットデータを認識する', () => {
      const validBatchData = {
        exportedAt: Date.now(),
        totalChats: 1,
        chats: [
          {
            title: 'Test Chat',
            messages: [mockMessage],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ],
      }

      expect(parseImportData(validBatchData)).toHaveLength(1)
    })

    it('無効なデータを拒否する', () => {
      const invalidData = { invalid: 'data' }

      expect(() => parseImportData(invalidData)).toThrow('認識できないファイル形式です')
    })

    it('nullやundefinedを拒否する', () => {
      expect(() => parseImportData(null)).toThrow('認識できないファイル形式です')

      expect(() => parseImportData(undefined)).toThrow('認識できないファイル形式です')
    })

    it('文字列を拒否する', () => {
      expect(() => parseImportData('invalid string')).toThrow('認識できないファイル形式です')
    })

    it('配列を拒否する', () => {
      expect(() => parseImportData([1, 2, 3])).toThrow('認識できないファイル形式です')
    })

    it('必須フィールドが欠けている単一チャットデータを拒否する', () => {
      const incompleteData = {
        title: 'Test Chat',
        // messages, createdAt, updatedAtが欠けている
      }

      expect(() => parseImportData(incompleteData)).toThrow('認識できないファイル形式です')
    })

    it('chatsフィールドが配列でないバッチデータを拒否する', () => {
      const invalidBatchData = {
        exportedAt: Date.now(),
        totalChats: 1,
        chats: 'not an array',
      }

      expect(() => parseImportData(invalidBatchData)).toThrow('認識できないファイル形式です')
    })

    it('chats配列に無効なデータが含まれるバッチデータを拒否する', () => {
      const invalidBatchData = {
        exportedAt: Date.now(),
        totalChats: 1,
        chats: [
          {
            title: 'Valid Chat',
            messages: [mockMessage],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          {
            title: 'Invalid Chat',
            // 必須フィールドが欠けている
          },
        ],
      }

      expect(() => parseImportData(invalidBatchData)).toThrow('認識できないファイル形式です')
    })
  })

  describe('parseImportData', () => {
    it('有効な単一チャットデータをChatSessionに変換する', () => {
      const singleData = {
        title: 'Test Chat',
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        systemPrompt: 'Custom system prompt',
        persistentMemory: mockPersistentMemory,
        isArchived: true,
      }

      const result = parseImportData(singleData)

      expect(result).toHaveLength(1)
      expect(result[0]!).toEqual({
        id: 'mocked-uuid',
        title: singleData.title,
        systemPrompt: singleData.systemPrompt,
        messages: [
          {
            ...mockMessage,
            id: 'mocked-uuid',
          },
        ],
        persistentMemory: singleData.persistentMemory,
        createdAt: singleData.createdAt,
        updatedAt: singleData.updatedAt,
        isArchived: true,
      })
    })

    it('有効なバッチチャットデータをChatSession配列に変換する', () => {
      const batchData = {
        exportedAt: Date.now(),
        totalChats: 2,
        chats: [
          {
            title: 'Chat 1',
            messages: [mockMessage],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          {
            title: 'Chat 2',
            messages: [mockMessage],
            createdAt: Date.now() - 1000,
            updatedAt: Date.now() - 1000,
          },
        ],
      }

      const result = parseImportData(batchData)

      expect(result).toHaveLength(2)
      expect(result[0]!.title).toBe('Chat 1')
      expect(result[1]!.title).toBe('Chat 2')
      expect(result[0]!.id).toBe('mocked-uuid')
      expect(result[1]!.id).toBe('mocked-uuid')
    })

    it('systemPromptが未定義の場合は空文字列を設定する', () => {
      const singleData = {
        title: 'Test Chat',
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(singleData)

      expect(result[0]!.systemPrompt).toBe('')
    })

    it('persistentMemoryが未定義の場合はデフォルト値を設定する', () => {
      const singleData = {
        title: 'Test Chat',
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(singleData)

      expect(result[0]!.persistentMemory).toEqual({
        characters: [],
        flags: [],
        gameDate: '',
        scenes: [],
        relationships: [],
      })
    })

    it('isArchivedが未定義の場合はfalseを設定する', () => {
      const singleData = {
        title: 'Test Chat',
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(singleData)

      expect(result[0]!.isArchived).toBe(false)
    })

    it('メッセージIDを新しく生成し直す', () => {
      const singleData = {
        title: 'Test Chat',
        messages: [
          { ...mockMessage, id: 'old-id-1' },
          { ...mockMessage, id: 'old-id-2' },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(singleData)

      expect(result[0]!.messages[0]!.id).toBe('mocked-uuid')
      expect(result[0]!.messages[1]!.id).toBe('mocked-uuid')
    })

    it('無効なデータでエラーを投げる', () => {
      const invalidData = { invalid: 'data' }

      expect(() => parseImportData(invalidData)).toThrow('認識できないファイル形式です')
    })
  })

  describe('旧バージョンのファイルや壊れたファイル', () => {
    const file = (messages: unknown[]) => ({ title: 'チャット', messages, createdAt: 1, updatedAt: 2, exportedAt: 3 })

    it('エクスポートしたファイルを読み込むと、IDを除いて同じ内容になる', () => {
      const messages: Message[] = [
        { id: 'a', role: 'user', content: '質問', createdAt: 1, attachments: [{ id: 'f', name: 'a.txt', type: 'text/plain', size: 1, data: 'YQ==', createdAt: 1 }] },
        {
          id: 'b',
          role: 'assistant',
          content: '返事',
          createdAt: 2,
          thoughts: '思考',
          functionCalls: [{ name: 'rollDice', args: { expression: '1d6' } }],
          functionResults: [{ name: 'rollDice', args: {}, result: { total: 3 } }],
          isSummary: true,
          isProofread: false,
        },
      ]
      const [chat] = parseImportData(JSON.parse(JSON.stringify(buildChatExportData({ ...mockChatSession, messages }))))
      expect(chat).toMatchObject({
        title: mockChatSession.title,
        systemPrompt: mockChatSession.systemPrompt,
        persistentMemory: mockChatSession.persistentMemory,
        messages: [{ ...messages[0], id: 'mocked-uuid', attachments: [{ name: 'a.txt', data: 'YQ==' }] } as Message, { ...messages[1], id: 'mocked-uuid' } as Message],
      })
    })

    it('元のチャットの添付ファイルを上書きしないよう、添付ファイルのIDも付け直す', () => {
      const [chat] = parseImportData(file([{ id: 'a', role: 'user', content: '', createdAt: 1, attachments: [{ id: 'f', name: '', type: '', size: 0, data: '', createdAt: 1 }] }]))
      expect(chat?.messages[0]).toMatchObject({ attachments: [{ id: 'mocked-uuid' }] })
    })

    it('足りない項目を補い、チャットに関係のない項目は取り除く', () => {
      const [chat] = parseImportData(file([{ role: 'assistant', content: null, functionCalls: 'こわれている', attachments: null }]))
      expect(chat?.messages).toEqual([{ id: 'mocked-uuid', role: 'assistant', content: '', createdAt: expect.any(Number) }])
      expect(chat).not.toHaveProperty('exportedAt')
    })

    it('送信者がわからないメッセージを含むファイルは拒否する', () => {
      expect(() => parseImportData(file([null]))).toThrow('認識できないファイル形式です')
      expect(() => parseImportData(file([{ content: '誰?' }]))).toThrow('認識できないファイル形式です')
    })
  })

  describe('filterChats', () => {
    const chat = (title: string, overrides: Partial<ChatSession>): ChatSession => ({ ...mockChatSession, id: title, title, messages: [], ...overrides })
    const chats = [
      chat('いぬ', { createdAt: 1, updatedAt: 3 }),
      chat('あり', { createdAt: 2, updatedAt: 1, messages: [{ ...mockMessage, content: 'Dragonの巣' }] }),
      chat('うし', { createdAt: 3, updatedAt: 2, isArchived: true }),
    ]
    const titles = (filter: Partial<Parameters<typeof filterChats>[1]>) => filterChats(chats, { searchQuery: '', showArchived: null, sortOrder: 'updatedAt', ...filter }).map(({ title }) => title)

    it('更新日時・作成日時は新しい順、タイトルは五十音順に並べる', () => {
      expect(titles({ sortOrder: 'updatedAt' })).toEqual(['いぬ', 'うし', 'あり'])
      expect(titles({ sortOrder: 'createdAt' })).toEqual(['うし', 'あり', 'いぬ'])
      expect(titles({ sortOrder: 'title' })).toEqual(['あり', 'いぬ', 'うし'])
    })

    it('アーカイブ済みかどうかで絞り込む', () => {
      expect(titles({ showArchived: true })).toEqual(['うし'])
      expect(titles({ showArchived: false })).toEqual(['いぬ', 'あり'])
    })

    it('タイトルと本文を、大文字と小文字を区別せずに検索する', () => {
      expect(titles({ searchQuery: 'dragon' })).toEqual(['あり'])
      expect(titles({ searchQuery: 'うし' })).toEqual(['うし'])
      expect(titles({ searchQuery: '  ' })).toHaveLength(3)
    })

    it('渡された配列の順番は変えない', () => {
      titles({ sortOrder: 'title' })
      expect(chats.map(({ title }) => title)).toEqual(['いぬ', 'あり', 'うし'])
    })
  })

  describe('エッジケース', () => {
    it('空のメッセージ配列を正しく処理する', () => {
      const emptyMessagesData = {
        title: 'Empty Chat',
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(emptyMessagesData)

      expect(result[0]!.messages).toEqual([])
    })

    it('複数のメッセージを持つチャットを正しく処理する', () => {
      const multipleMessagesData = {
        title: 'Multi Message Chat',
        messages: [
          { ...mockMessage, id: 'msg-1', role: 'user' as const, content: 'Hello' },
          { ...mockMessage, id: 'msg-2', role: 'assistant' as const, content: 'Hi there!' },
          { ...mockMessage, id: 'msg-3', role: 'user' as const, content: 'How are you?' },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(multipleMessagesData)

      expect(result[0]!.messages).toHaveLength(3)
      expect(result[0]!.messages[0]!.content).toBe('Hello')
      expect(result[0]!.messages[1]!.content).toBe('Hi there!')
      expect(result[0]!.messages[2]!.content).toBe('How are you?')
    })

    it('非常に長いタイトルを正しく処理する', () => {
      const longTitle = 'A'.repeat(1000)
      const longTitleData = {
        title: longTitle,
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(longTitleData)

      expect(result[0]!.title).toBe(longTitle)
    })

    it('特殊文字を含むタイトルを正しく処理する', () => {
      const specialTitle = 'チャット 💬 "Special" Characters & Symbols!'
      const specialTitleData = {
        title: specialTitle,
        messages: [mockMessage],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      const result = parseImportData(specialTitleData)

      expect(result[0]!.title).toBe(specialTitle)
    })
  })
})
