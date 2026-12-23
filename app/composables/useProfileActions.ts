import { useProfileImageUpload } from '~/composables/useImageUpload'
import { useSettingsDialogs } from '~/composables/useSettingsDialogs'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { downloadJson } from '~/lib/file'
import { logger } from '~/lib/logger'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import { DEFAULT_SETTINGS } from '~/types/settings'

interface ProfileInput {
  name: string
  description: string
  copyCurrentSettings: boolean
}

const pickJsonFile = (onPick: (file: File) => Promise<void>) => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (file) await onPick(file)
  }
  input.click()
}

/** 設定画面での、使用中のプロファイルに対する操作 */
export const useProfileActions = () => {
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()
  const { selectProfile, resetProfile } = useSettingsDraft()
  const { showAlert, showConfirm } = useSettingsDialogs()
  const { selectFile, error: uploadError } = useProfileImageUpload()

  const saveProfile = async (mode: 'create' | 'edit', { name, description, copyCurrentSettings }: ProfileInput) => {
    if (mode === 'create') {
      const created = await profilesStore.createProfile(name, description, copyCurrentSettings ? settingsStore.settings : DEFAULT_SETTINGS)
      await selectProfile(created.id)
    } else if (profilesStore.activeProfile) {
      await profilesStore.updateProfile(profilesStore.activeProfile.id, { name, description })
    }
  }

  const deleteProfile = async () => {
    const profile = profilesStore.activeProfile
    if (!profile || !(await showConfirm({ message: 'このプロファイルを削除してもよろしいですか？', title: 'プロファイルの削除' }))) return
    await profilesStore.deleteProfile(profile.id)
  }

  const resetToDefaults = async () => {
    const profile = profilesStore.activeProfile
    if (!profile) return
    const isConfirmed = await showConfirm({ message: `「${profile.name}」の設定をデフォルト値にリセットしてもよろしいですか？ この操作は取り消せません。`, title: 'プロファイル設定のリセット' })
    if (!isConfirmed) return
    try {
      await resetProfile()
      showAlert('プロファイル設定をデフォルト値にリセットしました', 'リセット完了')
    } catch (error) {
      logger.error('プロファイル設定のリセットに失敗', { component: 'settings' }, error)
      showAlert('リセットに失敗しました', 'エラー')
    }
  }

  const exportProfile = () => {
    const profile = profilesStore.activeProfile
    if (!profile) return
    try {
      downloadJson(JSON.parse(profilesStore.exportProfile(profile.id)), `profile-${profile.name || 'export'}.json`)
    } catch {
      showAlert('エクスポートに失敗しました', 'エラー')
    }
  }

  const importProfile = () =>
    pickJsonFile(async (file) => {
      try {
        await profilesStore.importProfile(await file.text())
        showAlert('プロファイルをインポートしました')
      } catch {
        showAlert('インポートに失敗しました', 'エラー')
      }
    })

  const uploadImage = async () => {
    const profile = profilesStore.activeProfile
    if (!profile) return
    const imageUrl = await selectFile()
    if (imageUrl) await profilesStore.updateProfileImage(profile.id, imageUrl)
    else if (uploadError.value) showAlert(uploadError.value)
  }

  const removeImage = async () => {
    const profile = profilesStore.activeProfile
    if (profile && (await showConfirm({ message: 'プロフィール画像を削除しますか？' }))) await profilesStore.updateProfileImage(profile.id, null)
  }

  return { saveProfile, deleteProfile, resetToDefaults, exportProfile, importProfile, uploadImage, removeImage }
}
