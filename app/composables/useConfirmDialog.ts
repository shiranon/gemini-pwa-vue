import { ref, watch } from 'vue'

/** ConfirmDialog を開き、利用者の回答を Promise で受け取る */
export function useConfirmDialog() {
  const isConfirmOpen = ref(false)
  const confirmTitle = ref('')
  const confirmMessage = ref('')
  let resolveAnswer: ((confirmed: boolean) => void) | null = null

  const showConfirm = (message: string, title: string): Promise<boolean> =>
    new Promise((resolve) => {
      confirmTitle.value = title
      confirmMessage.value = message
      resolveAnswer = resolve
      isConfirmOpen.value = true
    })

  const answerConfirm = (confirmed: boolean) => {
    resolveAnswer?.(confirmed)
    resolveAnswer = null
  }

  // Esc や背景のクリックで閉じた場合はキャンセルとして扱う
  watch(isConfirmOpen, (isOpen) => {
    if (!isOpen) answerConfirm(false)
  })

  return { isConfirmOpen, confirmTitle, confirmMessage, showConfirm, answerConfirm }
}

export type ShowConfirm = ReturnType<typeof useConfirmDialog>['showConfirm']
