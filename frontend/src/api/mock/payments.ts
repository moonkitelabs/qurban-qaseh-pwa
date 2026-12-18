import { db, tx, nextId } from '@/store/db'
import { allocate } from '@/lib/allocation'
import { computeCommissionSen, rateFor } from '@/lib/commission'
import { randomToken, statusPath } from '@/lib/ids'
import type { CreateBookingResult, GatewayBooking, Paginated, PaymentMethod, PaymentResult, SimulateGatewayInput, TransactionFilters, TransactionRow } from '../types'
import { delay, expireStale, fail, findBooking, paginate, requireRole } from './_util'
import type { DB } from '@/data/seed'

/** Mock gateway only: the hosted bill page reads the bill. */
export async function getGatewayBill(ref: string): Promise<GatewayBooking> {
  await delay(200, 400)
  return tx((d) => {
    expireStale(d)
    const b = findBooking(d, ref)
    if (!b) return fail('NOT_FOUND', 'Bil tidak dijumpai.', 404)
    return { ref: b.ref, amountSen: b.amountSen, method: b.paymentMethod, recipientName: d.settings.payment.recipientName, programmeTitle: d.programmes.find((p) => p.id === b.programmeId)!.title, expiresAt: b.expiresAt, status: b.status }
  })
}

/**
 * Mock gateway only: the bank/QR page's Berjaya/Gagal buttons. In production this is the
 * gateway's signed webhook to POST /api/webhooks/payments/{gateway}, processed idempotently.
 */
export async function simulateGateway(input: SimulateGatewayInput): Promise<{ returnUrl: string }> {
  await delay(500, 900)
  tx((d) => {
    expireStale(d)
    const b = findBooking(d, input.ref)
    if (!b) return fail('NOT_FOUND', 'Bil tidak dijumpai.', 404)
    if (b.status !== 'menunggu_bayaran') return // idempotent: already processed
    const prg = d.programmes.find((p) => p.id === b.programmeId)!
    const pk = prg.packages.find((p) => p.type === b.packageType)!
    const pay = d.payments.filter((p) => p.bookingRef === b.ref).pop()!
    const nowIso = new Date().toISOString()
    b.paymentMethod = input.method
    b.fpxBank = input.method === 'FPX' ? input.bank ?? null : null
    pay.method = input.method
    pay.bank = b.fpxBank
    pay.createdAt = nowIso
    pk.held = Math.max(0, pk.held - b.quantity)
    if (input.outcome === 'gagal') {
      b.status = 'gagal'
      pay.status = 'gagal'
      d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: b.ref, status: 'gagal', at: nowIso, by: 'Gerbang bayaran' })
      return
    }
    // paid → allocate → commission → status events → (emails queued)
    pay.status = 'berjaya'
    b.status = 'dibayar'
    b.paidAt = nowIso
    pk.sold += b.quantity
    const res = allocate({ programme: prg, packageType: b.packageType, names: b.participants.map((p) => p.name), animals: d.animals, nowIso, idFn: () => nextId(d, 'ani'), retiredTags: d.retiredTags, takenShares: (tag) => d.bookings.filter((x) => x.status === 'dibayar').flatMap((x) => x.participants.filter((p) => p.animalTag === tag).map((p) => p.shareNo)) })
    d.animals = res.animals
    b.participants = res.participants
    d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: b.ref, status: 'dibayar', at: nowIso, by: 'Gerbang bayaran' })
    d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: b.ref, status: 'diagih', at: nowIso, by: 'Sistem', note: [...new Set(res.participants.map((p) => p.animalTag))].join(', ') })
    if (b.agentCode) {
      const agent = d.agents.find((a) => a.code === b.agentCode)
      const rate = rateFor(agent, d.settings)
      d.commissions.push({ id: nextId(d, 'kom'), bookingRef: b.ref, agentCode: b.agentCode, baseSen: b.amountSen, rate, amountSen: computeCommissionSen(b.amountSen, rate), status: 'terkumpul', payoutId: null, earnedAt: nowIso })
    }
    const cu = d.customers.find((c) => c.id === b.customerId)
    if (cu) for (const p of b.participants) if (!cu.savedNames.includes(p.name)) cu.savedNames.push(p.name)
  })
  // Like a real gateway's signed return URL, it carries the booking's private token.
  const b = findBooking(db(), input.ref)
  return { returnUrl: `/bayar/${input.ref}/keputusan?t=${b?.token ?? ''}` }
}

/** GET /api/bookings/{ref}/payment-result?t={token} — no auth; the private token is the key. Read-only: the confirmation came from the webhook. */
export async function getPaymentResult(ref: string, token: string): Promise<PaymentResult> {
  await delay(400, 700)
  return tx((d) => {
    expireStale(d)
    const b = findBooking(d, ref)
    if (!b || b.token !== token) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
    return { ref: b.ref, status: b.status, amountSen: b.amountSen, method: b.paymentMethod, bank: b.fpxBank, statusPath: b.status === 'dibayar' ? statusPath(b.ref, b.token) : null, programmeTitle: d.programmes.find((p) => p.id === b.programmeId)!.title, receiptEmail: b.payer.email, paidAt: b.paidAt }
  })
}

/** POST /api/bookings/{ref}/retry-payment {token, payment_method} — after a failure, try again (optionally with another method). */
export async function retryPayment(ref: string, token: string, method: PaymentMethod): Promise<CreateBookingResult> {
  await delay()
  return tx((d) => {
    expireStale(d)
    const b = findBooking(d, ref)
    if (!b || b.token !== token) return fail('NOT_FOUND', 'Tempahan tidak dijumpai.', 404)
    if (b.status === 'dibayar') return fail('CONFLICT', 'Tempahan ini telah dibayar.', 409)
    if (b.status === 'tamat_tempoh') return fail('PAYMENT_EXPIRED', 'Pautan bayaran telah tamat tempoh. Sila buat tempahan baharu.', 410)
    const pk = d.programmes.find((p) => p.id === b.programmeId)!.packages.find((p) => p.type === b.packageType)!
    if (b.status === 'gagal') {
      if (pk.quota - pk.sold - pk.held < b.quantity) return fail('QUOTA_EXCEEDED', 'Kuota pakej ini telah penuh.', 409)
      pk.held += b.quantity
    }
    b.status = 'menunggu_bayaran'
    b.paymentMethod = method
    const nowIso = new Date().toISOString()
    d.payments.push({ id: nextId(d, 'pay'), bookingRef: b.ref, amountSen: b.amountSen, method, bank: null, gatewayRef: `GW${randomToken(10).toUpperCase()}`, createdAt: nowIso, status: 'dicipta' })
    d.events.push({ id: nextId(d, 'ev'), subjectType: 'booking', subjectId: b.ref, status: 'menunggu_bayaran', at: nowIso, by: b.payer.name, note: `Cuba semula · ${method}` })
    return { ref: b.ref, token: b.token, paymentUrl: `/bayar/${b.ref}`, expiresAt: b.expiresAt }
  })
}

export function transactionRows(d: DB, f: TransactionFilters) {
  return d.payments
    .map((p): TransactionRow | null => {
      const b = d.bookings.find((x) => x.ref === p.bookingRef)
      if (!b) return null
      const cu = d.customers.find((x) => x.id === b.customerId)
      return { ...p, customerName: cu?.name ?? b.payer.name, customerEmail: cu?.email ?? b.payer.email, programmeTitle: d.programmes.find((x) => x.id === b.programmeId)?.title ?? '', programmeId: b.programmeId, source: b.source, agentCode: b.agentCode, bookingStatus: b.status }
    })
    .filter((r): r is TransactionRow => !!r)
    .filter((r) => !f.programmeId || r.programmeId === f.programmeId)
    .filter((r) => !f.method || r.method === f.method)
    .filter((r) => !f.source || r.source === f.source)
    .filter((r) => !f.agentCode || r.agentCode === f.agentCode)
    .filter((r) => !f.status || r.status === f.status)
    .filter((r) => !f.from || r.createdAt >= f.from)
    .filter((r) => !f.to || r.createdAt.slice(0, 10) <= f.to)
}

/** GET /api/admin/transactions */
export async function listTransactions(f: TransactionFilters & { sort?: string } = {}): Promise<Paginated<TransactionRow> & { totals: { paidSen: number; count: number } }> {
  await delay()
  requireRole('admin', 'penganjur')
  const rows = tx((d) => { expireStale(d); return transactionRows(d, f) })
  const paid = rows.filter((r) => r.status === 'berjaya' && r.bookingStatus === 'dibayar')
  return { ...paginate(rows, { sort: '-createdAt', ...f }, ['bookingRef', 'customerName', 'customerEmail', 'gatewayRef']), totals: { paidSen: paid.reduce((s, r) => s + r.amountSen, 0), count: paid.length } }
}

