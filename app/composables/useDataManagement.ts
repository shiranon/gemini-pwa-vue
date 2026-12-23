import { inject, provide, reactive, ref, shallowRef, type InjectionKey } from 'vue'
import { useDialogs } from '~/composables/useDialogs'
import { useOpenChat } from '~/composables/useOpenChat'
import { buildBackup, importBackupChats, readBackupFile, type Backup, type ImportOptions, type ImportResult } from '~/lib/backup'
import { clearAllChats, clearAllData, getChatDataSize, getChatStats, listChats } from '~/lib/db/chats'
import { getErrorMessage } from '~/lib/errorMessage'
import { downloadJson } from '~/lib/file'
import { formatFileSize } from '~/lib/format'
import { buildChatsExportData } from '~/lib/history'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import type { DatabaseStats } from '~/types/database'

const MAX_CHATS = 10000

const today = () => new Date().toISOString().slice(0, 10)

/** バックアップの内容を、今のデータに取り込む */
const useBackupImport = () => {
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()
  const { discardOpenChat } = useOpenChat()

  const importSettings = async (settings: NonNullable<Backup['settings']>, result: ImportResult) => {
    try {
      settingsStore.importSettings(settings)
      await settingsStore.saveSettings()
      // モデルなどはプロファイルごとに保存されているため、使用中のプロファイルにも反映する
      if (profilesStore.activeProfile) await profilesStore.updateProfile(profilesStore.activeProfile.id, { settings: settingsStore.settings })
      result.imported.settings = true
    } catch (error) {
      result.errors.push(`設定のインポートに失敗しました: ${getErrorMessage(error)}`)
    }
  }

  return async ({ chats, settings, warnings }: Backup, options: ImportOptions): Promise<ImportResult> => {
    const result: ImportResult = { success: true, imported: { chats: 0, settings: false }, errors: [], warnings: [...warnings] }
    if (options.importChats) await importBackupChats(chats, options.replaceExisting, result)
    if (options.replaceExisting && result.imported.chats > 0) discardOpenChat()
    if (options.importSettings && settings) await importSettings(settings, result)
    return result
  }
}

/** データ管理ページの状態と操作 */
export const useDataManagement = () => {
  const settingsStore = useSettingsStore()
  const { discardOpenChat } = useOpenChat()
  const importBackup = useBackupImport()
  const dialogs = useDialogs()

  const loading = ref(false)
  const stats = shallowRef<DatabaseStats | null>(null)
  const databaseSize = ref('')
  const importResult = shallowRef<ImportResult | null>(null)
  const importOptions = reactive<ImportOptions>({ importChats: true, importSettings: true, replaceExisting: false })

  const refreshStats = async () => {
    const [newStats, size] = await Promise.all([getChatStats(), getChatDataSize()])
    stats.value = newStats
    databaseSize.value = formatFileSize(size)
  }

  const run = async (failureMessage: string, action: () => Promise<void>) => {
    loading.value = true
    try {
      await action()
    } catch (error) {
      logger.error(failureMessage, { component: 'useDataManagement' }, error)
      dialogs.showAlert(`${failureMessage}: ${getErrorMessage(error)}`)
    } finally {
      loading.value = false
    }
  }

  const initialize = () => run('統計情報の取得に失敗しました', refreshStats)

  const exportFullBackup = () =>
    run('バックアップの作成に失敗しました', async () => {
      const chats = await listChats({ limit: MAX_CHATS })
      downloadJson(buildBackup(chats, settingsStore.exportSettings(), await getChatStats()), `gemini-pwa-backup-${today()}.json`)
      dialogs.showAlert('完全バックアップをダウンロードしました')
    })

  const exportChatsOnly = () =>
    run('チャットデータのエクスポートに失敗しました', async () => {
      downloadJson(buildChatsExportData(await listChats({ limit: MAX_CHATS })), `gemini-chats-${today()}.json`)
      dialogs.showAlert('チャットデータをダウンロードしました')
    })

  const importFile = async (file: File) => {
    importResult.value = null
    if (!file.name.endsWith('.json')) {
      dialogs.showAlert('JSONファイルのみ対応しています')
      return
    }
    await run('ファイルの処理に失敗しました', async () => {
      importResult.value = await importBackup(await readBackupFile(file), importOptions)
      await refreshStats()
      if (importResult.value.success) dialogs.showAlert('データのインポートが完了しました')
    })
  }

  const clearChats = async () => {
    const title = 'この操作は取り消すことができません。チャット履歴とメッセージがすべて失われます。'
    if (!(await dialogs.showConfirm({ title, message: 'すべてのチャットデータを削除しますか？' }))) return
    await run('チャットデータの削除に失敗しました', async () => {
      await clearAllChats()
      discardOpenChat()
      await refreshStats()
      dialogs.showAlert('すべてのチャットデータを削除しました')
    })
  }

  const clearEverything = async () => {
    const title = '警告: この操作により、チャット履歴、設定、その他すべてのデータが完全に失われます。この操作は取り消すことができません。'
    if (!(await dialogs.showConfirm({ title, message: 'すべてのデータを削除しますか？' }))) return
    if (!(await dialogs.showConfirm({ title: '最終確認: すべてのデータが完全に削除されます。', message: '本当にすべてのデータを削除しますか？' }))) return
    await run('データの削除に失敗しました', async () => {
      await clearAllData()
      // 画面を読み込み直し、メモリに残っている設定とチャットも初期状態に戻す
      window.location.reload()
    })
  }

  return { dialogs, loading, stats, databaseSize, importResult, importOptions, initialize, exportFullBackup, exportChatsOnly, importFile, clearChats, clearEverything }
}

const dataManagementKey: InjectionKey<ReturnType<typeof useDataManagement>> = Symbol('data-management')

/** データ管理ページで呼び、状態をページ内の部品と共有する */
export const provideDataPage = () => {
  const dataPage = useDataManagement()
  provide(dataManagementKey, dataPage)
  return dataPage
}

/** データ管理ページの部品で使う */
export const useDataPage = () => {
  const dataPage = inject(dataManagementKey)
  if (!dataPage) throw new Error('useDataPage はデータ管理ページの中で使ってください')
  return dataPage
}
