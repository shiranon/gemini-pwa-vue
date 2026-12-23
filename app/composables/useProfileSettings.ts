import { computed, ref, watch } from 'vue'
import { cloneProfileSettings, isSameProfileSettings } from '~/lib/settingsPartition'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import type { SettingsProfileData } from '~/types/settings'

/** 使用中のプロファイルの設定の下書き。保存するまでストアには反映しない */
export function useProfileSettings() {
  const profilesStore = useSettingsProfilesStore()

  const localProfileSettings = ref<SettingsProfileData>(cloneProfileSettings(profilesStore.defaultProfileSettings))
  /** 最後に読み込んだ、または保存した内容 */
  const savedSettings = ref<SettingsProfileData | null>(null)
  const saving = ref(false)
  const isDirty = computed(() => savedSettings.value !== null && !isSameProfileSettings(localProfileSettings.value, savedSettings.value))

  const saveProfileSettings = async () => {
    const profile = profilesStore.activeProfile
    if (!profile) return
    saving.value = true
    try {
      await profilesStore.updateProfile(profile.id, { settings: localProfileSettings.value })
      savedSettings.value = cloneProfileSettings(localProfileSettings.value)
    } finally {
      saving.value = false
    }
  }

  const resetToDefaults = () => {
    if (profilesStore.activeProfile) localProfileSettings.value = cloneProfileSettings(profilesStore.defaultProfileSettings)
  }

  watch(
    () => profilesStore.activeProfile,
    (profile) => {
      if (!profile) return
      localProfileSettings.value = cloneProfileSettings(profile.settings)
      savedSettings.value = cloneProfileSettings(profile.settings)
    },
    { immediate: true }
  )

  // 画像はすぐに保存されるため、下書きに残った古い画像で上書きしないようにする
  watch(
    () => profilesStore.activeProfile?.settings.profileImage,
    (profileImage) => {
      localProfileSettings.value.profileImage = profileImage
      if (savedSettings.value) savedSettings.value.profileImage = profileImage
    }
  )

  // Function Calling と Google Search は同時に使えない
  watch(
    () => localProfileSettings.value.geminiEnableFunctionCalling,
    (isEnabled) => {
      if (isEnabled) localProfileSettings.value.geminiEnableGrounding = false
    }
  )
  watch(
    () => localProfileSettings.value.geminiEnableGrounding,
    (isEnabled) => {
      if (isEnabled) localProfileSettings.value.geminiEnableFunctionCalling = false
    }
  )

  return { localProfileSettings, isDirty, saving, saveProfileSettings, resetToDefaults }
}
