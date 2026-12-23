import Dexie, { type Table } from 'dexie'
import type {
  AppMetaRecord,
  AttachedFileRecord,
  BackgroundCategoryRecord,
  BackgroundImageRecord,
  CharacterImageRecord,
  CharacterOutfitRecord,
  CharacterRecord,
  ChatRecord,
  MessageRecord,
  NotificationSoundRecord,
  SettingsProfileRecord,
  SettingsRecord,
} from '~/types/database'

/** 利用者の端末に既にあるデータと合わせるため、公開済みのバージョンの定義は変更しないこと */
class GeminiDatabase extends Dexie {
  chats!: Table<ChatRecord, string>
  messages!: Table<MessageRecord, string>
  attachedFiles!: Table<AttachedFileRecord, string>
  settings!: Table<SettingsRecord, string>
  settingsProfiles!: Table<SettingsProfileRecord, string>
  appMeta!: Table<AppMetaRecord, string>
  characters!: Table<CharacterRecord, string>
  characterOutfits!: Table<CharacterOutfitRecord, string>
  characterImages!: Table<CharacterImageRecord, string>
  backgroundCategories!: Table<BackgroundCategoryRecord, string>
  backgroundImages!: Table<BackgroundImageRecord, string>
  notificationSounds!: Table<NotificationSoundRecord, string>

  constructor() {
    super('GeminiPWADatabase')

    this.version(1).stores({
      chats: 'id, title, createdAt, updatedAt, isArchived, isFavorite, [isArchived+updatedAt], messageCount',
      messages: 'id, chatId, role, createdAt, updatedAt, [chatId+order], order',
      attachedFiles: 'id, messageId, chatId, type, createdAt, size',
      settings: 'id, updatedAt, version',
      appMeta: 'key, updatedAt',
    })
    this.version(2).stores({})
    this.version(3).stores({
      settingsProfiles: 'id, name, createdAt, updatedAt, isDefault',
    })
    this.version(4)
      .stores({})
      .upgrade((tx) => tx.table('messages').toCollection().modify({ isSummary: false }))
    this.version(5).stores({
      characters: 'id, name, description, createdAt, updatedAt',
      characterOutfits: 'id, characterId, name, description, createdAt, updatedAt, [characterId+name]',
      characterImages: 'id, characterId, outfitId, expression, mimeType, base64Data, size, createdAt, updatedAt, [characterId+outfitId], [characterId+outfitId+expression]',
    })
    this.version(6).stores({
      backgroundCategories: 'id, name, createdAt, updatedAt',
      backgroundImages: 'id, categoryId, name, mimeType, size, createdAt, updatedAt, [categoryId+name]',
    })
    this.version(7).stores({
      notificationSounds: 'id, name, isDefault, mimeType, createdAt, updatedAt',
    })
  }
}

export const db = new GeminiDatabase()
