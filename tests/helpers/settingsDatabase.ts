/**
 * 設定に使うIndexedDBのテーブルだけをメモリ上の表に差し替える。保存形式との変換は実際のコードを通す
 */
import { db } from '~/lib/database'

export type Row = Record<string, unknown>

const createTable = (key: string) => {
  const rows = new Map<unknown, Row>()
  const put = async (row: Row) => rows.set(row[key], structuredClone(row))
  return {
    rows,
    get: async (id: string) => structuredClone(rows.get(id)),
    put,
    toArray: async () => structuredClone([...rows.values()]),
    clear: async () => rows.clear(),
    bulkPut: async (items: Row[]) => {
      for (const item of items) await put(item)
    },
  }
}

export const tables = { settings: createTable('id'), settingsProfiles: createTable('id'), appMeta: createTable('key') }
Object.assign(db, tables, { transaction: async (_mode: string, _tables: unknown, run: () => Promise<void>) => await run() })

export const storeSettings = (data: Row) => tables.settings.put({ id: 'app-settings', data: JSON.stringify(data), updatedAt: 1, version: 1 })
export const storeProfile = (id: string, data: Row, isDefault = false) => tables.settingsProfiles.put({ id, name: id, data: JSON.stringify(data), isDefault, createdAt: 1, updatedAt: 1 })
export const storeActiveProfile = (activeProfileId: string | null) => tables.appMeta.put({ key: 'profiles-meta', value: JSON.stringify({ activeProfileId }), updatedAt: 1 })
export const readSaved = (row: Row | undefined): Row => JSON.parse(String(row?.data))

export const clearTables = () => {
  for (const table of Object.values(tables)) table.rows.clear()
}
