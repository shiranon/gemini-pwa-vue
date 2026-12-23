/**
 * Function Calling 管理システム
 */

import { reactive, readonly } from 'vue'
import { createManageBackgroundDefinition, functionToolDefinitions } from '~/function-calling/registry'
import { dbGetAllBackgroundCategories, dbGetAllBackgroundImages } from '~/lib/database'
import { logger } from '~/lib/logger'
import type { FunctionCall, FunctionCallResult, FunctionDeclaration, FunctionExecutionContext, FunctionRegistryEntry, FunctionToolDefinition } from '~/types/function-calling'

const functionRegistry = reactive(new Map<string, FunctionRegistryEntry>())

const register = (definition: FunctionToolDefinition) => {
  const { name } = definition.declaration
  if (!name) return
  const enabled = functionRegistry.get(name)?.enabled ?? definition.meta?.defaultEnabled ?? true
  functionRegistry.set(name, { ...definition, enabled })
}

const loadAvailableBackgrounds = async () => {
  try {
    const images = await dbGetAllBackgroundImages()
    const categories = await dbGetAllBackgroundCategories()
    if (!images.success || !images.data || !categories.success || !categories.data) return []

    const categoryNames = new Map(categories.data.map(({ id, name }) => [id, name]))
    return images.data.map(({ name, categoryId }) => ({ name, categoryName: categoryNames.get(categoryId) ?? '不明' }))
  } catch (error) {
    logger.error('[Function Calling] 背景画像リストの取得に失敗しました', { component: 'useFunctionCalling' }, error)
    return []
  }
}

/** 背景画像の一覧をAIへの宣言に反映する。画像やカテゴリーを追加・削除したときに呼ぶ */
const refreshManageBackgroundDeclaration = async () => {
  register(createManageBackgroundDefinition(await loadAvailableBackgrounds()))
}

/** 指定された関数だけを有効にする */
const setFunctionEnablement = (enabledFunctionNames: readonly string[]) => {
  const unknownNames = enabledFunctionNames.filter((name) => !functionRegistry.has(name))
  if (unknownNames.length > 0) logger.warn(`[Function Calling] 有効化対象の関数が見つかりません: ${unknownNames.join(', ')}`, { component: 'useFunctionCalling' })

  functionRegistry.forEach((entry, name) => {
    entry.enabled = enabledFunctionNames.includes(name)
  })
}

const getEnabledFunctionDeclarations = (): FunctionDeclaration[] =>
  Array.from(functionRegistry.values())
    .filter(({ enabled }) => enabled)
    .map(({ declaration }) => declaration)

const getFunctionRegistryEntries = () => Array.from(functionRegistry, ([name, entry]) => ({ name, entry }))

const getEnabledHandler = (name: string) => {
  const entry = functionRegistry.get(name)
  if (!entry) throw new Error(`関数が見つかりません: ${name}`)
  if (!entry.enabled) throw new Error(`関数が無効化されています: ${name}`)
  return entry.handler
}

const executeFunction = async ({ name, args }: FunctionCall, context: FunctionExecutionContext): Promise<FunctionCallResult> => {
  const startTime = Date.now()
  try {
    const result = await getEnabledHandler(name)(args, context)
    const executionTime = Date.now() - startTime
    logger.info(`[Function Calling] 関数実行完了: ${name}`, { component: 'useFunctionCalling', args, result, executionTime })
    return { name, args, result, executionTime, context }
  } catch (error) {
    logger.error(`[Function Calling] 関数実行エラー: ${name}`, { component: 'useFunctionCalling' }, error)
    return { name, args, result: null, error: error instanceof Error ? error.message : String(error), executionTime: Date.now() - startTime, context }
  }
}

export const useFunctionCalling = () => {
  if (functionRegistry.size === 0) {
    // 背景の関数も先に登録し、画像の読み込みを待つ間に反映された選択を失わないようにする
    const definitions: FunctionToolDefinition[] = [...functionToolDefinitions, createManageBackgroundDefinition([])]
    definitions.forEach(register)
    void refreshManageBackgroundDeclaration()
  }

  return {
    functionRegistry: readonly(functionRegistry),
    setFunctionEnablement,
    getEnabledFunctionDeclarations,
    getFunctionRegistryEntries,
    refreshManageBackgroundDeclaration,
    executeFunction,
  }
}
