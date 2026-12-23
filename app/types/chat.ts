/**
 * チャット関連の型定義
 * メッセージ、チャット履歴、添付ファイルなどの型
 */

import type { FunctionCall, FunctionCallResult } from './function-calling'

// ============================================================================
// メッセージ関連型
// ============================================================================

export type MessageRole = 'user' | 'assistant' | 'system'

export interface AttachedFile {
  id: string
  name: string
  type: string
  size: number
  data: string
  createdAt: number
}

export interface BaseMessage {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  updatedAt?: number
}

export interface UserMessage extends BaseMessage {
  role: 'user'
  attachments?: AttachedFile[]
}

export interface AssistantMessage extends BaseMessage {
  role: 'assistant'
  thoughts?: string
  translatedThoughts?: string
  functionCalls?: FunctionCall[]
  functionResults?: FunctionCallResult[]
  citations?: Citation[]
  originalContent?: string
  isProofread?: boolean
  isSummary?: boolean
  error?: boolean
}

export interface SystemMessage extends BaseMessage {
  role: 'system'
}

export type Message = UserMessage | AssistantMessage | SystemMessage

// ============================================================================
// Function Calling関連型
// ============================================================================

// ============================================================================
// 検索・引用関連型
// ============================================================================

export interface Citation {
  id: string
  url: string
  title: string
  snippet: string
  confidence?: number
}

// ============================================================================
// チャット関連型
// ============================================================================

export interface PersistentMemory {
  lastUpdated?: number
  [key: string]: string | number | boolean | object | undefined
}

export interface ChatSession {
  id: string
  title: string
  systemPrompt: string
  messages: Message[]
  persistentMemory: PersistentMemory
  createdAt: number
  updatedAt: number
  isArchived?: boolean
  isFavorite?: boolean
}

// ============================================================================
// API関連型
// ============================================================================

export interface ApiError {
  code: string
  message: string
  details?: string | object
  retirable?: boolean
  attempt?: number
  maxRetries?: number
  nextRetryDelayMs?: number
  retrying?: boolean
}

export type StreamingState = 'idle' | 'connecting' | 'streaming' | 'completed' | 'error'

// ============================================================================
// コンポーネント関連型
// ============================================================================

export interface ChatMessage {
  role: MessageRole
  content: string
  timestamp: number
  error?: boolean
  thoughts?: string
  translatedThoughts?: string
  functionCalls?: FunctionCall[]
  functionResults?: FunctionCallResult[]
  attachments?: AttachedFile[]
}
