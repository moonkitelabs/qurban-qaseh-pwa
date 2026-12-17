import { db, resetDb } from '@/store/db'
import { clearSession, setSession } from '../session'
import type { Role } from '../types'
import { delay } from './_util'

export type PersonaId = 'pelanggan-tetamu' | 'pelanggan-siti' | 'admin' | 'penganjur' | 'agen-kgs01' | 'agen-maf03' | 'pelaksana-kh'
export const RETURNING_CUSTOMER_EMAIL = 'siti.aminah@gmail.com'

/**
 * Demo only: sign in as a persona without OTP/password.
 * In http mode this maps to POST /api/demo/login, enabled only on staging with DemoSeeder.
 */
export async function demoLogin(persona: PersonaId): Promise<void> {
  await delay(50, 120)
  if (persona === 'pelanggan-tetamu') { clearSession(); return }
  const d = db()
  const map: Record<Exclude<PersonaId, 'pelanggan-tetamu'>, { role: Role; subjectId: string | null; name: string }> = {
    'pelanggan-siti': { role: 'pelanggan', subjectId: RETURNING_CUSTOMER_EMAIL, name: d.customers.find((c) => c.email === RETURNING_CUSTOMER_EMAIL)?.name ?? 'Siti Aminah binti Omar' },
    admin: { role: 'admin', subjectId: null, name: d.users.find((u) => u.id === 'usr-admin')?.name ?? 'Platform Admin' },
    penganjur: { role: 'penganjur', subjectId: null, name: d.users.find((u) => u.id === 'usr-pgj')?.name ?? 'Penganjur' },
    'agen-kgs01': { role: 'agen', subjectId: 'KGS01', name: d.agents.find((a) => a.code === 'KGS01')?.contact.name ?? 'Agen KGS01' },
    'agen-maf03': { role: 'agen', subjectId: 'MAF03', name: d.agents.find((a) => a.code === 'MAF03')?.contact.name ?? 'Agen MAF03' },
    'pelaksana-kh': { role: 'pelaksana', subjectId: 'imp-kh', name: d.implementers.find((i) => i.id === 'imp-kh')?.contactName ?? 'Pelaksana' },
  }
  const p = map[persona]
  setSession({ token: `mock.${p.role}.${p.subjectId ?? 'staff'}.demo`, role: p.role, subjectId: p.subjectId, name: p.name, expiresAt: p.role === 'pelanggan' ? new Date(Date.now() + 30 * 86400000).toISOString() : null })
}

/** Demo only: restore the seed data. */
export async function resetDemo(): Promise<void> {
  await delay(200, 400)
  resetDb()
}
