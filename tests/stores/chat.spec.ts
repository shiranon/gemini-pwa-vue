import { beforeEach, describe, expect, it } from 'bun:test'
import { useSettingsStore } from '../../app/stores/settings'
import { savedChats, startChat } from '../helpers/chatHarness'

const start = (settings: Parameters<typeof startChat>[1] = {}) => startChat('gemini', settings).chat

describe('チャットの保存と切り替え', () => {
  let chat: ReturnType<typeof start>
  beforeEach(() => void (chat = start()))

  it('最初のメッセージを題名にする。50文字を超えたら省略する', async () => {
    chat.addUserMessage('あ'.repeat(51))
    await chat.saveSession()
    expect(savedChats.get(chat.sessionId!)?.title).toBe(`${'あ'.repeat(50)}...`)
  })

  it('付けてある題名は変えない', async () => {
    chat.currentSession!.title = '冒険の記録'
    chat.addUserMessage('質問')
    await chat.saveSession()
    expect(savedChats.get(chat.sessionId!)?.title).toBe('冒険の記録')
  })

  it('保存している途中の変更も、続けて保存する', async () => {
    chat.addUserMessage('1')
    const firstSave = chat.saveSession()
    await Promise.resolve()
    chat.addUserMessage('2')
    await Promise.all([firstSave, chat.saveSession()])
    expect(savedChats.get(chat.sessionId!)?.messages).toHaveLength(2)
  })

  it('保存したチャットを開き直せる', async () => {
    const id = chat.sessionId!
    chat.addUserMessage('質問')
    chat.setSystemPrompt('案内役')
    await chat.saveSession()
    chat.createNewSession()
    expect(chat.visibleMessages).toHaveLength(0)

    expect(await chat.loadSession(id)).toBe(true)
    expect(chat.visibleMessages[0]?.content).toBe('質問')
    expect(chat.systemPrompt).toBe('案内役')
  })

  it('存在しないチャットを開こうとしても、今のチャットを残す', async () => {
    const id = chat.sessionId
    expect(await chat.loadSession('missing')).toBe(false)
    expect(chat.sessionId).toBe(id)
  })

  it('設定のシステムプロンプトを変えると、開いているチャットにも反映する', async () => {
    useSettingsStore().updateSettings({ systemPrompt: '新しい役割' })
    await Promise.resolve()
    expect(chat.systemPrompt).toBe('新しい役割')
  })
})

describe('メッセージの操作', () => {
  let chat: ReturnType<typeof start>
  const contents = () => chat.visibleMessages.map((message) => message.content)
  const savedContents = () => savedChats.get(chat.sessionId!)?.messages.map((message) => message.content)
  beforeEach(() => {
    chat = start()
    for (const content of ['1', '2', '3']) chat.addUserMessage(content)
  })

  it('編集して保存する', async () => {
    await chat.editMessage(chat.visibleMessages[1]!.id, '変更後')
    expect(savedContents()).toEqual(['1', '変更後', '3'])
  })

  it('1件だけ削除して保存する', async () => {
    await chat.deleteMessage(chat.visibleMessages[1]!.id)
    expect(savedContents()).toEqual(['1', '3'])
  })

  it('最後の1件を削除したことも保存する', async () => {
    await chat.deleteMessagesAfter(chat.visibleMessages[0]!.id)
    await chat.deleteMessage(chat.visibleMessages[0]!.id)
    expect(savedContents()).toEqual([])
  })

  it('指定したメッセージより後を削除して保存する', async () => {
    await chat.deleteMessagesAfter(chat.visibleMessages[0]!.id)
    expect(savedContents()).toEqual(['1'])
  })

  it('存在しないメッセージを指定したら何もしない', async () => {
    await chat.deleteMessage('missing')
    await chat.deleteMessagesAfter('missing')
    await chat.editMessage('missing', '変更後')
    expect(contents()).toEqual(['1', '2', '3'])
  })

  it('要約が有効なら、最後の要約以降だけをAIに送る', () => {
    chat.addAssistantMessage('要約', { isSummary: true })
    chat.addUserMessage('4')
    expect(chat.currentMessages.map(({ content }) => content)).toEqual(['1', '2', '3', '要約', '4'])
    useSettingsStore().updateSettings({ enableSummary: true })
    expect(chat.currentMessages.map(({ content }) => content)).toEqual(['要約', '4'])
  })
})
