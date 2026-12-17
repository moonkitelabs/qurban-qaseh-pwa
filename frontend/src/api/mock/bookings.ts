import { db, tx, nextId } from '@/store/db'
import type { DB } from '@/data/seed'
import { bookingRef, randomToken } from '@/lib/ids'
import { namesFor, unitsFor } from '@/lib/allocation'
import { nameValid } from '@/lib/validators'
import type { BookingDetail, BookingFilters, BookingRow, CreateBookingInput, CreateBookingResult, Paginated, ParticipatingMember } from '../types'
import { audit, currentSeasonProgrammeIds, delay, expireStale, fail, findBooking, paginate, requireRole } from './_util'

/** POST /api/bookings — member token required. Price and quota come from the server, never the client. */
export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  await delay(300, 600)
  const s = requireRole('ahli')
  return tx((d) => {
    expireStale(d)
    const member = d.members.find((m) => m.membershipNo === s.subjectId)
    if (!member || member.status !== 'aktif') return fail('FORBIDDEN', 'Hanya ahli ANGKASA yang aktif boleh menempah.', 403)
    const acc = d.accounts.find((a) => a.membershipNo === s.subjectId)!
    const prg = d.programmes.find((p) => p.slug === input.programmeSlug)
    if (!prg) return fail('NOT_FOUND', 'Program tidak dijumpai.', 404)
    if (prg.status !== 'dibuka' || new Date(prg.closesAt).getTime() < Date.now()) return fail('PROGRAMME_CLOSED', 'Tempahan untuk program ini telah ditutup.', 409)
    const pk = prg.packages.find((p) => p.type === input.packageType)
    if (!pk) return fail('VALIDATION_ERROR', 'Pakej tidak sah.', 422)
    const qty = input.packageType === 'seekor_lembu' ? 1 : Math.max(1, Math.min(input.packageType === 'bahagian_lembu' ? 6 : 5, Math.floor(input.quantity)))
    const names = input.participants.map((n) => n.trim().replace(/\s+/g, ' '))
    if (names.length !== namesFor(input.packageType, qty) || !names.every(nameValid)) return fail('VALIDATION_ERROR', 'Sila lengkapkan semua nama peserta (3–120 aksara).', 422)
    if (pk.quota - pk.sold - pk.held < unitsFor(input.packageType, qty)) return fail('QUOTA_EXCEEDED', 'Kuota pakej ini tidak mencukupi.', 409)
    if (!input.wakalahAccepted) return fail('VALIDATION_ERROR', 'Sila beri persetujuan wakalah.', 422)
    if ((input.paymentMethod === 'FPX' && !d.settings.payment.fpxEnabled) || (input.paymentMethod === 'DuitNow QR' && !d.settings.payment.duitnowEnabled)) return fail('VALIDATION_ERROR', 'Kaedah bayaran tidak tersedia.', 422)
    // Referral: credited only if the code belongs to an active agent right now.
    const agent = input.referralCode ? d.agents.find((a) => a.code === input.referralCode!.toUpperCase() && a.status === 'aktif') : undefined
    d.seq.booking += 1
    const ref = bookingRef(d.seq.booking)
    const now = new Date()
    pk.held += unitsFor(input.packageType, qty)
    d.bookings.push({
      ref, token: randomToken(6), membershipNo: member.membershipNo, programmeId: prg.id, packageType: input.packageType, quantity: qty,
      participants: names.map((name) => ({ name, animalTag: null, shareNo: null })), amountSen: pk.priceSen * qty,
      payer: { name: member.fullName, phone: acc.phone, email: acc.receiptEmail },
      source: agent ? 'rujukan_agen' : 'carian_terus', agentCode: agent?.code ?? null, paymentMethod: input.paymentMethod, fpxBank: null,
      status: 'menunggu_bayaran', createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + d.settings.payment.linkValidityHours * 3600000).toISOString(), paidAt: null, refundedAt: null,
    })
    d.payments.push({ id: nextId(d, 'pay'), bookingRef: ref, amountSen: pk.priceSen * qty, method: input.paymentMethod, bank: null, gatewayRef: `GW${randomToken(10).toUpperCase()}`, createdAt: now.toISOString(), status: 'dicipta' })
    d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: ref, status: 'menunggu_bayaran', at: now.toISOString(), by: member.fullName })
    return { ref, paymentUrl: `/bayar/${ref}`, expiresAt: d.bookings[d.bookings.length - 1].expiresAt }
  })
}

function row(d: DB, b: DB['bookings'][number]): BookingRow {
  const m = d.members.find((x) => x.membershipNo === b.membershipNo)
  const c = d.commissions.find((x) => x.bookingRef === b.ref)
  return { ...b, memberName: m?.fullName ?? b.payer.name, programmeTitle: d.programmes.find((p) => p.id === b.programmeId)?.title ?? '', commissionSen: c && c.status !== 'ditarik_balik' ? c.amountSen : null }
}

export function filterBookings(d: DB, f: BookingFilters) {
  const season = currentSeasonProgrammeIds(d)
  return d.bookings
    .filter((b) => (f.programmeId ? b.programmeId === f.programmeId : season.has(b.programmeId)))
    .filter((b) => !f.status || b.status === f.status)
    .filter((b) => !f.method || b.paymentMethod === f.method)
    .filter((b) => !f.source || b.source === f.source)
    .filter((b) => !f.agentCode || b.agentCode === f.agentCode)
    .filter((b) => !f.membershipNo || b.membershipNo.includes(f.membershipNo.toUpperCase()))
    .filter((b) => !f.from || b.createdAt >= f.from)
    .filter((b) => !f.to || b.createdAt.slice(0, 10) <= f.to)
    .map((b) => row(d, b))
}

/** GET /api/penganjur/bookings */
export async function listBookings(f: BookingFilters & { sort?: string } = {}): Promise<Paginated<BookingRow>> {
  await delay()
  requireRole('penganjur', 'admin')
  return tx((d) => {
    expireStale(d)
    return paginate(filterBookings(d, f), { sort: '-createdAt', ...f }, ['ref', 'memberName', 'membershipNo', 'programmeTitle'])
  })
}

/** GET /api/penganjur/bookings/{ref} */
export async function getBooking(ref: string): Promise<BookingDetail> {
  await delay(150, 300)
  requireRole('penganjur', 'admin')
  const d = db()
  const b = findBooking(d, ref)
  if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
  const m = d.members.find((x) => x.membershipNo === b.membershipNo)
  return {
    ...row(d, b), memberKoperasi: m?.koperasi ?? null,
    events: d.events.filter((e) => e.subjectType === 'booking' && e.subjectId === b.ref).sort((a, c) => a.at.localeCompare(c.at)),
    payments: d.payments.filter((p) => p.bookingRef === b.ref),
    commission: d.commissions.find((c) => c.bookingRef === b.ref) ?? null,
  }
}

/** POST /api/penganjur/bookings/{ref}/refund — manual bank refund; reverses commission and releases shares. */
export async function refundBooking(ref: string, reason: string): Promise<BookingDetail> {
  await delay()
  requireRole('penganjur', 'admin')
  tx((d) => {
    const b = findBooking(d, ref)
    if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
    if (b.status !== 'dibayar') return fail('CONFLICT', 'Hanya tempahan yang telah dibayar boleh dipulangkan.', 409)
    const tags = [...new Set(b.participants.map((p) => p.animalTag).filter(Boolean))]
    const animals = d.animals.filter((a) => a.programmeId === b.programmeId && tags.includes(a.tag))
    if (animals.some((a) => a.status === 'disembelih' || a.status === 'diagihkan')) return fail('CONFLICT', 'Haiwan telah disembelih. Pulangan bayaran tidak boleh dibuat melalui sistem.', 409)
    for (const p of b.participants) {
      const a = animals.find((x) => x.tag === p.animalTag)
      if (a) { a.sharesFilled = Math.max(0, a.sharesFilled - 1); if (a.type === 'lembu') a.status = 'mengisi' }
      p.animalTag = null; p.shareNo = null
    }
    const pk = d.programmes.find((p) => p.id === b.programmeId)?.packages.find((p) => p.type === b.packageType)
    if (pk) pk.sold = Math.max(0, pk.sold - b.quantity)
    b.status = 'dipulangkan'
    b.refundedAt = new Date().toISOString()
    const c = d.commissions.find((x) => x.bookingRef === b.ref)
    if (c) c.status = 'ditarik_balik'
    d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: b.ref, status: 'dipulangkan', at: b.refundedAt, by: 'Penganjur', note: reason })
    audit(d, `Pulangan bayaran ${b.ref}`, `${reason}${c ? ` · komisen ${c.agentCode} ditarik balik` : ''}`)
  })
  return getBooking(ref)
}

/** POST /api/penganjur/bookings/{ref}/resend-email */
export async function resendBookingEmail(ref: string): Promise<{ sentTo: string }> {
  await delay()
  requireRole('penganjur', 'admin')
  const b = findBooking(db(), ref)
  if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
  tx((d) => audit(d, `Hantar semula e-mel ${ref}`, b.payer.email))
  return { sentTo: b.payer.email }
}

/** GET /api/penganjur/members — verified members who booked this season. */
export async function listParticipatingMembers(q: { search?: string; koperasi?: string; page?: number; perPage?: number; sort?: string } = {}): Promise<Paginated<ParticipatingMember>> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  const season = currentSeasonProgrammeIds(d)
  const map = new Map<string, ParticipatingMember>()
  for (const b of d.bookings) {
    if (b.status !== 'dibayar' || !season.has(b.programmeId)) continue
    const m = d.members.find((x) => x.membershipNo === b.membershipNo)!
    const acc = d.accounts.find((a) => a.membershipNo === b.membershipNo)
    const cur = map.get(b.membershipNo) ?? { membershipNo: b.membershipNo, fullName: m.fullName, koperasi: m.koperasi, bookings: 0, totalPaidSen: 0, marketingConsent: acc?.marketingConsent ?? false, email: acc?.receiptEmail ?? m.email }
    cur.bookings++
    cur.totalPaidSen += b.amountSen
    map.set(b.membershipNo, cur)
  }
  const rows = [...map.values()].filter((r) => !q.koperasi || (q.koperasi === '__none' ? !r.koperasi : r.koperasi === q.koperasi))
  return paginate(rows, { sort: '-totalPaidSen', ...q }, ['membershipNo', 'fullName', 'koperasi'])
}
