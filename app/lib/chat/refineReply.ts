/**
 * 届いた返事への追加処理。失敗しても返事そのものは残す
 */

import { abortable } from '~/lib/chat/abortable'
import type { Reply } from '~/lib/chat/reply'
import { logger } from '~/lib/logger'
import { proofreadText } from '~/lib/proofreader'
import { translateThoughts } from '~/lib/translator'
import type { ChatRequestSettings } from '~/types/chat-provider'
import { DEFAULT_SETTINGS } from '~/types/settings'

const LOG_CONTEXT = { component: 'refineReply' }

/** 失敗したら記録して undefined を返す。ユーザーによる中断だけは投げる */
const attempt = async (name: string, work: Promise<string>, signal: AbortSignal): Promise<string | undefined> => {
  try {
    return await abortable(work, signal)
  } catch (error) {
    signal.throwIfAborted()
    logger.warn(`${name}に失敗しました`, LOG_CONTEXT, error)
    return undefined
  }
}

/** 思考プロセスを日本語に翻訳する */
export const translateReplyThoughts = async (reply: Reply, settings: ChatRequestSettings, signal: AbortSignal): Promise<string | undefined> => {
  if (!settings.enableThoughtTranslation || !settings.includeThoughts || !reply.thoughts) return undefined
  const provider = settings.thoughtTranslationProvider === 'deepl' ? 'deepl' : 'gemini'
  return await attempt('思考プロセスの翻訳', translateThoughts({ provider, text: reply.thoughts, settings }), signal)
}

/** 本文を校正する。校正はどのAIで返事を作った場合も Gemini が行う */
export const proofreadReply = async (reply: Reply, settings: ChatRequestSettings, signal: AbortSignal): Promise<string | undefined> => {
  if (!settings.enableProofreading || !reply.text) return undefined
  const proofread = proofreadText(reply.text, {
    apiKey: settings.apiKey,
    model: settings.proofreadingModelName || DEFAULT_SETTINGS.proofreadingModelName,
    systemInstruction: settings.proofreadingSystemInstruction || undefined,
  })
  const text = await attempt('校正', proofread, signal)
  return text && text !== reply.text ? text : undefined
}
