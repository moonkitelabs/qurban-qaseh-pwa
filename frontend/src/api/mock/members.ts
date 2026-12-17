import { db, tx } from '@/store/db'
import type { BookingStatusView, MemberProfile, UpdateMeInput } from '../types'
import { profileFor } from './auth'
import { delay, expireStale, fail, requireRole, statusView } from './_util'
import { EMAIL_RE } from '@/lib/validators'

/** GET /api/me */
export async function getMe(): Promise<MemberProfile> {
  await delay(150, 300)
  const s = requireRole('ahli')
  return profileFor(db(), s.subjectId!)
}

/** PATCH /api/me */
export async function updateMe(input: UpdateMeInput): Promise<MemberProfile> {
  await delay()
  const s = requireRole('ahli')
  if (input.receiptEmail !== undefined && !EMAIL_RE.test(input.receiptEmail)) fail('VALIDATION_ERROR', 'Alamat e-mel tidak sah.', 422, { receiptEmail: 'E-mel tidak sah' })
  return tx((d) => {
    const acc = d.accounts.find((a) => a.membershipNo === s.subjectId)!
    Object.assign(acc, Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)))
    return profileFor(d, s.subjectId!)
  })
}

/** GET /api/me/bookings */
export async function listMyBookings(): Promise<BookingStatusView[]> {
  await delay()
  const s = requireRole('ahli')
  return tx((d) => {
    expireStale(d)
    return d.bookings
      .filter((b) => b.membershipNo === s.subjectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((b) => statusView(d, b))
  })
}

/** GET /api/me/bookings/{ref} */
export async function getMyBooking(ref: string): Promise<BookingStatusView> {
  await delay()
  const s = requireRole('ahli')
  const d = db()
  const b = d.bookings.find((x) => x.ref === ref && x.membershipNo === s.subjectId)
  if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai dalam akaun anda.', 404)
  return statusView(d, b)
}

/** GET /api/me/saved-names */
export async function getSavedNames(): Promise<string[]> {
  await delay(100, 250)
  const s = requireRole('ahli')
  return db().accounts.find((a) => a.membershipNo === s.subjectId)?.savedNames ?? []
}

/** GET /api/me/bookings/{ref}/rebook — names and package of a past booking, to pre-fill the form. */
export async function getRebookTemplate(ref: string): Promise<{ programmeSlug: string | null; packageType: string; quantity: number; names: string[] }> {
  await delay(100, 250)
  const s = requireRole('ahli')
  const d = db()
  const b = d.bookings.find((x) => x.ref === ref && x.membershipNo === s.subjectId)
  if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
  const p = d.programmes.find((x) => x.id === b.programmeId)!
  const open = p.status === 'dibuka' ? p : d.programmes.find((x) => x.status === 'dibuka' && x.country === p.country) ?? null
  return { programmeSlug: open?.slug ?? null, packageType: b.packageType, quantity: b.quantity, names: b.participants.map((x) => x.name) }
}
