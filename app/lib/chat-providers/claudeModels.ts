/**
 * Claude のモデル一覧と、世代ごとの違い
 */

import Anthropic from '@anthropic-ai/sdk'
import { logger } from '~/lib/logger'

/** 一覧を取得できないときに表示するモデル */
const FALLBACK_MODELS = [
  'claude-fable-5-2',
  'claude-opus-5-6',
  'claude-sonnet-5-6',
  'claude-haiku-5-5',
  'claude-fable-5-1',
  'claude-fable-5',
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-opus-4-8',
  'claude-opus-4-7',
  'claude-opus-4-6',
  'claude-sonnet-5-5',
  'claude-sonnet-5',
  'claude-sonnet-4-6',
  'claude-haiku-4-5-20251001',
]

/** 利用できるモデルの一覧を取得する。取得できなければ固定の一覧を返す */
export const listClaudeModels = async (apiKey: string): Promise<string[]> => {
  if (!apiKey) return FALLBACK_MODELS
  try {
    const { data } = await new Anthropic({ apiKey, dangerouslyAllowBrowser: true }).models.list({ limit: 100 })
    const models = data.map(({ id }) => id).filter((id) => id.startsWith('claude-'))
    return models.length > 0 ? models : FALLBACK_MODELS
  } catch (error) {
    logger.warn('Claudeモデル一覧の取得に失敗したため、固定の一覧を使います', { component: 'claudeModels' }, error)
    return FALLBACK_MODELS
  }
}

export interface ClaudeModelTraits {
  /** 思考の予算と temperature / top_k を指定できる。できないモデルに送ると400エラーになる */
  acceptsTuning: boolean
  /** 会話の最後に置いた返事の書き出しから、続きを書ける */
  acceptsPrefill: boolean
  /** 関数の呼び出しを強制できる */
  acceptsForcedTools: boolean
}

/**
 * 古い世代だけを見分け、それ以外は新しいモデルとして扱う。
 * 新しいモデルほど指定できる項目が少ないので、未知のモデルでも400エラーになりにくい
 */
export const getClaudeModelTraits = (model: string): ClaudeModelTraits => {
  const minorVersion = Number(/^claude-[a-z]+-4-(\d)(?!\d)/.exec(model)?.[1] ?? Infinity)
  return { acceptsTuning: minorVersion <= 6, acceptsPrefill: minorVersion <= 5, acceptsForcedTools: minorVersion <= 9 }
}
