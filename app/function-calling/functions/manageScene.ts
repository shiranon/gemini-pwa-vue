/**
 * 物語のシーン（場所、時間、雰囲気など）を管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { isMemory, openMemory, type Memory } from '~/function-calling/memory'
import { defineTool, toText, unknownAction, withDefault } from '~/function-calling/tool'

interface SceneResult {
  success: boolean
  currentScene: Memory
  message: string
  error?: string
}

const createInitialScene = (): Memory => ({ sceneId: 'initial', location: '不明な場所' })

const openSceneStack = (memory: Memory): unknown[] => {
  if (Array.isArray(memory.sceneStack) && memory.sceneStack.length > 0) return memory.sceneStack
  memory.sceneStack = [createInitialScene()]
  return openSceneStack(memory)
}

const getCurrentScene = (sceneStack: unknown[]): Memory => {
  const scene = sceneStack.at(-1)
  if (!isMemory(scene)) throw new Error('保存済みのシーンを読み取れません。')
  return scene
}

const getLocation = (scene: unknown, fallback: string): string => toText(withDefault(isMemory(scene) && scene.location, fallback))

const fail = (currentScene: Memory, error: string) => ({ success: false, currentScene, message: '', error })

export const manageScene = defineTool<SceneResult>(
  'manageScene',
  ({ action, ...details }, context) => {
    if (!action) return fail(createInitialScene(), "引数 'action' は必須です。")

    const sceneStack = openSceneStack(openMemory(context))
    const scene = getCurrentScene(sceneStack)
    // 後の呼び出しでシーンが変わっても返した結果は変わらないよう、写しを返す
    const succeed = (message: string) => ({ success: true, currentScene: { ...getCurrentScene(sceneStack) }, message })

    switch (action) {
      case 'get':
        return succeed('現在のシーン情報を取得しました。')

      case 'set':
        Object.assign(scene, Object.fromEntries(Object.entries(details).filter(([, value]) => value !== undefined)))
        return succeed(`シーン情報を更新しました。現在の場所: ${getLocation(scene, '未設定')}`)

      case 'push': {
        const newScene = { ...scene, ...details }
        sceneStack.push(newScene)
        return succeed(`新しいシーン「${getLocation(newScene, '新しい場所')}」に移行しました。`)
      }

      case 'pop':
        if (sceneStack.length <= 1) return fail({ ...scene }, 'これ以上前のシーンに戻ることはできません。')
        sceneStack.pop()
        return succeed(`シーン「${getLocation(scene, '前の場所')}」から「${getLocation(sceneStack.at(-1), '現在の場所')}」に戻りました。`)

      default:
        return fail({ ...scene }, unknownAction(action))
    }
  },
  (message) => fail(createInitialScene(), `内部エラーが発生しました: ${message}`)
)

export const manageSceneDeclaration: FunctionDeclaration = {
  name: 'manageScene',
  description: '物語のシーン（場所、時間、雰囲気など）を管理します。シーンの設定、取得、新しいシーンへの移行、前のシーンへの戻りが可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: '実行するアクション。get（取得）、set（設定）、push（新しいシーンに移行）、pop（前のシーンに戻る）のいずれか',
        enum: ['get', 'set', 'push', 'pop'],
      },
      sceneId: {
        type: Type.STRING,
        description: 'シーンを識別するための一意のID',
      },
      location: {
        type: Type.STRING,
        description: '場所名',
      },
      timeOfDay: {
        type: Type.STRING,
        description: '時間帯',
        enum: ['morning', 'noon', 'evening', 'night'],
      },
      mood: {
        type: Type.STRING,
        description: '雰囲気',
        enum: ['sweet', 'calm', 'tense', 'dark', 'mysterious', 'romantic', 'action', 'dramatic'],
      },
      pov: {
        type: Type.STRING,
        description: '視点',
        enum: ['first', 'third'],
      },
      notes: {
        type: Type.STRING,
        description: 'その他のメモや詳細情報',
      },
    },
    required: ['action'],
  },
}
