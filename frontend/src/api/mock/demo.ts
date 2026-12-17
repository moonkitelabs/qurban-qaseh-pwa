import { db, resetDb } from '@/store/db'
import { clearSession, setSession } from '../session'
import type { Role } from '../types'
import { delay } from './_util'

export type PersonaId = 'pelawat' | 'ahli' | 'admin' | 'penganjur' | 'agen-kgs01' | 'agen-kjm03' | 'pelaksana-kh'

/**
 * Demo only: sign in as a persona without OTP/password.
 * In http mode this maps to POST /api/demo/login, enabled only on staging with DemoSeeder.
 */
export async function demoLogin(persona: PersonaId): Promise<void> {
  await delay(50, 120)
  if (persona === 'pelawat') { clearSession(); return }
  const d = db()
  const map: Record<Exclude<PersonaId, 'pelawat'>, { role: Role; subjectId: string | null; name: string }> = {
    ahli: { role: 'ahli', subjectId: 'AGK-100245', name: d.members.find((m) => m.membershipNo === 'AGK-100245')?.fullName ?? 'Siti Aminah binti Omar' },
    admin: { role: 'admin', subjectId: null, name: d.users.find((u) => u.id === 'usr-admin')?.name ?? 'Platform Admin' },
    penganjur: { role: 'penganjur', subjectId: null, name: d.users.find((u) => u.id === 'usr-pgj')?.name ?? 'Penganjur' },
    'agen-kgs01': { role: 'agen', subjectId: 'KGS01', name: d.agents.find((a) => a.code === 'KGS01')?.contact.name ?? 'Agen KGS01' },
    'agen-kjm03': { role: 'agen', subjectId: 'KJM03', name: d.agents.find((a) => a.code === 'KJM03')?.contact.name ?? 'Agen KJM03' },
    'pelaksana-kh': { role: 'pelaksana', subjectId: 'imp-kh', name: d.implementers.find((i) => i.id === 'imp-kh')?.contactName ?? 'Pelaksana' },
  }
  const p = map[persona]
  setSession({ token: `mock.${p.role}.${p.subjectId ?? 'staff'}.demo`, role: p.role, subjectId: p.subjectId, name: p.name, expiresAt: p.role === 'ahli' ? new Date(Date.now() + 30 * 86400000).toISOString() : null })
}

/** Demo only: restore the seed data. */
export async function resetDemo(): Promise<void> {
  await delay(200, 400)
  resetDb()
}
