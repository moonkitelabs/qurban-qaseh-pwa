import { db, tx } from '@/store/db'
import type { DB } from '@/data/seed'
import { DEMO_OTP } from '@/lib/otp'
import { EMAIL_RE, normaliseEmail } from '@/lib/validators'
import { setSession } from '../session'
import type { BookingStatusView, CustomerFilters, CustomerOtpInput, CustomerOtpVerifyInput, CustomerOtpVerifyResult, CustomerRow, PackageType, Paginated } from '../types'
import { delay, expireStale, fail, paginate, requireRole, statusView } from './_util'

const THIRTY_DAYS = 30 * 24 * 3600 * 1000

// ---------- Tempahan saya (email OTP; no account, no password) ----------

/** POST /api/customers/otp — always 200, so it never reveals whether an email has bookings. */
export async function requestCustomerOtp(input: CustomerOtpInput): Promise<{ sent: true }> {
  await delay()
  const email = normaliseEmail(input.email)
  if (!EMAIL_RE.test(email)) return fail('VALIDATION_ERROR', 'Alamat e-mel tidak sah.', 422, { email: 'E-mel tidak sah' })
  tx((d) => {
    d.otps = d.otps.filter((o) => !(o.purpose === 'customer_login' && o.subject === email))
    d.otps.push({ purpose: 'customer_login', subject: email, expiresAt: new Date(Date.now() + 10 * 60000).toISOString() })
  })
  return { sent: true }
}

/** POST /api/customers/otp/verify → customer token (30 days on this device). */
export async function verifyCustomerOtp(input: CustomerOtpVerifyInput): Promise<CustomerOtpVerifyResult> {
  await delay()
  const email = normaliseEmail(input.email)
  const result = tx((d) => {
    const otp = d.otps.find((o) => o.purpose === 'customer_login' && o.subject === email)
    if (!otp || new Date(otp.expiresAt).getTime() < Date.now()) return fail('OTP_EXPIRED', 'Kod telah tamat tempoh. Minta kod baharu.', 422)
    if (input.code !== DEMO_OTP) return fail('OTP_INVALID', 'Kod OTP tidak betul. Sila cuba lagi.', 422)
    d.otps = d.otps.filter((o) => o !== otp)
    const c = d.customers.find((x) => x.email === email)
    return { token: `mock.pelanggan.${Date.now().toString(36)}`, email, name: c?.name ?? null }
  })
  setSession({ token: result.token, role: 'pelanggan', subjectId: email, name: result.name ?? email, expiresAt: new Date(Date.now() + THIRTY_DAYS).toISOString() })
  return result
}

const myBookings = (d: DB, email: string) => {
  const c = d.customers.find((x) => x.email === email)
  return c ? d.bookings.filter((b) => b.customerId === c.id) : []
}

/** GET /api/me/bookings — every booking made with this email, newest first. */
export async function listMyBookings(): Promise<BookingStatusView[]> {
  await delay()
  const s = requireRole('pelanggan')
  return tx((d) => {
    expireStale(d)
    return myBookings(d, s.subjectId!).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => statusView(d, b))
  })
}

/** GET /api/me/bookings/{ref} */
export async function getMyBooking(ref: string): Promise<BookingStatusView> {
  await delay()
  const s = requireRole('pelanggan')
  const d = db()
  const b = myBookings(d, s.subjectId!).find((x) => x.ref === ref.toUpperCase())
  if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai untuk e-mel ini.', 404)
  return statusView(d, b)
}

/** GET /api/me/saved-names — participant names from this customer's paid bookings. */
export async function getSavedNames(): Promise<string[]> {
  await delay(100, 250)
  const s = requireRole('pelanggan')
  return db().customers.find((c) => c.email === s.subjectId)?.savedNames ?? []
}

/** GET /api/me/bookings/{ref}/rebook — package and names of a past booking, to pre-fill the form. */
export async function getRebookTemplate(ref: string): Promise<{ programmeSlug: string | null; packageType: PackageType; quantity: number; names: string[] }> {
  await delay(100, 250)
  const s = requireRole('pelanggan')
  const d = db()
  const b = myBookings(d, s.subjectId!).find((x) => x.ref === ref.toUpperCase())
  if (!b) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
  const p = d.programmes.find((x) => x.id === b.programmeId)!
  const open = p.status === 'dibuka' ? p : d.programmes.find((x) => x.status === 'dibuka' && x.country === p.country) ?? null
  return { programmeSlug: open?.slug ?? null, packageType: b.packageType, quantity: b.quantity, names: b.participants.map((x) => x.name) }
}

// ---------- Penganjur (full) and Admin (read-only) ----------

export function customerRows(d: DB): CustomerRow[] {
  return d.customers.map((c) => {
    const mine = d.bookings.filter((b) => b.customerId === c.id)
    const paid = mine.filter((b) => b.status === 'dibayar').sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const seasons = paid.map((b) => d.programmes.find((p) => p.id === b.programmeId)?.season).filter(Boolean) as string[]
    return {
      id: c.id, name: c.name, email: c.email, phone: c.phone, marketingConsent: c.marketingConsent,
      bookings: mine.length, totalPaidSen: paid.reduce((s, b) => s + b.amountSen, 0),
      lastSeason: seasons.sort().pop() ?? null, source: paid[0]?.agentCode ?? mine[0]?.agentCode ?? 'carian_terus',
      firstBookingAt: c.firstBookingAt, lastBookingAt: c.lastBookingAt,
    }
  })
}

function filterCustomers(d: DB, f: CustomerFilters) {
  return customerRows(d)
    .filter((c) => !f.source || (f.source === 'agen' ? c.source !== 'carian_terus' : c.source === f.source))
    .filter((c) => !f.consent || (f.consent === 'ya') === c.marketingConsent)
    .filter((c) => !f.season || c.lastSeason === f.season)
}

/** GET /api/penganjur/customers */
export async function listCustomers(f: CustomerFilters & { sort?: string } = {}): Promise<Paginated<CustomerRow>> {
  await delay()
  requireRole('penganjur')
  return paginate(filterCustomers(db(), f), { sort: '-lastBookingAt', ...f }, ['name', 'email', 'phone'])
}

/** GET /api/admin/customers (read-only copy) */
export async function listCustomersAdmin(f: CustomerFilters & { sort?: string } = {}): Promise<Paginated<CustomerRow>> {
  await delay()
  requireRole('admin')
  return paginate(filterCustomers(db(), f), { sort: '-lastBookingAt', ...f }, ['name', 'email', 'phone'])
}
