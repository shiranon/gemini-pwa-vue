import JSZip from 'jszip'
import type { CharacterImageRecord, CharacterOutfitRecord, CharacterRecord } from '~/types/database'

export interface ImageExportData {
  images: CharacterImageRecord[]
  characters: CharacterRecord[]
  outfits: CharacterOutfitRecord[]
}

export interface ImageExportOptions {
  includeMetadata: boolean
  folderStructure: 'flat' | 'hierarchical'
}

/** ファイル名に使えない文字と空白を「_」1つに置き換える */
const sanitizeFilename = (name: string): string =>
  name
    .replace(/[<>:"/\\|?*\s]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || '_'

/** 同じ名前のファイルが上書きされないよう、2つ目以降に番号を付ける */
const createPathNumberer = () => {
  const usedPaths = new Set<string>()
  const toUniquePath = (path: string, extension: string, number = 1): string => {
    const candidate = number === 1 ? `${path}.${extension}` : `${path} (${number}).${extension}`
    if (usedPaths.has(candidate.toLowerCase())) return toUniquePath(path, extension, number + 1)
    usedPaths.add(candidate.toLowerCase())
    return candidate
  }
  return toUniquePath
}

const createMetadata = ({ images, characters, outfits }: ImageExportData) => ({
  exportedAt: new Date().toISOString(),
  totalImages: images.length,
  characters: characters.map(({ id, name, description }) => ({ id, name, description })),
  outfits: outfits.map(({ id, characterId, name, description }) => ({ id, characterId, name, description })),
  images: images.map(({ id, characterId, outfitId, expression, mimeType, size, createdAt }) => ({ id, characterId, outfitId, expression, mimeType, size, createdAt })),
})

/** ZIP内の拡張子を除いたパス。キャラクターまたは衣装が見つからない画像では null を返す */
const createImagePath = (image: CharacterImageRecord, { characters, outfits }: ImageExportData, folderStructure: ImageExportOptions['folderStructure']): string | null => {
  const character = characters.find(({ id }) => id === image.characterId)
  const outfit = outfits.find(({ id }) => id === image.outfitId)
  if (!character || !outfit) return null

  const separator = folderStructure === 'hierarchical' ? '/' : '_'
  return [character.name, outfit.name, image.expression].map(sanitizeFilename).join(separator)
}

export const createImageZip = async (data: ImageExportData, options: ImageExportOptions, onProgress: (percent: number) => void): Promise<Blob> => {
  const zip = new JSZip()
  if (options.includeMetadata) {
    zip.file('metadata.json', JSON.stringify(createMetadata(data), null, 2))
  }

  const toUniquePath = createPathNumberer()
  for (const [index, image] of data.images.entries()) {
    const path = createImagePath(image, data, options.folderStructure)
    // 過去のデータには Data URL のまま保存された画像がある
    const base64 = image.base64Data.split(',').pop()
    if (path && base64) zip.file(toUniquePath(path, image.mimeType.split('/')[1] ?? 'png'), base64, { base64: true })
    onProgress(Math.round(((index + 1) / data.images.length) * 100))
  }
  return zip.generateAsync({ type: 'blob' })
}
