import { inject, provide, type InjectionKey } from 'vue'
import { useDialogs } from '~/composables/useDialogs'

type SettingsDialogs = Pick<ReturnType<typeof useDialogs>, 'showAlert' | 'showConfirm'>

const SETTINGS_DIALOGS: InjectionKey<SettingsDialogs> = Symbol('settingsDialogs')

/** 設定画面のお知らせと確認のダイアログ。画面に1つずつ置き、各設定項目から useSettingsDialogs で使う */
export const provideSettingsDialogs = () => {
  const dialogs = useDialogs()
  provide(SETTINGS_DIALOGS, dialogs)
  return dialogs
}

export const useSettingsDialogs = (): SettingsDialogs => {
  const dialogs = inject(SETTINGS_DIALOGS)
  if (!dialogs) throw new Error('useSettingsDialogs は設定画面の中でだけ使えます')
  return dialogs
}
