import { register } from 'node:module'

// The front end does local-time date maths (payout months, day boundaries): always Malaysian time, like its users.
process.env.TZ = 'Asia/Kuala_Lumpur'

// Run frontend/src TypeScript in Node (see resolve-hooks.mjs). VITE_* variables from the environment act as import.meta.env.
globalThis.__KK_VITE_ENV__ = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_')))
register('./resolve-hooks.mjs', import.meta.url)

// The session store persists to localStorage; give Node an in-memory one.
globalThis.window ??= globalThis
if (!globalThis.localStorage) {
  const m = new Map()
  globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size } }
}
