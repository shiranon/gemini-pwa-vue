import { ref } from 'vue'

/** 一覧の複数選択 */
export function useSelection() {
  const selectedIds = ref(new Set<string>())

  const toggleSelection = (id: string) => {
    if (!selectedIds.value.delete(id)) selectedIds.value.add(id)
  }
  const selectAll = (records: Array<{ id: string }>) => {
    selectedIds.value = new Set(records.map((record) => record.id))
  }
  const clearSelection = () => selectedIds.value.clear()

  return { selectedIds, toggleSelection, selectAll, clearSelection }
}
