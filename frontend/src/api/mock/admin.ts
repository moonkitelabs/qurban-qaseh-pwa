import { db, tx, nextId } from '@/store/db'
import { MEMBER_LIST_DISPLAY_TOTAL, type DB } from '@/data/seed'
import { summariseCommissions } from '@/lib/commission'
import { fmtMonth } from '@/lib/format'
import { maskIc } from '@/lib/mask'
import { IC_RE, memberNoValid, formatIc } from '@/lib/validators'
import type {
  AdminSummary, AuditLog, ImportFileInput, ImportPreview, ImportPreviewRow, ListQuery, MemberListImport, MemberListSummary,
  MemberRecord, Paginated, User, VerificationAttempt, VerificationFilters, VerificationResult,
} from '../types'
import { audit, currentSeasonProgrammeIds, delay, fail, paginate, requireRole } from './_util'

const SEED_SAMPLE = 503
const displayTotal = (d: DB) => MEMBER_LIST_DISPLAY_TOTAL + (d.members.length - SEED_SAMPLE)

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
  const results: VerificationResult[] = ['berjaya', 'tidak_dijumpai', 'tidak_aktif', 'ic_tidak_padan', 'otp_gagal']
  const ok = d.attempts.filter((a) => a.result === 'berjaya').length
  const lastImport = [...d.imports].sort((a, b) => b.at.localeCompare(a.at))[0]
  return {
    collectedSen: collected, bookings: seasonBookings.length, paidBookings: paid.length,
    verifiedMembers: d.accounts.length, memberListTotalDisplay: displayTotal(d), memberListSample: d.members.length,
    verifiedPct: (d.accounts.length / d.members.length) * 100, verificationSuccessPct: d.attempts.length ? (ok / d.attempts.length) * 100 : 0,
    agentSharePct: collected ? (fromAgents / collected) * 100 : 0, pendingApplications: d.agents.filter((a) => a.status === 'menunggu').length,
    commissionOutstandingSen: summariseCommissions(d.commissions).outstandingSen,
    byMonth: months, bySource: [{ label: 'Carian / terus', salesSen: collected - fromAgents }, { label: 'Rujukan agen', salesSen: fromAgents }],
    verificationResults: results.map((r) => ({ result: r, count: d.attempts.filter((a) => a.result === r).length })),
    recent: d.audit.slice(0, 8),
    health: [
      { name: 'Gerbang bayaran', status: 'Beroperasi', detail: `${d.settings.payment.gatewayMode === 'sandbox' ? 'Mod sandbox' : 'Mod live'} · FPX & DuitNow QR` },
      { name: 'Perkhidmatan e-mel', status: 'Beroperasi', detail: 'OTP & resit dihantar' },
      { name: 'Storan media', status: 'Beroperasi', detail: 'Spaces SGP1 · peribadi' },
      { name: 'Senarai ahli ANGKASA', status: 'Beroperasi', detail: lastImport ? `Dikemas kini ${new Date(lastImport.at).toLocaleDateString('ms-MY')}` : 'Belum diimport' },
    ],
  }
}

/** GET /api/admin/members/summary */
export async function getMemberListSummary(): Promise<MemberListSummary> {
  await delay(150, 300)
  requireRole('admin')
  const d = db()
  const inactive = d.members.filter((m) => m.status !== 'aktif').length
  const lastImport = [...d.imports].sort((a, b) => b.at.localeCompare(a.at))[0]
  return { total: d.members.length, totalDisplay: displayTotal(d), active: d.members.length - inactive, inactive, lastImportAt: lastImport?.at ?? null, verificationMode: d.settings.membership.verificationMode }
}

/** GET /api/admin/members — search by membership no., name or IC (IC compared in full, shown masked). */
export async function searchMembers(q: ListQuery & { status?: string; sort?: string } = {}): Promise<Paginated<MemberRecord>> {
  await delay()
  requireRole('admin')
  const d = db()
  const verified = new Set(d.accounts.map((a) => a.membershipNo))
  const s = (q.search ?? '').trim().toLowerCase()
  const icQuery = s.replace(/\D/g, '')
  const rows: MemberRecord[] = d.members
    .filter((m) => !q.status || m.status === q.status)
    .filter((m) => !s || m.membershipNo.toLowerCase().includes(s) || m.fullName.toLowerCase().includes(s) || (icQuery.length === 12 && m.icNo.replace(/\D/g, '') === icQuery))
    .map(({ icNo, ...m }) => ({ ...m, icMasked: maskIc(icNo), verifiedOnPlatform: verified.has(m.membershipNo) }))
  return paginate(rows, { ...q, search: undefined, sort: q.sort ?? 'membershipNo' })
}

// ---------- Import ----------

const HEADER_MAP: Record<string, ImportPreview['columns'][number]['target']> = {
  no_keahlian: 'membershipNo', membership_no: 'membershipNo', 'no. keahlian': 'membershipNo', no_ahli: 'membershipNo',
  ic: 'ic', no_ic: 'ic', no_kp: 'ic', 'no. kp': 'ic', kad_pengenalan: 'ic',
  nama: 'fullName', full_name: 'fullName', nama_penuh: 'fullName',
  koperasi: 'koperasi', koperasi_name: 'koperasi', organisasi: 'koperasi',
  email: 'email', emel: 'email', 'e-mel': 'email',
  phone: 'phone', telefon: 'phone', no_telefon: 'phone',
  status: 'status', status_keahlian: 'status',
}

function splitCsvLine(line: string) {
  const out: string[] = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false; else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out.map((x) => x.trim())
}

function analyse(d: DB, input: ImportFileInput): ImportPreview & { parsed: ImportPreviewRow[] } {
  const lines = input.content.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) fail('VALIDATION_ERROR', 'Fail kosong atau tiada baris data.', 422)
  const headers = splitCsvLine(lines[0])
  const columns = headers.map((h) => ({ source: h, target: HEADER_MAP[h.toLowerCase().trim()] })).filter((c) => c.target) as ImportPreview['columns']
  const need = ['membershipNo', 'ic', 'fullName', 'status'] as const
  const missing = need.filter((n) => !columns.some((c) => c.target === n))
  if (missing.length) fail('VALIDATION_ERROR', `Lajur wajib tiada: ${missing.join(', ')}`, 422)
  const idx = (t: string) => headers.findIndex((h) => HEADER_MAP[h.toLowerCase().trim()] === t)
  const seen = new Set<string>()
  const parsed: ImportPreviewRow[] = lines.slice(1).map((line, i) => {
    const cells = splitCsvLine(line)
    const get = (t: string) => (idx(t) >= 0 ? cells[idx(t)] ?? '' : '')
    const r: ImportPreviewRow = {
      row: i + 2, membershipNo: get('membershipNo').toUpperCase(), ic: formatIc(get('ic')), fullName: get('fullName'), koperasi: get('koperasi'),
      email: get('email').toLowerCase(), phone: get('phone'), status: get('status').toLowerCase().replace(/\s+/g, '_') || 'aktif', action: 'tambah',
    }
    if (!memberNoValid(r.membershipNo, d.settings.membership.numberRegex)) { r.action = 'ralat'; r.error = 'No. keahlian tidak sah' }
    else if (!IC_RE.test(r.ic)) { r.action = 'ralat'; r.error = 'No. IC tidak sah' }
    else if (!r.fullName) { r.action = 'ralat'; r.error = 'Nama kosong' }
    else if (!['aktif', 'tidak_aktif'].includes(r.status)) { r.action = 'ralat'; r.error = 'Status mesti aktif / tidak_aktif' }
    else if (seen.has(r.membershipNo)) { r.action = 'ralat'; r.error = 'No. keahlian berulang dalam fail' }
    else {
      const ex = d.members.find((m) => m.membershipNo === r.membershipNo)
      if (ex) r.action = ex.icNo === r.ic && ex.fullName === r.fullName && ex.status === r.status && (ex.email === r.email || !r.email) ? 'tiada_perubahan' : 'kemas_kini'
    }
    seen.add(r.membershipNo)
    return r
  })
  const inFile = new Set(parsed.filter((r) => r.action !== 'ralat').map((r) => r.membershipNo))
  const deactivated = input.fullImport ? d.members.filter((m) => m.status === 'aktif' && !inFile.has(m.membershipNo)).length : 0
  return {
    fileName: input.fileName, columns, rows: parsed.slice(0, 10), totalRows: parsed.length, parsed,
    added: parsed.filter((r) => r.action === 'tambah').length, updated: parsed.filter((r) => r.action === 'kemas_kini').length, deactivated,
    errors: parsed.filter((r) => r.action === 'ralat').map((r) => ({ row: r.row, message: r.error! })), fullImport: input.fullImport,
  }
}

/** POST /api/admin/members/imports/preview — parses without writing. */
export async function previewImport(input: ImportFileInput): Promise<ImportPreview> {
  await delay(500, 900)
  requireRole('admin')
  const { parsed, ...p } = analyse(db(), input)
  void parsed
  return p
}

/** POST /api/admin/members/imports — upsert by membership no.; full import deactivates the rest only if ticked. */
export async function confirmImport(input: ImportFileInput): Promise<MemberListImport> {
  await delay(700, 1200)
  const s = requireRole('admin')
  return tx((d) => {
    const a = analyse(d, input)
    const nowIso = new Date().toISOString()
    const inFile = new Set<string>()
    for (const r of a.parsed) {
      if (r.action === 'ralat') continue
      inFile.add(r.membershipNo)
      const rec = { membershipNo: r.membershipNo, icNo: r.ic, fullName: r.fullName, koperasi: r.koperasi || null, email: r.email, phone: r.phone, status: r.status as 'aktif' | 'tidak_aktif', updatedAt: nowIso }
      const ex = d.members.find((m) => m.membershipNo === r.membershipNo)
      if (ex) Object.assign(ex, { ...rec, email: rec.email || ex.email, phone: rec.phone || ex.phone })
      else d.members.push(rec)
    }
    if (input.fullImport) d.members.forEach((m) => { if (!inFile.has(m.membershipNo) && m.status === 'aktif') { m.status = 'tidak_aktif'; m.updatedAt = nowIso } })
    const imp: MemberListImport = { id: nextId(d, 'imp'), fileName: input.fileName, at: nowIso, rows: a.totalRows, added: a.added, updated: a.updated, deactivated: a.deactivated, errors: a.errors.length, by: s.name ?? 'Platform Admin' }
    d.imports.unshift(imp)
    audit(d, `Import senarai ahli ANGKASA: ${a.totalRows.toLocaleString('ms-MY')} rekod`, `${input.fileName} · ${a.added} ditambah · ${a.updated} dikemas kini · ${a.deactivated} dinyahaktif · ${a.errors.length} ralat`)
    return imp
  })
}

/** GET /api/admin/members/imports */
export async function listImports(): Promise<MemberListImport[]> {
  await delay(150, 300)
  requireRole('admin')
  return [...db().imports].sort((a, b) => b.at.localeCompare(a.at))
}

// ---------- Verification log ----------

/** GET /api/admin/verifications */
export async function listVerifications(f: VerificationFilters & { sort?: string } = {}): Promise<Paginated<VerificationAttempt> & { counts: Record<VerificationResult, number>; lockouts: number }> {
  await delay()
  requireRole('admin')
  const d = db()
  const rows = d.attempts
    .filter((a) => !f.result || a.result === f.result)
    .filter((a) => !f.source || (f.source === 'agen' ? a.source !== 'carian_terus' : a.source === f.source))
  const counts = { berjaya: 0, tidak_dijumpai: 0, tidak_aktif: 0, ic_tidak_padan: 0, otp_gagal: 0 } as Record<VerificationResult, number>
  d.attempts.forEach((a) => counts[a.result]++)
  return { ...paginate(rows, { sort: '-at', ...f }, ['membershipNo', 'source']), counts, lockouts: d.attempts.filter((a) => a.lockout).length }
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
