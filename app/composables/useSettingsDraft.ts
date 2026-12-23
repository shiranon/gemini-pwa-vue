import { computed, inject, nextTick, onMounted, provide, type InjectionKey } from 'vue'
import { useProfileSettings } from '~/composables/useProfileSettings'
import { useSettings } from '~/composables/useSettings'
import type { useSettingsDialogs } from '~/composables/useSettingsDialogs'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'

const createSettingsDraft = ({ showAlert, showConfirm }: ReturnType<typeof useSettingsDialogs>) => {
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()
  const global = useSettings()
  const profile = useProfileSettings()

  const saveSettings = async () => {
    try {
      await global.saveSettings()
    } catch (error) {
      logger.error('設定の保存に失敗しました', { component: 'settings' }, error)
      showAlert('設定の保存に失敗しました')
    }
  }

  /** 変更のある下書きをすべて保存する */
  const save = async () => {
    await Promise.all([global.isDirty.value && saveSettings(), profile.isDirty.value && profile.saveProfileSettings()])
  }

  const resetToDefaults = async () => {
    if (!(await showConfirm({ message: 'すべての設定がデフォルト値に戻ります。この操作は取り消せません。', title: '設定をリセットしますか？' }))) return
    try {
      settingsStore.resetToDefaults()
      // テーマに合わせてバブルの色が変わるのを待ってから保存する
      await nextTick()
      await settingsStore.saveSettings()
      showAlert('設定をリセットしました')
    } catch (error) {
      logger.error('設定のリセットに失敗しました', { component: 'settings' }, error)
      showAlert('設定のリセットに失敗しました')
    }
  }

  const selectProfile = async (profileId: string) => {
    try {
      profilesStore.setActiveProfile(profileId)
      await profilesStore.saveProfiles()
      global.syncLocalSettings()
    } catch (error) {
      logger.error('プロファイル切り替え時の保存に失敗', { component: 'settings' }, error)
      showAlert('プロファイルの切り替えに失敗しました', 'エラー')
    }
  }

  const resetProfile = async () => {
    profile.resetToDefaults()
    await profile.saveProfileSettings()
  }

  onMounted(async () => {
    await settingsStore.initialize()
    await profilesStore.initialize()
    global.syncLocalSettings()
  })

  return {
    /** 全体設定の下書き */
    settings: global.localSettings,
    /** 使用中のプロファイルの下書き */
    profile: profile.localProfileSettings,
    isDirty: computed(() => global.isDirty.value || profile.isDirty.value),
    saving: computed(() => global.saving.value || profile.saving.value),
    save,
    saveSettings,
    resetToDefaults,
    selectProfile,
    resetProfile,
  }
}

type SettingsDraft = ReturnType<typeof createSettingsDraft>

const SETTINGS_DRAFT: InjectionKey<SettingsDraft> = Symbol('settingsDraft')

/** 設定画面全体で共有する下書きを用意する。各設定項目は useSettingsDraft で直接読み書きする */
export const provideSettingsDraft = (dialogs: ReturnType<typeof useSettingsDialogs>): SettingsDraft => {
  const draft = createSettingsDraft(dialogs)
  provide(SETTINGS_DRAFT, draft)
  return draft
}

export const useSettingsDraft = (): SettingsDraft => {
  const draft = inject(SETTINGS_DRAFT)
  if (!draft) throw new Error('useSettingsDraft は設定画面の中でだけ使えます')
  return draft
}
