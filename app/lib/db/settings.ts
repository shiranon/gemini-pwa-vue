import { db } from '~/lib/db/schema'
import { parseStoredJson, storedObject } from '~/lib/db/storedJson'
import { cloneProfileSettings, extractGlobalSettings, extractProfileSettings, mergeProfilePartial, mergeSettingsFromSlices, type GlobalSettingsSnapshot } from '~/lib/settingsPartition'
import { DEFAULT_SETTINGS, type AppSettings, type SettingsProfile, type SettingsProfileData } from '~/types/settings'

const SETTINGS_ID = 'app-settings'
const PROFILES_META_KEY = 'profiles-meta'
const SYSTEM_DEFAULTS_KEY = 'system-defaults'

const DEFAULT_PROFILE = extractProfileSettings(DEFAULT_SETTINGS)

const globalSchema = storedObject<Partial<GlobalSettingsSnapshot>>()
const profileSchema = storedObject<Record<string, unknown>>()
const systemDefaultsSchema = storedObject<{ profile?: Record<string, unknown> }>()
const profilesMetaSchema = storedObject<{ activeProfileId?: string | null }>()

/** Blob はJSONにできないため保存しない (画像は backgroundImageDataUrl に残る) */
const toStoredGlobal = (settings: AppSettings) => ({ ...extractGlobalSettings(settings), backgroundImageBlob: undefined })

/** プロファイルを使っていないときの設定。初めて起動したときの既定値を保存しておき、それを使い続ける */
const getSystemDefaultProfile = async (): Promise<SettingsProfileData> => {
  const record = await db.appMeta.get(SYSTEM_DEFAULTS_KEY)
  const saved = parseStoredJson(record?.value, systemDefaultsSchema)
  if (saved) return mergeProfilePartial(DEFAULT_PROFILE, saved.profile ?? {})

  const value = JSON.stringify({ global: toStoredGlobal(DEFAULT_SETTINGS), profile: DEFAULT_PROFILE })
  await db.appMeta.put({ key: SYSTEM_DEFAULTS_KEY, value, updatedAt: Date.now() })
  return cloneProfileSettings(DEFAULT_PROFILE)
}

const getActiveProfileId = async (): Promise<string | null> => {
  const record = await db.appMeta.get(PROFILES_META_KEY)
  return parseStoredJson(record?.value, profilesMetaSchema)?.activeProfileId ?? null
}

const toProfileSettings = (json: string): SettingsProfileData => mergeProfilePartial(DEFAULT_PROFILE, parseStoredJson(json, profileSchema) ?? {})

export const saveSettings = async (settings: AppSettings): Promise<boolean> => {
  await db.settings.put({ id: SETTINGS_ID, data: JSON.stringify(toStoredGlobal(settings)), updatedAt: Date.now(), version: 1 })
  return true
}

export const loadSettings = async (): Promise<AppSettings | null> => {
  const [record, defaultProfile] = await Promise.all([db.settings.get(SETTINGS_ID), getSystemDefaultProfile()])
  if (!record) return null

  const globalSettings = parseStoredJson(record.data, globalSchema)
  if (!globalSettings) throw new Error('保存済みの設定が壊れています')

  const activeProfileId = await getActiveProfileId()
  const activeProfile = activeProfileId ? await db.settingsProfiles.get(activeProfileId) : undefined
  const profileSettings = activeProfile ? toProfileSettings(activeProfile.data) : defaultProfile
  return mergeSettingsFromSlices(DEFAULT_SETTINGS, { backgroundImageBlob: null, ...globalSettings }, profileSettings)
}

export const saveSettingsProfiles = async (profiles: SettingsProfile[], activeProfileId: string | null): Promise<boolean> => {
  const records = profiles.map(({ id, name, description, settings, isDefault, createdAt, updatedAt }) => ({
    id,
    name,
    description,
    data: JSON.stringify(settings),
    isDefault: isDefault ?? false,
    createdAt,
    updatedAt,
  }))
  await db.transaction('rw', [db.settingsProfiles, db.appMeta], async () => {
    await db.settingsProfiles.clear()
    await db.settingsProfiles.bulkPut(records)
    await db.appMeta.put({ key: PROFILES_META_KEY, value: JSON.stringify({ activeProfileId }), updatedAt: Date.now() })
  })
  return true
}

export const loadSettingsProfiles = async (): Promise<{ profiles: SettingsProfile[]; activeProfileId: string | null }> => {
  const [records, activeProfileId] = await Promise.all([db.settingsProfiles.toArray(), getActiveProfileId()])
  return { profiles: records.map(({ data, ...profile }) => ({ ...profile, settings: toProfileSettings(data) })), activeProfileId }
}
