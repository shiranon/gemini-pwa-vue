/** チャット画面のクイック設定で切り替えられる項目 */
import type { ApiProvider, AppSettings } from '~/types/settings'

type BooleanSettingKey = { [K in keyof AppSettings]-?: AppSettings[K] extends boolean ? K : never }[keyof AppSettings]

export type QuickActionId =
  | 'thinking-mode'
  | 'thinking-process'
  | 'translation'
  | 'google-search'
  | 'autoRetry'
  | 'proofreading'
  | 'functionCalling'
  | 'summary'
  | 'dummyUserPrompt'
  | 'dummyModelPrompt'
  | 'avatarEnabled'
  | 'hideSystemPromptInChat'

interface QuickActionDefinition {
  id: QuickActionId
  label: string
  description: string
  settingKey: BooleanSettingKey
  /** 設定が false のときに「有効」と表示する */
  isInverted?: boolean
  /** 対応するAI。省略した場合はすべて */
  providers?: ApiProvider[]
  /** 同時に使えない項目。有効にすると、こちらを無効にする */
  conflictsWith?: QuickActionId
}

const EXCEPT_OLLAMA: ApiProvider[] = ['gemini', 'openai', 'claude']

const DEFINITIONS: QuickActionDefinition[] = [
  { id: 'thinking-mode', label: '思考モード', description: 'AIの思考モードを有効化', settingKey: 'enableThinking', providers: EXCEPT_OLLAMA },
  { id: 'thinking-process', label: '思考表示', description: 'AIの思考過程を表示', settingKey: 'includeThoughts', providers: EXCEPT_OLLAMA },
  { id: 'translation', label: '翻訳', description: '思考過程を翻訳', settingKey: 'enableThoughtTranslation', providers: EXCEPT_OLLAMA },
  { id: 'google-search', label: 'Google検索', description: 'Google検索', settingKey: 'geminiEnableGrounding', providers: ['gemini'], conflictsWith: 'functionCalling' },
  { id: 'autoRetry', label: '自動リトライ', description: 'エラー時に自動再試行', settingKey: 'enableAutoRetry' },
  { id: 'proofreading', label: '校正', description: 'テキストの校正機能', settingKey: 'enableProofreading', providers: EXCEPT_OLLAMA },
  { id: 'functionCalling', label: '関数呼出', description: '関数機能全体', settingKey: 'geminiEnableFunctionCalling', conflictsWith: 'google-search' },
  { id: 'summary', label: '要約', description: 'チャット履歴を要約', settingKey: 'enableSummary', providers: EXCEPT_OLLAMA },
  { id: 'dummyUserPrompt', label: 'ダミーユーザー', description: 'ダミーユーザープロンプトを有効', settingKey: 'enableDummyUserPrompt' },
  { id: 'dummyModelPrompt', label: 'ダミーモデル', description: 'ダミーモデルプロンプトを有効', settingKey: 'enableDummyModelPrompt' },
  { id: 'avatarEnabled', label: 'アバター', description: 'アバター表示を有効', settingKey: 'avatarEnabled' },
  { id: 'hideSystemPromptInChat', label: 'システムプロンプト', description: 'システムプロンプトを表示', settingKey: 'hideSystemPromptInChat', isInverted: true },
]

/** 使用中のAIで切り替えられる項目と、その現在の状態 */
export const getQuickActions = (settings: AppSettings) =>
  DEFINITIONS.filter(({ providers }) => !providers || providers.includes(settings.apiProvider)).map((definition) => ({
    ...definition,
    value: settings[definition.settingKey],
    enabled: settings[definition.settingKey] !== (definition.isInverted ?? false),
  }))

export type QuickAction = ReturnType<typeof getQuickActions>[number]
