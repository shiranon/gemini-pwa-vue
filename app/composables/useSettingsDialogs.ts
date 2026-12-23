import { inject, provide, ref, type InjectionKey } from 'vue'

interface Message {
  title: string
  message: string
}

interface SettingsDialogs {
  showAlert: (message: string, title?: string) => void
  /** OKが押されたら true になる */
  showConfirm: (message: string, title?: string) => Promise<boolean>
}

const SETTINGS_DIALOGS: InjectionKey<SettingsDialogs> = Symbol('settingsDialogs')

/** 設定画面のお知らせと確認のダイアログ。画面に1つずつ置き、各設定項目から useSettingsDialogs で使う */
export const provideSettingsDialogs = () => {
  const alert = ref<Message>({ title: '', message: '' })
  const isAlertOpen = ref(false)
  const confirmation = ref<Message>({ title: '', message: '' })
  const isConfirmOpen = ref(false)
  let resolveConfirm: (isConfirmed: boolean) => void = () => {}

  const showAlert = (message: string, title = '') => {
    alert.value = { title, message }
    isAlertOpen.value = true
  }

  const showConfirm = (message: string, title = '確認') => {
    confirmation.value = { title, message }
    isConfirmOpen.value = true
    return new Promise<boolean>((resolve) => {
      resolveConfirm = resolve
    })
  }

  const answerConfirm = (isConfirmed: boolean) => resolveConfirm(isConfirmed)

  provide(SETTINGS_DIALOGS, { showAlert, showConfirm })

  return { alert, isAlertOpen, confirmation, isConfirmOpen, answerConfirm, showAlert, showConfirm }
}

export const useSettingsDialogs = (): SettingsDialogs => {
  const dialogs = inject(SETTINGS_DIALOGS)
  if (!dialogs) throw new Error('useSettingsDialogs は設定画面の中でだけ使えます')
  return dialogs
}
