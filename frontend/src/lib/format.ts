const moneyFmt = new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR' })
const numFmt = new Intl.NumberFormat('ms-MY')
const dateFmt = new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' })
const dateLongFmt = new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('ms-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
const monthFmt = new Intl.DateTimeFormat('ms-MY', { month: 'short', year: 'numeric' })

/** RM 1,250.00 from integer sen. Keeps the space between RM and the amount. */
export function money(sen: number): string {
  return moneyFmt.format(sen / 100).replace(/^RM\s?/, 'RM ').replace(/^-RM\s?/, '-RM ')
}
/** Compact money for chart axes: RM 80k, RM 1.2j (juta). Uses a non-breaking space. */
export const moneyShort = (sen: number) => {
  const rm = sen / 100
  if (rm >= 1_000_000) return `RM\u00a0${(rm / 1_000_000).toFixed(1).replace(/\.0$/, '')}j`
  if (rm >= 1_000) return `RM\u00a0${(rm / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  return `RM\u00a0${Math.round(rm)}`
}
export const num = (n: number) => numFmt.format(n)
export const pct = (n: number, digits = 1) => `${n.toFixed(digits).replace(/\.0+$/, '')}%`

const d = (v: string | Date) => (typeof v === 'string' ? new Date(v) : v)
export const fmtDate = (v: string | Date) => dateFmt.format(d(v))
export const fmtDateLong = (v: string | Date) => dateLongFmt.format(d(v))
export const fmtTime = (v: string | Date) => timeFmt.format(d(v))
export const fmtDateTime = (v: string | Date) => `${fmtDate(v)}, ${fmtTime(v)}`
export const fmtMonth = (v: string | Date) => monthFmt.format(d(v))
export function fmtRange(a: string, b: string) {
  const x = d(a), y = d(b)
  if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear())
    return `${x.getDate()}–${fmtDate(y)}`
  return `${fmtDate(x)} – ${fmtDate(y)}`
}
export function relTime(v: string | Date) {
  const diff = (Date.now() - d(v).getTime()) / 1000
  if (diff < 60) return 'baru sahaja'
  if (diff < 3600) return `${Math.floor(diff / 60)} minit lalu`
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} hari lalu`
  return fmtDate(v)
}
export const isoDay = (v: Date) => v.toISOString().slice(0, 10)

export const packageLabel: Record<string, string> = {
  bahagian_lembu: '1/7 bahagian lembu',
  seekor_lembu: 'Seekor lembu (7 bahagian)',
  kambing: 'Seekor kambing',
}
export const packageShort: Record<string, string> = {
  bahagian_lembu: 'Bahagian lembu',
  seekor_lembu: 'Seekor lembu',
  kambing: 'Kambing',
}
export const firstName = (full: string) => full.split(/\s+(bin|binti|a\/l|a\/p)\s+/i)[0].split(' ').slice(0, 2).join(' ')

/** Agents are individuals or registered organisations of one of these types. */
export const orgTypeLabel: Record<string, string> = {
  individu: 'Individu',
  yayasan: 'Yayasan',
  koperasi: 'Koperasi',
  ngo: 'NGO',
  persatuan: 'Persatuan',
  qariah_masjid: 'Qariah Masjid',
  lain_lain: 'Lain-lain',
}
export const ORG_TYPES = Object.keys(orgTypeLabel) as ('individu' | 'yayasan' | 'koperasi' | 'ngo' | 'persatuan' | 'qariah_masjid' | 'lain_lain')[]
/** Label for an agent's registration number: the MyKad for individuals. */
export const regNoLabel = (t: string) => (t === 'individu' ? 'No. MyKad' : 'No. pendaftaran')

/** "Chad", "Chad dan Nigeria", "Chad, Nigeria dan Tanzania" */
export function joinList(items: string[]) {
  const u = [...new Set(items.filter(Boolean))]
  return u.length <= 1 ? (u[0] ?? '') : `${u.slice(0, -1).join(', ')} dan ${u[u.length - 1]}`
}
