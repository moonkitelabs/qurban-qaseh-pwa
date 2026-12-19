// Snapshot of the prototype's demo data (frontend/src/data/seed.ts) for DemoSeeder.
// Regenerate from backend/ after the front-end seed changes (and every few months, so less shifting is needed):
//   node --import ./database/seeders/demo/register.mjs --experimental-strip-types --no-warnings database/seeders/demo/export-seed.ts 2026-12-19 > database/seeders/demo/seed.json
import { createSeed, SEED_VERSION } from '@/data/seed'

const day = process.argv[2] ?? new Date().toISOString().slice(0, 10)
const NOW = new Date(`${day}T02:00:00.000Z`)
const db = createSeed(NOW)

// Dates that follow "now": built again 10 days later, every value that moved by exactly 10 days is relative.
// DemoSeeder shifts only these (by whole days since generatedAt); fixed dates such as slaughter days stay.
const later = createSeed(new Date(NOW.getTime() + 10 * 86400000)) as unknown
const relative: string[] = []
const walk = (a: unknown, b: unknown, path: string) => {
  if (Array.isArray(a)) a.forEach((v, i) => walk(v, Array.isArray(b) ? b[i] : undefined, `${path}.${i}`))
  else if (a && typeof a === 'object') for (const [k, v] of Object.entries(a)) walk(v, b && typeof b === 'object' ? (b as Record<string, unknown>)[k] : undefined, `${path}.${k}`)
  else if (typeof a === 'string' && typeof b === 'string' && a !== b && /^\d{4}-\d{2}-\d{2}/.test(a) && Date.parse(b) - Date.parse(a) === 10 * 86400000) relative.push(path.slice(1))
}
walk(db, later, '')

console.log(JSON.stringify({ seedVersion: SEED_VERSION, generatedAt: NOW.toISOString(), relative, ...db }))
