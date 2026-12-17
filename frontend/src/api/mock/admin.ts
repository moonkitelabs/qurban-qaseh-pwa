import { db, tx, nextId } from '@/store/db'
import { summariseCommissions } from '@/lib/commission'
import { fmtMonth } from '@/lib/format'
import type { AdminSummary, AuditLog, ListQuery, Paginated, User } from '../types'
import { audit, currentSeasonProgrammeIds, customerSeasonSplit, delay, fail, paginate, requireRole } from './_util'

/** GET /api/admin/summary */
export async function getAdminSummary(): Promise<AdminSummary> {
  await delay()
  requireRole('admin')
  const d = db()
  const season = currentSeasonProgrammeIds(d)
  const seasonBookings = d.bookings.filter((b) => season.has(b.programmeId))
  const paid = seasonBookings.filter((b) => b.status === 'dibayar')
  const collected = paid.reduce((s, b) => s + b.amountSen, 0)
  const fromAgents = paid.filter((b) => b.source === 'rujukan_agen').reduce((s, b) => s + b.amountSen, 0)
  const months: { month: string; salesSen: number }[] = []
  const now = new Date()
  for (let i = 3; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
    months.push({ month: fmtMonth(m), salesSen: paid.filter((b) => b.paidAt!.slice(0, 7) === key).reduce((s, b) => s + b.amountSen, 0) })
  }
  const customers = customerSeasonSplit(d)
  return {
    collectedSen: collected, bookings: seasonBookings.length, paidBookings: paid.length,
    uniqueCustomers: customers.unique, returningCustomers: customers.returning,
    agentSharePct: collected ? (fromAgents / collected) * 100 : 0, pendingApplications: d.agents.filter((a) => a.status === 'menunggu').length,
    commissionOutstandingSen: summariseCommissions(d.commissions).outstandingSen,
    byMonth: months, bySource: [{ label: 'Carian / terus', salesSen: collected - fromAgents }, { label: 'Rujukan agen', salesSen: fromAgents }],
    recent: d.audit.slice(0, 8),
    health: [
      { name: 'Gerbang bayaran', status: 'Beroperasi', detail: `${d.settings.payment.gatewayMode === 'sandbox' ? 'Mod sandbox' : 'Mod live'} · FPX & DuitNow QR` },
      { name: 'Perkhidmatan e-mel', status: 'Beroperasi', detail: 'OTP & resit dihantar' },
      { name: 'Storan media', status: 'Beroperasi', detail: 'Spaces SGP1 · peribadi' },
    ],
  }
}

// ---------- Users ----------

/** GET /api/admin/users */
export async function listUsers(): Promise<User[]> {
  await delay()
  requireRole('admin')
  return db().users
}

/** POST /api/admin/users (invite) */
export async function inviteUser(input: { name: string; email: string; role: User['role']; linkedId: string | null }): Promise<User> {
  await delay()
  requireRole('admin')
  return tx((d) => {
    if (d.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) return fail('VALIDATION_ERROR', 'E-mel telah didaftarkan.', 422, { email: 'Telah wujud' })
    const u: User = { id: nextId(d, 'usr'), ...input, active: true, lastLoginAt: null }
    d.users.push(u)
    audit(d, `Jemput pengguna ${input.email}`, `Peranan: ${input.role}`)
    return u
  })
}

/** POST /api/admin/users/{id}/deactivate | /activate */
export async function setUserActive(id: string, active: boolean): Promise<User> {
  await delay()
  requireRole('admin')
  return tx((d) => {
    const u = d.users.find((x) => x.id === id)
    if (!u) return fail('NOT_FOUND', 'Pengguna tidak dijumpai.', 404)
    u.active = active
    audit(d, `${active ? 'Aktifkan' : 'Nyahaktifkan'} pengguna ${u.email}`, u.role)
    return u
  })
}

/** POST /api/admin/users/{id}/reset */
export async function resetUserAccess(id: string): Promise<{ sentTo: string }> {
  await delay()
  requireRole('admin')
  return tx((d) => {
    const u = d.users.find((x) => x.id === id)
    if (!u) return fail('NOT_FOUND', 'Pengguna tidak dijumpai.', 404)
    audit(d, `Set semula akses ${u.email}`, 'Pautan set semula dihantar')
    return { sentTo: u.email }
  })
}

/** GET /api/admin/audit-logs */
export async function listAuditLogs(q: ListQuery & { role?: string } = {}): Promise<Paginated<AuditLog>> {
  await delay()
  requireRole('admin')
  const rows = db().audit.filter((a) => !q.role || a.role === q.role)
  return paginate(rows, { sort: '-at', ...q }, ['action', 'detail', 'user'])
}
