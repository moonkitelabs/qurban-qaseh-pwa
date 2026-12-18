import { db } from '@/store/db'
import { clearSession, setSession } from '../session'
import type { StaffLoginResult } from '../types'
import { delay, fail } from './_util'

/** POST /api/auth/login (staff roles: admin, penganjur, agen, pelaksana). Any password works in the demo. */
export async function staffLogin(input: { email: string; password: string }): Promise<StaffLoginResult> {
  await delay()
  const u = db().users.find((x) => x.email.toLowerCase() === input.email.trim().toLowerCase())
  if (!u || !input.password) return fail('UNAUTHENTICATED', 'E-mel atau kata laluan tidak betul.', 401)
  if (!u.active) return fail('FORBIDDEN', 'Akaun ini telah dinyahaktifkan.', 403)
  const res: StaffLoginResult = { token: `mock.${u.role}.${u.linkedId ?? u.id}.${Date.now().toString(36)}`, role: u.role, subjectId: u.linkedId, name: u.name }
  setSession({ token: res.token, role: res.role, subjectId: res.subjectId, name: res.name, expiresAt: null })
  return res
}

/** POST /api/auth/logout (staff and customers) */
export async function logout(): Promise<void> {
  clearSession()
}
