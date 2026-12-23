/**
 * OpenAI (Responses API) との通信
 */

import { OpenAI } from 'openai'
import type { Response, ResponseCreateParams, ResponseInputContent, ResponseInputItem, ResponseOutputItem } from 'openai/resources/responses/responses'
import { ReplyError } from '~/lib/chat/apiError'
import { decodeBase64Text } from '~/lib/chat/attachment'
import { parseToolArguments, toToolDefinitions, toToolPayload } from '~/lib/chat/toolSchema'
import type { AttachedFile, ChatMessage } from '~/types/chat'
import type { ChatProvider, ChatRequest, ChatRequestSettings, ReplyChunk, ToolMode } from '~/types/chat-provider'
import type { FunctionCall } from '~/types/function-calling'
import type { OpenAiModelSettings } from '~/types/settings'

const TOOL_CHOICES = { auto: 'auto', any: 'required', none: 'none' } as const
const TEXT_MIME_TYPE = /^(?:text\/.*|application\/(?:json|xml|javascript|x-yaml))$/

const toFileContent = ({ name, type, data }: AttachedFile): ResponseInputContent => {
  const mimeType = type.trim() || 'application/octet-stream'
  if (TEXT_MIME_TYPE.test(mimeType)) return { type: 'input_text', text: decodeBase64Text(data) }
  if (mimeType.startsWith('image/'))
    return {
      type: 'input_image',
      image_url: `data:${mimeType === 'image/jpg' ? 'image/jpeg' : mimeType};base64,${data}`,
      detail: 'auto',
    }
  return {
    type: 'input_file',
    filename: name,
    file_data: `data:${mimeType};base64,${data}`,
  }
}

const toInputItems = ({ role, content, attachments = [] }: ChatMessage): ResponseInputItem[] => {
  const hasText = content.trim() !== ''
  if (role === 'assistant') return hasText ? [{ role, content }] : []
  if (role !== 'user' || (!hasText && attachments.length === 0)) return []
  return [
    {
      role,
      content: [...(hasText ? [{ type: 'input_text' as const, text: content }] : []), ...attachments.map(toFileContent)],
    },
  ]
}

const buildGpt5Params = ({ reasoning, text }: OpenAiModelSettings = {}): Partial<ResponseCreateParams> => ({
  reasoning: { effort: reasoning?.effort ?? 'low' },
  text: { verbosity: text?.verbosity ?? 'low' },
})

const buildModelParams = ({ modelName, openaiModelSettings, temperature, topP }: ChatRequestSettings): Partial<ResponseCreateParams> => {
  if (modelName.startsWith('gpt-5')) return buildGpt5Params(openaiModelSettings)
  // 推論モデルは temperature と top_p を受け付けない
  if (/^o\d/.test(modelName)) return {}
  return {
    ...(temperature !== null && { temperature }),
    ...(topP !== null && { top_p: topP }),
  }
}

const buildParams = ({ settings, systemPrompt, tools }: ChatRequest, input: ResponseInputItem[], toolMode: ToolMode): ResponseCreateParams => ({
  model: settings.modelName,
  input,
  ...(systemPrompt && { instructions: systemPrompt }),
  ...(settings.maxTokens && { max_output_tokens: settings.maxTokens }),
  ...buildModelParams(settings),
  ...(tools && {
    tools: toToolDefinitions(tools.declarations).map((definition) => ({
      type: 'function' as const,
      strict: false,
      ...definition,
    })),
    tool_choice: TOOL_CHOICES[toolMode],
  }),
})

const isFunctionCall = (item: ResponseOutputItem) => item.type === 'function_call'
const isResendable = (item: ResponseOutputItem) => item.type === 'function_call' || item.type === 'reasoning' || item.type === 'message'

/** 返事として扱えない応答ならエラーを投げる */
const assertUsable = ({ status, error, incomplete_details: incomplete, output }: Response) => {
  if (status === 'failed') throw new OpenAI.APIError(undefined, error ?? undefined, undefined, undefined)
  const contents = output.flatMap((item) => (item.type === 'message' ? item.content : []))
  if (incomplete?.reason === 'content_filter' || contents.some(({ type }) => type === 'refusal')) {
    throw new ReplyError('CONTENT_BLOCKED', 'OpenAIが返事を拒否しました。内容を変えて送信してください', false)
  }
}

const createClient = ({ settings }: ChatRequest) =>
  new OpenAI({
    apiKey: settings.openaiApiKey,
    dangerouslyAllowBrowser: true,
    // 自動再送がオンのときは、回数と間隔をアプリの設定に任せる
    ...(settings.enableAutoRetry && { maxRetries: 0 }),
  })

export const openAiProvider: ChatProvider = {
  label: 'OpenAI',

  findMissingSetting: (settings) => (settings.openaiApiKey ? undefined : { code: 'NO_API_KEY', message: 'OpenAI APIキーを設定してください' }),

  startConversation: (request) => {
    const { settings, signal } = request
    const client = createClient(request)
    const input = request.messages.flatMap(toInputItems)
    let output: ResponseOutputItem[] = []

    const receiveStream = async function* (params: ResponseCreateParams): AsyncGenerator<ReplyChunk, Response> {
      const stream = await client.responses.create({ ...params, stream: true }, { signal })
      for await (const event of stream) {
        if (event.type === 'response.output_text.delta') yield { text: event.delta }
        if (event.type === 'response.completed' || event.type === 'response.incomplete' || event.type === 'response.failed') return event.response
      }
      signal.throwIfAborted()
      throw new ReplyError('INCOMPLETE_STREAM', 'OpenAIからの返事が途中で途切れました', true)
    }

    return {
      ask: async function* (toolMode): AsyncGenerator<ReplyChunk, FunctionCall[]> {
        const params = buildParams(request, input, toolMode)
        const response = settings.streamingOutput ? yield* receiveStream(params) : await client.responses.create({ ...params, stream: false }, { signal })
        assertUsable(response)
        const isTruncated = response.status === 'incomplete'
        yield {
          text: settings.streamingOutput ? '' : response.output_text,
          isTruncated,
        }

        output = response.output
        // 途中で切れた関数呼び出しは、引数が欠けているので実行しない
        return isTruncated
          ? []
          : output.filter(isFunctionCall).map(({ name, arguments: args }) => ({
              name,
              args: parseToolArguments(args),
            }))
      },

      // 推論モデルは、関数呼び出しの直前にある推論の項目も一緒に返さないとエラーになる
      addToolResults: (results) => {
        input.push(
          ...output.filter(isResendable),
          ...output.filter(isFunctionCall).map(({ call_id }, index) => ({
            type: 'function_call_output' as const,
            call_id,
            output: JSON.stringify(toToolPayload(results[index] ?? { result: null })),
          }))
        )
      },
    }
  },
}
