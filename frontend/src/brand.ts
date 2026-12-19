/**
 * Brand, organiser and contact constants. The platform is Korban Kasih; the organisation behind it
 * (the organiser) is Cahaya Care Global. These are only build-time defaults: the live values come from
 * Admin → Tetapan (organiser, contact, branding) and Penganjur → Profil organisasi.
 * Placeholders in [KURUNGAN] await client confirmation.
 */
export const brand = {
  name: 'Korban Kasih',
  domain: 'korbankasih.com',
  tagline: 'Program qurban luar negara untuk semua',
  /** Display label for referral agents (organisations). Code, roles and routes keep `agen`. */
  agentLabel: 'Ejen',
  season: 'Aidiladha 1448H',
  seasonCode: '1448H',
  organiser: {
    /** [KURUNGAN] The registered entity that receives payments must be confirmed (see proposal §5). */
    name: 'Cahaya Care Global',
    registrationNo: '[NO. PENDAFTARAN]',
    licenceNo: '[NO. LESEN KUTIPAN]',
    address: 'No 11-1F Pinggiran Mutiara Utama, Mutiara Gombak, KM 11 Jalan Gombak, 53100 Kuala Lumpur',
    email: '[E-MEL PENGANJUR]',
    phone: '019-277 1779',
    bankAccount: '[AKAUN BANK PENGANJUR]',
  },
  /** [KURUNGAN] Confirm that 019-277 1779 is on WhatsApp. */
  whatsappNumber: '60192771779',
  /** Build-time defaults of the CCG theme preset; the live theme is set in Admin → Tetapan → Jenama. */
  colors: {
    forest: '#085233',
    forestDark: '#04301E',
    forestHover: '#06402A',
    forestMuted: '#4C7563',
    gold: '#C9A24A',
    goldLight: '#DFC792',
    plum: '#5B2378',
    ink: '#1C2B22',
    bg: '#FBF8F1',
    card: '#FFFFFF',
    border: '#E6E0D2',
    soft: '#F1ECDF',
    soft2: '#EEE8DA',
    sand: '#DCD3BF',
    text2: '#4A5A50',
    text3: '#5B6B60',
  },
} as const

export const antiScamText = (organiserName: string = brand.organiser.name) =>
  `${brand.name} tidak menerima bayaran ke akaun peribadi atau akaun ejen. Bayar hanya melalui halaman bayaran rasmi atas nama ${organiserName}. ${organiserName} tidak bertanggungjawab ke atas sebarang bayaran yang dibuat ke akaun selain akaun rasmi penganjur.`

export const waLink = (text?: string, number: string = brand.whatsappNumber) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`

export const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`

/** Public site origin: VITE_SITE_URL when set (e.g. a Vercel preview), else https://{brand.domain}. */
const SITE_ORIGIN = ((import.meta.env.VITE_SITE_URL as string | undefined) || `https://${brand.domain}`).replace(/\/$/, '')
export const siteUrl = (path: string) => `${SITE_ORIGIN}${path}`
