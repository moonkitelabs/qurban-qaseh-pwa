import { db, tx, nextId } from '@/store/db'
import type { DistributionReport, ReportView, SubmitReportInput } from '../types'
import { audit, delay, fail, requireRole } from './_util'
import type { DB } from '@/data/seed'

const view = (d: DB, r: DistributionReport): ReportView => {
  const p = d.programmes.find((x) => x.id === r.programmeId)!
  return { ...r, programmeTitle: p.title, country: p.country, submittedByName: d.implementers.find((i) => i.id === r.submittedBy)?.contactName ?? r.submittedBy }
}

/** POST /api/pelaksana/reports — idempotent by client_uuid (offline retries). */
export async function submitReport(input: SubmitReportInput): Promise<DistributionReport> {
  await delay()
  const s = requireRole('pelaksana')
  if (input.photos.length < 3 || input.photos.length > 5) fail('VALIDATION_ERROR', 'Add 3 to 5 photos.', 422)
  return tx((d) => {
    const existing = d.reports.find((r) => r.clientUuid === input.clientUuid)
    if (existing) return existing
    const r: DistributionReport = { ...input, id: nextId(d, 'rpt'), submittedBy: s.subjectId!, submittedAt: new Date().toISOString(), reviewed: false, reviewedAt: null }
    d.reports.push(r)
    // A distribution report means the animals it covers have been distributed.
    for (const tag of r.animalTags) {
      const a = d.animals.find((x) => x.tag === tag && x.status === 'disembelih')
      if (a) { a.status = 'diagihkan'; d.events.push({ id: nextId(d, 'ev'), subjectType: 'animal', subjectId: tag, status: 'diagihkan', at: r.submittedAt, by: s.name ?? 'Pelaksana' }) }
    }
    audit(d, 'Hantar laporan agihan', `${r.location}${r.queuedOffline ? ' · dihantar selepas luar talian' : ''}`)
    return r
  })
}

/** GET /api/pelaksana/reports */
export async function listMyReports(): Promise<ReportView[]> {
  await delay()
  const s = requireRole('pelaksana')
  const d = db()
  return d.reports.filter((r) => r.submittedBy === s.subjectId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).map((r) => view(d, r))
}

/** GET /api/penganjur/reports */
export async function listReports(): Promise<ReportView[]> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  return [...d.reports].sort((a, b) => Number(a.reviewed) - Number(b.reviewed) || b.submittedAt.localeCompare(a.submittedAt)).map((r) => view(d, r))
}

/** POST /api/penganjur/reports/{id}/review — publishes the report to customers' status pages. */
export async function reviewReport(id: string): Promise<ReportView> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const r = d.reports.find((x) => x.id === id)
    if (!r) return fail('NOT_FOUND', 'Laporan tidak dijumpai.', 404)
    r.reviewed = true
    r.reviewedAt = new Date().toISOString()
    audit(d, 'Semak & terbitkan laporan agihan', r.location)
    return view(d, r)
  })
}
