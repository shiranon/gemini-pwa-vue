const isEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()

  const entriesOfA = Object.entries(a)
  const entriesOfB = new Map(Object.entries(b))
  return entriesOfA.length === entriesOfB.size && entriesOfA.every(([key, value]) => entriesOfB.has(key) && isEqual(value, entriesOfB.get(key)))
}

/** 設定など、JSONにできる値どうしの内容が等しいかを調べる (循環参照には対応しない) */
export const deepEqual = <T>(a: T, b: T): boolean => isEqual(a, b)
