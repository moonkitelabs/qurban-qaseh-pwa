/**
 * Halaman ejen rules shared by the editor, the application form, the mock API and (as documentation) the backend:
 * limits, validation and the review flags.
 */
import type { AgentPageContent, AgentPageFlag, AgentSocialKind } from '@/api/types'

export const PAGE_LIMITS = { tagline: 120, message: 600, note: 140, caption: 80, gallery: 6, socials: 4, signatory: 60 } as const

export const SOCIAL_KINDS: { kind: AgentSocialKind; label: string; hosts: string[] | null }[] = [
  { kind: 'facebook', label: 'Facebook', hosts: ['facebook.com', 'fb.com', 'fb.me'] },
  { kind: 'instagram', label: 'Instagram', hosts: ['instagram.com'] },
  { kind: 'tiktok', label: 'TikTok', hosts: ['tiktok.com'] },
  { kind: 'website', label: 'Laman web', hosts: null },
]

const PHONE_RE = /(?:\+?6)?01\d[\s-]?\d{3,4}[\s-]?\d{4}/
const MOBILE_RE = /^(?:\+?6)?01\d-?\d{7,8}$/
const EMAIL_RE = /^\S+@\S+\.\S+$/

const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\.|^m\./, '') } catch { return null } }
const hostAllowed = (host: string, hosts: string[]) => hosts.some((h) => host === h || host.endsWith(`.${h}`))

export const emptyPageContent = (): AgentPageContent => ({
  logoUrl: null, coverUrl: null, tagline: '', message: '', signatory: null, programmes: [], gallery: [],
  contact: { showWhatsapp: false, whatsapp: '', showEmail: false, email: '' }, socials: [],
})

/** Field errors (blocking). Keys: logoUrl, tagline, message, signatory, programmes, gallery, whatsapp, email, socials. */
export function validatePageContent(c: AgentPageContent): Record<string, string> {
  const e: Record<string, string> = {}
  if (!c.logoUrl) e.logoUrl = 'Muat naik logo atau foto profil'
  if (!c.tagline.trim()) e.tagline = 'Wajib diisi'
  else if (c.tagline.length > PAGE_LIMITS.tagline) e.tagline = `Maksimum ${PAGE_LIMITS.tagline} aksara`
  if (c.message.length > PAGE_LIMITS.message) e.message = `Maksimum ${PAGE_LIMITS.message} aksara`
  if (c.signatory && (!c.signatory.name.trim() || !c.signatory.position.trim())) e.signatory = 'Isi nama dan jawatan, atau buang penandatangan'
  if (c.programmes.some((p) => p.note.length > PAGE_LIMITS.note)) e.programmes = `Nota program maksimum ${PAGE_LIMITS.note} aksara`
  if (c.gallery.length > PAGE_LIMITS.gallery) e.gallery = `Maksimum ${PAGE_LIMITS.gallery} foto`
  else if (c.gallery.some((g) => !g.url)) e.gallery = 'Muat naik foto atau buang item kosong'
  else if (c.gallery.some((g) => g.caption.length > PAGE_LIMITS.caption)) e.gallery = `Kapsyen maksimum ${PAGE_LIMITS.caption} aksara`
  if (c.contact.showWhatsapp && !MOBILE_RE.test(c.contact.whatsapp.replace(/\s/g, ''))) e.whatsapp = 'Nombor telefon bimbit, cth. 012-3456789'
  if (c.contact.showEmail && !EMAIL_RE.test(c.contact.email.trim())) e.email = 'E-mel tidak sah'
  if (c.socials.length > PAGE_LIMITS.socials) e.socials = `Maksimum ${PAGE_LIMITS.socials} pautan`
  else {
    for (const s of c.socials) {
      const host = s.url.startsWith('https://') ? hostOf(s.url) : null
      const kind = SOCIAL_KINDS.find((k) => k.kind === s.kind)
      if (!host) { e.socials = 'Setiap pautan mesti bermula dengan https://'; break }
      if (kind?.hosts && !hostAllowed(host, kind.hosts)) { e.socials = `Pautan ${kind.label} mesti ke ${kind.hosts[0]}`; break }
    }
  }
  return e
}

const CHECKS: { re: RegExp; reason: string }[] = [
  { re: /\b(transfer|bank[\s-]?in|no\.?\s*akaun|nombor\s+akaun|akaun\s+(bank|kami|pertubuhan|persatuan|koperasi|masjid|yayasan)|bayar(an)?\s+(terus\s+)?(ke|kepada)\s+(kami|akaun|ejen)|deposit|tunai|cash|kutip(an)?\s+(wang|duit|bayaran))\b/i, reason: 'Kedengaran seperti arahan bayaran: ejen tidak boleh menerima wang' },
  { re: /\bRM\s?\d/i, reason: 'Harga dalam teks: harga rasmi dipaparkan oleh sistem' },
  { re: /(https?:\/\/|www\.)\S+/i, reason: 'Pautan dalam teks' },
  { re: PHONE_RE, reason: 'Nombor telefon dalam teks: gunakan bahagian Hubungi (pilihan)' },
]
const ACCOUNT_RE = /\d(?:[\s-]?\d){9,15}/

function scan(field: string, label: string, text: string, out: AgentPageFlag[]) {
  if (!text) return
  for (const c of CHECKS) {
    const m = c.re.exec(text)
    if (m) out.push({ field, label, reason: c.reason, excerpt: excerpt(text, m.index, m[0].length) })
  }
  // Long digit runs that are not phone numbers look like bank accounts.
  const noPhones = text.replace(new RegExp(PHONE_RE.source, 'g'), ' ')
  const acc = ACCOUNT_RE.exec(noPhones)
  if (acc) out.push({ field, label, reason: 'Nombor seperti akaun bank', excerpt: acc[0] })
}
function excerpt(text: string, at: number, len: number) {
  const from = Math.max(0, at - 30), to = Math.min(text.length, at + len + 30)
  return `${from > 0 ? '…' : ''}${text.slice(from, to)}${to < text.length ? '…' : ''}`
}

/** Things the reviewer should look at. They do not block saving or submitting. */
export function pageFlags(c: AgentPageContent): AgentPageFlag[] {
  const out: AgentPageFlag[] = []
  scan('tagline', 'Slogan', c.tagline, out)
  scan('message', 'Mesej', c.message, out)
  if (c.signatory) scan('signatory', 'Penandatangan', `${c.signatory.name} ${c.signatory.position}`, out)
  c.programmes.forEach((p, i) => scan('programmes', `Nota program ${i + 1}`, p.note, out))
  c.gallery.forEach((g, i) => scan('gallery', `Kapsyen foto ${i + 1}`, g.caption, out))
  for (const s of c.socials) if (s.kind === 'website') out.push({ field: 'socials', label: 'Laman web', reason: 'Laman web luar: semak kandungannya', excerpt: s.url })
  return out
}

export const CONTENT_LABEL: Record<keyof AgentPageContent, string> = {
  logoUrl: 'Logo', coverUrl: 'Foto muka depan', tagline: 'Slogan', message: 'Mesej', signatory: 'Penandatangan',
  programmes: 'Program', gallery: 'Foto komuniti', contact: 'Hubungi', socials: 'Media sosial',
}

/** Content keys that differ between two versions. */
export function changedKeys(a: AgentPageContent | null, b: AgentPageContent | null): (keyof AgentPageContent)[] {
  if (!a || !b) return a || b ? (Object.keys(CONTENT_LABEL) as (keyof AgentPageContent)[]).filter((k) => JSON.stringify((a ?? b)![k]) !== JSON.stringify(emptyPageContent()[k])) : []
  return (Object.keys(CONTENT_LABEL) as (keyof AgentPageContent)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
}

/**
 * Which programmes the page shows: the chosen open ones in order (all open ones when none is chosen or all chosen
 * have closed); an open programme from the link goes first and is added when not chosen.
 */
export function resolveProgrammes<T extends { id: string; slug: string }>(c: AgentPageContent, open: T[], slug?: string | null) {
  const chosen = c.programmes.flatMap((x) => { const p = open.find((o) => o.id === x.programmeId); return p ? [{ programme: p, note: x.note }] : [] })
  const list = chosen.length ? chosen : open.map((p) => ({ programme: p, note: '' }))
  const s = slug?.trim() || null
  const featured = s ? open.find((p) => p.slug === s) ?? null : null
  if (featured && !list.some((x) => x.programme.id === featured.id)) list.unshift({ programme: featured, note: '' })
  if (featured) list.sort((x, y) => (x.programme.id === featured.id ? -1 : y.programme.id === featured.id ? 1 : 0))
  return { list, featuredSlug: featured?.slug ?? null, featuredClosed: !!s && !featured }
}

/** A plain monogram logo (SVG data URL), used by the demo "Isi contoh" button. */
export function monogramLogo(text: string, bg = '#5B2378') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="36" fill="${bg}"/><text x="100" y="122" font-family="Georgia,serif" font-size="64" font-weight="700" fill="#fff" text-anchor="middle">${text.replace(/[<&>"]/g, '')}</text></svg>`
  return `data:image/svg+xml;base64,${btoa(svg)}`
}
