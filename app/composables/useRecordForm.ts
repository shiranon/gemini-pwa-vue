import { computed, ref } from 'vue'

export interface EditableRecord {
  name: string
  description?: string
}

/** 名前と説明を編集するフォーム */
export function useRecordForm(getRecord: () => EditableRecord) {
  const name = ref(getRecord().name)
  const description = ref(getRecord().description ?? '')

  /** 保存する内容。名前が空なら null */
  const updates = computed<EditableRecord | null>(() => (name.value.trim() ? { name: name.value.trim(), description: description.value.trim() || undefined } : null))

  return { name, description, updates }
}
