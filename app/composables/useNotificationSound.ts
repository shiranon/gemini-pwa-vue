/**
 * 通知音の再生と、IndexedDBに保存した通知音の管理
 */
import { db } from '~/lib/database'
import { generateSoundId } from '~/lib/ids'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'
import type { NotificationSoundRecord } from '~/types/database'

const component = 'NotificationSound'
const DEFAULT_SOUND_URL = '/sound.mp3'

/** 再生中の音。次を鳴らすときに止める */
let current: HTMLAudioElement | null = null

/** Audio が音声データを保持し続けないように解放する */
const release = (audio: HTMLAudioElement) => {
  audio.pause()
  audio.src = ''
  audio.load()
  if (current === audio) current = null
}

const playAudio = async (src: string): Promise<void> => {
  if (current) release(current)
  const audio = new Audio(src)
  current = audio
  audio.addEventListener('ended', () => release(audio), { once: true })
  audio.addEventListener('error', () => release(audio), { once: true })
  try {
    await audio.play()
  } catch (error) {
    // 自動再生が禁止されている場合など
    release(audio)
    throw error
  }
}

const previewDefaultSound = async (): Promise<void> => {
  try {
    await playAudio(DEFAULT_SOUND_URL)
  } catch (error) {
    logger.error('デフォルト通知音の再生に失敗しました', { component }, error)
  }
}

const previewSound = async (id: string): Promise<void> => {
  try {
    const sound = await db.notificationSounds.get(id)
    if (sound) await playAudio(sound.base64Data)
  } catch (error) {
    logger.error('通知音のプレビュー再生に失敗しました', { component }, error)
  }
}

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('音声ファイルを読み込めませんでした')))
    reader.onerror = () => reject(reader.error ?? new Error('音声ファイルを読み込めませんでした'))
    reader.readAsDataURL(file)
  })

const addNotificationSound = async (file: File): Promise<string> => {
  const now = Date.now()
  const record: NotificationSoundRecord = {
    id: generateSoundId(),
    name: file.name.replace(/\.[^/.]+$/, ''),
    mimeType: file.type,
    base64Data: await readAsDataUrl(file),
    size: file.size,
    isDefault: false,
    createdAt: now,
    updatedAt: now,
  }
  await db.notificationSounds.add(record)
  return record.id
}

/** 新しい順 */
const getNotificationSounds = async (): Promise<NotificationSoundRecord[]> => {
  try {
    return await db.notificationSounds.orderBy('createdAt').reverse().toArray()
  } catch (error) {
    logger.error('通知音一覧の取得に失敗しました', { component }, error)
    return []
  }
}

export function useNotificationSound() {
  const settingsStore = useSettingsStore()

  /** 選択中の音を鳴らす。鳴らせない場合はデフォルトの音にする */
  const playReplySound = async () => {
    const { enableReplySound, replySoundId } = settingsStore.settings
    if (!enableReplySound) return
    try {
      const sound = replySoundId ? await db.notificationSounds.get(replySoundId) : undefined
      if (sound) {
        await playAudio(sound.base64Data)
        return
      }
    } catch (error) {
      logger.error('通知音の再生に失敗しました', { component }, error)
    }
    await previewDefaultSound()
  }

  const deleteNotificationSound = async (id: string): Promise<void> => {
    await db.notificationSounds.delete(id)
    if (settingsStore.settings.replySoundId === id) settingsStore.settings.replySoundId = undefined
  }

  return { playReplySound, addNotificationSound, deleteNotificationSound, getNotificationSounds, previewSound, previewDefaultSound }
}
