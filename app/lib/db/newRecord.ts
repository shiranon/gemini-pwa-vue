/** 新しいレコードに共通する項目 */
export const createRecordBase = () => {
  const now = Date.now()
  return { id: crypto.randomUUID(), createdAt: now, updatedAt: now }
}
