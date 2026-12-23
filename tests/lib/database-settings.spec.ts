import { beforeEach, describe, expect, it } from 'bun:test'
import { extractProfileSettings } from '../../app/lib/settingsPartition'
import { DEFAULT_SETTINGS, type SettingsProfile } from '../../app/types/settings'
import { installFakeIndexedDb } from '../helpers/fakeIndexedDb'

installFakeIndexedDb()
const { db, loadSettings, loadSettingsProfiles, saveSettings, saveSettingsProfiles } = await import('../../app/lib/database')

beforeEach(() => Promise.all([db.settings, db.settingsProfiles, db.appMeta].map((table) => table.clear())))

const createProfile = (id: string, modelName: string): SettingsProfile => ({
  id,
  name: `プロファイル${id}`,
  description: '説明',
  settings: { ...extractProfileSettings(DEFAULT_SETTINGS), modelName },
  isDefault: id === 'a',
  createdAt: 1,
  updatedAt: 2,
})

describe('設定の保存と読み込み', () => {
  it('保存していなければ null を返す', async () => {
    expect(await loadSettings()).toEqual({ success: true, data: null })
  })

  it('全体の設定は保存した値、プロファイルの設定は使用中のプロファイルの値になる', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, apiKey: 'key', maxRetries: 9, modelName: '保存されない', backgroundImageBlob: new Blob(['x']) })
    expect((await loadSettings()).data).toMatchObject({ apiKey: 'key', maxRetries: 9, modelName: DEFAULT_SETTINGS.modelName, backgroundImageBlob: null })

    await saveSettingsProfiles([createProfile('a', 'model-a'), createProfile('b', 'model-b')], 'b')
    expect((await loadSettings()).data).toMatchObject({ apiKey: 'key', modelName: 'model-b' })
  })

  it('旧バージョンが保存した、項目の足りない設定を既定値で補う', async () => {
    await db.settings.put({ id: 'app-settings', data: '{"apiKey":"old-key"}', updatedAt: 1, version: 1 })
    expect((await loadSettings()).data).toMatchObject({ apiKey: 'old-key', maxRetries: DEFAULT_SETTINGS.maxRetries })
  })

  it('最初に保存した既定値を使い続ける', async () => {
    const value = JSON.stringify({ global: {}, profile: { modelName: '初回の既定値' } })
    await db.appMeta.put({ key: 'system-defaults', value, updatedAt: 1 })
    await saveSettings(DEFAULT_SETTINGS)
    expect((await loadSettings()).data?.modelName).toBe('初回の既定値')
  })

  it('設定が壊れていれば、失敗として返す', async () => {
    await db.settings.put({ id: 'app-settings', data: '{壊れた', updatedAt: 1, version: 1 })
    expect((await loadSettings()).success).toBe(false)
  })
})

describe('プロファイルの保存と読み込み', () => {
  it('保存した内容をそのまま復元し、使用中のプロファイルを覚えている', async () => {
    const profiles = [createProfile('a', 'model-a'), createProfile('b', 'model-b')]
    await saveSettingsProfiles(profiles, 'b')
    expect(await loadSettingsProfiles()).toEqual({ success: true, data: { profiles, activeProfileId: 'b' } })
    await saveSettingsProfiles([profiles[0]!], null)
    expect(await loadSettingsProfiles()).toEqual({ success: true, data: { profiles: [profiles[0]!], activeProfileId: null } })
  })

  it('1つのプロファイルが壊れていても、他のプロファイルを読み込める', async () => {
    await saveSettingsProfiles([createProfile('a', 'model-a'), createProfile('b', 'model-b')], 'a')
    await db.settingsProfiles.update('b', { data: '{壊れた' })
    const { success, data } = await loadSettingsProfiles()
    expect(success).toBe(true)
    expect(data?.profiles.map(({ id, settings }) => [id, settings.modelName])).toEqual([
      ['a', 'model-a'],
      ['b', DEFAULT_SETTINGS.modelName],
    ])
  })
})
