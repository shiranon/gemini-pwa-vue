/**
 * キャラクターの所持品を管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { openMemory, openSection } from '~/function-calling/memory'
import { defineTool, toText, unknownAction, withDefault } from '~/function-calling/tool'

export const manageInventory = defineTool(
  'manageInventory',
  (args, context) => {
    const { characterName, action, itemName } = args
    if (![characterName, action, itemName].every(Boolean)) return { error: "引数 'characterName', 'action', 'itemName' は必須です。" }

    const requested = withDefault(args.quantity, 1)
    const quantity = typeof requested === 'number' ? requested : 0
    if ((action === 'add' || action === 'remove') && quantity <= 0) return { error: `アクション '${action}' には1以上の数値型の 'quantity' が必要です。` }

    const character = toText(characterName)
    const inventory = openSection(openSection(openMemory(context), 'inventories'), character)
    const item = toText(itemName)
    const currentQuantity = withDefault(inventory[item], 0)

    switch (action) {
      case 'add': {
        const newQuantity = Number(currentQuantity) + quantity
        inventory[item] = newQuantity
        const message = `${character}は「${item}」を${quantity}個手に入れた。(所持数: ${newQuantity})`
        return { characterName, action, itemName, quantity, currentQuantity, newQuantity, message }
      }

      case 'remove': {
        const removedQuantity = Math.min(Number(currentQuantity), quantity)
        if (removedQuantity === 0) {
          return { characterName, action, itemName, quantity, currentQuantity, removedQuantity, message: `${character}は「${item}」を持っていないため使えなかった。` }
        }
        const newQuantity = Number(currentQuantity) - removedQuantity
        inventory[item] = newQuantity
        const message =
          removedQuantity < quantity
            ? `${character}は「${item}」を${removedQuantity}個しか持っていなかったため、全て使った。(残り: 0)`
            : `${character}は「${item}」を${removedQuantity}個使った。(残り: ${newQuantity})`
        return { characterName, action, itemName, quantity, currentQuantity, newQuantity, removedQuantity, message }
      }

      case 'check':
        return { characterName, action, itemName, currentQuantity, message: `${character}は「${item}」を${toText(currentQuantity)}個持っています。` }

      default:
        return { error: unknownAction(action) }
    }
  },
  (message) => ({ error: `インベントリ操作中にエラーが発生しました: ${message}` })
)

export const manageInventoryDeclaration: FunctionDeclaration = {
  name: 'manageInventory',
  description: 'キャラクターの所持品を管理します。追加、削除、確認の操作が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      characterName: {
        type: Type.STRING,
        description: '操作対象のキャラクター名',
      },
      action: {
        type: Type.STRING,
        description: '実行するアクション。「add」で追加、「remove」で削除、「check」で確認',
        enum: ['add', 'remove', 'check'],
      },
      itemName: {
        type: Type.STRING,
        description: '操作対象のアイテム名',
      },
      quantity: {
        type: Type.NUMBER,
        description: 'add、removeアクションで使用する個数（デフォルト: 1）',
      },
    },
    required: ['characterName', 'action', 'itemName'],
  },
}
