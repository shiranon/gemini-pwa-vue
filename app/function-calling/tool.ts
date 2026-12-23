import type { FunctionCallArgs, FunctionExecutionContext } from '~/types/function-calling'
import { logger } from '~/lib/logger'

type ToolBody<Result> = (args: FunctionCallArgs, context: FunctionExecutionContext) => Result
type ToFailure<Result> = (message: string, args: FunctionCallArgs) => Result

export interface ToolError {
  error: string
}

/** 関数の本体を包み、想定外の失敗もAIに返せる結果に変える */
export const defineTool =
  <Result>(name: string, run: ToolBody<Result>, toFailure: ToFailure<Result>) =>
  async (args: FunctionCallArgs, context: FunctionExecutionContext): Promise<Result> => {
    try {
      return run(args, context)
    } catch (error) {
      logger.info('[Function Calling] 関数でエラーが発生しました', { component: name }, error)
      return toFailure(error instanceof Error ? error.message : String(error), args)
    }
  }

/** AIは宣言と違う型の値を渡すことがあるため、名前やキーは文字列にそろえてから使う */
export const toText = (value: unknown): string => String(value)

/** 0や空文字も「指定なし」とみなして、代わりの値を使う */
export const withDefault = (value: unknown, fallback: unknown): unknown => {
  if (!value) return fallback
  return value
}

export const unknownAction = (action: unknown): string => `無効なアクションです: ${toText(action)}`

const numberChanges = new Map<unknown, (current: number, amount: number) => number>([
  ['set', (_current, amount) => amount],
  ['increase', (current, amount) => current + amount],
  ['decrease', (current, amount) => current - amount],
])

/** 数値を書き換えるアクション (set / increase / decrease) の計算方法を返す */
export const findNumberChange = (action: unknown) => numberChanges.get(action)
