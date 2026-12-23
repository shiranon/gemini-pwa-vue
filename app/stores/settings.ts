import { defineStore } from 'pinia'
import { computed, ref, watch, watchEffect, type Ref } from 'vue'
import { useFunctionCalling } from '~/composables/useFunctionCalling'
import { applyAppearanceVariables, registerUploadedFont, toMessageAppearance } from '~/lib/appearance'
import { loadSettings as loadSettingsFromDB, saveSettings as saveSettingsToDB } from '~/lib/database'
import { applyTheme, getThemePreset } from '~/lib/theme'
import type { AppSettings } from '~/types/settings'
import { DEFAULT_SETTINGS } from '~/types/settings'

/** バックアップから取り込んだ値も通るため、中身を確認して重複を除く */
const toToolNames = (names: unknown): string[] => {
  const source: unknown[] = Array.isArray(names) ? names : DEFAULT_SETTINGS.enabledFunctionTools
  return [...new Set(source.filter((name): name is string => typeof name === 'string' && name.length > 0))]
}

const createSettingsState = (base: Partial<AppSettings> = {}): AppSettings => {
  const merged = { ...DEFAULT_SETTINGS, ...base }
  return { ...merged, enabledFunctionTools: toToolNames(merged.enabledFunctionTools) }
}

const getThemeColors = (presetId: string) => {
  const { userBubbleColor, assistantBubbleColor } = getThemePreset(presetId)
  return { userBubbleColor, assistantBubbleColor }
}

const IMAGE_JUSTIFY_VALUES: readonly string[] = ['start', 'center', 'end']

/** 以前のバージョンで保存された見た目の設定を、今の形式に直す */
const migrateLegacyAppearance = (stored: AppSettings): AppSettings => {
  const migrated: AppSettings = {
    ...stored,
    ...getThemeColors(stored.themePreset),
    themePreset: getThemePreset(stored.themePreset).id,
    messageImageJustify: IMAGE_JUSTIFY_VALUES.includes(stored.messageImageJustify) ? stored.messageImageJustify : DEFAULT_SETTINGS.messageImageJustify,
  }
  Reflect.deleteProperty(migrated, 'darkMode')
  return migrated
}

/** 設定が変わるたびに、見た目を画面全体へ反映する */
const syncAppearance = (settings: Ref<AppSettings>) => {
  watchEffect(() => applyAppearanceVariables(settings.value))

  watch(
    () => settings.value.themePreset,
    (preset) => {
      Object.assign(settings.value, getThemeColors(preset))
      applyTheme(preset)
    },
    { immediate: true }
  )
}

export const useSettingsStore = defineStore(
  'settings',
  () => {
    const settings = ref<AppSettings>(createSettingsState())
    const lastSavedAt = ref<number | null>(null)
    const isDirty = ref(false)

    const { setFunctionEnablement } = useFunctionCalling()

    const messageAppearanceSettings = computed(() => toMessageAppearance(settings.value))

    const retrySettings = computed(() => ({
      enableAutoRetry: settings.value.enableAutoRetry,
      maxRetries: settings.value.maxRetries,
      useFixedRetryDelay: settings.value.useFixedRetryDelay,
      fixedRetryDelaySeconds: settings.value.fixedRetryDelaySeconds,
      maxBackoffDelaySeconds: settings.value.maxBackoffDelaySeconds,
    }))

    const navigationSettings = computed(() => ({
      enterToSend: settings.value.enterToSend,
      enableSwipeNavigation: settings.value.enableSwipeNavigation,
      hideSystemPromptInChat: settings.value.hideSystemPromptInChat,
    }))

    const avatarSettings = computed(() => ({
      enabled: settings.value.avatarEnabled,
      size: settings.value.avatarSize,
      defaultUserAvatar: settings.value.defaultUserAvatar,
      defaultAssistantAvatar: settings.value.defaultAssistantAvatar,
    }))

    if (import.meta.client) syncAppearance(settings)

    watch(
      () => settings.value.enabledFunctionTools,
      (names) => setFunctionEnablement(toToolNames(names)),
      { immediate: true }
    )

    const updateSettings = (changes: Partial<AppSettings>) => {
      Object.assign(settings.value, changes)
      if (changes.enabledFunctionTools) settings.value.enabledFunctionTools = toToolNames(changes.enabledFunctionTools)
      isDirty.value = true
    }

    const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => updateSettings({ [key]: value })

    const resetToDefaults = () => {
      settings.value = createSettingsState()
      isDirty.value = true
    }

    const saveSettings = async () => {
      const result = await saveSettingsToDB(settings.value)
      if (!result.success) throw new Error(result.error ?? '設定の保存に失敗しました')
      lastSavedAt.value = Date.now()
      isDirty.value = false
    }

    const importSettings = (importedSettings: Partial<AppSettings>) => {
      settings.value = createSettingsState({ ...settings.value, ...importedSettings })
      isDirty.value = true
    }

    const exportSettings = (): AppSettings => createSettingsState(settings.value)

    /** 保存データがない場合や読み込めない場合は初期値になる */
    const loadSettings = async () => {
      const { data } = await loadSettingsFromDB()
      settings.value = createSettingsState(data ? migrateLegacyAppearance(data) : {})
      isDirty.value = false
    }

    const initialize = async () => {
      await loadSettings()
      if (!import.meta.client) return
      // 設定画面で試しただけの未保存のテーマが残らないよう、値が変わらない場合も反映し直す
      applyTheme(settings.value.themePreset)
      if (settings.value.uploadedFont) registerUploadedFont(settings.value.uploadedFont)
    }

    return {
      settings,
      lastSavedAt,
      isDirty,
      messageAppearanceSettings,
      retrySettings,
      navigationSettings,
      avatarSettings,
      updateSettings,
      updateSetting,
      resetToDefaults,
      saveSettings,
      importSettings,
      exportSettings,
      initialize,
    }
  },
  {
    persist: {
      key: 'gemini-pwa-settings',
      storage: typeof localStorage !== 'undefined' ? localStorage : undefined,
      pick: ['lastSavedAt'],
    },
  }
)
