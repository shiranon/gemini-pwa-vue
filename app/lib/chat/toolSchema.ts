/**
 * 関数の定義と結果を、Gemini 以外のAIにも渡せる形へ変換する
 */

import type { FunctionCallResult, FunctionDeclaration } from '~/types/function-calling'

export type JsonSchema = Record<string, unknown>

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const convertValue = (key: string, value: unknown): unknown => {
  if (key === 'type' && typeof value === 'string') return value.toLowerCase()
  if (key === 'items') return toJsonSchema(value)
  if (key === 'properties' && isObject(value)) return Object.fromEntries(Object.entries(value).map(([name, schema]) => [name, toJsonSchema(schema)]))
  return value
}

/** Gemini のスキーマ (型名が大文字) を JSON Schema に変換する */
export const toJsonSchema = (schema: unknown): JsonSchema => {
  if (!isObject(schema)) return {}
  return Object.fromEntries(Object.entries(schema).map(([key, value]) => [key, convertValue(key, value)]))
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: JsonSchema
}

export const toToolDefinitions = (declarations: FunctionDeclaration[]): ToolDefinition[] =>
  declarations.flatMap(({ name, description = '', parameters }) => (name ? [{ name, description, parameters: parameters ? toJsonSchema(parameters) : { type: 'object', properties: {} } }] : []))

/** AIに返す関数の実行結果 */
export const toToolPayload = ({ result, error }: Pick<FunctionCallResult, 'result' | 'error'>): Record<string, unknown> => {
  if (isObject(result)) return result
  if (error) return { error }
  return result === null || result === undefined ? {} : { result }
}

/** AIが組み立てたJSONの引数を読む。壊れている場合は空の引数として扱う */
export const parseToolArguments = (json: string): Record<string, unknown> => {
  try {
    const value: unknown = JSON.parse(json || '{}')
    return isObject(value) ? value : {}
  } catch {
    return {}
  }
}
