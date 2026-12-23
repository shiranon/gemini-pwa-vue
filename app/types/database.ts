/**
 * データベース関連の型定義
 * IndexedDB + DexieJSで使用するスキーマとデータ型
 */

// ============================================================================
// データベーステーブル型
// ============================================================================

/** チャットテーブルのレコード */
export interface ChatRecord {
  /** チャットID（プライマリキー） */
  id: string
  /** チャットタイトル */
  title: string
  /** システムプロンプト */
  systemPrompt: string
  /** 永続的メモリ（JSON文字列） */
  persistentMemory: string
  /** チャット個別アバター設定（JSON文字列） */
  avatarSettings?: string
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
  /** アーカイブフラグ */
  isArchived: boolean
  /** お気に入りフラグ */
  isFavorite: boolean
  /** メッセージ数（計算用） */
  messageCount: number
}

/** メッセージテーブルのレコード */
export interface MessageRecord {
  /** メッセージID（プライマリキー） */
  id: string
  /** 所属するチャットID */
  chatId: string
  /** メッセージのロール */
  role: 'user' | 'assistant' | 'system'
  /** メッセージ内容 */
  content: string
  /** 思考プロセス（JSON文字列） */
  thoughts?: string
  /** 思考プロセスの翻訳版 */
  translatedThoughts?: string
  /** Function Callingの結果（JSON文字列） */
  functionCalls?: string
  /** Function Callingの実行結果（JSON文字列） */
  functionResults?: string
  /** 検索結果の引用（JSON文字列） */
  citations?: string
  /** 校正前の元の内容 */
  originalContent?: string
  /** 校正フラグ */
  isProofread: boolean
  /** 要約フラグ */
  isSummary: boolean
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt?: number
  /** メッセージの順序 */
  order: number
}

/** 添付ファイルテーブルのレコード */
export interface AttachedFileRecord {
  /** ファイルID（プライマリキー） */
  id: string
  /** 所属するメッセージID */
  messageId: string
  /** 所属するチャットID（効率的なクエリのため） */
  chatId: string
  /** ファイル名 */
  name: string
  /** ファイルタイプ */
  type: string
  /** ファイルサイズ（バイト） */
  size: number
  /** Base64エンコードされたデータ */
  data: string
  /** 作成日時 */
  createdAt: number
}

/** 設定テーブルのレコード */
export interface SettingsRecord {
  /** 設定ID（常に'app-settings'） */
  id: 'app-settings'
  /** 設定データ（JSON文字列） */
  data: string
  /** 更新日時 */
  updatedAt: number
  /** バージョン（マイグレーション用） */
  version: number
}

/** 設定プロファイルレコード型 */
export interface SettingsProfileRecord {
  /** プロファイルID */
  id: string
  /** プロファイル名 */
  name: string
  /** 説明 */
  description?: string
  /** 設定データ（JSON文字列） */
  data: string
  /** デフォルトプロファイルフラグ */
  isDefault: boolean
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

/** アプリメタデータテーブルのレコード */
export interface AppMetaRecord {
  /** メタデータキー（プライマリキー） */
  key: string
  /** メタデータ値（JSON文字列） */
  value: string
  /** 更新日時 */
  updatedAt: number
}

/** キャラクターテーブルのレコード */
export interface CharacterRecord {
  /** キャラクターID（プライマリキー） */
  id: string
  /** キャラクター名 */
  name: string
  /** キャラクター説明 */
  description?: string
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

/** キャラクター衣装テーブルのレコード */
export interface CharacterOutfitRecord {
  /** 衣装ID（プライマリキー） */
  id: string
  /** 所属するキャラクターID（外部キー） */
  characterId: string
  /** 衣装名 */
  name: string
  /** 衣装説明 */
  description?: string
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

/** キャラクター画像テーブルのレコード */
export interface CharacterImageRecord {
  /** 画像ID（プライマリキー） */
  id: string
  /** 所属するキャラクターID（外部キー） */
  characterId: string
  /** 所属する衣装ID（外部キー） */
  outfitId: string
  /** 表情・シーン名 */
  expression: string
  /** MIMEタイプ */
  mimeType: string
  /** Base64エンコードされた画像データ */
  base64Data: string
  /** ファイルサイズ（バイト） */
  size: number
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

/** 背景カテゴリーテーブルのレコード */
export interface BackgroundCategoryRecord {
  /** カテゴリーID（プライマリキー） */
  id: string
  /** カテゴリー名 */
  name: string
  /** カテゴリー説明 */
  description?: string
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

/** 背景画像テーブルのレコード */
export interface BackgroundImageRecord {
  /** 画像ID（プライマリキー） */
  id: string
  /** 所属するカテゴリーID（外部キー） */
  categoryId: string
  /** 画像名 */
  name: string
  /** MIMEタイプ */
  mimeType: string
  /** Base64エンコードされた画像データ */
  base64Data: string
  /** ファイルサイズ（バイト） */
  size: number
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

/** 通知音テーブルのレコード */
export interface NotificationSoundRecord {
  /** 音声ID（プライマリキー） */
  id: string
  /** 音声名 */
  name: string
  /** MIMEタイプ */
  mimeType: string
  /** Base64エンコードされた音声データ */
  base64Data: string
  /** ファイルサイズ（バイト） */
  size: number
  /** デフォルト音声フラグ */
  isDefault: boolean
  /** 作成日時 */
  createdAt: number
  /** 更新日時 */
  updatedAt: number
}

// ============================================================================
// 操作の結果
// ============================================================================

/** 保存しているチャットの件数 */
export interface DatabaseStats {
  totalChats: number
  totalMessages: number
}

/** データベース操作の結果 */
export interface DatabaseOperationResult<T = object> {
  /** 成功したか */
  success: boolean
  /** 結果データ */
  data?: T
  /** エラー情報 */
  error?: string
}
