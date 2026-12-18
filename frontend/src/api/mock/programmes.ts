import { db, tx, nextId } from '@/store/db'
import type { Programme, ProgrammeCard, ProgrammeInput, ProgrammeStatus } from '../types'
import { audit, delay, fail, programmeCard, requireRole } from './_util'
import { packageLabel } from '@/lib/format'

/** GET /api/programmes — only `dibuka` programmes. */
export async function listProgrammes(): Promise<ProgrammeCard[]> {
  await delay(200, 400)
  const d = db()
  return d.programmes.filter((p) => p.status === 'dibuka').map((p) => programmeCard(d, p))
}

/** GET /api/programmes/{slug} — closed/finished programmes still resolve (shown as closed); drafts do not. */
export async function getProgramme(slug: string): Promise<ProgrammeCard> {
  await delay(200, 400)
  const d = db()
  const p = d.programmes.find((x) => x.slug === slug)
  if (!p || p.status === 'draf') return fail('NOT_FOUND', 'Program tidak dijumpai.', 404)
  return programmeCard(d, p)
}

/** GET /api/penganjur/programmes */
export async function listAllProgrammes(): Promise<ProgrammeCard[]> {
  await delay()
  requireRole('penganjur', 'admin')
  const d = db()
  return [...d.programmes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => programmeCard(d, p))
}

/** GET /api/penganjur/programmes/{id} */
export async function getProgrammeById(id: string): Promise<Programme> {
  await delay(150, 300)
  requireRole('penganjur', 'admin')
  const p = db().programmes.find((x) => x.id === id)
  if (!p) return fail('NOT_FOUND', 'Program tidak dijumpai.', 404)
  return p
}

/** POST /api/penganjur/programmes, PUT /api/penganjur/programmes/{id} */
export async function saveProgramme(id: string | null, input: ProgrammeInput): Promise<Programme> {
  await delay()
  requireRole('penganjur')
  if (!/^[a-z0-9-]{3,60}$/.test(input.slug)) fail('VALIDATION_ERROR', 'Slug hanya huruf kecil, nombor dan sengkang.', 422, { slug: 'Format slug tidak sah' })
  return tx((d) => {
    if (d.programmes.some((p) => p.slug === input.slug && p.id !== id)) fail('VALIDATION_ERROR', 'Slug telah digunakan.', 422, { slug: 'Slug telah digunakan' })
    const { publish, packages, ...rest } = input
    let p = id ? d.programmes.find((x) => x.id === id) : undefined
    if (id && !p) fail('NOT_FOUND', 'Program tidak dijumpai.', 404)
    const nowIso = new Date().toISOString()
    if (!p) {
      p = { ...rest, id: nextId(d, 'prg'), season: d.settings.platform.seasonLabel.match(/\d{4}H/)?.[0] ?? '1448H', status: publish ? 'dibuka' : 'draf', createdAt: nowIso, packages: packages.map((pk) => ({ ...pk, sold: 0, held: 0 })) }
      d.programmes.push(p)
      audit(d, `Cipta program ${p.title}`, publish ? 'Diterbitkan terus' : 'Disimpan sebagai draf')
    } else {
      // A package with bookings cannot be dropped (its bookings and animals refer to it): close it by setting quota = sold.
      const dropped = p.packages.find((o) => o.sold + o.held > 0 && !packages.some((pk) => pk.type === o.type))
      if (dropped) fail('VALIDATION_ERROR', `${packageLabel[dropped.type]} sudah ditempah dan tidak boleh dibuang. Tetapkan kuota sama dengan jumlah ditempah (${dropped.sold + dropped.held}) untuk menutupnya.`, 422, { packages: `${packageLabel[dropped.type]} sudah ditempah` })
      const before = p.status
      Object.assign(p, rest)
      p.packages = packages.map((pk) => {
        const old = p!.packages.find((o) => o.type === pk.type)
        return { ...pk, sold: old?.sold ?? 0, held: old?.held ?? 0 }
      })
      if (publish && p.status === 'draf') p.status = 'dibuka'
      if (!publish && p.status === 'dibuka') p.status = 'draf'
      audit(d, `Kemas kini program ${p.title}`, before !== p.status ? `Status: ${before} → ${p.status}` : 'Butiran dikemas kini')
    }
    const imp = d.implementers.find((i) => i.id === p!.implementerId)
    if (imp && !imp.programmeIds.includes(p.id)) imp.programmeIds.push(p.id)
    return p
  })
}

/** POST /api/penganjur/programmes/{id}/publish | /close */
export async function setProgrammeStatus(id: string, status: ProgrammeStatus): Promise<Programme> {
  await delay()
  requireRole('penganjur')
  return tx((d) => {
    const p = d.programmes.find((x) => x.id === id)
    if (!p) return fail('NOT_FOUND', 'Program tidak dijumpai.', 404)
    const before = p.status
    p.status = status
    audit(d, `${status === 'dibuka' ? 'Terbitkan' : status === 'ditutup' ? 'Tutup' : 'Kemas kini'} program ${p.title}`, `Status: ${before} → ${status}`)
    return p
  })
}
