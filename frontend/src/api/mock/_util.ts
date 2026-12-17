import type { DB } from '@/data/seed'
import { db, nextId } from '@/store/db'
import { getSession } from '../session'
import { ApiError, type ApiErrorCode, type AuditLog, type Booking, type BookingStatusView, type ListQuery, type Paginated, type Programme, type ProgrammeCard, type Role } from '../types'
import { statusPath } from '@/lib/ids'
import { packageShort, fmtDate, firstName } from '@/lib/format'

/** 200–500 ms, like a real network round trip. */
export const delay = (min = 200, max = 500) => new Promise<void>((res) => setTimeout(res, min + Math.random() * (max - min)))

export const fail = (code: ApiErrorCode, message: string, status = 400, fields?: Record<string, string>): never => {
  throw new ApiError({ code, message, fields }, status)
}

/** Simulates the server checking the bearer token's role/ability. */
export function requireRole(...roles: Role[]) {
  const s = getSession()
  if (!s.token) fail('UNAUTHENTICATED', 'Sila log masuk.', 401)
  if (!roles.includes(s.role as Role)) fail('FORBIDDEN', 'Anda tiada akses ke bahagian ini.', 403)
  return s as { token: string; role: Role; subjectId: string | null; name: string | null }
}

export const actorName = () => getSession().name ?? 'Sistem'
const roleLabel: Record<string, string> = { admin: 'Platform Admin', penganjur: 'Penganjur', agen: 'Agen', pelaksana: 'Pelaksana', pelanggan: 'Pelanggan' }

export function audit(draft: DB, action: string, detail = '') {
  const s = getSession()
  const entry: AuditLog = { id: nextId(draft, 'aud'), at: new Date().toISOString(), user: s.name ?? 'Sistem', role: roleLabel[s.role ?? ''] ?? 'Sistem', action, detail }
  draft.audit.unshift(entry)
}

export function paginate<T>(rows: T[], q: ListQuery & { sort?: string } = {}, searchFields: (keyof T)[] = []): Paginated<T> {
  let out = rows
  if (q.search && searchFields.length) {
    const s = q.search.toLowerCase()
    out = out.filter((r) => searchFields.some((f) => String(r[f] ?? '').toLowerCase().includes(s)))
  }
  if (q.sort) {
    const desc = q.sort.startsWith('-')
    const key = (desc ? q.sort.slice(1) : q.sort) as keyof T
    out = [...out].sort((a, b) => {
      const x = a[key] as unknown, y = b[key] as unknown
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''))
      return desc ? -c : c
    })
  }
  const perPage = q.perPage ?? 25
  const page = Math.max(1, q.page ?? 1)
  return { data: out.slice((page - 1) * perPage, page * perPage), meta: { page, perPage, total: out.length } }
}

/** Lazily expire unpaid bookings past their payment window (the real backend runs a scheduled job). */
export function expireStale(draft: DB) {
  const now = Date.now()
  for (const b of draft.bookings) {
    if (b.status === 'menunggu_bayaran' && new Date(b.expiresAt).getTime() < now) {
      b.status = 'tamat_tempoh'
      const prg = draft.programmes.find((p) => p.id === b.programmeId)
      const pk = prg?.packages.find((p) => p.type === b.packageType)
      if (pk) pk.held = Math.max(0, pk.held - b.quantity)
      const pay = draft.payments.find((p) => p.bookingRef === b.ref && p.status === 'dicipta')
      if (pay) pay.status = 'tamat'
    }
  }
}

export const seasonOf = (d: DB) => d.settings.platform.seasonLabel.match(/\d{4}H/)?.[0] ?? '1448H'
export const currentSeasonProgrammeIds = (d: DB) => new Set(d.programmes.filter((p) => p.season === seasonOf(d)).map((p) => p.id))

/** Customers who paid this season, split into new and returning (paid in an earlier season too). */
export function customerSeasonSplit(d: DB) {
  const season = currentSeasonProgrammeIds(d)
  const paid = d.bookings.filter((b) => b.status === 'dibayar' || b.status === 'dipulangkan')
  const thisSeason = new Set(paid.filter((b) => season.has(b.programmeId)).map((b) => b.customerId))
  const earlier = new Set(paid.filter((b) => !season.has(b.programmeId)).map((b) => b.customerId))
  const returning = [...thisSeason].filter((id) => earlier.has(id)).length
  return { unique: thisSeason.size, returning, new: thisSeason.size - returning }
}

export function programmeCard(d: DB, p: Programme): ProgrammeCard {
  const filling = d.animals
    .filter((a) => a.programmeId === p.id && a.type === 'lembu' && a.status === 'mengisi')
    .sort((a, b) => b.sharesFilled - a.sharesFilled)[0]
  const avail = p.packages.filter((pk) => pk.quota - pk.sold - pk.held > 0)
  return {
    ...p,
    priceFromSen: Math.min(...p.packages.map((pk) => pk.priceSen)),
    fillingAnimal: filling ? { tag: filling.tag, sharesFilled: filling.sharesFilled } : null,
    isFull: avail.length === 0,
    isClosed: p.status !== 'dibuka' || new Date(p.closesAt).getTime() < Date.now(),
  }
}

/** The full status view for one booking (status page, Tempahan saya, emails). */
export function statusView(d: DB, b: Booking): BookingStatusView {
  const p = d.programmes.find((x) => x.id === b.programmeId)!
  const imp = d.implementers.find((i) => i.id === p.implementerId)
  const tags = [...new Set(b.participants.map((x) => x.animalTag).filter(Boolean))] as string[]
  const animals = tags.map((tag) => d.animals.find((a) => a.tag === tag && a.programmeId === p.id)!).filter(Boolean)
  const paid = b.status === 'dibayar'
  const allSlaughtered = paid && animals.length > 0 && animals.every((a) => a.status === 'disembelih' || a.status === 'diagihkan')
  const allDistributed = paid && animals.length > 0 && animals.every((a) => a.status === 'diagihkan')
  const evAt = (subject: string, status: string) => d.events.find((e) => e.subjectId === subject && e.status === status)?.at ?? null
  const slaughterAt = animals.map((a) => evAt(a.tag, 'disembelih')).filter(Boolean).sort().pop() ?? null
  const distributedAt = animals.map((a) => evAt(a.tag, 'diagihkan')).filter(Boolean).sort().pop() ?? null
  const reports = d.reports.filter((r) => r.programmeId === p.id && r.reviewed && r.animalTags.some((t) => tags.includes(t)))
  const fallbackReports = reports.length ? reports : d.reports.filter((r) => r.programmeId === p.id && r.reviewed && allDistributed)
  const animalLine = animals.map((a) => `${a.type === 'lembu' ? 'Lembu' : 'Kambing'} ${a.tag}${a.type === 'lembu' ? ` · ${a.sharesFilled}/7 ${a.sharesFilled >= 7 ? 'penuh' : 'terisi'}` : ''}`).join(' · ')
  const overall: BookingStatusView['overall'] = !paid ? (b.status as BookingStatusView['overall']) : allDistributed ? 'diagihkan' : allSlaughtered ? 'disembelih' : animals.length ? 'diagih' : 'dibayar'
  return {
    ref: b.ref,
    statusPath: statusPath(b.ref, b.token),
    programme: { title: p.title, country: p.country, season: p.season, slaughterStart: p.slaughterStart, slaughterEnd: p.slaughterEnd, slug: p.slug },
    implementerName: imp?.name ?? '',
    packageType: b.packageType,
    quantity: b.quantity,
    amountSen: b.amountSen,
    bookedByFirstName: firstName(b.payer.name),
    participants: b.participants,
    status: b.status,
    overall,
    paymentMethod: b.paymentMethod,
    fpxBank: b.fpxBank,
    paidAt: b.paidAt,
    createdAt: b.createdAt,
    timeline: [
      { key: 'dibayar', label: 'Bayaran diterima', detail: paid ? `${b.paymentMethod}${b.fpxBank ? ` · ${b.fpxBank}` : ''} · ${packageShort[b.packageType]}` : null, at: b.paidAt, done: paid },
      { key: 'diagih', label: 'Diagih ke haiwan', detail: animals.length ? animalLine : null, at: animals.length ? b.paidAt : null, done: paid && animals.length > 0 },
      { key: 'disembelih', label: 'Disembelih', detail: allSlaughtered ? `Video & foto tersedia` : `Dijadualkan ${fmtDate(p.slaughterStart)}`, at: allSlaughtered ? slaughterAt : null, done: allSlaughtered },
      { key: 'diagihkan', label: 'Diagihkan', detail: allDistributed ? (fallbackReports[0]?.location ?? 'Laporan agihan sedang disemak') : null, at: allDistributed ? distributedAt : null, done: allDistributed },
    ],
    animals: animals.map((a) => ({ tag: a.tag, type: a.type, sharesFilled: a.sharesFilled, status: a.status, media: d.media.filter((m) => m.animalTag === a.tag && m.state === 'dimuat_naik') })),
    reports: reports.length ? reports : allDistributed ? fallbackReports : [],
    certificates: b.participants.map((pt, i) => ({ n: i + 1, name: pt.name, animalTag: pt.animalTag, shareNo: pt.shareNo, available: allSlaughtered })),
  }
}

export const findBooking = (d: DB, ref: string) => d.bookings.find((b) => b.ref === ref.toUpperCase())
export { db }
