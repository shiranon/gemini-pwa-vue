import { z } from 'zod'
import { logger } from '~/lib/logger'

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** オブジェクトであることだけを確かめる。旧バージョンが保存した余分な項目や不足も、そのまま残す */
export const storedObject = <T extends object>() => z.custom<T>(isObject)

/** `name` を持つオブジェクトであることだけを確かめる */
export const storedNamedObject = <T extends { name: string }>() => z.custom<T>((value) => isObject(value) && typeof value.name === 'string')

const parse = (json: string): unknown => {
  const value: unknown = JSON.parse(json)
  // 二重にJSON化されて保存されたデータも読めるようにする
  return typeof value === 'string' ? JSON.parse(value) : value
}

/** 保存済みのJSON文字列を読み取る。壊れた1項目のために記録全体が読めなくならないよう、失敗しても例外を投げない */
export const parseStoredJson = <T>(json: string | null | undefined, schema: z.ZodType<T>): T | undefined => {
  if (!json) return undefined
  try {
    return schema.parse(parse(json))
  } catch {
    // エラーの文面には設定値 (APIキーなど) の断片が含まれうるため、出力しない
    logger.warn('保存済みデータの一部を読み取れませんでした', { component: 'database' })
    return undefined
  }
}
