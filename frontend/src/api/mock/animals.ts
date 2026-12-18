import { db, tx, nextId } from '@/store/db'
import type { DB } from '@/data/seed'
import { isOpenCow, lowestFreeShare, newAnimal, nextTag } from '@/lib/allocation'
import type { AllocationChange, AllocationSlot, Animal, AnimalAllocation, AnimalRow, AnimalStatus, AnimalType, Booking, FieldAnimal, FieldAnimalDetail, LafazSheet, ListQuery, Paginated, ParticipantRef } from '../types'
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
    const a: Animal = { id: nextId(d, 'ani'), tag: nextTag(d.animals.filter((x) => x.programmeId === p.id), p, input.type, d.retiredTags), type: input.type, programmeId: p.id, sharesFilled: 0, status: 'mengisi', implementerId: p.implementerId, localCost: input.localCost, createdAt: new Date().toISOString(), slaughterDay: p.slaughterStart }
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

// ---------- Penganjur: agihan nama (move names between cows) ----------
// Payment places names automatically (lib/allocation.ts). The organiser can adjust it until the cow is slaughtered:
// move a name, swap two names, bring a split booking onto one cow, empty a cow, delete an empty one.
// Every change records an "agihan_dikemas_kini" event on the booking and emails the payer (backend).

const LOCKED: AnimalStatus[] = ['disembelih', 'diagihkan']
const isLocked = (a: Animal) => LOCKED.includes(a.status)
const paid = (d: DB) => d.bookings.filter((b) => b.status === 'dibayar')
const sharesOn = (d: DB, tag: string) => paid(d).flatMap((b) => b.participants.filter((p) => p.animalTag === tag).map((p) => p.shareNo))
const freeOn = (d: DB, a: Animal) => (a.type === 'lembu' ? 7 : 1) - sharesOn(d, a.tag).length
const byAge = (x: Animal, y: Animal) => x.createdAt.localeCompare(y.createdAt) || x.tag.localeCompare(y.tag)

/** Names on a cow from one-name bahagian bookings: swapping them elsewhere never splits a booking. */
function swappableOn(d: DB, a: Animal) {
  return paid(d).filter((b) => b.packageType === 'bahagian_lembu' && b.participants.length === 1 && b.participants[0].animalTag === a.tag)
}

function slotsOf(d: DB, a: Animal): AllocationSlot[] {
  return paid(d)
    .filter((b) => b.programmeId === a.programmeId)
    .flatMap((b) => b.participants.flatMap((p, index) => (p.animalTag === a.tag ? [{
      bookingRef: b.ref, index, shareNo: p.shareNo ?? 0, name: p.name, packageType: b.packageType,
      otherTags: [...new Set(b.participants.map((x) => x.animalTag).filter((t): t is string => !!t && t !== a.tag))],
      bookingSize: b.participants.length,
    }] : [])))
    .sort((x, y) => x.shareNo - y.shareNo)
}

/** Shares filled = names on it; an unslaughtered cow is Penuh at 7, else Mengisi. */
function recount(d: DB, a: Animal) {
  a.sharesFilled = sharesOn(d, a.tag).length
  if (!isLocked(a)) a.status = a.sharesFilled >= (a.type === 'lembu' ? 7 : 1) ? 'penuh' : 'mengisi'
}

function animalOr404(d: DB, tag: string) {
  return d.animals.find((x) => x.tag === tag) ?? fail('NOT_FOUND', `Haiwan ${tag} tidak dijumpai.`, 404)
}

function participantOr404(d: DB, ref: ParticipantRef) {
  const b = d.bookings.find((x) => x.ref === ref.bookingRef)
  const p = b?.participants[ref.index]
  if (!b || !p || b.status !== 'dibayar' || !p.animalTag) return fail('NOT_FOUND', 'Nama peserta tidak dijumpai pada mana-mana haiwan.', 404)
  return { b, p, from: animalOr404(d, p.animalTag) }
}

function assertMovable(a: Animal) {
  if (isLocked(a)) fail('CONFLICT', `${a.tag} telah disembelih. Nama tidak boleh dipindah selepas lafaz.`, 409)
  if (a.type !== 'lembu') fail('VALIDATION_ERROR', 'Agihan nama hanya untuk lembu.', 422)
}

function targetOr422(d: DB, tag: string, programmeId: string) {
  const t = animalOr404(d, tag)
  assertMovable(t)
  if (t.programmeId !== programmeId) fail('VALIDATION_ERROR', `${t.tag} dalam program lain.`, 422)
  return t
}

/** Collects the changes per booking, then writes events, recounts animals and audits. */
function changeLog(d: DB) {
  const lines = new Map<string, string[]>()
  const touched = new Set<string>()
  return {
    move(b: Booking, name: string, fromTag: string, fromNo: number | null, toTag: string, toNo: number) {
      touched.add(fromTag); touched.add(toTag)
      lines.set(b.ref, [...(lines.get(b.ref) ?? []), `${name}: ${fromTag} bhg ${fromNo ?? '-'} → ${toTag} bhg ${toNo}`])
    },
    finish(by: string, what: string): AllocationChange {
      const at = new Date().toISOString()
      for (const tag of touched) { const a = d.animals.find((x) => x.tag === tag); if (a) recount(d, a) }
      for (const [ref, l] of lines) d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: ref, status: 'agihan_dikemas_kini', at, by, note: l.join('; ') })
      audit(d, what, [...lines.values()].flat().join('; ') || 'Tiada perubahan')
      // The backend emails each payer ("Agihan dikemas kini": old and new tag); the demo only counts them.
      return { changedBookings: [...lines.keys()], emailsSent: lines.size }
    },
  }
}

/** GET /api/penganjur/animals/{tag}/allocation */
export async function getAnimalAllocation(tag: string): Promise<AnimalAllocation> {
  await delay()
  requireRole('penganjur')
  const d = db()
  const a = animalOr404(d, tag)
  const targets = d.animals.filter((x) => x.tag !== a.tag && isOpenCow(x, a.programmeId)).sort(byAge)
    .map((x) => ({ tag: x.tag, status: x.status, sharesFilled: sharesOn(d, x.tag).length, free: freeOn(d, x), swappable: swappableOn(d, x).length }))
  const slots = slotsOf(d, a)
  const used = new Set([...d.media.map((m) => m.animalTag), ...d.reports.flatMap((r) => r.animalTags)])
  return { animal: row(d, a), slots, locked: isLocked(a), targets, deletable: !slots.length && !isLocked(a) && !used.has(a.tag) }
}

/** POST /api/penganjur/allocations/move { booking_ref, index, to_tag } — one bahagian name to the lowest free share of another cow. */
export async function moveParticipant(input: ParticipantRef & { toTag: string }): Promise<AllocationChange> {
  await delay()
  const s = requireRole('penganjur')
  return tx((d) => {
    const { b, p, from } = participantOr404(d, input)
    assertMovable(from)
    if (b.packageType === 'seekor_lembu') return fail('VALIDATION_ERROR', 'Nama tempahan seekor lembu dipindah bersama. Gunakan "Pindah seluruh tempahan".', 422)
    const to = targetOr422(d, input.toTag, from.programmeId)
    if (to.tag === from.tag) return fail('VALIDATION_ERROR', 'Pilih haiwan lain.', 422)
    const no = lowestFreeShare(sharesOn(d, to.tag))
    if (!no) return fail('CONFLICT', `${to.tag} sudah penuh (7/7). Gunakan "Tukar" untuk menukar dua nama.`, 409)
    const log = changeLog(d)
    log.move(b, p.name, from.tag, p.shareNo, to.tag, no)
    p.animalTag = to.tag; p.shareNo = no
    return log.finish(s.name ?? 'Penganjur', `Pindah nama ${from.tag} → ${to.tag}`)
  })
}

/** POST /api/penganjur/allocations/swap { a: { booking_ref, index }, b: { … } } — two bahagian names on different cows trade places. */
export async function swapParticipants(input: { a: ParticipantRef; b: ParticipantRef }): Promise<AllocationChange> {
  await delay()
  const s = requireRole('penganjur')
  return tx((d) => {
    const x = participantOr404(d, input.a), y = participantOr404(d, input.b)
    assertMovable(x.from); assertMovable(y.from)
    if (x.from.tag === y.from.tag) return fail('VALIDATION_ERROR', 'Kedua-dua nama pada haiwan yang sama.', 422)
    if (x.from.programmeId !== y.from.programmeId) return fail('VALIDATION_ERROR', 'Haiwan dalam program berlainan.', 422)
    if (x.b.packageType === 'seekor_lembu' || y.b.packageType === 'seekor_lembu') return fail('VALIDATION_ERROR', 'Nama tempahan seekor lembu tidak boleh ditukar seorang-seorang.', 422)
    const log = changeLog(d)
    const [xt, xn, yt, yn] = [x.p.animalTag!, x.p.shareNo, y.p.animalTag!, y.p.shareNo]
    log.move(x.b, x.p.name, xt, xn, yt, yn ?? 0)
    log.move(y.b, y.p.name, yt, yn, xt, xn ?? 0)
    x.p.animalTag = yt; x.p.shareNo = yn
    y.p.animalTag = xt; y.p.shareNo = xn
    return log.finish(s.name ?? 'Penganjur', `Tukar nama ${xt} ⇄ ${yt}`)
  })
}

/**
 * POST /api/penganjur/allocations/move-booking { booking_ref, to_tag } — every name of a booking onto one cow.
 * Free shares are used first; when the cow is full, one-name bahagian bookings on it trade places with the
 * booking's other names (so no booking is split). A whole cow needs an empty cow.
 */
export async function moveBookingToAnimal(input: { bookingRef: string; toTag: string }): Promise<AllocationChange> {
  await delay()
  const s = requireRole('penganjur')
  return tx((d) => {
    const b = d.bookings.find((x) => x.ref === input.bookingRef)
    if (!b || b.status !== 'dibayar' || b.packageType === 'kambing') return fail('NOT_FOUND', 'Tempahan lembu yang dibayar tidak dijumpai.', 404)
    const to = targetOr422(d, input.toTag, b.programmeId)
    const moving = b.participants.filter((p) => p.animalTag && p.animalTag !== to.tag)
    if (!moving.length) return fail('VALIDATION_ERROR', `Semua nama sudah pada ${to.tag}.`, 422)
    for (const p of moving) assertMovable(animalOr404(d, p.animalTag!))
    if (b.packageType === 'seekor_lembu' && sharesOn(d, to.tag).length > 0) return fail('CONFLICT', `Tempahan seekor lembu perlukan lembu yang kosong. ${to.tag} sudah ada nama.`, 409)
    const free = freeOn(d, to)
    const swaps = swappableOn(d, to).filter((x) => x.ref !== b.ref)
    if (free + swaps.length < moving.length) return fail('CONFLICT', `${to.tag} tidak cukup ruang: ${free} bahagian kosong dan ${swaps.length} nama boleh ditukar; tempahan ini perlukan ${moving.length}.`, 409)
    const log = changeLog(d)
    const taken = sharesOn(d, to.tag)
    for (const p of moving) {
      const fromTag = p.animalTag!, fromNo = p.shareNo
      const no = lowestFreeShare(taken)
      if (no) {
        taken.push(no)
        log.move(b, p.name, fromTag, fromNo, to.tag, no)
        p.animalTag = to.tag; p.shareNo = no
      } else {
        const other = swaps.shift()!
        const q = other.participants[0]
        log.move(b, p.name, fromTag, fromNo, to.tag, q.shareNo ?? 0)
        log.move(other, q.name, to.tag, q.shareNo, fromTag, fromNo ?? 0)
        p.animalTag = to.tag; p.shareNo = q.shareNo
        q.animalTag = fromTag; q.shareNo = fromNo
      }
    }
    return log.finish(s.name ?? 'Penganjur', `Satukan tempahan ${b.ref} pada ${to.tag}`)
  })
}

/** POST /api/penganjur/animals/{tag}/empty — move every name elsewhere (e.g. the cow was rejected): bahagian to the oldest open cows, a whole cow to a new animal. */
export async function emptyAnimal(tag: string): Promise<AllocationChange> {
  await delay()
  const s = requireRole('penganjur')
  return tx((d) => {
    const a = animalOr404(d, tag)
    assertMovable(a)
    const prg = d.programmes.find((x) => x.id === a.programmeId)!
    const nowIso = new Date().toISOString()
    const log = changeLog(d)
    const slots = slotsOf(d, a)
    if (!slots.length) return fail('VALIDATION_ERROR', `${a.tag} tiada nama.`, 422)
    const fresh = () => { const n = newAnimal(d.animals, prg, 'lembu', nowIso, () => nextId(d, 'ani'), d.retiredTags); d.animals.push(n); return n }
    const wholeCows = new Map<string, Animal>()
    for (const sl of slots) {
      const b = d.bookings.find((x) => x.ref === sl.bookingRef)!
      const p = b.participants[sl.index]
      let to: Animal
      if (b.packageType === 'seekor_lembu') {
        to = wholeCows.get(b.ref) ?? fresh()
        wholeCows.set(b.ref, to)
      } else {
        to = d.animals.filter((x) => x.tag !== a.tag && isOpenCow(x, a.programmeId) && freeOn(d, x) > 0 && ![...wholeCows.values()].includes(x)).sort(byAge)[0] ?? fresh()
      }
      const no = lowestFreeShare(sharesOn(d, to.tag))!
      log.move(b, p.name, a.tag, p.shareNo, to.tag, no)
      p.animalTag = to.tag; p.shareNo = no
    }
    return log.finish(s.name ?? 'Penganjur', `Kosongkan ${a.tag}`)
  })
}

/** DELETE /api/penganjur/animals/{tag} — only an animal with no names, no media and no report. */
export async function deleteAnimal(tag: string): Promise<void> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const a = animalOr404(d, tag)
    if (isLocked(a)) return fail('CONFLICT', `${a.tag} telah disembelih dan tidak boleh dipadam.`, 409)
    if (sharesOn(d, a.tag).length) return fail('CONFLICT', `${a.tag} masih ada nama. Kosongkan dahulu.`, 409)
    if (d.media.some((m) => m.animalTag === a.tag) || d.reports.some((r) => r.animalTags.includes(a.tag))) return fail('CONFLICT', `${a.tag} ada media atau laporan dan tidak boleh dipadam.`, 409)
    d.animals = d.animals.filter((x) => x !== a)
    d.retiredTags.push(a.tag)
    audit(d, `Padam haiwan ${a.tag}`, d.programmes.find((p) => p.id === a.programmeId)?.title ?? '')
  })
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
