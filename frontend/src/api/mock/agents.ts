import { db, tx, nextId } from '@/store/db'
import type { DB } from '@/data/seed'
import { rateFor, summariseCommissions, nextPayoutDate } from '@/lib/commission'
import { maskAccount, maskMyKad } from '@/lib/mask'
import { AGENT_CODE_RE, MIN_AGENT_AGE, myKadAge, validMyKad } from '@/lib/validators'
import { ORG_TYPES } from '@/lib/format'
import { validatePageContent } from '@/lib/agentPage'
import { siteUrl } from '@/brand'
import type {
  Agent, AgentApplicationInput, AgentContact, AgentDetail, AgentLinkView, AgentPerformance, AgentSummary, AgentTransaction,
  AgentTransactionFilters, ApproveAgentInput, CommissionPayout, Paginated, ReferralCheck,
} from '../types'
import { audit, currentSeasonProgrammeIds, delay, fail, paginate, requireRole } from './_util'

// ---------- shared calculations ----------

export function agentPerformance(d: DB, a: Agent): AgentPerformance {
  const season = currentSeasonProgrammeIds(d)
  const paid = d.bookings.filter((b) => b.agentCode === a.code && b.status === 'dibayar' && season.has(b.programmeId))
  const clicks = d.links.filter((l) => l.agentCode === a.code).reduce((s, l) => s + l.clicks, 0)
  const bookingsStarted = d.bookings.filter((b) => b.agentCode === a.code && season.has(b.programmeId)).length
  const t = summariseCommissions(d.commissions, a.code)
  return {
    code: a.code, orgName: a.orgName, orgType: a.orgType, status: a.status, rate: rateFor(a, d.settings), clicks, bookingsStarted,
    paidBookings: paid.length, salesSen: paid.reduce((s, b) => s + b.amountSen, 0),
    conversionPct: clicks ? (paid.length / clicks) * 100 : 0, customers: new Set(paid.map((b) => b.customerId)).size,
    commissionOutstandingSen: t.outstandingSen, commissionPaidSen: t.paidSen,
  }
}

function ensureLinks(d: DB, code: string) {
  const open = d.programmes.filter((p) => p.status === 'dibuka')
  if (!d.links.some((l) => l.agentCode === code && l.programmeSlug === null)) d.links.push({ id: `lnk-${code}-all`, agentCode: code, programmeSlug: null, clicks: 0 })
  for (const p of open) if (!d.links.some((l) => l.agentCode === code && l.programmeSlug === p.slug)) d.links.push({ id: `lnk-${code}-${p.slug}`, agentCode: code, programmeSlug: p.slug, clicks: 0 })
}

function linkViews(d: DB, code: string): AgentLinkView[] {
  const season = currentSeasonProgrammeIds(d)
  const open = new Set(d.programmes.filter((p) => p.status === 'dibuka').map((p) => p.slug))
  return d.links
    .filter((l) => l.agentCode === code && (l.programmeSlug === null || open.has(l.programmeSlug)))
    .map((l) => {
      const p = l.programmeSlug ? d.programmes.find((x) => x.slug === l.programmeSlug) : null
      const started = d.bookings.filter((b) => b.agentCode === code && season.has(b.programmeId) && (!p || b.programmeId === p.id))
      const paid = started.filter((b) => b.status === 'dibayar')
      // The ejen page is the landing page; /p/{slug}?ref=CODE and /?ref=CODE keep working for printed links.
      const path = p ? `/e/${code}/${p.slug}` : `/e/${code}`
      return {
        ...l, path, url: siteUrl(path), programmeTitle: p?.title ?? null,
        bookingsStarted: started.length,
        paidBookings: paid.length, salesSen: paid.reduce((s, b) => s + b.amountSen, 0),
      }
    })
    .sort((a, b) => (a.programmeSlug === null ? -1 : b.programmeSlug === null ? 1 : a.programmeSlug.localeCompare(b.programmeSlug)))
}

function transactions(d: DB, code: string): AgentTransaction[] {
  const season = currentSeasonProgrammeIds(d)
  return d.bookings
    .filter((b) => b.agentCode === code && season.has(b.programmeId) && b.status !== 'menunggu_bayaran')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((b) => {
      const c = d.commissions.find((x) => x.bookingRef === b.ref)
      // Only non-personal fields. No customer, participant or contact data ever leaves for agents.
      return {
        date: b.paidAt ?? b.createdAt, ref: b.ref, programmeTitle: d.programmes.find((p) => p.id === b.programmeId)?.title ?? '',
        packageType: b.packageType, quantity: b.quantity, amountSen: b.amountSen, status: b.status,
        commissionSen: c && b.status === 'dibayar' ? c.amountSen : c && c.status === 'ditarik_balik' ? 0 : null,
        commissionStatus: c?.status ?? null,
      }
    })
}

// ---------- public ----------

/** GET /api/referrals/{code} — validates the code and records a click. */
export async function checkReferral(code: string, programmeSlug?: string | null): Promise<ReferralCheck> {
  await delay(150, 300)
  const c = code.trim().toUpperCase()
  return tx((d) => {
    const a = d.agents.find((x) => x.code === c)
    if (!a || a.status !== 'aktif') return { valid: false, code: c, orgName: null }
    const link = d.links.find((l) => l.agentCode === c && l.programmeSlug === (programmeSlug ?? null)) ?? d.links.find((l) => l.agentCode === c && l.programmeSlug === null)
    if (link) link.clicks++
    return { valid: true, code: c, orgName: a.orgName }
  })
}

/** Validates a code typed at checkout (no click recorded). */
export async function validateReferralCode(code: string): Promise<ReferralCheck> {
  await delay(150, 300)
  const c = code.trim().toUpperCase()
  const a = db().agents.find((x) => x.code === c && x.status === 'aktif')
  return { valid: !!a, code: c, orgName: a?.orgName ?? null }
}

/** POST /api/agent-applications */
export async function applyAsAgent(input: AgentApplicationInput): Promise<{ id: string; code: string }> {
  await delay(400, 700)
  const code = input.suggestedCode.trim().toUpperCase()
  const fields: Record<string, string> = {}
  if (!AGENT_CODE_RE.test(code)) fields.suggestedCode = '4–8 huruf dan nombor'
  const individual = input.orgType === 'individu'
  if (!ORG_TYPES.includes(input.orgType)) fields.orgType = 'Pilih jenis ejen'
  if (!input.registrationNo.trim()) fields.registrationNo = 'Wajib diisi'
  else if (individual && !validMyKad(input.registrationNo)) fields.registrationNo = 'No. MyKad tidak sah'
  else if (individual && myKadAge(input.registrationNo) < MIN_AGENT_AGE) fields.registrationNo = `Pemohon mesti berumur ${MIN_AGENT_AGE} tahun ke atas`
  if (!input.termsAccepted) fields.termsAccepted = 'Sila bersetuju dengan terma ejen'
  const has = (t: string) => input.documents.some((x) => x.type === t)
  if (individual && !(has('ic_copy') && has('selfie_ic') && has('bank_statement'))) fields.documents = 'Salinan MyKad, foto diri bersama MyKad dan penyata bank wajib dimuat naik'
  if (!individual && !(has('registration_cert') && has('ic_copy'))) fields.documents = 'Sijil pendaftaran organisasi dan salinan MyKad orang yang bertanggungjawab wajib dimuat naik'
  Object.assign(fields, validatePageContent(input.page))
  if (Object.keys(fields).length) fail('VALIDATION_ERROR', 'Sila semak maklumat permohonan.', 422, fields)
  return tx((d) => {
    if (d.agents.some((a) => a.code === code)) fail('VALIDATION_ERROR', 'Kod ini telah digunakan. Cadangkan kod lain.', 422, { suggestedCode: 'Kod telah digunakan' })
    const id = nextId(d, 'agt')
    d.agents.push({
      id, code, orgName: input.orgName.trim(), orgType: input.orgType, registrationNo: individual ? maskMyKad(input.registrationNo) : input.registrationNo.trim(), state: input.state,
      // An individual is their own contact person.
      estMembers: input.estMembers, contact: individual ? { ...input.contact, name: input.orgName.trim(), position: '' } : input.contact, bankName: input.bankName, bankAccountMasked: maskAccount(input.bankAccount),
      documents: input.documents.map((x) => ({ ...x, status: 'dimuat_naik' as const })), status: 'menunggu', specialRate: null,
      appliedAt: new Date().toISOString(), approvedAt: null, approvedBy: null, rejectionReason: null,
    })
    // The page is reviewed with the application and published when it is approved.
    d.agentPages = d.agentPages.filter((p) => p.agentCode !== code)
    d.agentPages.push({ agentCode: code, status: 'menunggu_semakan', published: null, draft: input.page, reviewNote: null, submittedAt: new Date().toISOString(), publishedAt: null, reviewedBy: null })
    return { id, code }
  })
}

// ---------- agent portal ----------

const myCode = () => requireRole('agen').subjectId!

/** GET /api/agen/summary */
export async function getAgentSummary(): Promise<AgentSummary> {
  await delay()
  const code = myCode()
  const d = db()
  const a = d.agents.find((x) => x.code === code)
  if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
  const perf = agentPerformance(d, a)
  const t = summariseCommissions(d.commissions, code)
  const season = currentSeasonProgrammeIds(d)
  const byProgramme = d.programmes.filter((p) => season.has(p.id)).map((p) => {
    const bs = d.bookings.filter((b) => b.agentCode === code && b.status === 'dibayar' && b.programmeId === p.id)
    return { programme: p.title, salesSen: bs.reduce((s, b) => s + b.amountSen, 0), bookings: bs.length }
  }).filter((x) => x.bookings > 0)
  return {
    agent: a, rate: perf.rate, salesSen: perf.salesSen, paidBookings: perf.paidBookings, commissionEarnedSen: t.earnedSen, commissionPaidSen: t.paidSen,
    unpaidSen: t.outstandingSen, nextPayoutDate: nextPayoutDate(), funnel: { clicks: perf.clicks, bookingsStarted: perf.bookingsStarted, paidBookings: perf.paidBookings }, byProgramme,
  }
}

/** GET /api/agen/links */
export async function listAgentLinks(): Promise<AgentLinkView[]> {
  await delay()
  const code = myCode()
  return tx((d) => { ensureLinks(d, code); return linkViews(d, code) })
}

/** GET /api/agen/transactions */
export async function listReferredTransactions(f: AgentTransactionFilters & { sort?: string } = {}): Promise<Paginated<AgentTransaction>> {
  await delay()
  const code = myCode()
  const d = db()
  const rows = transactions(d, code)
    .filter((t) => !f.status || t.status === f.status)
    .filter((t) => !f.programmeId || t.programmeTitle === d.programmes.find((p) => p.id === f.programmeId)?.title)
  return paginate(rows, f, ['ref', 'programmeTitle'])
}

/** GET /api/agen/payouts */
export async function listAgentPayouts(): Promise<CommissionPayout[]> {
  await delay()
  const code = myCode()
  return db().payouts.filter((p) => p.agentCode === code).sort((a, b) => b.periodStart.localeCompare(a.periodStart))
}

/** GET /api/agen/profile */
export async function getAgentProfile(): Promise<Agent> {
  await delay(150, 300)
  const code = myCode()
  const a = db().agents.find((x) => x.code === code)
  if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
  return a
}

/** PATCH /api/agen/profile — contact fields; a bank change becomes a request for admin approval. */
export async function updateAgentProfile(input: { contact?: AgentContact; bankChangeRequest?: { bankName: string; bankAccount: string } }): Promise<Agent> {
  await delay()
  const code = myCode()
  return tx((d) => {
    const a = d.agents.find((x) => x.code === code)!
    // An individual is their own contact: the name stays the verified MyKad name.
    if (input.contact) a.contact = a.orgType === 'individu' ? { ...input.contact, name: a.orgName, position: '' } : input.contact
    if (input.bankChangeRequest) audit(d, `Permintaan tukar akaun bank ${code}`, `${input.bankChangeRequest.bankName} ${maskAccount(input.bankChangeRequest.bankAccount)} · menunggu kelulusan admin`)
    return a
  })
}

// ---------- admin ----------

/** GET /api/admin/agent-applications */
export async function listApplications(): Promise<Agent[]> {
  await delay()
  requireRole('admin')
  return db().agents.filter((a) => a.status === 'menunggu').sort((a, b) => b.appliedAt.localeCompare(a.appliedAt))
}

/** POST /api/admin/agent-applications/{id}/approve */
export async function approveAgent(id: string, input: ApproveAgentInput): Promise<Agent> {
  await delay()
  requireRole('admin')
  const code = input.code.trim().toUpperCase()
  if (!AGENT_CODE_RE.test(code)) fail('VALIDATION_ERROR', 'Kod ejen mesti 4–8 huruf/nombor.', 422, { code: 'Format kod tidak sah' })
  return tx((d) => {
    const a = d.agents.find((x) => x.id === id)
    if (!a || a.status !== 'menunggu') return fail('NOT_FOUND', 'Permohonan tidak dijumpai.', 404)
    if (d.agents.some((x) => x.code === code && x.id !== id)) return fail('VALIDATION_ERROR', 'Kod telah digunakan.', 422, { code: 'Kod telah digunakan' })
    // Publish the page submitted with the application (the admin may have changed the code).
    const page = d.agentPages.find((p) => p.agentCode === a.code)
    if (page) {
      page.agentCode = code
      if (page.draft) { page.published = page.draft; page.draft = null; page.status = 'diterbitkan'; page.publishedAt = new Date().toISOString(); page.reviewedBy = actor() }
    }
    a.code = code
    a.status = 'aktif'
    a.specialRate = input.specialRate
    a.approvedAt = new Date().toISOString()
    a.approvedBy = actor()
    a.documents = a.documents.map((x) => ({ ...x, status: 'disemak' }))
    ensureLinks(d, code)
    if (!d.users.some((u) => u.email === a.contact.email)) d.users.push({ id: nextId(d, 'usr'), name: a.contact.name, email: a.contact.email, role: 'agen', linkedId: code, active: true, lastLoginAt: null })
    audit(d, `Luluskan ejen ${code}`, `${a.orgName} · ${input.specialRate ? `kadar khas ${input.specialRate}%` : `kadar lalai ${d.settings.commission.defaultRate}%`} · e-mel kelulusan dihantar`)
    return a
  })
}

function actor() { return requireRole('admin').name ?? 'Platform Admin' }

/** POST /api/admin/agent-applications/{id}/reject */
export async function rejectAgent(id: string, reason: string): Promise<Agent> {
  await delay()
  requireRole('admin')
  if (!reason.trim()) fail('VALIDATION_ERROR', 'Nyatakan sebab penolakan.', 422, { reason: 'Wajib' })
  return tx((d) => {
    const a = d.agents.find((x) => x.id === id)
    if (!a) return fail('NOT_FOUND', 'Permohonan tidak dijumpai.', 404)
    a.status = 'ditolak'
    a.rejectionReason = reason
    const page = d.agentPages.find((p) => p.agentCode === a.code)
    if (page) { page.status = 'ditolak'; page.reviewNote = reason }
    audit(d, `Tolak permohonan ejen ${a.code}`, `${a.orgName} · ${reason}`)
    return a
  })
}

/** GET /api/admin/agents */
export async function listAgents(): Promise<AgentPerformance[]> {
  await delay()
  requireRole('admin')
  const d = db()
  return d.agents.filter((a) => a.status !== 'menunggu').map((a) => agentPerformance(d, a))
}

/** GET /api/admin/agents/{code} */
export async function getAgentDetail(code: string): Promise<AgentDetail> {
  await delay()
  requireRole('admin')
  const d = db()
  const a = d.agents.find((x) => x.code === code)
  if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
  return { agent: a, performance: agentPerformance(d, a), links: linkViews(d, code), transactions: transactions(d, code), payouts: d.payouts.filter((p) => p.agentCode === code) }
}

/** POST /api/admin/agents/{code}/suspend — takes effect immediately. */
export async function suspendAgent(code: string, reason: string): Promise<Agent> {
  await delay()
  requireRole('admin')
  return tx((d) => {
    const a = d.agents.find((x) => x.code === code)
    if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
    a.status = 'digantung'
    audit(d, `Gantung ejen ${code}`, reason || 'Digantung serta-merta')
    return a
  })
}

/** POST /api/admin/agents/{code}/reactivate */
export async function reactivateAgent(code: string): Promise<Agent> {
  await delay()
  requireRole('admin')
  return tx((d) => {
    const a = d.agents.find((x) => x.code === code)
    if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
    a.status = 'aktif'
    ensureLinks(d, code)
    audit(d, `Aktifkan semula ejen ${code}`, a.orgName)
    return a
  })
}

/** PATCH /api/admin/agents/{code}/rate — applies to future commissions only. */
export async function setAgentRate(code: string, specialRate: number | null): Promise<Agent> {
  await delay()
  requireRole('admin')
  return tx((d) => {
    const a = d.agents.find((x) => x.code === code)
    if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
    const before = rateFor(a, d.settings)
    a.specialRate = specialRate
    audit(d, `Tukar kadar komisen ${code} ${before}% → ${rateFor(a, d.settings)}%`, 'Terpakai untuk komisen akan datang sahaja')
    return a
  })
}

/** GET /api/penganjur/agents/performance (read-only) */
export async function listAgentPerformance(): Promise<AgentPerformance[]> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  return d.agents.filter((a) => a.status === 'aktif' || a.status === 'digantung').map((a) => agentPerformance(d, a))
}
