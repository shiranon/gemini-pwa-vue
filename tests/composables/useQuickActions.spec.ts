import { beforeEach, describe, expect, it } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import { useQuickActions } from '~/composables/useQuickActions'
import { extractProfileSettings } from '~/lib/settingsPartition'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import { DEFAULT_SETTINGS, type SettingsProfileData } from '~/types/settings'

describe('useQuickActions', () => {
  let settingsStore: ReturnType<typeof useSettingsStore>
  let profilesStore: ReturnType<typeof useSettingsProfilesStore>
  let composable: ReturnType<typeof useQuickActions>

  const activate = (settings: Partial<SettingsProfileData> = {}) => {
    profilesStore.profiles = [{ id: 'test-profile', name: 'テストプロファイル', settings: { ...extractProfileSettings(DEFAULT_SETTINGS), ...settings }, createdAt: 0, updatedAt: 0 }]
    profilesStore.activeProfileId = 'test-profile'
  }
  const isEnabled = (id: string) => composable.quickActions.value.find((action) => action.id === id)?.enabled

  beforeEach(() => {
    setActivePinia(createPinia())
    settingsStore = useSettingsStore()
    profilesStore = useSettingsProfilesStore()
    composable = useQuickActions()
  })

  describe('toggleAction', () => {
    it('全体設定の項目は、全体設定を変える', () => {
      activate()

      composable.toggleAction('thinking-mode')

      expect(settingsStore.settings.enableThinking).toBe(true)
      expect(profilesStore.temporarySettings).toEqual({})
      expect(isEnabled('thinking-mode')).toBe(true)
    })

    it('プロファイルの項目は、一時的な変更にとどめる', () => {
      activate()

      composable.toggleAction('dummyUserPrompt')

      expect(profilesStore.temporarySettings).toEqual({ enableDummyUserPrompt: true })
      expect(profilesStore.activeProfile?.settings.enableDummyUserPrompt).toBe(false)
      expect(isEnabled('dummyUserPrompt')).toBe(true)
    })

    it('使用中のプロファイルがなければ、プロファイルの項目も全体設定を変える', () => {
      composable.toggleAction('dummyUserPrompt')

      expect(settingsStore.settings.enableDummyUserPrompt).toBe(true)
      expect(profilesStore.temporarySettings).toEqual({})
    })

    it.each([true, false])('Google検索と関数呼出は同時に有効にならない (プロファイルあり: %p)', (hasProfile) => {
      if (hasProfile) activate()
      expect([isEnabled('functionCalling'), isEnabled('google-search')]).toEqual([true, false])

      composable.toggleAction('google-search')
      expect([isEnabled('functionCalling'), isEnabled('google-search')]).toEqual([false, true])

      composable.toggleAction('functionCalling')
      expect([isEnabled('functionCalling'), isEnabled('google-search')]).toEqual([true, false])

      composable.toggleAction('functionCalling')
      expect([isEnabled('functionCalling'), isEnabled('google-search')]).toEqual([false, false])
    })

    it('使用中のAIで表示されないアクションのトグルは何もしない', () => {
      activate({ apiProvider: 'openai' })

      composable.toggleAction('google-search')

      expect(profilesStore.temporarySettings).toEqual({})
    })
  })

  describe('quickActions computed', () => {
    it('システムプロンプトは「非表示」の設定が無効なときに有効と表示する', () => {
      expect(isEnabled('hideSystemPromptInChat')).toBe(true)
      composable.toggleAction('hideSystemPromptInChat')
      expect(settingsStore.settings.hideSystemPromptInChat).toBe(true)
      expect(isEnabled('hideSystemPromptInChat')).toBe(false)
    })

    it('使用中のAIが対応する項目だけを表示する', () => {
      const ids = () => composable.quickActions.value.map((action) => action.id)

      activate({ apiProvider: 'gemini' })
      expect(ids()).toEqual([
        'thinking-mode',
        'thinking-process',
        'translation',
        'google-search',
        'autoRetry',
        'proofreading',
        'functionCalling',
        'summary',
        'dummyUserPrompt',
        'dummyModelPrompt',
        'avatarEnabled',
        'hideSystemPromptInChat',
      ])
      expect(composable.isOllama.value).toBe(false)

      activate({ apiProvider: 'claude' })
      expect(ids()).toHaveLength(11)
      expect(ids()).not.toContain('google-search')

      activate({ apiProvider: 'ollama' })
      expect(ids()).toEqual(['autoRetry', 'functionCalling', 'dummyUserPrompt', 'dummyModelPrompt', 'avatarEnabled', 'hideSystemPromptInChat'])
      expect(composable.isOllama.value).toBe(true)
    })
  })
})
