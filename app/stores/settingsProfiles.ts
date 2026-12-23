import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { z } from 'zod'
import { useFunctionCalling } from '~/composables/useFunctionCalling'
import { loadSettingsProfiles as loadProfilesFromDB, saveSettingsProfiles as saveProfilesToDB } from '~/lib/database'
import { logger } from '~/lib/logger'
import { cloneProfileSettings, extractProfileSettings, mergeProfilePartial } from '~/lib/settingsPartition'
import type { SettingsProfile, SettingsProfileData } from '~/types/settings'
import { DEFAULT_SETTINGS } from '~/types/settings'

const importedProfileSchema = z.object({
  name: z.string().min(1),
  description: z.string().catch(''),
  settings: z.record(z.string(), z.unknown()),
})

const buildProfile = (name: string, description: string, settings: SettingsProfileData): SettingsProfile => ({
  id: crypto.randomUUID(),
  name,
  description,
  settings: extractProfileSettings(settings),
  isDefault: false,
  createdAt: Date.now(),
  updatedAt: Date.now(),
})

/** プロファイルの一覧と、使用中のプロファイル。変更するたびに保存する */
const useProfileCollection = () => {
  const profiles = ref<SettingsProfile[]>([])
  const activeProfileId = ref<string | null>(null)

  const activeProfile = computed(() => profiles.value.find((profile) => profile.id === activeProfileId.value) ?? null)
  const sortedProfiles = computed(() => [...profiles.value].sort((a, b) => Number(b.isDefault ?? false) - Number(a.isDefault ?? false) || a.name.localeCompare(b.name)))

  const getProfile = (profileId: string): SettingsProfile => {
    const profile = profiles.value.find(({ id }) => id === profileId)
    if (!profile) throw new Error(`プロファイルが見つかりません: ${profileId}`)
    return profile
  }

  const saveProfiles = async () => {
    const result = await saveProfilesToDB(profiles.value, activeProfileId.value)
    if (!result.success) throw new Error(result.error ?? 'プロファイルの保存に失敗')
  }

  const addProfile = async (profile: SettingsProfile): Promise<SettingsProfile> => {
    profiles.value.push(profile)
    await saveProfiles()
    return profile
  }

  const createProfile = (name: string, description: string, settings: SettingsProfileData) => addProfile(buildProfile(name, description, settings))

  const updateProfile = async (profileId: string, { settings, ...updates }: Partial<Pick<SettingsProfile, 'name' | 'description' | 'settings'>>) => {
    Object.assign(getProfile(profileId), updates, settings && { settings: extractProfileSettings(settings) }, { updatedAt: Date.now() })
    await saveProfiles()
  }

  const updateProfileImage = async (profileId: string, imageUrl: string | null) => {
    const profile = getProfile(profileId)
    profile.settings.profileImage = imageUrl ?? undefined
    profile.updatedAt = Date.now()
    await saveProfiles()
  }

  const deleteProfile = async (profileId: string) => {
    if (getProfile(profileId).isDefault) throw new Error('デフォルトプロファイルは削除できません')
    profiles.value = profiles.value.filter(({ id }) => id !== profileId)
    if (activeProfileId.value === profileId) activeProfileId.value = null
    await saveProfiles()
  }

  const exportProfile = (profileId: string): string => JSON.stringify({ ...getProfile(profileId), id: undefined, isDefault: false, exportedAt: Date.now() }, null, 2)

  const importProfile = async (jsonData: string): Promise<SettingsProfile> => {
    try {
      const { name, description, settings } = importedProfileSchema.parse(JSON.parse(jsonData))
      return await createProfile(name, description, mergeProfilePartial(extractProfileSettings(DEFAULT_SETTINGS), settings))
    } catch (error) {
      logger.error('プロファイルのインポートエラー:', { component: 'settingsProfiles' }, error)
      throw new Error('プロファイルのインポートに失敗しました', { cause: error })
    }
  }

  return {
    profiles,
    activeProfileId,
    activeProfile,
    sortedProfiles,
    getProfile,
    saveProfiles,
    createProfile,
    updateProfile,
    updateProfileImage,
    deleteProfile,
    exportProfile,
    importProfile,
  }
}

export const useSettingsProfilesStore = defineStore('settingsProfiles', () => {
  const { getProfile, ...collection } = useProfileCollection()
  const { profiles, activeProfileId, activeProfile, saveProfiles } = collection
  const { setFunctionEnablement } = useFunctionCalling()

  const defaultProfileSettings = extractProfileSettings(DEFAULT_SETTINGS)

  /** チャット画面での変更。保存されず、プロファイルを切り替えると消える */
  const temporarySettings = ref<Partial<SettingsProfileData>>({})
  const activeProfileSettingsWithTemporary = computed(() => (activeProfile.value ? { ...activeProfile.value.settings, ...temporarySettings.value } : defaultProfileSettings))

  const updateTemporarySetting = <K extends keyof SettingsProfileData>(key: K, value: SettingsProfileData[K]) => {
    const changes: Partial<SettingsProfileData> = { [key]: value }
    // Function Calling と Google Search は同時に使えない
    if (changes.geminiEnableFunctionCalling) changes.geminiEnableGrounding = false
    if (key === 'geminiEnableGrounding' && value) changes.geminiEnableFunctionCalling = false
    temporarySettings.value = { ...temporarySettings.value, ...changes }
  }

  const clearTemporarySettings = () => {
    temporarySettings.value = {}
  }

  const setActiveProfile = (profileId: string | null) => {
    if (profileId) getProfile(profileId)
    if (activeProfileId.value !== profileId) clearTemporarySettings()
    activeProfileId.value = profileId
  }

  const applyProfileToSettings = (profileId: string): SettingsProfileData => {
    setActiveProfile(profileId)
    return cloneProfileSettings(getProfile(profileId).settings)
  }

  watch(
    () => activeProfileSettingsWithTemporary.value.enabledFunctionTools,
    (names) => {
      if (names.length > 0) setFunctionEnablement([...names])
    },
    { immediate: true }
  )

  const initialize = async () => {
    const { success, data } = await loadProfilesFromDB()
    if (data?.profiles.length) {
      profiles.value = data.profiles
      activeProfileId.value = data.activeProfileId
      return
    }
    if (!success && profiles.value.length > 0) return

    const defaultProfile = { ...buildProfile('デフォルト', 'デフォルトの設定プロファイル', DEFAULT_SETTINGS), isDefault: true }
    profiles.value = [defaultProfile]
    setActiveProfile(defaultProfile.id)
    // 読み込みに失敗しただけの場合に、保存済みのプロファイルを上書きして消さない
    if (success) await saveProfiles()
  }

  return {
    ...collection,
    activeProfileSettingsWithTemporary,
    defaultProfileSettings,
    temporarySettings,
    updateTemporarySetting,
    clearTemporarySettings,
    setActiveProfile,
    applyProfileToSettings,
    initialize,
  }
})
