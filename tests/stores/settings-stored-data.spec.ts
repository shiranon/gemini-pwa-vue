/**
 * ブラウザに保存済みの設定を、これまでと同じように読み書きできることを確認する。
 */
import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import persistedState from 'pinia-plugin-persistedstate'
import { createApp, nextTick } from 'vue'
import { buildBackup } from '~/lib/backup'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import { clearTables, readSaved, storeActiveProfile, storeProfile, storeSettings, tables, type Row } from '../helpers/settingsDatabase'

const SECRETS = {
  apiKey: 'AIzaSy-gemini-secret',
  openaiApiKey: 'sk-openai-secret',
  claudeApiKey: 'sk-ant-claude-secret',
  ollamaApiKey: 'ollama-secret',
  deeplApiKey: 'deepl-secret',
}

/** 現在のバージョンが保存する、プロファイルの全項目 */
const PROFILE_DATA = {
  apiProvider: 'claude',
  modelName: 'claude-test',
  systemPrompt: 'あなたはゲームマスターです',
  maxTokens: 2048,
  temperature: 0.7,
  topK: 20,
  topP: 0.8,
  presencePenalty: -0.5,
  frequencyPenalty: 0.5,
  thinkingBudget: 5000,
  enableExtendedThinking: true,
  geminiEnableFunctionCalling: false,
  functionCallingMode: 'any',
  enabledFunctionTools: ['rollDice', 'manageFlags'],
  geminiEnableGrounding: true,
  enableDummyUserPrompt: true,
  dummyUserPrompt: '続けて',
  enableDummyModelPrompt: true,
  dummyModelPrompt: 'はい',
  prependDummyModelToResponse: true,
  profileImage: 'data:image/png;base64,AAAA',
  openaiModelSettings: { reasoning: { effort: 'high' }, text: { verbosity: 'low' } },
}

const load = async () => {
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()
  await Promise.all([settingsStore.initialize(), profilesStore.initialize()])
  return { settingsStore, profilesStore, settings: JSON.parse(JSON.stringify(settingsStore.settings)) as Row }
}

beforeEach(() => {
  clearTables()
  setActivePinia(createPinia())
})

describe('保存済みの全体設定の読み込み', () => {
  it('保存されている値をそのまま読み込む', async () => {
    const stored = {
      ...SECRETS,
      ollamaBaseUrl: 'http://192.168.0.2:11434',
      enableThinking: true,
      maxRetries: 9,
      messageFontSize: 21,
      messageImageWidthPercent: 40,
      messageImageJustify: 'end',
      overlayColor: '#112233',
      overlayOpacity: 0.55,
      enterToSend: false,
      replySoundId: 'sound-1',
      defaultUserAvatar: { imageUrl: 'data:user' },
      uploadedFont: { name: 'font', dataUrl: 'data:font' },
      summarySystemInstruction: '短く',
    }
    await storeSettings(stored)

    expect((await load()).settings).toMatchObject(stored)
  })

  it('ない項目は初期値になる', async () => {
    await storeSettings({ apiKey: SECRETS.apiKey })

    expect((await load()).settings).toMatchObject({ apiKey: SECRETS.apiKey, openaiApiKey: '', maxRetries: 5, defaultUserAvatar: {}, uploadedFont: null, backgroundImageBlob: null, enterToSend: true })
  })

  it('古い形式と不正な見た目の設定を直す', async () => {
    await storeSettings({ darkMode: true, themePreset: 'forest', messageImageJustify: 'left', userBubbleColor: '#000000' })

    const { settings } = await load()

    expect(settings).toMatchObject({ themePreset: 'forest', messageImageJustify: 'start', userBubbleColor: '#ecf4e6', assistantBubbleColor: '#fdfcf5' })
    expect(settings).not.toHaveProperty('darkMode')
  })

  it('テーマがなければ標準のテーマの色になる', async () => {
    await storeSettings({ themePreset: '', userBubbleColor: '#000000' })

    expect((await load()).settings).toMatchObject({ themePreset: 'default', userBubbleColor: '#edf2ff', assistantBubbleColor: '#ffffff' })
  })

  it('保存データがない・読めない場合は初期値で始める', async () => {
    expect((await load()).settings).toMatchObject({ apiKey: '', modelName: 'gemini-2.5-flash' })

    setActivePinia(createPinia())
    await tables.settings.put({ id: 'app-settings', data: '{broken' })
    const consoleError = spyOn(console, 'error').mockImplementation(() => {})
    expect((await load()).settings).toMatchObject({ apiKey: '', modelName: 'gemini-2.5-flash' })
    consoleError.mockRestore()
  })

  it('全体設定に残っていたプロファイル用の値は使わない', async () => {
    await storeSettings({ ...PROFILE_DATA, apiKey: SECRETS.apiKey })

    const { settings } = await load()

    expect(settings.apiKey).toBe(SECRETS.apiKey)
    expect(settings.modelName).toBe('gemini-2.5-flash')
    expect(settings.profileImage).toBeUndefined()
    expect(settings.openaiModelSettings).toBeUndefined()
  })
})

describe('保存済みのプロファイルの読み込み', () => {
  it('保存されている値をそのまま読み込み、使用中のプロファイルで全体設定を上書きする', async () => {
    await storeSettings({ apiKey: SECRETS.apiKey })
    await storeProfile('p1', PROFILE_DATA)
    await storeActiveProfile('p1')

    const { settings, profilesStore } = await load()

    expect(profilesStore.activeProfile?.settings as unknown).toEqual(PROFILE_DATA)
    expect(settings).toMatchObject({ ...PROFILE_DATA, apiKey: SECRETS.apiKey })
  })

  it('ない項目と不正な項目だけを初期値にする', async () => {
    await storeProfile('p1', {
      apiProvider: 'unknown',
      modelName: 3,
      systemPrompt: 'やあ',
      temperature: 'hot',
      topK: 5,
      topP: null,
      functionCallingMode: 'sometimes',
      enabledFunctionTools: ['rollDice', 5, null],
      geminiEnableGrounding: 'yes',
      profileImage: 1,
      apiKey: SECRETS.apiKey,
    })
    await storeProfile('p2', { enabledFunctionTools: 'all' })
    await storeActiveProfile('p1')

    const { profilesStore } = await load()

    expect(profilesStore.activeProfile?.settings).toEqual({
      ...profilesStore.defaultProfileSettings,
      systemPrompt: 'やあ',
      topK: 5,
      enabledFunctionTools: ['rollDice'],
    })
    expect(profilesStore.profiles[1]?.settings).toEqual(profilesStore.defaultProfileSettings)
  })

  it('プロファイルが1つもなければ、デフォルトを作って使う', async () => {
    const { profilesStore } = await load()

    expect(profilesStore.profiles).toHaveLength(1)
    expect(profilesStore.activeProfile).toMatchObject({ name: 'デフォルト', description: 'デフォルトの設定プロファイル', isDefault: true })
    expect(JSON.parse(String(tables.appMeta.rows.get('profiles-meta')?.value))).toEqual({ activeProfileId: profilesStore.activeProfileId })
  })
})

describe('プロファイルの読み込みに失敗した場合', () => {
  it('仮のデフォルトで動かし、保存済みのプロファイルを上書きしない', async () => {
    await storeProfile('p1', PROFILE_DATA)
    const consoleError = spyOn(console, 'error').mockImplementation(() => {})
    const readProfiles = spyOn(tables.settingsProfiles, 'toArray').mockRejectedValueOnce(new Error('読み込み失敗'))

    const { profilesStore } = await load()

    expect(profilesStore.activeProfile?.name).toBe('デフォルト')
    expect([...tables.settingsProfiles.rows.keys()]).toEqual(['p1'])
    readProfiles.mockRestore()
    consoleError.mockRestore()
  })

  it('1件だけ壊れている場合は、残りのプロファイルをそのまま使う', async () => {
    await storeProfile('p1', PROFILE_DATA)
    await storeActiveProfile('p1')
    await tables.settingsProfiles.put({ id: 'p2', name: '壊れた記録', data: '{broken' })

    const { profilesStore } = await load()

    expect(profilesStore.profiles.map(({ id }) => id)).toEqual(['p1', 'p2'])
    expect(profilesStore.activeProfile?.settings as unknown).toEqual(PROFILE_DATA)
  })
})

describe('プロファイルの切り替え', () => {
  it('プロファイルの項目だけを上書きし、選んだプロファイルを保存する', async () => {
    await storeProfile('p1', {}, true)
    await storeProfile('p2', PROFILE_DATA)
    await storeActiveProfile('p1')
    const { profilesStore } = await load()

    const applied = profilesStore.applyProfileToSettings('p2')
    await profilesStore.saveProfiles()

    expect(applied as unknown).toEqual(PROFILE_DATA)
    expect(profilesStore.activeProfileSettingsWithTemporary as unknown).toEqual(PROFILE_DATA)
    expect(JSON.parse(String(tables.appMeta.rows.get('profiles-meta')?.value))).toEqual({ activeProfileId: 'p2' })
  })

  it('全体設定の保存は、プロファイルの項目を含まず、プロファイルも変えない', async () => {
    await storeProfile('p1', PROFILE_DATA)
    await storeActiveProfile('p1')
    const { settingsStore } = await load()

    settingsStore.updateSettings({ ...SECRETS, modelName: '別のモデル', messageFontSize: 18 })
    await settingsStore.saveSettings()

    const saved = readSaved(tables.settings.rows.get('app-settings'))
    expect(saved).toMatchObject({ ...SECRETS, messageFontSize: 18 })
    for (const key of ['modelName', 'apiProvider', 'systemPrompt', 'enabledFunctionTools', 'thinkingBudget', 'backgroundImageBlob']) expect(saved).not.toHaveProperty(key)
    expect(readSaved(tables.settingsProfiles.rows.get('p1'))).toEqual(PROFILE_DATA)
    expect(settingsStore.isDirty).toBe(false)
    expect(settingsStore.lastSavedAt).toBeGreaterThan(0)
  })

  it('保存に失敗したら、例外を投げて未保存のままにする', async () => {
    const { settingsStore } = await load()
    settingsStore.updateSettings({ messageFontSize: 18 })
    const put = spyOn(tables.settings, 'put').mockRejectedValue(new Error('容量不足'))
    const consoleError = spyOn(console, 'error').mockImplementation(() => {})

    expect(settingsStore.saveSettings()).rejects.toThrow('容量不足')
    await Promise.resolve()

    expect(settingsStore.isDirty).toBe(true)
    put.mockRestore()
    consoleError.mockRestore()
  })
})

describe('localStorage', () => {
  it('最終保存日時だけを保存し、起動時に読み戻す', async () => {
    const setItem = spyOn(localStorage, 'setItem')
    const getItem = spyOn(localStorage, 'getItem').mockReturnValue('{"lastSavedAt":123}')
    const pinia = createPinia().use(persistedState)
    createApp({}).use(pinia)
    setActivePinia(pinia)
    const settingsStore = useSettingsStore()
    expect(settingsStore.lastSavedAt).toBe(123)

    settingsStore.updateSettings(SECRETS)
    await settingsStore.saveSettings()
    await nextTick()

    expect(setItem).toHaveBeenLastCalledWith('gemini-pwa-settings', JSON.stringify({ lastSavedAt: settingsStore.lastSavedAt }))
    for (const [, value] of setItem.mock.calls) expect(Object.keys(JSON.parse(value))).toEqual(['lastSavedAt'])
    getItem.mockRestore()
  })
})

describe('APIキーの扱い', () => {
  const setup = async () => {
    const stores = await load()
    stores.settingsStore.updateSettings(SECRETS)
    return stores
  }

  it('バックアップに含まれない', async () => {
    const { settingsStore } = await setup()

    const backup = JSON.stringify(buildBackup([], settingsStore.exportSettings(), { totalChats: 0, totalMessages: 0 }))

    for (const secret of Object.values(SECRETS)) expect(backup).not.toContain(secret)
    expect(settingsStore.settings).toMatchObject(SECRETS)
  })

  it('全体設定から作ったプロファイルと、その書き出しに含まれない', async () => {
    const { settingsStore, profilesStore } = await setup()

    const profile = await profilesStore.createProfile('写し', '', settingsStore.settings)
    await profilesStore.updateProfile(profile.id, { settings: settingsStore.settings })

    const written = profilesStore.exportProfile(profile.id) + JSON.stringify([...tables.settingsProfiles.rows.values()])
    for (const secret of Object.values(SECRETS)) expect(written).not.toContain(secret)
  })

  it('取り込んだプロファイルに書かれていても無視する', async () => {
    const { profilesStore } = await setup()

    const profile = await profilesStore.importProfile(JSON.stringify({ name: '取込', settings: { ...SECRETS, topK: 3 } }))

    expect(profile.settings).toEqual({ ...profilesStore.defaultProfileSettings, topK: 3 })
  })

  it('ログに含まれない', async () => {
    const logged: unknown[] = []
    const spies = (['debug', 'info', 'warn', 'error'] as const).map((level) => spyOn(logger, level).mockImplementation((...args: unknown[]) => void logged.push(args)))

    const { settingsStore, profilesStore } = await setup()
    await settingsStore.saveSettings()
    const profile = await profilesStore.createProfile('写し', '', settingsStore.settings)
    await profilesStore.updateProfile(profile.id, { settings: settingsStore.settings })
    profilesStore.applyProfileToSettings(profile.id)
    await settingsStore.initialize()
    await settingsStore.resetToDefaults()

    const text = JSON.stringify(logged)
    for (const secret of Object.values(SECRETS)) expect(text).not.toContain(secret)
    spies.forEach((spy) => spy.mockRestore())
  })
})
