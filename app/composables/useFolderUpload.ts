import { onMounted, ref } from 'vue'
import { readCharacterFolder, readCharacterFolders, readImageFolder, type FolderHandle } from '~/lib/imageFolder'
import { logger } from '~/lib/logger'

interface FolderPicker {
  showDirectoryPicker(options: { mode: 'read' }): Promise<FolderHandle>
}

const hasFolderPicker = (target: object): target is FolderPicker => 'showDirectoryPicker' in target

/** フォルダを選択させて読み取る。利用者がキャンセルした場合は null を返す */
const pickFolder = async <T>(read: (folder: FolderHandle) => Promise<T>): Promise<T | null> => {
  const picker: object = window
  if (!hasFolderPicker(picker)) {
    throw new Error('このブラウザはフォルダ選択をサポートしていません')
  }

  try {
    return await read(await picker.showDirectoryPicker({ mode: 'read' }))
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return null
    logger.error('フォルダ選択に失敗', { component: 'useFolderUpload' }, error)
    throw error
  }
}

export function useFolderUpload() {
  const isSupported = ref(false)

  onMounted(() => {
    isSupported.value = hasFolderPicker(window)
  })

  return {
    isSupported,
    selectCharacterFolder: () => pickFolder(readCharacterFolder),
    selectCharacterFolders: () => pickFolder(readCharacterFolders),
    selectImageFolder: () => pickFolder(readImageFolder),
  }
}
