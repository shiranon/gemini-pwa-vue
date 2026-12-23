import { computed, ref, watch } from 'vue'
import { deepEqual } from '~/lib/comparison'
import { extractGlobalSettings } from '~/lib/settingsPartition'
import { useSettingsStore } from '~/stores/settings'
import type { AppSettings } from '~/types/settings'

/** 全体設定の下書き。保存するまでストアには反映しない */
export function useSettings() {
  const settingsStore = useSettingsStore()

  const localSettings = ref<AppSettings>({ ...settingsStore.settings })
  const saving = ref(false)
  const isDirty = computed(() => !deepEqual(extractGlobalSettings(settingsStore.settings), extractGlobalSettings(localSettings.value)))

  const syncLocalSettings = () => {
    localSettings.value = { ...settingsStore.settings }
  }

  const saveSettings = async () => {
    saving.value = true
    try {
      settingsStore.updateSettings(localSettings.value)
      await settingsStore.saveSettings()
    } finally {
      saving.value = false
    }
  }

  watch(() => settingsStore.settings, syncLocalSettings, { deep: true })

  // 思考プロセスを表示しないなら、翻訳も不要
  watch(
    () => localSettings.value.includeThoughts,
    (includeThoughts) => {
      if (!includeThoughts) localSettings.value.enableThoughtTranslation = false
    }
  )

  return { localSettings, saving, isDirty, saveSettings, syncLocalSettings }
}
