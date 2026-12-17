export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PHONE_RE = /^(\+?6?0)1\d-?\d{7,8}$/
export const AGENT_CODE_RE = /^[A-Z0-9]{4,8}$/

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
