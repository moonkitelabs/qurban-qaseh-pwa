import { db, tx } from '@/store/db'
import { payoutCandidate } from '@/lib/commission'
import { payoutId } from '@/lib/ids'
import type { CommissionPayout, PayoutStatement, PayoutView, Settings } from '../types'
import { audit, delay, fail, requireRole } from './_util'
import type { DB } from '@/data/seed'

const view = (d: DB, p: CommissionPayout): PayoutView => {
  const a = d.agents.find((x) => x.code === p.agentCode)
  return { ...p, orgName: a?.orgName ?? p.agentCode, bankAccountMasked: a?.bankAccountMasked ?? '', bankName: a?.bankName ?? '' }
}

/** GET /api/admin/commission-settings */
export async function getCommissionSettings(): Promise<Settings['commission'] & { specialRates: { code: string; orgName: string; rate: number }[] }> {
  await delay()
  requireRole('admin', 'penganjur')
  const d = db()
  return { ...d.settings.commission, specialRates: d.agents.filter((a) => a.specialRate != null).map((a) => ({ code: a.code, orgName: a.orgName, rate: a.specialRate! })) }
}

/** PUT /api/admin/commission-settings — future commissions only. */
export async function updateCommissionSettings(input: Partial<Settings['commission']>): Promise<Settings['commission']> {
  await delay()
  requireRole('admin')
  if (input.defaultRate != null && (input.defaultRate < 0 || input.defaultRate > 30)) fail('VALIDATION_ERROR', 'Kadar mesti antara 0% dan 30%.', 422)
  return tx((d) => {
    const before = d.settings.commission
    if (input.defaultRate != null && input.defaultRate !== before.defaultRate) audit(d, `Tukar kadar komisen ${before.defaultRate}% → ${input.defaultRate}%`, 'Kadar lalai · terpakai untuk komisen akan datang sahaja')
    if (input.minimumPayoutSen != null && input.minimumPayoutSen !== before.minimumPayoutSen) audit(d, 'Tukar bayaran minimum komisen', `RM ${before.minimumPayoutSen / 100} → RM ${input.minimumPayoutSen / 100}`)
    d.settings.commission = { ...before, ...input }
    return d.settings.commission
  })
}

/** GET /api/penganjur/payouts */
export async function listPayouts(): Promise<PayoutView[]> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  return [...d.payouts].sort((a, b) => b.periodStart.localeCompare(a.periodStart) || a.agentCode.localeCompare(b.agentCode)).map((p) => view(d, p))
}

/** POST /api/penganjur/payouts/generate — groups accrued commission up to the end of last month. */
export async function generatePayouts(): Promise<{ created: number; rolledOver: string[] }> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const now = new Date()
    const periodEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)
    const periodStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    let created = 0
    const rolledOver: string[] = []
    for (const a of d.agents) {
      const c = payoutCandidate(d.commissions, a.code, periodEnd, d.settings.commission.minimumPayoutSen)
      if (!c.lines.length) continue
      if (!c.eligible) { rolledOver.push(a.code); continue }
      d.seq.payout += 1
      const id = payoutId(d.seq.payout, now.getFullYear())
      d.payouts.push({ id, agentCode: a.code, periodStart: periodStart.toISOString(), periodEnd: periodEnd.toISOString(), amountSen: c.amountSen, bookingCount: c.lines.length, status: 'dijadualkan', scheduledFor: new Date(now.getFullYear(), now.getMonth(), 25, 10).toISOString(), paidAt: null, bankRef: null })
      c.lines.forEach((l) => { const x = d.commissions.find((k) => k.id === l.id)!; x.status = 'dalam_bayaran'; x.payoutId = id })
      created++
    }
    audit(d, 'Jana bayaran komisen', `${created} bayaran dijadualkan${rolledOver.length ? ` · bawa ke bulan depan: ${rolledOver.join(', ')}` : ''}`)
    return { created, rolledOver }
  })
}

/** POST /api/penganjur/payouts/{id}/record-payment */
export async function recordPayout(id: string, input: { paidAt: string; bankRef: string }): Promise<PayoutView> {
  await delay()
  requireRole('penganjur')
  if (!input.bankRef.trim()) fail('VALIDATION_ERROR', 'Masukkan rujukan bank.', 422, { bankRef: 'Wajib' })
  return tx((d) => {
    const p = d.payouts.find((x) => x.id === id)
    if (!p) return fail('NOT_FOUND', 'Bayaran tidak dijumpai.', 404)
    p.status = 'dibayar'
    p.paidAt = new Date(input.paidAt).toISOString()
    p.bankRef = input.bankRef.trim()
    d.commissions.filter((c) => c.payoutId === id).forEach((c) => (c.status = 'dibayar'))
    audit(d, `Rekod bayaran komisen ${id}`, `${p.agentCode} · rujukan bank ${p.bankRef}`)
    return view(d, p)
  })
}

/** POST /api/penganjur/payouts/mark-all-paid */
export async function markAllPaid(input: { paidAt: string; bankRefPrefix: string }): Promise<{ updated: number }> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const due = d.payouts.filter((p) => p.status === 'dijadualkan')
    due.forEach((p, i) => {
      p.status = 'dibayar'
      p.paidAt = new Date(input.paidAt).toISOString()
      p.bankRef = `${input.bankRefPrefix || 'IBG'}-${String(i + 1).padStart(2, '0')}`
      d.commissions.filter((c) => c.payoutId === p.id).forEach((c) => (c.status = 'dibayar'))
    })
    audit(d, 'Tandakan semua bayaran komisen sebagai dibayar', `${due.length} bayaran`)
    return { updated: due.length }
  })
}

/** GET /api/penganjur/payouts/{id}/statement, GET /api/agen/payouts/{id}/statement */
export async function getPayoutStatement(id: string): Promise<PayoutStatement> {
  await delay()
  const s = requireRole('penganjur', 'admin', 'agen')
  const d = db()
  const p = d.payouts.find((x) => x.id === id)
  if (!p || (s.role === 'agen' && p.agentCode !== s.subjectId)) return fail('NOT_FOUND', 'Penyata tidak dijumpai.', 404)
  const lines = d.commissions.filter((c) => c.payoutId === id).map((c) => {
    const b = d.bookings.find((x) => x.ref === c.bookingRef)!
    return { ref: c.bookingRef, date: c.earnedAt, programmeTitle: d.programmes.find((x) => x.id === b.programmeId)?.title ?? '', baseSen: c.baseSen, rate: c.rate, amountSen: c.amountSen }
  }).sort((a, b) => a.date.localeCompare(b.date))
  return { payout: view(d, p), lines, organiser: d.settings.organiser }
}
