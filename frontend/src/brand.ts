/** Brand, organiser and contact constants. Placeholders in [KURUNGAN] await client confirmation. */
export const brand = {
  name: 'Korban Kasih',
  domain: 'korbankasih.com',
  tagline: 'Program qurban luar negara khas untuk ahli ANGKASA',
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
    navy: '#0070B0',
    navyDark: '#004F7C',
    navyMuted: '#2A84B8',
    amber: '#F2A900',
    ink: '#0D2436',
    bg: '#F5F8FB',
    border: '#DCE6EF',
    lavender: '#E8F2F9',
    lavender2: '#C8DDEC',
    text2: '#435A6E',
    text3: '#566B7E',
  },
} as const

export const antiScamText = (organiserName: string = brand.organiser.name) =>
  `Korban Kasih tidak menerima bayaran ke akaun peribadi atau akaun agen. Bayar hanya melalui halaman bayaran rasmi atas nama ${organiserName}.`

export const waLink = (text?: string, number: string = brand.whatsappNumber) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`

export const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`

export const siteUrl = (path: string) => `https://${brand.domain}${path}`
