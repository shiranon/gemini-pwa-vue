/**
 * 関数がチャットごとの記憶 (persistentMemory) を読み書きするための共通処理。
 * 中身は利用者のデータベースに保存され、AIが自由な値を書き込むこともあるため、形を確かめてから使う。
 */

import type { FunctionExecutionContext } from '~/types/function-calling'

export type Memory = Record<string, unknown>

export const isMemory = (value: unknown): value is Memory => typeof value === 'object' && value !== null

export const openMemory = (context: FunctionExecutionContext): Memory => {
  context.persistentMemory ??= {}
  return context.persistentMemory
}

export const findSection = (parent: Memory | undefined, key: string): Memory | undefined => {
  const section = parent?.[key]
  return isMemory(section) ? section : undefined
}

/** 記憶の中の1区画を返す。まだ無ければ初期値で作る */
export const openSection = (parent: Memory, key: string, initial: Memory = {}): Memory => {
  const section = findSection(parent, key)
  if (section) return section
  if (parent[key]) throw new Error(`保存済みの「${key}」を読み取れません。`)

  parent[key] = initial
  // 記憶はリアクティブなので、代入した値ではなく読み直した値を返す
  return openSection(parent, key)
}

/** ゲーム内の現在の日数を返す。まだ無ければ1日目から始める */
export const openGameDay = (memory: Memory): number => {
  if (typeof memory.gameDay === 'number') return memory.gameDay
  memory.gameDay = 1
  return 1
}
