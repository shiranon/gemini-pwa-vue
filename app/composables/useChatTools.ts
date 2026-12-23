import { useFunctionCalling } from '~/composables/useFunctionCalling'
import { generateMessageId } from '~/lib/ids'
import { logger } from '~/lib/logger'
import type { ChatSession } from '~/types/chat'
import type { ChatRequestSettings, ChatTools } from '~/types/chat-provider'
import type { FunctionCall, FunctionCallResult } from '~/types/function-calling'

/** AIに使わせる関数を用意する */
export const useChatTools = () => {
  const { getEnabledFunctionDeclarations, executeFunction } = useFunctionCalling()

  const selectDeclarations = ({ functionCallingMode, enabledFunctionTools }: ChatRequestSettings) => {
    const declarations = getEnabledFunctionDeclarations()
    // 必ず関数を呼ばせるモードでは、選んだ関数だけを候補にする
    if (functionCallingMode !== 'any' || enabledFunctionTools.length === 0) return declarations
    return declarations.filter(({ name }) => name !== undefined && enabledFunctionTools.includes(name))
  }

  const runCall = async (call: FunctionCall, session: ChatSession): Promise<FunctionCallResult> => {
    try {
      const result = await executeFunction(call, { messageId: generateMessageId(), timestamp: Date.now(), persistentMemory: session.persistentMemory })
      // 途中で別のチャットへ切り替わっても、呼び出し元のチャットに記録する
      if (result.context?.persistentMemory) Object.assign(session, { persistentMemory: result.context.persistentMemory })
      return result
    } catch (error) {
      logger.error('関数の実行に失敗しました', { component: 'useChatTools', functionName: call.name }, error)
      return { name: call.name, args: call.args, result: null, error: error instanceof Error ? error.message : String(error) }
    }
  }

  const createChatTools = (settings: ChatRequestSettings, session: ChatSession): ChatTools | undefined => {
    if (!settings.geminiEnableFunctionCalling) return undefined
    const declarations = selectDeclarations(settings)
    if (declarations.length === 0) return undefined

    return {
      declarations,
      mode: settings.functionCallingMode,
      run: async (calls) => {
        const results: FunctionCallResult[] = []
        // 前の関数が書き換えた記憶を次の関数が使うため、順番に実行する
        for (const call of calls) results.push(await runCall(call, session))
        return results
      },
    }
  }

  return { createChatTools }
}
