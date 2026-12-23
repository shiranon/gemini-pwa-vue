import { ref, watch, type Ref } from 'vue'
import type { CharacterImages } from '~/composables/useCharacterImages'
import type { ShowConfirm } from '~/composables/useDialogs'
import { useSelection } from '~/composables/useSelection'
import type { CharacterImageRecord, CharacterOutfitRecord } from '~/types/database'

/** 選択中の衣装の画像の一覧・選択・削除 */
export function useOutfitImages(outfit: Ref<CharacterOutfitRecord | undefined>, manager: CharacterImages, showConfirm: ShowConfirm) {
  const images = ref<CharacterImageRecord[]>([])
  const { selectedIds, toggleSelection, selectAll, clearSelection } = useSelection()

  const loadImages = async () => {
    if (!outfit.value) return
    const { characterId, id: outfitId } = outfit.value
    images.value = await manager.getOutfitAllExpressions({ characterId, outfitId })
  }

  watch(
    () => outfit.value?.id,
    async () => {
      clearSelection()
      await loadImages()
    }
  )

  const confirmDeleteImage = async (image: CharacterImageRecord) => {
    const confirmed = await showConfirm({ message: `「${image.expression}」の画像を削除しますか？`, title: '画像の削除' })
    if (!confirmed || !(await manager.deleteImage(image.id))) return
    selectedIds.value.delete(image.id)
    await loadImages()
  }

  const confirmDeleteSelected = async () => {
    const confirmed = await showConfirm({ message: `選択した${selectedIds.value.size}枚の画像を削除しますか？`, title: '画像の一括削除' })
    if (!confirmed) return

    const results = await Promise.all([...selectedIds.value].map((id) => manager.deleteImage(id)))
    if (!results.includes(true)) return
    clearSelection()
    await loadImages()
  }

  return { images, loadImages, confirmDeleteImage, confirmDeleteSelected, selectedIds, toggleSelection, selectAll: () => selectAll(images.value), clearSelection }
}
