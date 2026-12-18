import { db, tx } from '@/store/db'
import { DEMO_OTP } from '@/lib/otp'
import { themeProblems } from '@/lib/color'
import type { Branding, Organiser, Settings } from '../types'
import { audit, delay, fail, requireRole } from './_util'

export interface PublicSettings {
  organiser: Organiser
  whatsappNumber: string
  antiScamText: string
  seasonLabel: string
  fpxEnabled: boolean
  duitnowEnabled: boolean
  linkValidityHours: number
  branding: Branding
}

/** GET /api/settings/public — no auth; used by the public site and receipts. */
export async function getPublicSettings(): Promise<PublicSettings> {
  await delay(80, 150)
  const s = db().settings
  return { organiser: s.organiser, whatsappNumber: s.contact.whatsappNumber, antiScamText: s.contact.antiScamText, seasonLabel: s.platform.seasonLabel, fpxEnabled: s.payment.fpxEnabled, duitnowEnabled: s.payment.duitnowEnabled, linkValidityHours: s.payment.linkValidityHours, branding: s.branding }
}

/** GET /api/admin/settings */
export async function getSettings(): Promise<Settings> {
  await delay()
  requireRole('admin')
  return db().settings
}

const SENSITIVE: (keyof Settings)[] = ['payment']
const groupLabel: Record<string, string> = { payment: 'bayaran', contact: 'hubungan', platform: 'platform', organiser: 'penganjur', commission: 'komisen', branding: 'jenama' }

/** PUT /api/admin/settings/{group} — sensitive groups need a fresh OTP (demo: 123456). */
export async function updateSettings<K extends keyof Settings>(group: K, values: Settings[K], confirmCode?: string): Promise<Settings> {
  await delay()
  requireRole('admin')
  if (SENSITIVE.includes(group) && confirmCode !== DEMO_OTP) fail('CONFIRMATION_REQUIRED', 'Masukkan kod pengesahan untuk menyimpan tetapan bayaran.', 403)
  if (group === 'branding') {
    const problems = themeProblems((values as Branding).colors)
    if (Object.keys(problems).length) fail('VALIDATION_ERROR', 'Warna tidak mencapai kontras minimum 4.5:1.', 422, problems as Record<string, string>)
  }
  return tx((d) => {
    const before = d.settings[group] as Record<string, unknown>
    const after = values as Record<string, unknown>
    const changed = Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    d.settings[group] = values
    audit(d, `Kemas kini tetapan ${groupLabel[group] ?? group}`, changed.length ? `Diubah: ${changed.join(', ')}` : 'Tiada perubahan')
    return d.settings
  })
}
