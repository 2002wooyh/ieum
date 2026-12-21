import type { SessionRecord, Settings } from './types'

const DB = 'ieum.local'
const STORE = 'sessions'
const PREF = 'ieum.preferences.v1'

export function loadPreferences(): Settings {
  try {
    const value = JSON.parse(localStorage.getItem(PREF) ?? '{}')
    return { voice: value.voice === true, reduce: value.reduce === true }
  } catch {
    return { voice: false, reduce: false }
  }
}
export function savePreferences(value: Settings) {
  try {
    localStorage.setItem(PREF, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export class Records {
  private connection?: Promise<IDBDatabase>
  private open() {
    if (this.connection) return this.connection
    const db = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('created', 'created')
      }
      request.onsuccess = () => {
        const database = request.result
        database.onversionchange = () => {
          database.close()
          this.connection = undefined
        }
        resolve(database)
      }
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Database busy'))
    })
    this.connection = db.catch((error) => {
      this.connection = undefined
      throw error
    })
    return this.connection
  }

  private async transaction<T>(
    mode: IDBTransactionMode,
    execute: (store: IDBObjectStore) => IDBRequest<T>,
  ) {
    const db = await this.open()
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = execute(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error)
      tx.onerror = () => reject(tx.error)
    })
  }
  async list() {
    const rows: SessionRecord[] = await this.transaction('readonly', (s) =>
      s.index('created').getAll(),
    )
    return rows
      .filter((row) => row.id && Array.isArray(row.photos) && Array.isArray(row.hazards))
      .reverse()
  }
  async save(record: SessionRecord) {
    await this.transaction('readwrite', (s) => s.put(record))
  }
  async remove(id: string) {
    await this.transaction('readwrite', (s) => s.delete(id))
  }
}
export const records = new Records()
