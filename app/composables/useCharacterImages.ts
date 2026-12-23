import { useImageOperations } from '~/composables/useImageOperations'
import {
  createBulkImageUploader,
  createBulkOutfitUploader,
  uploadCharacterFolders,
  type BulkUploadResult,
  type CharacterUploadResult,
  type OnProgressCallback,
  type OutfitTarget,
} from '~/lib/imageBulkUpload'
import {
  dbCreateCharacter,
  dbCreateCharacterOutfit,
  dbDeleteCharacter,
  dbDeleteCharacterImage,
  dbDeleteCharacterOutfit,
  dbGetAllCharacters,
  dbGetCharacterAllImages,
  dbGetCharacterFirstImage,
  dbGetCharacterImageByNames,
  dbGetCharacterOutfits,
  dbGetOutfitImages,
  dbUpdateCharacter,
  dbUpdateCharacterOutfit,
  dbUploadCharacterImage,
} from '~/lib/database'
import { countImages, type FolderStructure, type OutfitStructure } from '~/lib/imageFolder'
import type { CharacterOutfitRecord, CharacterRecord } from '~/types/database'

const COMPONENT = 'useCharacterImages'

/**
 * キャラクター画像管理Composable。
 * 各操作は失敗しても例外を投げず、理由を error に入れて null / false / 空配列を返す
 */
export function useCharacterImages() {
  const { isLoading, error, imageUpload, run, runDb, saveImage } = useImageOperations(COMPONENT)

  const createCharacter = (name: string, description?: string) => runDb(() => dbCreateCharacter(name, description), 'キャラクターの作成に失敗しました', null)
  const getCharacters = () => runDb(dbGetAllCharacters, 'キャラクター一覧の取得に失敗しました', [])
  const updateCharacter = (id: string, updates: Partial<Pick<CharacterRecord, 'name' | 'description'>>) => runDb(() => dbUpdateCharacter(id, updates), 'キャラクターの更新に失敗しました', null)
  const deleteCharacter = (id: string) => runDb(() => dbDeleteCharacter(id), 'キャラクターの削除に失敗しました', false)

  const createOutfit = (characterId: string, name: string, description?: string) => runDb(() => dbCreateCharacterOutfit(characterId, name, description), '衣装の作成に失敗しました', null)
  const getOutfits = (characterId: string) => runDb(() => dbGetCharacterOutfits(characterId), '衣装一覧の取得に失敗しました', [])
  const updateOutfit = (id: string, updates: Partial<Pick<CharacterOutfitRecord, 'name' | 'description'>>) => runDb(() => dbUpdateCharacterOutfit(id, updates), '衣装の更新に失敗しました', null)
  const deleteOutfit = (id: string) => runDb(() => dbDeleteCharacterOutfit(id), '衣装の削除に失敗しました', false)

  const uploadImage = ({ characterId, outfitId }: OutfitTarget, expression: string, file: File) =>
    saveImage(file, ({ base64, mimeType, size }) => dbUploadCharacterImage(characterId, outfitId, expression, base64, mimeType, size))
  const deleteImage = (imageId: string) => runDb(() => dbDeleteCharacterImage(imageId), '画像の削除に失敗しました', false)
  const getCharacterAllExpressions = (characterId: string) => runDb(() => dbGetCharacterAllImages(characterId), 'キャラクターの表情画像取得に失敗しました', [])
  const getOutfitAllExpressions = ({ characterId, outfitId }: OutfitTarget) => runDb(() => dbGetOutfitImages(characterId, outfitId), '衣装の表情画像取得に失敗しました', [])
  const getCharacterFirstImage = (characterId: string) => runDb(() => dbGetCharacterFirstImage(characterId), 'キャラクターの最初の画像取得に失敗しました', null)
  const getCharacterImageByNames = (characterName: string, outfitName: string, expression: string) =>
    runDb(() => dbGetCharacterImageByNames(characterName, outfitName, expression), 'キャラクター画像の取得に失敗しました', null)

  /** 複数の画像を、ファイル名を表情名として保存する */
  const bulkUploadExpressions = ({ characterId, outfitId }: OutfitTarget, files: File[], onProgress?: OnProgressCallback): Promise<BulkUploadResult> => {
    const upload = createBulkImageUploader(imageUpload, (expression, { base64, mimeType, size }) => dbUploadCharacterImage(characterId, outfitId, expression, base64, mimeType, size), COMPONENT)
    const errorMessage = '一括アップロードに失敗しました'
    return run(() => upload(files, onProgress), errorMessage, { success: 0, failed: files.length, errors: [errorMessage] })
  }

  const uploadOutfits = createBulkOutfitUploader(createOutfit, bulkUploadExpressions, COMPONENT)

  /** 既存キャラクターに、フォルダから読み取った衣装を追加する */
  const bulkAddOutfits = (characterId: string, outfits: OutfitStructure[]): Promise<BulkUploadResult> => {
    const errorMessage = '衣装一括追加に失敗しました'
    return run(() => uploadOutfits(characterId, outfits), errorMessage, { success: 0, failed: countImages(outfits), errors: [errorMessage] })
  }

  /** フォルダからキャラクター・衣装・画像をまとめて作成する */
  const bulkUploadFromFolder = (folder: FolderStructure, description?: string, onProgress?: OnProgressCallback): Promise<CharacterUploadResult<CharacterRecord>> => {
    const errorMessage = 'フォルダ一括アップロードに失敗しました'
    return run(
      async () => {
        const character = await createCharacter(folder.characterName, description)
        if (!character) throw new Error('キャラクターの作成に失敗しました')
        return { character, ...(await uploadOutfits(character.id, folder.outfits, onProgress)) }
      },
      errorMessage,
      { character: null, success: 0, failed: countImages(folder.outfits), errors: [errorMessage] }
    )
  }

  const bulkUploadMultipleCharacters = (folders: FolderStructure[], onProgress?: OnProgressCallback) =>
    uploadCharacterFolders(folders, (folder, onFolderProgress) => bulkUploadFromFolder(folder, undefined, onFolderProgress), onProgress)

  return {
    isLoading,
    error,
    createCharacter,
    getCharacters,
    updateCharacter,
    deleteCharacter,
    createOutfit,
    getOutfits,
    updateOutfit,
    deleteOutfit,
    uploadImage,
    deleteImage,
    getCharacterAllExpressions,
    getOutfitAllExpressions,
    getCharacterFirstImage,
    getCharacterImageByNames,
    bulkUploadExpressions,
    bulkAddOutfits,
    bulkUploadFromFolder,
    bulkUploadMultipleCharacters,
  }
}

export type CharacterImages = ReturnType<typeof useCharacterImages>
