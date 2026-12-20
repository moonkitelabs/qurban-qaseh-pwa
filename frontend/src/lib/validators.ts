export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PHONE_RE = /^(\+?6?0)1\d-?\d{7,8}$/
export const AGENT_CODE_RE = /^[A-Z0-9]{4,8}$/

/** A MyKad number: 12 digits (dashes and spaces ignored) starting with a real date of birth, YYMMDD. */
export function validMyKad(raw: string) {
  const d = raw.replace(/[\s-]/g, '')
  if (!/^\d{12}$/.test(d)) return false
  const yy = Number(d.slice(0, 2)), mm = Number(d.slice(2, 4)), dd = Number(d.slice(4, 6))
  if (mm < 1 || mm > 12 || dd < 1) return false
  const leap = yy % 4 === 0 // years 1900 and 2100 are out of range for applicants
  return dd <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1]
}

/** Minimum age for an individual ejen. */
export const MIN_AGENT_AGE = 18
/** Age in whole years from a valid MyKad's YYMMDD. A two-digit year after this year's means the 1900s. */
export function myKadAge(raw: string, today = new Date()) {
  const d = raw.replace(/[\s-]/g, '')
  const yy = Number(d.slice(0, 2)), mm = Number(d.slice(2, 4)), dd = Number(d.slice(4, 6))
  const y = yy <= today.getFullYear() % 100 ? 2000 + yy : 1900 + yy
  const beforeBirthday = today.getMonth() + 1 < mm || (today.getMonth() + 1 === mm && today.getDate() < dd)
  return today.getFullYear() - y - (beforeBirthday ? 1 : 0)
}

/** Digits of a Malaysian phone number in local form, for matching: "+6012-345 6789" → "0123456789". */
export function normalisePhone(raw: string) {
  const d = raw.replace(/\D/g, '')
  return d.startsWith('60') ? d.slice(1) : d
}
/** Display form with the +60 prefix: "012-3456789" → "+6012-3456789". */
export function toIntlPhone(raw: string) {
  const local = normalisePhone(raw)
  if (!/^01\d{8,9}$/.test(local)) return raw.trim()
  return `+6${local.slice(0, 3)}-${local.slice(3)}`
}
export const normaliseEmail = (raw: string) => raw.trim().toLowerCase()

const SPELLING: [RegExp, string][] = [
  [/\bbnti\b/i, 'binti'], [/\bbt\b\.?/i, 'binti'], [/\bbte\b/i, 'binti'], [/\bbinte\b/i, 'binti'],
  [/\bbn\b/i, 'bin'], [/\bb\.\s/i, 'bin '], [/\bbinn\b/i, 'bin'],
  [/\(allahyarham\)|\balmarhum\b|\ballahyarham\b/i, '(arwah)'], [/\barwah\b(?!\))/i, '(arwah)'],
]
/** A gentle hint, e.g. "bnti" → "binti". Returns the suggested name or null. */
export function spellingHint(name: string): string | null {
  let out = name
  for (const [re, rep] of SPELLING) out = out.replace(re, rep)
  out = out.replace(/\(\(arwah\)\)/g, '(arwah)').replace(/\s{2,}/g, ' ')
  return out.trim() !== name.trim() ? out.trim() : null
}
export const nameValid = (n: string) => n.trim().length >= 3 && n.trim().length <= 120
export const phoneValid = (raw: string) => /^01\d{8,9}$/.test(normalisePhone(raw))
