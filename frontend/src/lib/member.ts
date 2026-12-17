import type { AngkasaMember, ApiErrorCode, Settings, VerificationAttempt, VerificationResult } from '@/api/types'
import { IC_RE, memberNoValid } from './validators'

export const verificationMessages: Record<Exclude<VerificationResult, 'berjaya'> | 'format' | 'locked', string> = {
  format: 'Format nombor keahlian atau kad pengenalan tidak betul.',
  tidak_dijumpai: 'Nombor keahlian tidak dijumpai. Semak semula atau hubungi koperasi / ANGKASA anda.',
  tidak_aktif: 'Keahlian anda tidak aktif. Sila hubungi ANGKASA untuk mengemas kini keahlian.',
  ic_tidak_padan: 'No. kad pengenalan tidak sepadan dengan rekod keahlian.',
  otp_gagal: 'Kod OTP tidak betul. Sila cuba lagi.',
  locked: 'Terlalu banyak cubaan gagal. Sila cuba semula selepas 15 minit.',
}

export const verificationResultLabel: Record<VerificationResult, string> = {
  berjaya: 'Berjaya',
  tidak_dijumpai: 'Tidak dijumpai',
  tidak_aktif: 'Tidak aktif',
  ic_tidak_padan: 'IC tidak padan',
  otp_gagal: 'OTP gagal',
}

export type MemberCheck =
  | { ok: true; member: AngkasaMember }
  | { ok: false; result: VerificationResult | null; code: ApiErrorCode; message: string }

/** Steps 1–2 of member verification: format, lookup, status, IC match. */
export function checkMembership(
  list: AngkasaMember[],
  input: { membershipNo: string; ic: string },
  settings: Settings,
): MemberCheck {
  const no = input.membershipNo.trim().toUpperCase()
  if (!memberNoValid(no, settings.membership.numberRegex) || (settings.membership.icRequired && !IC_RE.test(input.ic)))
    return { ok: false, result: null, code: 'VALIDATION_ERROR', message: verificationMessages.format }
  const member = list.find((m) => m.membershipNo === no)
  if (!member) return { ok: false, result: 'tidak_dijumpai', code: 'MEMBER_NOT_FOUND', message: verificationMessages.tidak_dijumpai }
  if (member.status !== 'aktif') return { ok: false, result: 'tidak_aktif', code: 'MEMBER_INACTIVE', message: verificationMessages.tidak_aktif }
  if (settings.membership.icRequired && member.icNo !== input.ic)
    return { ok: false, result: 'ic_tidak_padan', code: 'IC_MISMATCH', message: verificationMessages.ic_tidak_padan }
  return { ok: true, member }
}

/** Failed attempts (IC mismatch, wrong OTP) since the last success inside the lockout window. */
export function lockoutState(attempts: VerificationAttempt[], membershipNo: string, settings: Settings, now = Date.now()) {
  const windowMs = settings.membership.lockoutMinutes * 60_000
  const mine = attempts
    .filter((a) => a.membershipNo === membershipNo && now - new Date(a.at).getTime() < windowMs)
    .sort((a, b) => a.at.localeCompare(b.at))
  let fails = 0
  let lastFail = 0
  for (const a of mine) {
    if (a.result === 'berjaya') { fails = 0; continue }
    if (a.result === 'ic_tidak_padan' || a.result === 'otp_gagal') { fails++; lastFail = new Date(a.at).getTime() }
  }
  const locked = fails >= settings.membership.maxFailedAttempts
  return { locked, fails, remaining: Math.max(0, settings.membership.maxFailedAttempts - fails), until: locked ? new Date(lastFail + windowMs).toISOString() : null }
}

export const DEMO_OTP = '123456'
