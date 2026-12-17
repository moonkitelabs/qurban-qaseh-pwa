import { db, tx, nextId } from '@/store/db'
import type { DB } from '@/data/seed'
import { goatPrefix } from '@/lib/allocation'
import type { Animal, AnimalRow, AnimalStatus, AnimalType, FieldAnimal, FieldAnimalDetail, LafazSheet, ListQuery, Paginated } from '../types'
import { audit, currentSeasonProgrammeIds, delay, fail, paginate, requireRole } from './_util'

export const animalStatusLabel: Record<AnimalStatus, string> = { mengisi: 'Mengisi', penuh: 'Penuh', disembelih: 'Disembelih', diagihkan: 'Diagihkan' }
const ORDER: AnimalStatus[] = ['mengisi', 'penuh', 'disembelih', 'diagihkan']

function namesOn(d: DB, a: Animal) {
  return d.bookings
    .filter((b) => b.programmeId === a.programmeId && b.status === 'dibayar')
    .flatMap((b) => b.participants.filter((p) => p.animalTag === a.tag).map((p) => ({ ...p, bookingRef: b.ref })))
    .sort((x, y) => (x.shareNo ?? 0) - (y.shareNo ?? 0))
}

function row(d: DB, a: Animal): AnimalRow {
  const p = d.programmes.find((x) => x.id === a.programmeId)!
  return { ...a, programmeTitle: p.title, country: p.country, implementerName: d.implementers.find((i) => i.id === a.implementerId)?.name ?? '', mediaCount: d.media.filter((m) => m.animalTag === a.tag && m.state === 'dimuat_naik').length, names: namesOn(d, a).map((n) => n.name) }
}

function setStatus(d: DB, a: Animal, status: AnimalStatus, by: string) {
  const before = a.status
  a.status = status
  d.events.push({ id: nextId(d, 'ev'), subjectType: 'animal', subjectId: a.tag, status, at: new Date().toISOString(), by })
  audit(d, `Kemas kini status haiwan ${a.tag}`, `${animalStatusLabel[before]} → ${animalStatusLabel[status]}`)
}

// ---------- Penganjur ----------

/** GET /api/penganjur/animals */
export async function listAnimals(q: ListQuery & { programmeId?: string; status?: AnimalStatus | ''; sort?: string } = {}): Promise<Paginated<AnimalRow>> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  const season = currentSeasonProgrammeIds(d)
  const rows = d.animals
    .filter((a) => (q.programmeId ? a.programmeId === q.programmeId : season.has(a.programmeId)))
    .filter((a) => !q.status || a.status === q.status)
    .map((a) => row(d, a))
  return paginate(rows, { sort: 'tag', ...q }, ['tag', 'programmeTitle'])
}

/** POST /api/penganjur/animals */
export async function createAnimal(input: { programmeId: string; type: AnimalType; localCost: number | null }): Promise<Animal> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const p = d.programmes.find((x) => x.id === input.programmeId)
    if (!p) return fail('NOT_FOUND', 'Program tidak dijumpai.', 404)
    const prefix = input.type === 'lembu' ? p.tagPrefix : goatPrefix(p.tagPrefix)
    const n = d.animals.filter((a) => a.programmeId === p.id && a.type === input.type).length + 1
    const a: Animal = { id: nextId(d, 'ani'), tag: `${prefix}${String(n).padStart(3, '0')}`, type: input.type, programmeId: p.id, sharesFilled: 0, status: 'mengisi', implementerId: p.implementerId, localCost: input.localCost, createdAt: new Date().toISOString(), slaughterDay: p.slaughterStart }
    d.animals.push(a)
    audit(d, `Tambah haiwan ${a.tag}`, p.title)
    return a
  })
}

/** PATCH /api/penganjur/animals/{tag}/status — manual update by the organiser. */
export async function updateAnimalStatus(tag: string, status: AnimalStatus): Promise<AnimalRow> {
  await delay()
  const s = requireRole('penganjur')
  return tx((d) => {
    const a = d.animals.find((x) => x.tag === tag)
    if (!a) return fail('NOT_FOUND', 'Haiwan tidak dijumpai.', 404)
    if (a.status !== status) setStatus(d, a, status, s.name ?? 'Penganjur')
    return row(d, a)
  })
}

/** GET /api/penganjur/animals/{tag}/lafaz */
export async function getLafaz(tag: string): Promise<LafazSheet> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  const a = d.animals.find((x) => x.tag === tag)
  if (!a) return fail('NOT_FOUND', 'Haiwan tidak dijumpai.', 404)
  return { animal: row(d, a), names: namesOn(d, a).map((n, i) => ({ n: n.shareNo ?? i + 1, name: n.name, bookingRef: n.bookingRef })) }
}

// ---------- Pelaksana ----------

const myImplementer = () => requireRole('pelaksana').subjectId!

function field(d: DB, a: Animal): FieldAnimal {
  const p = d.programmes.find((x) => x.id === a.programmeId)!
  return { tag: a.tag, programmeId: a.programmeId, type: a.type, programmeTitle: p.title, country: p.country, status: a.status, sharesFilled: a.sharesFilled, namesCount: namesOn(d, a).length, slaughterDay: a.slaughterDay, mediaCount: d.media.filter((m) => m.animalTag === a.tag && m.state === 'dimuat_naik').length }
}

/** GET /api/pelaksana/animals */
export async function listFieldAnimals(): Promise<FieldAnimal[]> {
  await delay()
  const imp = myImplementer()
  const d = db()
  const season = currentSeasonProgrammeIds(d)
  return d.animals.filter((a) => a.implementerId === imp && season.has(a.programmeId) && a.sharesFilled > 0).map((a) => field(d, a)).sort((a, b) => a.slaughterDay.localeCompare(b.slaughterDay) || a.tag.localeCompare(b.tag))
}

/** GET /api/pelaksana/animals/{tag} — participant names only (for lafaz). */
export async function getFieldAnimal(tag: string): Promise<FieldAnimalDetail> {
  await delay(150, 300)
  const imp = myImplementer()
  const d = db()
  const a = d.animals.find((x) => x.tag === tag && x.implementerId === imp)
  if (!a) return fail('NOT_FOUND', 'Animal not found.', 404)
  return { ...field(d, a), names: namesOn(d, a).map((n) => n.name), media: d.media.filter((m) => m.animalTag === a.tag) }
}

/** PATCH /api/pelaksana/animals/{tag}/status — forward-only: ready → slaughtered → distributed. */
export async function updateFieldAnimalStatus(tag: string, status: AnimalStatus): Promise<FieldAnimalDetail> {
  await delay()
  const s = requireRole('pelaksana')
  tx((d) => {
    const a = d.animals.find((x) => x.tag === tag && x.implementerId === s.subjectId)
    if (!a) return fail('NOT_FOUND', 'Animal not found.', 404)
    if (ORDER.indexOf(status) <= ORDER.indexOf(a.status)) return fail('CONFLICT', 'Status can only move forward.', 409)
    setStatus(d, a, status, s.name ?? 'Pelaksana')
    d.implementers.find((i) => i.id === s.subjectId)!.lastActiveAt = new Date().toISOString()
  })
  return getFieldAnimal(tag)
}
