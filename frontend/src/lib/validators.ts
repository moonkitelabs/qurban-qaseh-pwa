export const IC_RE = /^\d{6}-\d{2}-\d{4}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PHONE_RE = /^(\+?6?0)1\d-?\d{7,8}$/
export const AGENT_CODE_RE = /^[A-Z0-9]{4,8}$/

export function formatIc(raw: string) {
  const d = raw.replace(/\D/g, '').slice(0, 12)
  if (d.length <= 6) return d
  if (d.length <= 8) return `${d.slice(0, 6)}-${d.slice(6)}`
  return `${d.slice(0, 6)}-${d.slice(6, 8)}-${d.slice(8)}`
}
export const normaliseMemberNo = (raw: string) => raw.toUpperCase().replace(/\s+/g, '')

export function memberNoValid(no: string, regex: string) {
  try { return new RegExp(regex).test(no) } catch { return /^AGK-\d{6}$/.test(no) }
}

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
