/**
 * AIサービスごとの違いを吸収するための型定義
 */

import type { ChatMessage } from './chat'
import type { FunctionCall, FunctionCallResult, FunctionDeclaration } from './function-calling'
import type { AppSettings, OpenAiModelSettings } from './settings'

/** 送信時に有効な設定（全体の設定に、プロファイルと一時的な設定を重ねたもの） */
export type ChatRequestSettings = AppSettings & { openaiModelSettings?: OpenAiModelSettings }

export type ToolMode = ChatRequestSettings['functionCallingMode']

/** AIが呼び出せる関数の一式 */
export interface ChatTools {
  declarations: FunctionDeclaration[]
  mode: ToolMode
  /** 関数を順番に実行する。結果は呼び出しと同じ順序・同じ件数で返る */
  run: (calls: FunctionCall[]) => Promise<FunctionCallResult[]>
}

export interface ChatRequest {
  /** 送信するメッセージ。ダミープロンプトの追加と、古い添付ファイルの除去は済んでいる */
  messages: ChatMessage[]
  systemPrompt: string
  settings: ChatRequestSettings
  /** 関数呼び出しが無効、または使える関数がない場合は undefined */
  tools: ChatTools | undefined
  signal: AbortSignal
}

/** 返事の断片。すべて差分で、受け取る側が順番につなげる */
export interface ReplyChunk {
  text?: string
  thoughts?: string
  functionCalls?: FunctionCall[]
  functionResults?: FunctionCallResult[]
  /** 最大トークン数に達して、返事が途中で切れた */
  isTruncated?: boolean
}

/** 1回の送信分のやり取り */
export interface ChatConversation {
  /**
   * ここまでの内容を送り、返事を順に渡す。最後に、AIが求めた関数呼び出しを返す。
   * 通信エラーは包まずにそのまま投げること（中断とHTTPステータスの判定に使う）
   */
  ask: (toolMode: ToolMode) => AsyncGenerator<ReplyChunk, FunctionCall[]>
  /** 直前の ask が返した関数呼び出しの結果を、同じ順序で会話に加える */
  addToolResults: (results: FunctionCallResult[]) => void
}

export interface ChatProvider {
  /** エラーメッセージに表示する名前 */
  label: string
  /** 送信に必要な設定が足りないとき、その内容を返す */
  findMissingSetting: (settings: ChatRequestSettings) => { code: string; message: string } | undefined
  startConversation: (request: ChatRequest) => ChatConversation
}
