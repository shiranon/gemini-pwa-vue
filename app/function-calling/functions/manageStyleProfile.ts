/**
 * キャラクターの口調や一人称などのスタイルプロファイルを管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionCallArgs, FunctionDeclaration } from '~/types/function-calling'
import { findSection, isMemory, openMemory, openSection, type Memory } from '~/function-calling/memory'
import { defineTool, toText, unknownAction } from '~/function-calling/tool'

interface StyleProfileResult {
  success?: boolean
  message?: string
  profile?: unknown
  availablePresets?: unknown
  error?: string
}

const STYLE_PRESETS = {
  polite: { firstPerson: '私', politeness: 0.8, sentenceEnder: 'です,ます', dialect: 'standard', description: '丁寧語' },
  casual: { firstPerson: '俺', politeness: 0.3, sentenceEnder: 'だ,だよ', dialect: 'standard', description: 'カジュアル' },
  tsundere: { firstPerson: 'アタシ', politeness: 0.6, sentenceEnder: 'なんだからね！', dialect: 'standard', description: 'ツンデレ' },
  merchant: { firstPerson: 'あっし', politeness: 0.7, sentenceEnder: 'でさぁ,まっせ', dialect: 'merchantSpeak', description: '商人' },
  nobleMale: { firstPerson: '私', politeness: 0.9, sentenceEnder: 'である,かね', dialect: 'noble', description: '貴族男性' },
  nobleFemale: { firstPerson: 'わたくし', politeness: 0.9, sentenceEnder: 'ですわ,ますのよ', dialect: 'noble', description: '貴族女性（お嬢様）' },
  samurai: { firstPerson: '拙者', politeness: 0.7, sentenceEnder: 'である,ござる', dialect: 'samurai', description: '武士' },
  ninja: { firstPerson: 'アテ', politeness: 0.7, sentenceEnder: 'である,ござる', dialect: 'samurai', description: '忍者' },
  kansai: { firstPerson: 'ウチ', politeness: 0.4, sentenceEnder: 'やで,やんか', dialect: 'kansai', description: '関西弁' },
  neutralNarration: { firstPerson: null, politeness: 0.5, sentenceEnder: 'だ,である', dialect: 'standard', description: '地の文（三人称中立）' },
}

const createProfile = (current: Memory | undefined, { profileName, overrides }: FunctionCallArgs): Memory | undefined => {
  const base = profileName ? findSection(STYLE_PRESETS, toText(profileName)) : (current ?? {})
  return base && { ...base, ...(isMemory(overrides) ? overrides : {}) }
}

export const manageStyleProfile = defineTool<StyleProfileResult>(
  'manageStyleProfile',
  (args, context) => {
    const { action, characterName } = args
    if (!action) return { error: "引数 'action' は必須です。" }
    if ((action === 'set' || action === 'get') && !characterName) return { error: `アクション '${action}' には 'characterName' が必須です。` }

    const profiles = openSection(openMemory(context), 'styleProfiles')
    const character = toText(characterName)

    switch (action) {
      case 'set': {
        const profile = createProfile(findSection(profiles, character), args)
        if (!profile) return { error: `指定されたプリセット名 '${toText(args.profileName)}' は存在しません。` }
        profiles[character] = profile
        return { success: true, message: `${character}の口調プロファイルを更新しました。`, profile }
      }

      case 'get': {
        const profile = profiles[character]
        return profile ? { success: true, profile } : { success: false, message: `${character}の口調プロファイルは設定されていません。` }
      }

      case 'list':
        return { success: true, availablePresets: STYLE_PRESETS }

      default:
        return { error: unknownAction(action) }
    }
  },
  (message) => ({ error: `スタイルプロファイルの管理中にエラーが発生しました: ${message}` })
)

export const manageStyleProfileDeclaration: FunctionDeclaration = {
  name: 'manageStyleProfile',
  description: 'キャラクターの口調や一人称などのスタイルプロファイルを管理します。定義済みプリセットの適用、カスタム設定の上書き、プロファイルの取得、利用可能なプリセット一覧の表示が可能です。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: '実行するアクション（"set": プロファイル設定, "get": プロファイル取得, "list": プリセット一覧表示）',
        enum: ['set', 'get', 'list'],
      },
      characterName: {
        type: Type.STRING,
        description: '操作対象のキャラクター名（set/getアクションで必須）',
      },
      profileName: {
        type: Type.STRING,
        description: '適用する定義済みプリセット名（setアクションで使用。polite, casual, tsundere, merchant, nobleMale, nobleFemale, samurai, ninja, kansai, neutralNarration から選択）',
        enum: ['polite', 'casual', 'tsundere', 'merchant', 'nobleMale', 'nobleFemale', 'samurai', 'ninja', 'kansai', 'neutralNarration'],
      },
      overrides: {
        type: Type.OBJECT,
        description: 'プリセットの一部を上書きする設定（setアクションで使用。firstPerson, politeness, sentenceEnder, dialect, description を指定可能）',
        properties: {
          firstPerson: {
            type: Type.STRING,
            description: '一人称（例: "私", "俺", "アタシ"）',
          },
          politeness: {
            type: Type.NUMBER,
            description: '丁寧度（0.0-1.0の数値）',
            minimum: 0,
            maximum: 1,
          },
          sentenceEnder: {
            type: Type.STRING,
            description: '文末表現（例: "です,ます", "だ,だよ"）',
          },
          dialect: {
            type: Type.STRING,
            description: '方言・話し方（standard, merchantSpeak, noble, samurai, kansai など）',
          },
          description: {
            type: Type.STRING,
            description: 'プロファイルの説明',
          },
        },
      },
    },
    required: ['action'],
  },
}
