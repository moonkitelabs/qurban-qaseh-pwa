import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSeed, SEED_VERSION, type DB } from '@/data/seed'

/**
 * The single shared demo store (localStorage). Only `api/mock/*` may read or write it;
 * screens go through `src/api/` so the real Laravel API can replace it.
 */
export const useDb = create<DB>()(
  persist(() => createSeed(), {
    name: 'kk-demo-db',
    version: SEED_VERSION,
    migrate: () => createSeed(),
  }),
)

/** Read a snapshot of the store. */
export const db = () => useDb.getState()

/** Apply a mutation to a cloned copy and commit it atomically (like a DB transaction). */
export function tx<T>(fn: (draft: DB) => T): T {
  const draft = structuredClone(useDb.getState()) as DB
  const out = fn(draft)
  useDb.setState(draft, true)
  return out
}

export function nextId(draft: DB, prefix: string) {
  draft.seq.id += 1
  return `${prefix}_${draft.seq.id.toString(36).padStart(4, '0')}`
}

export function resetDb() {
  useDb.setState(createSeed(), true)
}
