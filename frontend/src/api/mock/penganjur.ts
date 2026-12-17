import { db, tx, nextId } from '@/store/db'
import { summariseCommissions } from '@/lib/commission'
import type { Implementer, ImplementerView, PenganjurSummary } from '../types'
import { audit, currentSeasonProgrammeIds, delay, expireStale, fail, requireRole } from './_util'

/** GET /api/penganjur/summary */
export async function getPenganjurSummary(): Promise<PenganjurSummary> {
  await delay()
  requireRole('penganjur', 'admin')
  return tx((d) => {
    expireStale(d)
    const season = currentSeasonProgrammeIds(d)
    const sb = d.bookings.filter((b) => season.has(b.programmeId))
    const paid = sb.filter((b) => b.status === 'dibayar')
    const collected = paid.reduce((s, b) => s + b.amountSen, 0)
    const agentSales = paid.filter((b) => b.source === 'rujukan_agen').reduce((s, b) => s + b.amountSen, 0)
    const t = summariseCommissions(d.commissions)
    const direct = paid.filter((b) => b.source === 'carian_terus').reduce((s, b) => s + b.amountSen, 0)
    const bySource = [
      { label: 'Carian / terus', code: null, salesSen: direct },
      ...d.agents.filter((a) => a.status === 'aktif' || a.status === 'digantung').map((a) => ({ label: a.orgName.replace(/ Berhad$/, ''), code: a.code, salesSen: paid.filter((b) => b.agentCode === a.code).reduce((s, b) => s + b.amountSen, 0) })),
    ].sort((a, b) => b.salesSen - a.salesSen)
    const koperasiMap = new Map<string, Set<string>>()
    for (const b of paid) {
      const k = d.members.find((m) => m.membershipNo === b.membershipNo)?.koperasi ?? 'Tiada koperasi direkodkan'
      if (!koperasiMap.has(k)) koperasiMap.set(k, new Set())
      koperasiMap.get(k)!.add(b.membershipNo)
    }
    const animals = d.animals.filter((a) => season.has(a.programmeId))
    const ready = animals.filter((a) => a.status === 'penuh')
    const failed = sb.filter((b) => b.status === 'gagal' && Date.now() - new Date(b.createdAt).getTime() < 7 * 86400000)
    const unreviewed = d.reports.filter((r) => !r.reviewed)
    const actions: PenganjurSummary['actions'] = [
      ...(ready.length ? [{ kind: 'animal_ready' as const, label: `${ready.length} haiwan penuh, sedia untuk disembelih`, href: '/penganjur/haiwan?status=penuh' }] : []),
      ...(failed.length ? [{ kind: 'payment_failed' as const, label: `${failed.length} bayaran gagal dalam 7 hari lepas`, href: '/penganjur/tempahan?status=gagal' }] : []),
      ...unreviewed.map((r) => ({ kind: 'report_review' as const, label: `Laporan agihan perlu disemak: ${r.location}`, href: '/penganjur/laporan' })),
    ]
    const methods = (['FPX', 'DuitNow QR'] as const).map((m) => ({ method: m, count: paid.filter((b) => b.paymentMethod === m).length, amountSen: paid.filter((b) => b.paymentMethod === m).reduce((s, b) => s + b.amountSen, 0) }))
    return {
      collectedSen: collected,
      sharesSold: paid.filter((b) => b.packageType !== 'kambing').reduce((s, b) => s + (b.packageType === 'seekor_lembu' ? 7 : b.quantity), 0),
      goatsSold: paid.filter((b) => b.packageType === 'kambing').reduce((s, b) => s + b.quantity, 0),
      participatingMembers: new Set(paid.map((b) => b.membershipNo)).size,
      agentShareSen: agentSales, agentSharePct: collected ? (agentSales / collected) * 100 : 0,
      commissionAccruedSen: t.earnedSen, commissionUnpaidSen: t.outstandingSen, animalsReady: ready.length,
      bySource, byKoperasi: [...koperasiMap.entries()].map(([koperasi, s]) => ({ koperasi, members: s.size })).sort((a, b) => b.members - a.members).slice(0, 8),
      actions,
      programmes: d.programmes.filter((p) => p.season === (d.settings.platform.seasonLabel.match(/\d{4}H/)?.[0] ?? '1448H')).map((p) => {
        const quota = p.packages.reduce((s, pk) => s + pk.quota, 0)
        const sold = p.packages.reduce((s, pk) => s + pk.sold, 0)
        return { id: p.id, title: p.title, status: p.status, sold, quota, collectedSen: paid.filter((b) => b.programmeId === p.id).reduce((s, b) => s + b.amountSen, 0) }
      }),
      byMethod: methods,
      awaitingPayment: sb.filter((b) => b.status === 'menunggu_bayaran').length,
    }
  })
}

/** GET /api/penganjur/implementers */
export async function listImplementers(): Promise<ImplementerView[]> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  return d.implementers.map((i) => {
    const animals = d.animals.filter((a) => a.implementerId === i.id && i.programmeIds.includes(a.programmeId))
    return { ...i, programmeTitles: i.programmeIds.map((id) => d.programmes.find((p) => p.id === id)?.title ?? id), animals: animals.length, slaughtered: animals.filter((a) => a.status === 'disembelih' || a.status === 'diagihkan').length }
  })
}

/** POST /api/penganjur/implementers (invite) */
export async function inviteImplementer(input: { name: string; country: string; contactName: string; contactEmail: string; contactPhone: string; programmeIds: string[] }): Promise<Implementer> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    if (d.users.some((u) => u.email === input.contactEmail)) return fail('VALIDATION_ERROR', 'E-mel telah didaftarkan.', 422, { contactEmail: 'Telah wujud' })
    const imp: Implementer = { id: nextId(d, 'imp'), ...input, loginEmail: input.contactEmail, lastActiveAt: new Date().toISOString() }
    d.implementers.push(imp)
    d.users.push({ id: nextId(d, 'usr'), name: input.contactName, email: input.contactEmail, role: 'pelaksana', linkedId: imp.id, active: true, lastLoginAt: null })
    audit(d, `Jemput pelaksana ${input.name}`, `${input.country} · ${input.contactEmail}`)
    return imp
  })
}

/** PUT /api/penganjur/implementers/{id}/programmes */
export async function assignImplementer(id: string, programmeIds: string[]): Promise<Implementer> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const imp = d.implementers.find((i) => i.id === id)
    if (!imp) return fail('NOT_FOUND', 'Pelaksana tidak dijumpai.', 404)
    imp.programmeIds = programmeIds
    audit(d, `Tugaskan program kepada ${imp.name}`, programmeIds.map((p) => d.programmes.find((x) => x.id === p)?.title ?? p).join(', '))
    return imp
  })
}
