import { computed, onMounted, ref } from 'vue'
import type { CharacterImages } from '~/composables/useCharacterImages'
import type { ShowConfirm } from '~/composables/useDialogs'
import type { ImageFolder } from '~/lib/imageFolder'
import { logger } from '~/lib/logger'
import type { CharacterOutfitRecord } from '~/types/database'

/** キャラクターの衣装の一覧・選択・作成・削除 */
export function useOutfits(getCharacterId: () => string, manager: CharacterImages, showConfirm: ShowConfirm) {
  const outfits = ref<CharacterOutfitRecord[]>([])
  const selectedOutfitId = ref<string | null>(null)
  const selectedOutfit = computed(() => outfits.value.find((outfit) => outfit.id === selectedOutfitId.value))

  const isCreateOpen = ref(false)
  const isCreating = ref(false)
  const newOutfitName = ref('')
  const newOutfitFolder = ref<ImageFolder | null>(null)

  const loadOutfits = async () => {
    outfits.value = await manager.getOutfits(getCharacterId())
    // 初回や、選択中の衣装を削除した後は先頭を選ぶ
    if (!selectedOutfit.value) selectedOutfitId.value = outfits.value[0]?.id ?? null
  }

  const addFromFolder = async (name: string, images: File[]) => {
    const result = await manager.bulkAddOutfits(getCharacterId(), [{ outfitName: name, images }])
    if (result.failed > 0) logger.warn('一部の画像を登録できませんでした', { component: 'useOutfits' }, result.errors)
  }

  const addEmpty = async (name: string): Promise<boolean> => {
    const outfit = await manager.createOutfit(getCharacterId(), name)
    if (!outfit) return false
    selectedOutfitId.value = outfit.id
    return true
  }

  const createOutfit = async () => {
    const name = newOutfitName.value.trim()
    if (!name) return

    isCreating.value = true
    try {
      if (newOutfitFolder.value) await addFromFolder(name, newOutfitFolder.value.images)
      else if (!(await addEmpty(name))) return

      newOutfitName.value = ''
      newOutfitFolder.value = null
      isCreateOpen.value = false
      await loadOutfits()
    } finally {
      isCreating.value = false
    }
  }

  const confirmDeleteOutfit = async (outfit: CharacterOutfitRecord) => {
    const confirmed = await showConfirm({ message: `「${outfit.name}」を削除しますか？関連する画像もすべて削除されます。`, title: '衣装の削除' })
    if (confirmed && (await manager.deleteOutfit(outfit.id))) await loadOutfits()
  }

  onMounted(loadOutfits)

  return { outfits, selectedOutfit, selectedOutfitId, loadOutfits, confirmDeleteOutfit, isCreateOpen, isCreating, newOutfitName, newOutfitFolder, createOutfit }
}
