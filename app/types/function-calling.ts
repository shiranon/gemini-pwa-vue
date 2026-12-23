/**
 * Function Calling 関連の型定義
 */

// @google/genai の型定義を再エクスポート
import type { FunctionDeclaration as GoogleFunctionDeclaration } from '@google/genai'

/**
 * Google Gemini API の FunctionDeclaration を使用
 */
export type FunctionDeclaration = GoogleFunctionDeclaration

/**
 * 関数呼び出しの引数
 */
export interface FunctionCallArgs {
  [key: string]: unknown
}

/**
 * 関数呼び出しリクエスト
 */
export interface FunctionCall {
  name: string
  args: FunctionCallArgs
}

/**
 * 関数実行結果
 */
export interface FunctionCallResult {
  name: string
  args: FunctionCallArgs
  result: unknown
  error?: string
  executionTime?: number
  context?: FunctionExecutionContext
}

/**
 * 関数実行コンテキスト
 */
export interface FunctionExecutionContext {
  messageId?: string
  timestamp: number
  userId?: string
  persistentMemory?: Record<string, unknown>
}

/**
 * Function Calling用のツールメタデータ
 */
export interface FunctionToolMeta {
  displayName: string
  id?: string
  description?: string
  category?: string
  tags?: string[]
  defaultEnabled?: boolean
  argsHint?: string
  contextHint?: string
}

/**
 * Function Callingレジストリ用のツール定義
 */
export interface FunctionToolDefinition {
  declaration: FunctionDeclaration
  handler: FunctionHandler
  meta?: FunctionToolMeta
}

/**
 * 関数実行ハンドラーの型
 */
export type FunctionHandler = (args: FunctionCallArgs, context: FunctionExecutionContext) => Promise<unknown>

/**
 * 関数レジストリのエントリ
 */
export interface FunctionRegistryEntry extends FunctionToolDefinition {
  enabled: boolean
}
