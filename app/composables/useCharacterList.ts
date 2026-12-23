import { onMounted, ref } from 'vue'
import { useCharacterImages } from '~/composables/useCharacterImages'
import type { ShowConfirm } from '~/composables/useDialogs'
import { useSelection } from '~/composables/useSelection'
import type { CharacterRecord } from '~/types/database'

/** キャラクター一覧の表示と、単体・一括の削除 */
export function useCharacterList(showConfirm: ShowConfirm) {
  const { getCharacters, deleteCharacter, isLoading, error } = useCharacterImages()
  const { selectedIds, toggleSelection, selectAll, clearSelection } = useSelection()
  const characters = ref<CharacterRecord[]>([])
  const isSelectMode = ref(false)

  const loadCharacters = async () => {
    characters.value = await getCharacters()
  }

  /** 再読み込みせず一覧から除く。削除済みの画像を読みに行かせないため */
  const removeCharacters = async (ids: string[]) => {
    const results = await Promise.all(ids.map(async (id) => ({ id, isDeleted: await deleteCharacter(id) })))
    const deletedIds = results.filter((result) => result.isDeleted).map((result) => result.id)
    characters.value = characters.value.filter((character) => !deletedIds.includes(character.id))
  }

  const confirmDelete = async (character: CharacterRecord) => {
    const confirmed = await showConfirm({ message: `「${character.name}」を削除しますか？関連する衣装と画像もすべて削除されます。`, title: 'キャラクターの削除' })
    if (confirmed) await removeCharacters([character.id])
  }

  const toggleSelectMode = () => {
    isSelectMode.value = !isSelectMode.value
    clearSelection()
  }

  const confirmDeleteSelected = async () => {
    const confirmed = await showConfirm({ message: `選択した${selectedIds.value.size}件のキャラクターを削除しますか？関連する衣装と画像もすべて削除されます。`, title: 'キャラクターの一括削除' })
    if (!confirmed) return
    await removeCharacters([...selectedIds.value])
    toggleSelectMode()
  }

  onMounted(loadCharacters)

  return {
    characters,
    isLoading,
    error,
    loadCharacters,
    confirmDelete,
    isSelectMode,
    toggleSelectMode,
    selectedIds,
    toggleSelection,
    selectAll: () => selectAll(characters.value),
    clearSelection,
    confirmDeleteSelected,
  }
}
