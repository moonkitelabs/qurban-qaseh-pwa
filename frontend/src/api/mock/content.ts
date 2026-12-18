import { db, tx } from '@/store/db'
import type { ClosingKit, OrganisationProfile } from '../types'
import { audit, delay, fail, requireRole } from './_util'

/** What the public may see: private people, partners and letters removed; hidden representative names blanked. */
export function publicProfile(p: OrganisationProfile): OrganisationProfile {
  return {
    ...p,
    people: p.people.filter((x) => x.public),
    representatives: p.representatives.map((x) => (x.showName ? x : { ...x, name: '', photoUrl: null })),
    collaborations: p.collaborations.filter((x) => x.public),
    documents: p.documents.filter((x) => x.public),
    collaborationTotals: { partners: p.collaborations.length, animals: p.collaborations.reduce((n, c) => n + (c.animals || 0), 0) },
  }
}

/** GET /api/organisation/profile: public, cached. */
export async function getOrganisationProfile(): Promise<OrganisationProfile> {
  await delay(100, 200)
  return publicProfile(db().profile)
}

/** GET /api/penganjur/organisation/profile: everything, including private items. */
export async function getOrganisationProfileForEdit(): Promise<OrganisationProfile> {
  await delay()
  requireRole('penganjur')
  return db().profile
}

/** PUT /api/penganjur/organisation/profile */
export async function updateOrganisationProfile(input: OrganisationProfile): Promise<OrganisationProfile> {
  await delay()
  requireRole('penganjur')
  const fields: Record<string, string> = {}
  if (!input.name.trim()) fields.name = 'Wajib diisi'
  if (!input.intro.trim()) fields.intro = 'Wajib diisi'
  if (input.people.some((x) => !x.name.trim() || !x.role.trim())) fields.people = 'Setiap orang perlu nama dan jawatan'
  if (input.representatives.some((x) => !x.country.trim())) fields.representatives = 'Setiap wakil perlu negara'
  if (input.documents.some((x) => !x.title.trim())) fields.documents = 'Setiap dokumen perlu tajuk'
  if (Object.keys(fields).length) fail('VALIDATION_ERROR', 'Sila semak profil organisasi.', 422, fields)
  return tx((d) => {
    const before = d.profile as unknown as Record<string, unknown>
    const changed = Object.keys(input).filter((k) => k !== 'updatedAt' && JSON.stringify(before[k]) !== JSON.stringify((input as unknown as Record<string, unknown>)[k]))
    d.profile = { ...input, updatedAt: new Date().toISOString() }
    audit(d, 'Kemas kini profil organisasi', changed.length ? `Diubah: ${changed.join(', ')}` : 'Tiada perubahan')
    return d.profile
  })
}

/** GET /api/agen/closing-kit (ejen, also penganjur for the editor). */
export async function getClosingKit(): Promise<ClosingKit> {
  await delay()
  requireRole('agen', 'penganjur')
  return db().closingKit
}

/** PUT /api/penganjur/closing-kit */
export async function updateClosingKit(input: ClosingKit): Promise<ClosingKit> {
  await delay()
  requireRole('penganjur')
  if (input.objections.some((o) => !o.objection.trim() || !o.answer.trim())) fail('VALIDATION_ERROR', 'Setiap bantahan perlu tajuk dan jawapan.', 422, { objections: 'Lengkapkan bantahan dan jawapan' })
  return tx((d) => {
    d.closingKit = { ...input, updatedAt: new Date().toISOString() }
    audit(d, 'Kemas kini kit closing ejen', `${input.objections.length} bantahan`)
    return d.closingKit
  })
}
