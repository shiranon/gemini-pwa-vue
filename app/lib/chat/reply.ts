/**
 * AIの返事を受け取り、1つのメッセージにまとめる
 */

import { ReplyError } from '~/lib/chat/apiError'
import type { ChatConversation, ChatTools, ReplyChunk } from '~/types/chat-provider'
import type { FunctionCall, FunctionCallResult } from '~/types/function-calling'

export interface Reply {
  text: string
  thoughts: string
  functionCalls: FunctionCall[]
  functionResults: FunctionCallResult[]
  isTruncated: boolean
}

/** 質問を送り、AIが関数を呼んだら実行結果を渡して、続きの返事を受け取る */
export const converse = async function* (conversation: ChatConversation, tools: ChatTools | undefined): AsyncGenerator<ReplyChunk> {
  const functionCalls = yield* conversation.ask(tools?.mode ?? 'none')
  if (!tools || functionCalls.length === 0) return

  const functionResults = await tools.run(functionCalls)
  yield { functionCalls, functionResults }
  conversation.addToolResults(functionResults)
  yield* conversation.ask('none')
}

const append = (reply: Reply, chunk: ReplyChunk): Reply => ({
  text: reply.text + (chunk.text ?? ''),
  thoughts: reply.thoughts + (chunk.thoughts ?? ''),
  functionCalls: [...reply.functionCalls, ...(chunk.functionCalls ?? [])],
  functionResults: [...reply.functionResults, ...(chunk.functionResults ?? [])],
  isTruncated: reply.isTruncated || chunk.isTruncated === true,
})

/** 返事が届くたびに onProgress を呼び、最後に全体を返す */
export const collectReply = async (chunks: AsyncIterable<ReplyChunk>, onProgress: (reply: Reply) => void, signal: AbortSignal): Promise<Reply> => {
  let reply: Reply = { text: '', thoughts: '', functionCalls: [], functionResults: [], isTruncated: false }
  for await (const chunk of chunks) {
    signal.throwIfAborted()
    reply = append(reply, chunk)
    onProgress(reply)
  }
  // 中断を例外ではなく正常な終了として扱うSDKがある
  signal.throwIfAborted()

  if (!reply.text.trim() && reply.functionCalls.length === 0) {
    throw new ReplyError('EMPTY_REPLY', reply.isTruncated ? '最大トークン数に達したため、返事が作られませんでした。最大トークン数を増やしてください' : 'AIから空の返事が届きました', !reply.isTruncated)
  }
  return reply
}
