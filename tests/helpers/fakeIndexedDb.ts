/**
 * Dexie を実際に動かすための、メモリ上の IndexedDB。
 * アプリが使う範囲 (キー・複合インデックス・カーソル・トランザクションの取り消し・バージョン更新) だけを実装する。
 *
 * データベースの接続先は `app/lib/db/schema.ts` の読み込み時に決まるため、アプリのコードを読み込む前に `installFakeIndexedDb()` を呼ぶこと。
 */
import Dexie from 'dexie'

type Key = number | string | Key[]
type KeyPath = string | string[]
interface StoredRecord {
  key: Key
  primaryKey: Key
  value: unknown
}
interface IndexDefinition {
  name: string
  keyPath: KeyPath
  unique: boolean
  multiEntry: boolean
}
interface StoreData {
  keyPath: string
  indexes: Map<string, IndexDefinition>
  records: Map<string, StoredRecord>
}
interface DatabaseData {
  version: number
  stores: Map<string, StoreData>
}

const isKey = (value: unknown): value is Key => (typeof value === 'number' && !Number.isNaN(value)) || typeof value === 'string' || (Array.isArray(value) && value.every(isKey))
const typeRank = (key: Key) => ['number', 'string', 'object'].indexOf(typeof key)
const comparePrimitive = (a: number | string, b: number | string) => (a === b ? 0 : a < b ? -1 : 1)

const compareKeys = (a: Key, b: Key): number => {
  if (typeRank(a) !== typeRank(b)) return Math.sign(typeRank(a) - typeRank(b))
  if (!Array.isArray(a) || !Array.isArray(b)) return comparePrimitive(a as string, b as string)
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const order = compareKeys(a[i]!, b[i]!)
    if (order !== 0) return order
  }
  return Math.sign(a.length - b.length)
}

const readPath = (value: unknown, path: KeyPath): unknown => (Array.isArray(path) ? path.map((part) => readPath(value, part)) : (value as Record<string, unknown> | undefined)?.[path])

const requireKey = (value: unknown): Key => {
  if (!isKey(value)) throw new DOMException('The parameter is not a valid key.', 'DataError')
  return value
}

class FakeKeyRange {
  constructor(
    readonly lower?: Key,
    readonly upper?: Key,
    readonly lowerOpen = false,
    readonly upperOpen = false
  ) {}
  static only = (key: unknown) => new FakeKeyRange(requireKey(key), requireKey(key))
  static bound = (lower: unknown, upper: unknown, lowerOpen = false, upperOpen = false) => new FakeKeyRange(requireKey(lower), requireKey(upper), lowerOpen, upperOpen)
  static lowerBound = (lower: unknown, open = false) => new FakeKeyRange(requireKey(lower), undefined, open)
  static upperBound = (upper: unknown, open = false) => new FakeKeyRange(undefined, requireKey(upper), false, open)
  includes(key: Key) {
    const lower = this.lower === undefined ? 1 : compareKeys(key, this.lower)
    const upper = this.upper === undefined ? -1 : compareKeys(key, this.upper)
    return (lower > 0 || (lower === 0 && !this.lowerOpen)) && (upper < 0 || (upper === 0 && !this.upperOpen))
  }
}

const toRange = (query: unknown) => (query === undefined || query === null ? new FakeKeyRange() : query instanceof FakeKeyRange ? query : FakeKeyRange.only(query))

class FakeRequest extends EventTarget {
  result: unknown
  error: unknown = null
  source: unknown = null
  transaction: FakeTransaction | null = null
  onsuccess: ((event: Event) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onupgradeneeded: ((event: Event) => void) | null = null
  onblocked: ((event: Event) => void) | null = null

  emit(type: 'success' | 'error' | 'upgradeneeded', extra: object = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), extra)
    Object.defineProperty(event, 'target', { value: this })
    this[`on${type}`]?.(event)
    this.dispatchEvent(event)
    return event
  }
}

class FakeTransaction extends EventTarget {
  error: unknown = null
  oncomplete: ((event: Event) => void) | null = null
  onabort: ((event: Event) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  private queue: Array<() => void> = []
  private finished = false
  private snapshot: Map<string, StoreData> | null = null

  constructor(
    readonly db: FakeDatabase,
    readonly storeNames: string[],
    readonly mode: string
  ) {
    super()
  }

  get objectStoreNames() {
    return toNameList(this.storeNames)
  }

  objectStore(name: string) {
    const store = this.db.data.stores.get(name)
    if (!store || (this.mode !== 'versionchange' && !this.storeNames.includes(name))) throw new DOMException(`No objectStore named ${name}`, 'NotFoundError')
    return new FakeStore(this, name, store)
  }

  request(source: unknown, run: () => unknown, request = new FakeRequest()) {
    if (this.finished) throw new DOMException('The transaction has finished.', 'TransactionInactiveError')
    Object.assign(request, { source, transaction: this })
    this.queue.push(() => {
      try {
        request.result = run()
      } catch (error) {
        request.error = error
        if (!request.emit('error').defaultPrevented) this.fail(error)
        return
      }
      request.emit('success')
    })
    return request
  }

  /** 要求がなくなるまで1件ずつ処理する。同時に動くトランザクションは1つだけ */
  async drain() {
    this.snapshot = new Map([...this.db.data.stores].map(([name, store]) => [name, { ...store, indexes: new Map(store.indexes), records: new Map(store.records) }]))
    await nextTask()
    while (!this.finished) {
      const next = this.queue.shift()
      if (!next) break
      next()
      await nextTask()
    }
    this.finish('complete')
  }

  abort() {
    this.fail(null)
  }

  private fail(error: unknown) {
    if (this.finished) return
    this.error = error
    // まだ順番が来ていなければ、何も書き換えていない
    if (this.snapshot) this.db.data.stores = this.snapshot
    this.finish('abort')
  }

  private finish(type: 'complete' | 'abort') {
    if (this.finished) return
    this.finished = true
    this.queue = []
    const event = new Event(type)
    this[`on${type}`]?.(event)
    this.dispatchEvent(event)
  }
}

const nextTask = () => new Promise<void>((resolve) => setImmediate(resolve))
const toNameList = (names: Iterable<string>) => {
  const list = [...names].sort()
  return Object.assign(list, { contains: (name: string) => list.includes(name), item: (index: number) => list[index] ?? null })
}

/** ストアとインデックスに共通する読み取り */
abstract class FakeSource {
  abstract readonly name: string
  abstract readonly keyPath: KeyPath
  constructor(readonly tx: FakeTransaction) {}
  abstract entries(): StoredRecord[]

  private find(query: unknown) {
    const range = toRange(query)
    return this.entries().filter(({ key }) => range.includes(key))
  }
  get(query: unknown) {
    return this.tx.request(this, () => structuredClone(this.find(query)[0]?.value))
  }
  getKey(query: unknown) {
    return this.tx.request(this, () => this.find(query)[0]?.primaryKey)
  }
  getAll(query?: unknown, count = Infinity) {
    return this.tx.request(this, () =>
      this.find(query)
        .slice(0, count)
        .map(({ value }) => structuredClone(value))
    )
  }
  getAllKeys(query?: unknown, count = Infinity) {
    return this.tx.request(this, () =>
      this.find(query)
        .slice(0, count)
        .map(({ primaryKey }) => primaryKey)
    )
  }
  count(query?: unknown) {
    return this.tx.request(this, () => this.find(query).length)
  }
  openCursor(query?: unknown, direction = 'next') {
    const request = new FakeRequest()
    return this.tx.request(this, () => new FakeCursor(this, request, this.ordered(query, direction), direction).current(), request)
  }
  openKeyCursor(query?: unknown, direction = 'next') {
    return this.openCursor(query, direction)
  }

  private ordered(query: unknown, direction: string) {
    const found = this.find(query)
    if (direction.startsWith('prev')) found.reverse()
    return direction.endsWith('unique') ? found.filter(({ key }, i) => i === 0 || compareKeys(found[i - 1]!.key, key) !== 0) : found
  }

  abstract readonly storeName: string
}

/** 本物と同じく、進めても同じオブジェクトのまま中身だけが変わる */
class FakeCursor {
  private position = 0
  constructor(
    readonly source: FakeSource,
    readonly request: FakeRequest,
    private readonly found: StoredRecord[],
    readonly direction: string
  ) {}
  /** 終わりまで進んだら null */
  current() {
    return this.position < this.found.length ? this : null
  }
  get key() {
    return this.found[this.position]?.key
  }
  get primaryKey() {
    return this.found[this.position]?.primaryKey
  }
  get value() {
    return structuredClone(this.found[this.position]?.value)
  }
  advance(count: number) {
    this.moveTo(this.position + count)
  }
  continue(key?: Key) {
    if (key === undefined) this.advance(1)
    else this.seek((record) => this.isAtOrAfter(record.key, key))
  }
  continuePrimaryKey(key: Key, primaryKey: Key) {
    this.seek((record) => this.isAtOrAfter([record.key, record.primaryKey], [key, primaryKey]))
  }
  update(value: unknown) {
    return this.source.tx.objectStore(this.source.storeName).put(value)
  }
  delete() {
    return this.source.tx.objectStore(this.source.storeName).delete(this.primaryKey)
  }
  private isAtOrAfter(key: Key, target: Key) {
    return this.direction.startsWith('prev') ? compareKeys(key, target) <= 0 : compareKeys(key, target) >= 0
  }
  private seek(matches: (record: StoredRecord) => boolean) {
    const index = this.found.findIndex((record, i) => i > this.position && matches(record))
    this.moveTo(index === -1 ? this.found.length : index)
  }
  private moveTo(position: number) {
    const move = () => {
      this.position = position
      return this.current()
    }
    this.source.tx.request(this.source, move, this.request)
  }
}

class FakeStore extends FakeSource {
  readonly autoIncrement = false
  constructor(
    tx: FakeTransaction,
    readonly name: string,
    private readonly data: StoreData
  ) {
    super(tx)
  }
  get storeName() {
    return this.name
  }
  get keyPath() {
    return this.data.keyPath
  }
  get indexNames() {
    return toNameList(this.data.indexes.keys())
  }
  get transaction() {
    return this.tx
  }
  entries() {
    return [...this.data.records.values()].sort((a, b) => compareKeys(a.key, b.key))
  }
  createIndex(name: string, keyPath: KeyPath, options: { unique?: boolean; multiEntry?: boolean } = {}) {
    this.data.indexes.set(name, { name, keyPath, unique: options.unique ?? false, multiEntry: options.multiEntry ?? false })
    return this.index(name)
  }
  deleteIndex(name: string) {
    this.data.indexes.delete(name)
  }
  index(name: string) {
    const definition = this.data.indexes.get(name)
    if (!definition) throw new DOMException(`No index named ${name}`, 'NotFoundError')
    return new FakeIndex(this.tx, this, definition)
  }
  put(value: unknown) {
    return this.write(value, true)
  }
  add(value: unknown) {
    return this.write(value, false)
  }
  delete(query: unknown) {
    return this.tx.request(this, () => {
      const range = toRange(query)
      for (const [id, record] of this.data.records) if (range.includes(record.key)) this.data.records.delete(id)
    })
  }
  clear() {
    return this.tx.request(this, () => this.data.records.clear())
  }
  private write(value: unknown, overwrite: boolean) {
    const copy = structuredClone(value)
    const key = requireKey(readPath(copy, this.data.keyPath))
    return this.tx.request(this, () => {
      const id = JSON.stringify(key)
      if (!overwrite && this.data.records.has(id)) throw new DOMException('Key already exists in the object store.', 'ConstraintError')
      this.data.records.set(id, { key, primaryKey: key, value: copy })
      return key
    })
  }
}

class FakeIndex extends FakeSource {
  constructor(
    tx: FakeTransaction,
    readonly objectStore: FakeStore,
    private readonly definition: IndexDefinition
  ) {
    super(tx)
  }
  get storeName() {
    return this.objectStore.name
  }
  get name() {
    return this.definition.name
  }
  get keyPath() {
    return this.definition.keyPath
  }
  get unique() {
    return this.definition.unique
  }
  get multiEntry() {
    return this.definition.multiEntry
  }
  /** キーにできない値 (真偽値や undefined) を持つレコードは、本物と同じくインデックスに載らない */
  entries() {
    return this.objectStore
      .entries()
      .flatMap(({ primaryKey, value }) => {
        const key = readPath(value, this.keyPath)
        return isKey(key) ? [{ key, primaryKey, value }] : []
      })
      .sort((a, b) => compareKeys(a.key, b.key) || compareKeys(a.primaryKey, b.primaryKey))
  }
}

class FakeDatabase extends EventTarget {
  onversionchange: (() => void) | null = null
  onclose: (() => void) | null = null
  constructor(
    readonly name: string,
    readonly data: DatabaseData
  ) {
    super()
  }
  get version() {
    return this.data.version
  }
  get objectStoreNames() {
    return toNameList(this.data.stores.keys())
  }
  createObjectStore(name: string, { keyPath }: { keyPath: string }) {
    this.data.stores.set(name, { keyPath, indexes: new Map(), records: new Map() })
    return this.upgrade!.objectStore(name)
  }
  deleteObjectStore(name: string) {
    this.data.stores.delete(name)
  }
  upgrade: FakeTransaction | null = null
  transaction(stores: string | string[], mode = 'readonly') {
    const tx = new FakeTransaction(this, [stores].flat(), mode)
    running = running.then(() => tx.drain())
    return tx
  }
  close() {}
}

let running: Promise<void> = Promise.resolve()
const databases = new Map<string, DatabaseData>()

const factory = {
  cmp: compareKeys,
  databases: async () => [...databases].map(([name, { version }]) => ({ name, version })),
  open: (name: string, version?: number) => {
    const request = new FakeRequest()
    running = running.then(async () => {
      await nextTask()
      const data = databases.get(name) ?? { version: 0, stores: new Map() }
      databases.set(name, data)
      const db = new FakeDatabase(name, data)
      request.result = db
      const oldVersion = data.version
      if ((version ?? 1) > oldVersion) {
        data.version = version ?? 1
        db.upgrade = new FakeTransaction(db, [], 'versionchange')
        request.transaction = db.upgrade
        request.emit('upgradeneeded', { oldVersion, newVersion: data.version })
        await db.upgrade.drain()
        request.transaction = null
      }
      request.emit('success')
    })
    return request
  },
  deleteDatabase: (name: string) => {
    const request = new FakeRequest()
    running = running.then(async () => {
      await nextTask()
      databases.delete(name)
      request.emit('success')
    })
    return request
  },
}

export const installFakeIndexedDb = () => {
  const globals = { indexedDB: factory, IDBKeyRange: FakeKeyRange }
  Object.assign(globalThis, globals)
  Object.assign(Dexie, { dependencies: globals })
}
