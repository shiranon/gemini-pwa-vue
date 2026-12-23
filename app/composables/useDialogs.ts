import { reactive, watch } from 'vue'

interface ConfirmOptions {
  title?: string
  message: string
  description?: string
  confirmText?: string
  isDangerous?: boolean
}

/** お知らせと確認のダイアログ。返り値を AlertDialog と ConfirmDialog に渡して使う */
export const useDialogs = () => {
  const alert = reactive({ isOpen: false, title: '', message: '' })
  const showAlert = (message: string, title = '') => {
    Object.assign(alert, { isOpen: true, title, message })
  }

  const confirmation = reactive<{ isOpen: boolean; isConfirmed: boolean; options: ConfirmOptions }>({ isOpen: false, isConfirmed: false, options: { message: '' } })
  let resolveConfirm: (isConfirmed: boolean) => void = () => {}

  const showConfirm = (options: ConfirmOptions): Promise<boolean> =>
    new Promise((resolve) => {
      resolveConfirm = resolve
      Object.assign(confirmation, { isOpen: true, isConfirmed: false, options })
    })

  // 続けて次の確認を出せるよう、画面上で閉じ終わってから結果を返す。ダイアログの外を押して閉じた場合は取り消しになる
  watch(
    () => confirmation.isOpen,
    (isOpen) => {
      if (!isOpen) resolveConfirm(confirmation.isConfirmed)
    },
    { flush: 'post' }
  )

  return { alert, confirmation, showAlert, showConfirm }
}

export type ShowConfirm = ReturnType<typeof useDialogs>['showConfirm']
