import { computed, ref } from 'vue'
import { useCharacterImages } from '~/composables/useCharacterImages'
import { useFolderUpload } from '~/composables/useFolderUpload'
import { countImages, type FolderStructure } from '~/lib/imageFolder'
import { logger } from '~/lib/logger'

const COMPONENT = 'useCharacterCreation'

/** キャラクターの作成フォーム。フォルダを選ぶと、衣装と画像もまとめて登録する */
export function useCharacterCreation() {
  const { createCharacter, bulkUploadFromFolder, bulkUploadMultipleCharacters } = useCharacterImages()
  const { isSupported, selectCharacterFolder, selectCharacterFolders } = useFolderUpload()

  const name = ref('')
  const description = ref('')
  /** 1キャラクター分のフォルダ */
  const folder = ref<FolderStructure | null>(null)
  /** 一括登録する複数キャラクターのフォルダ */
  const characterFolders = ref<FolderStructure[] | null>(null)
  const isCreating = ref(false)
  const progress = ref({ current: 0, total: 0 })

  const canCreate = computed(() => !isCreating.value && (characterFolders.value !== null || name.value.trim() !== ''))

  const clearFolders = () => {
    folder.value = null
    characterFolders.value = null
  }

  const reset = () => {
    name.value = ''
    description.value = ''
    clearFolders()
  }

  const selectFolder = async () => {
    const selected = await selectCharacterFolder().catch(() => null)
    if (!selected) return
    folder.value = selected
    if (!name.value.trim()) name.value = selected.characterName
  }

  const selectFolders = async () => {
    const selected = await selectCharacterFolders().catch(() => null)
    if (!selected) return
    characterFolders.value = selected
    folder.value = null
  }

  const updateProgress = (current: number, total: number) => {
    progress.value = { current, total }
  }

  const warnFailures = (errors: string[]) => {
    if (errors.length > 0) logger.warn('一部の画像を登録できませんでした', { component: COMPONENT }, errors)
  }

  const createFromFolders = async (folders: FolderStructure[]) => {
    updateProgress(0, countImages(folders.flatMap(({ outfits }) => outfits)))
    const { characters, errors } = await bulkUploadMultipleCharacters(folders, updateProgress)
    warnFailures(errors)
    return characters.length > 0
  }

  const createFromFolder = async (structure: FolderStructure, text: string | undefined) => {
    updateProgress(0, countImages(structure.outfits))
    const { character, errors } = await bulkUploadFromFolder(structure, text, updateProgress)
    warnFailures(errors)
    return character !== null
  }

  /** 1人以上作成できたら true を返す */
  const create = async (): Promise<boolean> => {
    if (!canCreate.value) return false
    isCreating.value = true
    updateProgress(0, 0)
    try {
      if (characterFolders.value) return await createFromFolders(characterFolders.value)
      const characterName = name.value.trim()
      const text = description.value.trim() || undefined
      if (folder.value) return await createFromFolder({ ...folder.value, characterName }, text)
      return (await createCharacter(characterName, text)) !== null
    } finally {
      isCreating.value = false
    }
  }

  return { isSupported, name, description, folder, characterFolders, isCreating, canCreate, progress, selectFolder, selectFolders, clearFolders, reset, create }
}
