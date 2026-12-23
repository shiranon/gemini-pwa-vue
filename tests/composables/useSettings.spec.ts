import { beforeEach, describe, expect, it } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useSettings } from '~/composables/useSettings'
import { useSettingsStore } from '~/stores/settings'
import { clearTables, readSaved, tables } from '../helpers/settingsDatabase'

describe('useSettings', () => {
  let store: ReturnType<typeof useSettingsStore>
  let composable: ReturnType<typeof useSettings>

  beforeEach(() => {
    clearTables()
    setActivePinia(createPinia())
    store = useSettingsStore()
    composable = useSettings()
  })

  it('全体設定を変更するとダーティになり、保存するとストアとデータベースに反映される', async () => {
    composable.localSettings.value.messageFontSize = 20
    expect(composable.isDirty.value).toBe(true)
    expect(store.settings.messageFontSize).toBe(16)

    await composable.saveSettings()

    expect(composable.isDirty.value).toBe(false)
    expect(composable.saving.value).toBe(false)
    expect(store.settings.messageFontSize).toBe(20)
    expect(readSaved(tables.settings.rows.get('app-settings')).messageFontSize).toBe(20)
  })

  it('プロファイルの項目が違っても、全体設定はダーティにならない', () => {
    composable.localSettings.value.modelName = '別のモデル'
    expect(composable.isDirty.value).toBe(false)
  })

  it('ストアの設定が変わったら、下書きを合わせる', async () => {
    composable.localSettings.value.messageFontSize = 20

    store.updateSettings({ enterToSend: false })
    await nextTick()

    expect(composable.localSettings.value).toMatchObject({ messageFontSize: 16, enterToSend: false })
    expect(composable.isDirty.value).toBe(false)
  })

  it('思考プロセスの表示をやめると、翻訳も無効になる', async () => {
    Object.assign(composable.localSettings.value, { includeThoughts: true, enableThoughtTranslation: true })
    await nextTick()
    expect(composable.localSettings.value.enableThoughtTranslation).toBe(true)

    composable.localSettings.value.includeThoughts = false
    await nextTick()
    expect(composable.localSettings.value.enableThoughtTranslation).toBe(false)
  })
})
