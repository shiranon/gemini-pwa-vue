import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import { useNotificationSound } from '~/composables/useNotificationSound'
import { db } from '~/lib/database'
import { useSettingsStore } from '~/stores/settings'
import type { NotificationSoundRecord } from '~/types/database'

const sounds = new Map<string, NotificationSoundRecord>()
Object.assign(db, {
  notificationSounds: {
    get: async (id: string) => sounds.get(id),
    add: async (sound: NotificationSoundRecord) => void sounds.set(sound.id, sound),
    delete: async (id: string) => void sounds.delete(id),
    orderBy: () => ({ reverse: () => ({ toArray: async () => [...sounds.values()].sort((a, b) => b.createdAt - a.createdAt) }) }),
  },
})

const played: FakeAudio[] = []
let playError: Error | null = null
class FakeAudio extends EventTarget {
  isPaused = true
  readonly source: string
  constructor(public src: string) {
    super()
    this.source = src
    played.push(this)
  }
  async play() {
    if (playError) throw playError
    this.isPaused = false
  }
  pause() {
    this.isPaused = true
  }
  load() {}
}

class FakeFileReader {
  result: string | null = null
  onload: (() => void) | null = null
  readAsDataURL(file: File) {
    void file.text().then((text) => {
      this.result = `data:${file.type},${text}`
      this.onload?.()
    })
  }
}
Object.assign(globalThis, { Audio: FakeAudio, FileReader: FakeFileReader })

const createSound = (id: string, createdAt = 0): NotificationSoundRecord => ({
  id,
  name: id,
  mimeType: 'audio/mpeg',
  base64Data: `data:${id}`,
  size: 1,
  isDefault: false,
  createdAt,
  updatedAt: createdAt,
})

describe('useNotificationSound', () => {
  const setup = (enableReplySound = true, replySoundId?: string) => {
    const store = useSettingsStore()
    store.updateSettings({ enableReplySound, replySoundId })
    return { store, ...useNotificationSound() }
  }
  let consoleError: ReturnType<typeof spyOn>

  beforeEach(() => {
    setActivePinia(createPinia())
    sounds.clear()
    played.length = 0
    playError = null
    consoleError = spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    consoleError.mockRestore()
  })

  it('playReplySoundが通知音無効時は何もしない', async () => {
    await setup(false).playReplySound()
    expect(played).toHaveLength(0)
  })

  it('playReplySoundが通知音有効時はデフォルト音声を再生する', async () => {
    await setup().playReplySound()
    expect(played.map((audio) => audio.source)).toEqual(['/sound.mp3'])
  })

  it('playReplySoundがカスタム音声ID指定時はIndexedDBから取得して再生する', async () => {
    sounds.set('bell', createSound('bell'))
    await setup(true, 'bell').playReplySound()
    expect(played.map((audio) => audio.source)).toEqual(['data:bell'])
  })

  it('選択した音声が見つからない場合はデフォルト音声を再生する', async () => {
    await setup(true, 'missing').playReplySound()
    expect(played.map((audio) => audio.source)).toEqual(['/sound.mp3'])
  })

  it('再生中に次の音を鳴らすと、前の音を止める', async () => {
    const { playReplySound } = setup()
    await playReplySound()
    await playReplySound()
    expect(played.map((audio) => audio.isPaused)).toEqual([true, false])
    expect(played[0]?.src).toBe('')
  })

  it('再生が終わったら音声データを解放する', async () => {
    await setup().playReplySound()
    played[0]?.dispatchEvent(new Event('ended'))
    expect(played[0]).toMatchObject({ isPaused: true, src: '' })
  })

  it('addNotificationSoundがファイルをBase64に変換してIndexedDBに保存する', async () => {
    const id = await setup().addNotificationSound(new File(['abc'], 'bell.v2.mp3', { type: 'audio/mpeg' }))
    expect(sounds.get(id)).toMatchObject({ id, name: 'bell.v2', mimeType: 'audio/mpeg', base64Data: 'data:audio/mpeg,abc', size: 3, isDefault: false })
  })

  it('deleteNotificationSoundがIndexedDBから削除して設定をクリアする', async () => {
    sounds.set('bell', createSound('bell'))
    sounds.set('other', createSound('other'))
    const { store, deleteNotificationSound } = setup(true, 'bell')

    await deleteNotificationSound('other')
    expect(store.settings.replySoundId).toBe('bell')

    await deleteNotificationSound('bell')
    expect(sounds.size).toBe(0)
    expect(store.settings.replySoundId).toBeUndefined()
  })

  it('getNotificationSoundsがIndexedDBから音声一覧を取得する', async () => {
    sounds.set('old', createSound('old', 1))
    sounds.set('new', createSound('new', 2))
    expect((await setup().getNotificationSounds()).map((sound) => sound.id)).toEqual(['new', 'old'])
  })

  it('previewSoundが指定されたIDの音声をプレビュー再生する', async () => {
    sounds.set('bell', createSound('bell'))
    const { previewSound } = setup(false)
    await previewSound('missing')
    await previewSound('bell')
    expect(played.map((audio) => audio.source)).toEqual(['data:bell'])
  })

  it('previewDefaultSoundがデフォルト音声をプレビュー再生する', async () => {
    await setup(false).previewDefaultSound()
    expect(played.map((audio) => audio.source)).toEqual(['/sound.mp3'])
  })

  it('自動再生が禁止されていても例外を投げない', async () => {
    sounds.set('bell', createSound('bell'))
    playError = new Error('NotAllowedError')
    await setup(true, 'bell').playReplySound()
    expect(played.map((audio) => audio.source)).toEqual(['data:bell', '/sound.mp3'])
    expect(consoleError).toHaveBeenCalledTimes(2)
  })
})
