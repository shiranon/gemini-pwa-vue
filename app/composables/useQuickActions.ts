import { computed } from 'vue'
import { getQuickActions, type QuickAction, type QuickActionId } from '~/lib/quickActions'
import { PROFILE_SETTING_KEYS } from '~/lib/settingsPartition'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'

/** チャット画面のクイック設定。ここでの変更は保存されない */
export const useQuickActions = () => {
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()

  const currentSettings = computed(() => (profilesStore.activeProfile ? { ...settingsStore.settings, ...profilesStore.activeProfileSettingsWithTemporary } : settingsStore.settings))

  const quickActions = computed(() => getQuickActions(currentSettings.value))
  const isOllama = computed(() => currentSettings.value.apiProvider === 'ollama')

  const setValue = ({ settingKey }: QuickAction, value: boolean) => {
    const profileKey = PROFILE_SETTING_KEYS.find((key) => key === settingKey)
    if (profileKey && profilesStore.activeProfile) profilesStore.updateTemporarySetting(profileKey, value)
    else settingsStore.updateSettings({ [settingKey]: value })
  }

  const toggleAction = (actionId: QuickActionId) => {
    const action = quickActions.value.find(({ id }) => id === actionId)
    if (!action) return
    const conflict = quickActions.value.find(({ id }) => id === action.conflictsWith)
    if (!action.value && conflict?.value) setValue(conflict, false)
    setValue(action, !action.value)
  }

  return { quickActions, isOllama, toggleAction }
}
