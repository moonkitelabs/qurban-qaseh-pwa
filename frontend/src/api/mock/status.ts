import { db, tx } from '@/store/db'
import { parseRefToken } from '@/lib/ids'
import { maskEmail } from '@/lib/mask'
import { DEMO_OTP } from '@/lib/otp'
import { normaliseEmail, normalisePhone } from '@/lib/validators'
import type { BookingStatusView, CertificateView, ResendStatusLinkInput, StatusLookupInput } from '../types'
import { delay, fail, findBooking, statusView } from './_util'

/** GET /api/status/{ref}-{token} — no sign-in; the random token is the key. */
export async function getStatus(refToken: string): Promise<BookingStatusView> {
  await delay()
  const parsed = parseRefToken(refToken)
  const d = db()
  const b = parsed && findBooking(d, parsed.ref)
  if (!parsed || !b || b.token !== parsed.token.toLowerCase()) return fail('NOT_FOUND', 'Pautan tidak sah.', 404)
  return statusView(d, b)
}

/** The booking matches if the email or phone given is the one used for it. */
function matches(b: { payer: { email: string; phone: string } }, emailOrPhone: string) {
  const v = emailOrPhone.trim()
  if (v.includes('@')) return normaliseEmail(v) === normaliseEmail(b.payer.email)
  const digits = normalisePhone(v)
  return digits.length >= 9 && digits === normalisePhone(b.payer.phone)
}

/** POST /api/status/lookup — booking ref + the email or phone used → OTP to the booking email. */
export async function lookupStatus(input: StatusLookupInput): Promise<{ emailMasked: string }> {
  await delay()
  return tx((d) => {
    const b = findBooking(d, input.ref.trim())
    if (!b || !matches(b, input.emailOrPhone)) return fail('NOT_FOUND', 'Rujukan tempahan dan e-mel atau no. telefon tidak sepadan.', 404)
    d.otps = d.otps.filter((o) => !(o.purpose === 'status_lookup' && o.ref === b.ref))
    d.otps.push({ purpose: 'status_lookup', subject: b.payer.email, ref: b.ref, expiresAt: new Date(Date.now() + 600000).toISOString() })
    return { emailMasked: maskEmail(b.payer.email) }
  })
}

/** POST /api/status/lookup/otp → status URL */
export async function confirmLookupOtp(input: { ref: string; code: string }): Promise<{ statusPath: string }> {
  await delay()
  const d = db()
  const b = findBooking(d, input.ref.trim())
  const otp = d.otps.find((o) => o.purpose === 'status_lookup' && o.ref === b?.ref)
  if (!b || !otp) return fail('OTP_EXPIRED', 'Kod telah tamat tempoh. Minta kod baharu.', 422)
  if (input.code !== DEMO_OTP) return fail('OTP_INVALID', 'Kod OTP tidak betul.', 422)
  tx((dd) => { dd.otps = dd.otps.filter((o) => !(o.purpose === 'status_lookup' && o.ref === b.ref)) })
  return { statusPath: statusView(d, b).statusPath }
}

/** POST /api/status/resend-link {ref, email} — emails the private status link to the booking email (if they match). */
export async function resendStatusLink(input: ResendStatusLinkInput): Promise<{ emailMasked: string }> {
  await delay()
  const b = findBooking(db(), input.ref.trim())
  if (!b || normaliseEmail(input.email) !== normaliseEmail(b.payer.email)) return fail('NOT_FOUND', 'Rujukan tempahan dan e-mel tidak sepadan.', 404)
  return { emailMasked: maskEmail(b.payer.email) }
}

/** GET /api/certificates/{ref}/{n}?t={token} */
export async function getCertificate(ref: string, n: number, token: string): Promise<CertificateView> {
  await delay(200, 400)
  const d = db()
  const b = findBooking(d, ref)
  if (!b || b.token !== token) return fail('NOT_FOUND', 'Pautan sijil tidak sah.', 404)
  const v = statusView(d, b)
  const c = v.certificates.find((x) => x.n === n)
  if (!c) return fail('NOT_FOUND', 'Sijil tidak dijumpai.', 404)
  if (!c.available) return fail('CONFLICT', 'Sijil akan tersedia selepas haiwan disembelih.', 409)
  const animalSlaughter = d.events.find((e) => e.subjectType === 'animal' && e.subjectId === c.animalTag && e.status === 'disembelih')
  return {
    ref: b.ref, n, name: c.name, animalTag: c.animalTag, shareNo: c.shareNo, programmeTitle: v.programme.title, country: v.programme.country,
    slaughterDate: animalSlaughter?.at ?? null, bookedByFirstName: v.bookedByFirstName, statusPath: v.statusPath,
    implementerName: v.implementerName, organiserName: d.settings.organiser.name,
  }
}
