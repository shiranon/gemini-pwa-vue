import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useProfileSettings } from '~/composables/useProfileSettings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import { DEFAULT_SETTINGS, type SettingsProfile } from '~/types/settings'
import { clearTables, readSaved, tables } from '../helpers/settingsDatabase'

const createTestProfile = (overrides: Partial<SettingsProfile['settings']> = {}): SettingsProfile => ({
  id: 'test-profile',
  name: 'テストプロファイル',
  description: 'テスト用',
  settings: {
    apiProvider: 'gemini',
    modelName: 'gemini-1.5-pro',
    systemPrompt: 'オリジナルプロンプト',
    maxTokens: 1000,
    temperature: 0.7,
    topK: 40,
    topP: 0.95,
    presencePenalty: 0,
    frequencyPenalty: 0,
    thinkingBudget: null,
    enableExtendedThinking: false,
    geminiEnableFunctionCalling: true,
    functionCallingMode: 'auto',
    enabledFunctionTools: ['web_search', 'datetime'],
    geminiEnableGrounding: false,
    enableDummyUserPrompt: false,
    dummyUserPrompt: '',
    enableDummyModelPrompt: false,
    dummyModelPrompt: '',
    prependDummyModelToResponse: false,
    ...overrides,
  },
  isDefault: false,
  createdAt: Date.now(),
  updatedAt: Date.now(),
})

describe('useProfileSettings', () => {
  let store: ReturnType<typeof useSettingsProfilesStore>
  let composable: ReturnType<typeof useProfileSettings>

  const activate = async (profile: SettingsProfile) => {
    store.profiles = [profile]
    store.activeProfileId = profile.id
    await nextTick()
  }

  beforeEach(() => {
    clearTables()
    setActivePinia(createPinia())
    store = useSettingsProfilesStore()
    composable = useProfileSettings()
  })

  describe('アクティブプロファイルがない場合', () => {
    it('デフォルト設定を表示し、ダーティにならず、保存もしない', async () => {
      expect(composable.localProfileSettings.value).toEqual(store.defaultProfileSettings)
      expect(composable.localProfileSettings.value.modelName).toBe(DEFAULT_SETTINGS.modelName)

      composable.localProfileSettings.value.modelName = 'custom-model'
      await composable.saveProfileSettings()

      expect(composable.isDirty.value).toBe(false)
      expect(composable.saving.value).toBe(false)
      expect(tables.settingsProfiles.rows.size).toBe(0)
    })

    it('デフォルトへのリセットは何もしない', () => {
      composable.localProfileSettings.value.modelName = 'custom-model'

      composable.resetToDefaults()

      expect(composable.localProfileSettings.value.modelName).toBe('custom-model')
    })
  })

  describe('下書きの編集', () => {
    beforeEach(() => activate(createTestProfile()))

    it('アクティブプロファイルの設定を読み込む', () => {
      expect(composable.localProfileSettings.value).toEqual(createTestProfile().settings)
      expect(composable.isDirty.value).toBe(false)
    })

    it('設定を変更するとダーティになり、保存するまでストアは変わらない', () => {
      composable.localProfileSettings.value.modelName = 'changed-model'

      expect(composable.isDirty.value).toBe(true)
      expect(store.activeProfile?.settings.modelName).toBe('gemini-1.5-pro')
    })

    it('配列の設定を変更するとダーティになる', () => {
      composable.localProfileSettings.value.enabledFunctionTools = ['custom_tool']
      expect(composable.isDirty.value).toBe(true)
    })

    it('同じ値に設定してもダーティにならない', () => {
      composable.localProfileSettings.value.modelName = 'gemini-1.5-pro'
      composable.localProfileSettings.value.enabledFunctionTools = ['datetime', 'web_search']
      expect(composable.isDirty.value).toBe(false)
    })

    it('別のプロファイルに切り替えると、変更を破棄して読み込み直す', async () => {
      composable.localProfileSettings.value.modelName = 'changed-model'
      store.profiles.push({ ...createTestProfile({ modelName: 'another-model' }), id: 'another' })

      store.activeProfileId = 'another'
      await nextTick()

      expect(composable.localProfileSettings.value.modelName).toBe('another-model')
      expect(composable.isDirty.value).toBe(false)
    })

    it('プロファイル設定をデフォルト値にリセットできる', () => {
      composable.localProfileSettings.value.enabledFunctionTools = ['custom_tool']

      composable.resetToDefaults()

      expect(composable.localProfileSettings.value).toEqual(store.defaultProfileSettings)
      expect(composable.localProfileSettings.value.enabledFunctionTools).toEqual(['getCurrentDateTime', 'rollDice'])
    })
  })

  describe('保存', () => {
    beforeEach(() => activate(createTestProfile()))

    it('アクティブプロファイルに保存し、ダーティでなくなる', async () => {
      composable.localProfileSettings.value.systemPrompt = '新しいプロンプト'

      await composable.saveProfileSettings()

      expect(composable.isDirty.value).toBe(false)
      expect(composable.saving.value).toBe(false)
      expect(readSaved(tables.settingsProfiles.rows.get('test-profile')).systemPrompt).toBe('新しいプロンプト')
    })

    it('失敗したらダーティのままにして、もう一度保存できるようにする', async () => {
      const bulkPut = spyOn(tables.settingsProfiles, 'bulkPut').mockRejectedValue(new Error('容量不足'))
      const consoleError = spyOn(console, 'error').mockImplementation(() => {})
      composable.localProfileSettings.value.systemPrompt = '新しいプロンプト'

      const error: unknown = await composable.saveProfileSettings().catch((reason: unknown) => reason)

      expect(error).toEqual(new Error('容量不足'))
      expect(composable.isDirty.value).toBe(true)
      expect(composable.saving.value).toBe(false)
      expect(composable.localProfileSettings.value.systemPrompt).toBe('新しいプロンプト')
      bulkPut.mockRestore()
      consoleError.mockRestore()
    })

    it('先に変更したプロファイル画像を、古い画像に戻さない', async () => {
      await store.updateProfileImage('test-profile', 'data:new-image')
      await nextTick()
      expect(composable.isDirty.value).toBe(false)

      composable.localProfileSettings.value.systemPrompt = '新しいプロンプト'
      await composable.saveProfileSettings()

      expect(readSaved(tables.settingsProfiles.rows.get('test-profile'))).toMatchObject({ systemPrompt: '新しいプロンプト', profileImage: 'data:new-image' })
    })
  })

  describe('Function Calling と Google Search の排他制御', () => {
    beforeEach(() => activate(createTestProfile({ geminiEnableFunctionCalling: false })))

    it('片方を有効にすると、もう片方が無効になる', async () => {
      composable.localProfileSettings.value.geminiEnableGrounding = true
      await nextTick()
      composable.localProfileSettings.value.geminiEnableFunctionCalling = true
      await nextTick()
      expect(composable.localProfileSettings.value).toMatchObject({ geminiEnableFunctionCalling: true, geminiEnableGrounding: false })

      composable.localProfileSettings.value.geminiEnableGrounding = true
      await nextTick()
      expect(composable.localProfileSettings.value).toMatchObject({ geminiEnableFunctionCalling: false, geminiEnableGrounding: true })
    })
  })
})
