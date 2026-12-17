import { tx, db, nextId } from '@/store/db'
import { checkMembership, DEMO_OTP, lockoutState, verificationMessages } from '@/lib/member'
import { maskEmail, maskIc, maskPhone } from '@/lib/mask'
import { clearSession, setSession } from '../session'
import type { ConfirmOtpInput, ConfirmOtpResult, MemberProfile, StaffLoginResult, VerifyMemberInput, VerifyMemberResult } from '../types'
import { delay, fail } from './_util'
import type { DB } from '@/data/seed'

const THIRTY_DAYS = 30 * 24 * 3600 * 1000

export function profileFor(d: DB, membershipNo: string): MemberProfile {
  const m = d.members.find((x) => x.membershipNo === membershipNo)!
  const acc = d.accounts.find((a) => a.membershipNo === membershipNo)!
  return { ...acc, fullName: m.fullName, koperasi: m.koperasi, icMasked: maskIc(m.icNo), recordEmail: m.email, recordPhone: m.phone }
}

function logAttempt(d: DB, membershipNo: string, result: DB['attempts'][number]['result'], source: string | null | undefined, lockout = false) {
  d.attempts.unshift({ id: nextId(d, 'ver'), membershipNo, at: new Date().toISOString(), result, source: source || 'carian_terus', lockout })
}

/** POST /api/members/verify */
export async function verifyMember(input: VerifyMemberInput): Promise<VerifyMemberResult> {
  await delay()
  const no = input.membershipNo.trim().toUpperCase()
  return tx((d) => {
    const lock = lockoutState(d.attempts, no, d.settings)
    if (lock.locked) return fail('LOCKED_OUT', verificationMessages.locked, 429, { until: lock.until! })
    const res = checkMembership(d.members, { membershipNo: no, ic: input.ic }, d.settings)
    if (!res.ok) {
      if (res.result) {
        const after = res.result === 'ic_tidak_padan' ? lockoutState([{ id: 'x', membershipNo: no, at: new Date().toISOString(), result: 'ic_tidak_padan', source: '', lockout: false }, ...d.attempts], no, d.settings) : null
        logAttempt(d, no, res.result, input.source, after?.locked ?? false)
        if (after?.locked) return fail('LOCKED_OUT', verificationMessages.locked, 429, { until: after.until! })
        if (res.result === 'ic_tidak_padan') return fail(res.code, res.message, 422, { remaining: String(after!.remaining) })
      }
      return fail(res.code, res.message, res.code === 'VALIDATION_ERROR' ? 422 : 404)
    }
    d.otps = d.otps.filter((o) => !(o.purpose === 'verify_member' && o.subject === no))
    d.otps.push({ purpose: 'verify_member', subject: no, expiresAt: new Date(Date.now() + 10 * 60000).toISOString(), source: input.source ?? null })
    return { otpSentTo: { emailMasked: maskEmail(res.member.email), phoneMasked: maskPhone(res.member.phone) } }
  })
}

/** POST /api/members/verify/resend */
export async function resendOtp(input: { membershipNo: string }): Promise<VerifyMemberResult> {
  await delay()
  const m = db().members.find((x) => x.membershipNo === input.membershipNo.toUpperCase())
  if (!m) return fail('MEMBER_NOT_FOUND', verificationMessages.tidak_dijumpai, 404)
  return { otpSentTo: { emailMasked: maskEmail(m.email), phoneMasked: maskPhone(m.phone) } }
}

/** POST /api/members/verify/otp */
export async function confirmOtp(input: ConfirmOtpInput): Promise<ConfirmOtpResult> {
  await delay()
  const no = input.membershipNo.trim().toUpperCase()
  const result = tx((d) => {
    const lock = lockoutState(d.attempts, no, d.settings)
    if (lock.locked) return fail('LOCKED_OUT', verificationMessages.locked, 429, { until: lock.until! })
    const otp = d.otps.find((o) => o.purpose === 'verify_member' && o.subject === no)
    if (!otp) return fail('OTP_EXPIRED', 'Kod telah tamat tempoh. Minta kod baharu.', 422)
    if (new Date(otp.expiresAt).getTime() < Date.now()) return fail('OTP_EXPIRED', 'Kod telah tamat tempoh. Minta kod baharu.', 422)
    if (input.code !== DEMO_OTP) {
      const after = lockoutState([{ id: 'x', membershipNo: no, at: new Date().toISOString(), result: 'otp_gagal', source: '', lockout: false }, ...d.attempts], no, d.settings)
      logAttempt(d, no, 'otp_gagal', otp.source, after.locked)
      if (after.locked) return fail('LOCKED_OUT', verificationMessages.locked, 429, { until: after.until! })
      return fail('OTP_INVALID', verificationMessages.otp_gagal, 422, { remaining: String(after.remaining) })
    }
    d.otps = d.otps.filter((o) => o !== otp)
    logAttempt(d, no, 'berjaya', otp.source)
    const nowIso = new Date().toISOString()
    let acc = d.accounts.find((a) => a.membershipNo === no)
    const isNew = !acc
    if (!acc) {
      const m = d.members.find((x) => x.membershipNo === no)!
      acc = { membershipNo: no, verifiedAt: nowIso, lastLoginAt: nowIso, receiptEmail: m.email, phone: m.phone, marketingConsent: false, savedNames: [] }
      d.accounts.push(acc)
    } else acc.lastLoginAt = nowIso
    return { token: `mock.ahli.${no}.${Date.now().toString(36)}`, member: profileFor(d, no), isNewAccount: isNew }
  })
  setSession({ token: result.token, role: 'ahli', subjectId: no, name: result.member.fullName, expiresAt: new Date(Date.now() + THIRTY_DAYS).toISOString() })
  return result
}

/** POST /api/auth/login (staff: admin, penganjur, agen, pelaksana). Any password works in the demo. */
export async function staffLogin(input: { email: string; password: string }): Promise<StaffLoginResult> {
  await delay()
  const u = db().users.find((x) => x.email.toLowerCase() === input.email.trim().toLowerCase())
  if (!u || !input.password) return fail('UNAUTHENTICATED', 'E-mel atau kata laluan tidak betul.', 401)
  if (!u.active) return fail('FORBIDDEN', 'Akaun ini telah dinyahaktifkan.', 403)
  const res: StaffLoginResult = { token: `mock.${u.role}.${u.linkedId ?? u.id}.${Date.now().toString(36)}`, role: u.role, subjectId: u.linkedId, name: u.name }
  setSession({ token: res.token, role: res.role, subjectId: res.subjectId, name: res.name, expiresAt: null })
  return res
}

/** POST /api/auth/logout */
export async function logout(): Promise<void> {
  clearSession()
}
