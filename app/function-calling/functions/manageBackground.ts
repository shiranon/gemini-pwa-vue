/**
 * AIが物語のシーンに合う背景画像を選ぶ関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { defineTool, toText } from '~/function-calling/tool'

export interface AvailableBackground {
  name: string
  categoryName: string
}

/** 選んだ画像の名前だけを返す。画像データを含めると、AIへ送る量が膨れ上がる */
export const manageBackground = defineTool(
  'manageBackground',
  ({ scene, categoryName, imageName }) => {
    if (!scene) return { success: false, message: '', error: 'シーンの説明を指定してください（例: 朝の駅、夕暮れの森、雨の街など）' }
    if (!categoryName || !imageName) return { success: false, message: '', error: 'categoryNameとimageNameの両方を指定してください' }

    const selectionResult = `${toText(categoryName)}/${toText(imageName)}`
    return {
      success: true,
      message: `シーン「${toText(scene)}」に適した背景画像「${selectionResult}」を選択しました。一時的に背景を切り替えます。`,
      data: { selectionResult: { categoryName, imageName, selectionResult } },
    }
  },
  (reason) => {
    const message = `内部エラーが発生しました: ${reason}`
    return { success: false, message, error: message }
  }
)

/** 利用者が登録した画像の一覧を説明に含めた宣言を作る */
export const createManageBackgroundDeclaration = (images: AvailableBackground[]): FunctionDeclaration => {
  const imageList = images.length > 0 ? images.map(({ categoryName, name }) => `"${categoryName}/${name}"`).join(', ') : '現在利用可能な背景画像はありません'

  return {
    name: 'manageBackground',
    description: `シーンの説明に基づいて、利用可能な背景画像から最も適切な背景を選択します。

利用可能な背景画像一覧（categoryName/imageName形式）:
${imageList}

上記のリストから、シーンに最も適した背景のcategoryNameとimageNameを選択してください。`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        scene: {
          type: Type.STRING,
          description: 'シーンの説明（例: 朝の駅、夕暮れの森、雨の街など）',
        },
        categoryName: {
          type: Type.STRING,
          description: '選択する背景画像のカテゴリー名',
        },
        imageName: {
          type: Type.STRING,
          description: '選択する背景画像の名前',
        },
      },
      required: ['scene', 'categoryName', 'imageName'],
    },
  }
}
