import { logger } from '~/lib/logger'

/** File System Access API のうち、フォルダの読み取りに使う部分 */
export interface FolderHandle {
  name: string
  kind: 'directory'
  entries(): AsyncIterable<[string, FolderHandle | FileHandle]>
}

interface FileHandle {
  name: string
  kind: 'file'
  getFile(): Promise<File>
}

export interface OutfitStructure {
  outfitName: string
  images: File[]
}

export interface FolderStructure {
  characterName: string
  outfits: OutfitStructure[]
}

export interface ImageFolder {
  folderName: string
  images: File[]
}

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif']

const isImageName = (name: string): boolean => IMAGE_EXTENSIONS.some((extension) => name.toLowerCase().endsWith(extension))

export const countImages = (outfits: OutfitStructure[]): number => outfits.reduce((sum, outfit) => sum + outfit.images.length, 0)

/** フォルダ直下の画像を読み込む。読めないファイルは飛ばす */
const readImages = async (folder: FolderHandle): Promise<File[]> => {
  const images: File[] = []
  for await (const [name, handle] of folder.entries()) {
    if (handle.kind !== 'file' || !isImageName(name)) continue
    try {
      images.push(await handle.getFile())
    } catch (error) {
      logger.warn(`ファイルの読み込みに失敗: ${name}`, { component: 'imageFolder' }, error)
    }
  }
  return images
}

const listSubfolders = async (folder: FolderHandle): Promise<FolderHandle[]> => {
  const subfolders: FolderHandle[] = []
  for await (const [, handle] of folder.entries()) {
    if (handle.kind === 'directory') subfolders.push(handle)
  }
  return subfolders
}

export const readImageFolder = async (folder: FolderHandle): Promise<ImageFolder> => {
  const images = await readImages(folder)
  if (images.length === 0) throw new Error('選択されたフォルダに画像ファイルが見つかりません')
  return { folderName: folder.name, images }
}

/** キャラクター/衣装/画像 の階層を読み取る。画像のない衣装は除く */
export const readCharacterFolder = async (folder: FolderHandle): Promise<FolderStructure> => {
  const outfits: OutfitStructure[] = []
  for (const outfitFolder of await listSubfolders(folder)) {
    const images = await readImages(outfitFolder)
    if (images.length > 0) outfits.push({ outfitName: outfitFolder.name, images })
  }
  return { characterName: folder.name, outfits }
}

/** 複数のキャラクターフォルダが入った親フォルダを読み取る。該当がなければ null を返す */
export const readCharacterFolders = async (folder: FolderHandle): Promise<FolderStructure[] | null> => {
  const structures: FolderStructure[] = []
  for (const characterFolder of await listSubfolders(folder)) {
    const structure = await readCharacterFolder(characterFolder)
    if (structure.outfits.length > 0) structures.push(structure)
  }
  return structures.length > 0 ? structures : null
}
