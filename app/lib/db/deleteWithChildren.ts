import type { Table } from 'dexie'
import { db } from '~/lib/db/schema'

type AnyTable = Table<unknown, string>

/** レコードと、それに属するレコード（foreignKey で参照しているもの）を、まとめて削除する関数を作る */
export const deleteWithChildren =
  (parents: AnyTable, children: AnyTable[], foreignKey: string) =>
  async (id: string): Promise<boolean> => {
    await db.transaction('rw', [parents, ...children], async () => {
      for (const table of children) await table.where(foreignKey).equals(id).delete()
      await parents.delete(id)
    })
    return true
  }
