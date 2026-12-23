/**
 * 設定を「全体の設定」と「プロファイルごとの設定」に分ける。
 * APIキーは全体の設定にだけ含まれ、プロファイルには入らない
 */
import { z } from 'zod'
import { deepEqual } from '~/lib/comparison'
import type { AppSettings, SettingsProfileData } from '~/types/settings'

export const PROFILE_SETTING_KEYS = [
  'apiProvider',
  'modelName',
  'systemPrompt',
  'maxTokens',
  'temperature',
  'topK',
  'topP',
  'presencePenalty',
  'frequencyPenalty',
  'thinkingBudget',
  'enableExtendedThinking',
  'geminiEnableFunctionCalling',
  'functionCallingMode',
  'enabledFunctionTools',
  'geminiEnableGrounding',
  'enableDummyUserPrompt',
  'dummyUserPrompt',
  'enableDummyModelPrompt',
  'dummyModelPrompt',
  'prependDummyModelToResponse',
  'profileImage',
  'openaiModelSettings',
] as const satisfies readonly (keyof SettingsProfileData)[]

export type ProfileSettingKey = (typeof PROFILE_SETTING_KEYS)[number]

export type GlobalSettingKey = Exclude<keyof AppSettings, ProfileSettingKey>

export type GlobalSettingsSnapshot = Pick<AppSettings, GlobalSettingKey>

export const cloneProfileSettings = (settings: SettingsProfileData): SettingsProfileData => ({
  ...settings,
  enabledFunctionTools: [...settings.enabledFunctionTools],
})

const openaiModelSettingsSchema = z.looseObject({
  reasoning: z
    .looseObject({ effort: z.enum(['minimal', 'low', 'medium', 'high']).optional().catch(undefined) })
    .optional()
    .catch(undefined),
  text: z
    .looseObject({ verbosity: z.enum(['low', 'medium', 'high']).optional().catch(undefined) })
    .optional()
    .catch(undefined),
})

/** 保存・取り込みされたプロファイルの検証。ない項目や不正な項目は base の値になる */
const createProfileSchema = (base: SettingsProfileData) => {
  const parameter = (fallback: number | null) => z.number().nullable().catch(fallback)

  return z.object({
    apiProvider: z.enum(['gemini', 'openai', 'claude', 'ollama']).catch(base.apiProvider),
    modelName: z.string().catch(base.modelName),
    systemPrompt: z.string().catch(base.systemPrompt),
    maxTokens: parameter(base.maxTokens),
    temperature: parameter(base.temperature),
    topK: parameter(base.topK),
    topP: parameter(base.topP),
    presencePenalty: parameter(base.presencePenalty),
    frequencyPenalty: parameter(base.frequencyPenalty),
    thinkingBudget: parameter(base.thinkingBudget),
    enableExtendedThinking: z.boolean().catch(base.enableExtendedThinking),
    geminiEnableFunctionCalling: z.boolean().catch(base.geminiEnableFunctionCalling),
    functionCallingMode: z.enum(['auto', 'any', 'none']).catch(base.functionCallingMode),
    enabledFunctionTools: z
      .array(z.unknown())
      .transform((names) => names.filter((name) => typeof name === 'string'))
      .catch([...base.enabledFunctionTools]),
    geminiEnableGrounding: z.boolean().catch(base.geminiEnableGrounding),
    enableDummyUserPrompt: z.boolean().catch(base.enableDummyUserPrompt),
    dummyUserPrompt: z.string().catch(base.dummyUserPrompt),
    enableDummyModelPrompt: z.boolean().catch(base.enableDummyModelPrompt),
    dummyModelPrompt: z.string().catch(base.dummyModelPrompt),
    prependDummyModelToResponse: z.boolean().catch(base.prependDummyModelToResponse),
    profileImage: z.string().optional().catch(undefined),
    openaiModelSettings: openaiModelSettingsSchema.optional().catch(undefined),
  })
}

export const mergeProfilePartial = (base: SettingsProfileData, partial: Partial<Record<ProfileSettingKey, unknown>>): SettingsProfileData => {
  const { profileImage = base.profileImage, openaiModelSettings = base.openaiModelSettings, ...settings } = createProfileSchema(base).parse(partial)
  return { ...settings, profileImage, openaiModelSettings }
}

/** プロファイルの項目だけを取り出す。値がない任意項目も undefined で持たせ、重ねたときに前の値が残らないようにする */
export const extractProfileSettings = (settings: SettingsProfileData): SettingsProfileData => {
  const profileKeys: readonly string[] = PROFILE_SETTING_KEYS
  const profile = { profileImage: undefined, openaiModelSettings: undefined, ...cloneProfileSettings(settings) }
  for (const key of Object.keys(profile)) {
    if (!profileKeys.includes(key)) Reflect.deleteProperty(profile, key)
  }
  return profile
}

export const extractGlobalSettings = (settings: AppSettings): GlobalSettingsSnapshot => {
  const globalSettings: GlobalSettingsSnapshot = { ...settings }
  for (const key of PROFILE_SETTING_KEYS) Reflect.deleteProperty(globalSettings, key)
  return globalSettings
}

export const mergeSettingsFromSlices = (base: AppSettings, global: Partial<GlobalSettingsSnapshot>, profile: Partial<SettingsProfileData>): AppSettings => {
  const merged: AppSettings = { ...base, ...global, ...profile }
  return { ...merged, enabledFunctionTools: [...merged.enabledFunctionTools] }
}

const hasSameItems = (a: string[], b: string[]) => a.length === b.length && a.every((item) => b.includes(item))

export const isSameProfileSettings = (a: SettingsProfileData, b: SettingsProfileData): boolean =>
  PROFILE_SETTING_KEYS.every((key) => (key === 'enabledFunctionTools' ? hasSameItems(a[key], b[key]) : deepEqual(a[key], b[key])))
