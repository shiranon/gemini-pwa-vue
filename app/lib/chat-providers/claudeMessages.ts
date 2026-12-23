/**
 * チャットの履歴を、Claude に送る形へ変換する
 */

import type { ContentBlockParam, MessageParam, TextBlockParam, ToolResultBlockParam } from '@anthropic-ai/sdk/resources/messages'
import { decodeBase64Text } from '~/lib/chat/attachment'
import { toToolPayload } from '~/lib/chat/toolSchema'
import { logger } from '~/lib/logger'
import type { AttachedFile, ChatMessage } from '~/types/chat'
import type { FunctionCallResult } from '~/types/function-calling'

const IMAGE_TYPES = { 'image/jpeg': 'image/jpeg', 'image/jpg': 'image/jpeg', 'image/png': 'image/png', 'image/gif': 'image/gif', 'image/webp': 'image/webp' } as const

const isSupportedImage = (type: string): type is keyof typeof IMAGE_TYPES => Object.hasOwn(IMAGE_TYPES, type)

const toTextBlock = (text: string): TextBlockParam => ({ type: 'text', text })

/** 空の文章を送ると400エラーになる */
const toTextBlocks = (text: string): TextBlockParam[] => (text.trim() ? [toTextBlock(text)] : [])

const describeTextFile = ({ name, data }: AttachedFile): string => {
  try {
    return `添付ファイル: ${name}\n\n内容:\n${decodeBase64Text(data)}`
  } catch (error) {
    logger.error('テキストファイルのデコードに失敗', { component: 'claudeMessages' }, error)
    return `添付ファイル: ${name} (デコードエラー)`
  }
}

const toAttachmentBlock = (file: AttachedFile): ContentBlockParam => {
  const { name, data } = file
  const type = file.type.trim() || 'application/octet-stream'
  if (isSupportedImage(type)) return { type: 'image', source: { type: 'base64', media_type: IMAGE_TYPES[type], data } }
  if (type === 'application/pdf') return { type: 'document', source: { type: 'base64', media_type: type, data } }
  if (type.startsWith('text/')) return toTextBlock(describeTextFile(file))
  return toTextBlock(type.startsWith('image/') ? `添付ファイル（画像）: ${name}` : `添付ファイル: ${name} (${type})`)
}

export const toToolResultBlock = (toolUseId: string, result: FunctionCallResult | undefined): ToolResultBlockParam => ({
  type: 'tool_result',
  tool_use_id: toolUseId,
  content: JSON.stringify(toToolPayload(result ?? { result: null })),
  ...(result?.error && { is_error: true }),
})

/** 過去の関数呼び出しと、その結果 */
const toToolParams = ({ functionCalls = [], functionResults = [] }: ChatMessage, messageIndex: number): MessageParam[] => {
  const calls = functionCalls.slice(0, functionResults.length).map((call, index) => ({ ...call, id: `toolu_${messageIndex}_${index}` }))
  if (calls.length === 0) return []
  return [
    { role: 'assistant', content: calls.map(({ id, name, args }) => ({ type: 'tool_use', id, name, input: args })) },
    { role: 'user', content: calls.map(({ id }, index) => toToolResultBlock(id, functionResults[index])) },
  ]
}

const toBlocks = ({ content, attachments = [] }: ChatMessage): ContentBlockParam[] => [...toTextBlocks(content), ...attachments.map(toAttachmentBlock)]

const toPrefill = (content: string): MessageParam => ({ role: 'user', content: `次の文章は、あなたの返事の書き出しです。これに続く文章だけを書いてください。\n\n${content}` })

export interface MessageOptions {
  /** 関数の定義を送るか。送らないときは、過去の関数呼び出しも送らない */
  hasTools: boolean
  /** 会話の最後に返事の書き出しを置けるか。置けないときは、指示として伝える */
  acceptsPrefill: boolean
}

export const toMessageParams = (messages: ChatMessage[], { hasTools, acceptsPrefill }: MessageOptions): MessageParam[] => {
  const params = messages.flatMap((message, index): MessageParam[] => {
    const { role } = message
    if (role === 'system') return []
    if (role === 'assistant' && index === messages.length - 1 && !acceptsPrefill) return [toPrefill(message.content)]
    const content = toBlocks(message)
    return [...(hasTools && role === 'assistant' ? toToolParams(message, index) : []), ...(content.length > 0 ? [{ role, content }] : [])]
  })
  // 要約の後などで返事から始まる会話は、そのままでは受け付けられない
  return params[0]?.role === 'assistant' ? [{ role: 'user', content: 'これまでの会話の続きです。' }, ...params] : params
}
