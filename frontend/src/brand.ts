/** Brand, organiser and contact constants. Placeholders in [KURUNGAN] await client confirmation. */
export const brand = {
  name: 'Korban Kasih',
  domain: 'korbankasih.com',
  tagline: 'Program qurban luar negara untuk semua',
  season: 'Aidiladha 1448H',
  seasonCode: '1448H',
  organiser: {
    name: '[NAMA PENGANJUR]',
    registrationNo: '[NO. PENDAFTARAN]',
    licenceNo: '[NO. LESEN KUTIPAN]',
    address: '[ALAMAT PENGANJUR], Kuala Lumpur',
    email: 'hubungi@korbankasih.com',
    phone: '03-XXXX XXXX',
    bankAccount: 'Maybank ·····-···-4821',
  },
  whatsappNumber: '60XXXXXXXXX',
  colors: {
    forest: '#1F5135',
    forestDark: '#14361F',
    forestHover: '#123622',
    forestMuted: '#4F7A60',
    gold: '#C9962E',
    goldLight: '#E9C77B',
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
  `Korban Kasih tidak menerima bayaran ke akaun peribadi atau akaun agen. Bayar hanya melalui halaman bayaran rasmi atas nama ${organiserName}.`

export const waLink = (text?: string, number: string = brand.whatsappNumber) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`

export const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`

/** Public site origin: VITE_SITE_URL when set (e.g. a Vercel preview), else https://{brand.domain}. */
const SITE_ORIGIN = ((import.meta.env.VITE_SITE_URL as string | undefined) || `https://${brand.domain}`).replace(/\/$/, '')
export const siteUrl = (path: string) => `${SITE_ORIGIN}${path}`
