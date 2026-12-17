/**
 * Sample data for the demo. Everything here is fictitious.
 * Generated deterministically (fixed PRNG seed) relative to "now",
 * so the demo always looks current and "Reset data demo" is repeatable.
 */
import { brand, antiScamText } from '@/brand'
import type {
  Agent, AngkasaMember, Animal, AuditLog, Booking, BookingStatus, Commission, CommissionPayout, DistributionReport,
  Implementer, MediaItem, MemberAccount, MemberListImport, PackageType, Payment, PaymentMethod, Programme, ReferralLink,
  Settings, StatusEvent, User, VerificationAttempt, VerificationResult,
} from '@/api/types'
import { allocate } from '@/lib/allocation'
import { computeCommissionSen } from '@/lib/commission'
import { bookingRef, payoutId, randomToken } from '@/lib/ids'
import { chance, int, mulberry32, pick, weighted, type Rand } from '@/lib/rng'

export const SEED_VERSION = 3

export interface DB {
  version: number
  seededAt: string
  members: AngkasaMember[]
  accounts: MemberAccount[]
  programmes: Programme[]
  animals: Animal[]
  agents: Agent[]
  links: ReferralLink[]
  bookings: Booking[]
  payments: Payment[]
  commissions: Commission[]
  payouts: CommissionPayout[]
  implementers: Implementer[]
  media: MediaItem[]
  reports: DistributionReport[]
  events: StatusEvent[]
  attempts: VerificationAttempt[]
  imports: MemberListImport[]
  users: User[]
  audit: AuditLog[]
  settings: Settings
  seq: { booking: number; payout: number; id: number }
  /** Pending OTP challenges (mock only; real API hashes them server-side). */
  otps: { purpose: 'verify_member' | 'status_lookup'; subject: string; expiresAt: string; ref?: string; source?: string | null }[]
}

// ---------- Name pools ----------

const MALE = ['Ahmad', 'Muhammad', 'Mohd Hafiz', 'Abdul Rahman', 'Faizal', 'Azman', 'Khairul Anuar', 'Zulkifli', 'Rosli', 'Hasnan', 'Amirul', 'Ismail', 'Kamarul', 'Shahrul Nizam', 'Razak', 'Hakim', 'Irfan', 'Syafiq', 'Firdaus', 'Hisham', 'Saiful Bahri', 'Yusof', 'Mohd Nor', 'Azlan', 'Fadzil', 'Badrul', 'Rizal', 'Nazrin', 'Hairul', 'Johari']
const FEMALE1 = ['Siti', 'Nur', 'Nurul', 'Aisyah', 'Fatimah', 'Rohana', 'Zarina', 'Noraini', 'Haslinda', 'Rosmah', 'Salmah', 'Farah', 'Nadia', 'Azura', 'Suraya', 'Liyana', 'Mazlina', 'Norhayati', 'Faridah', 'Zainab', 'Halimah', 'Syahirah', 'Hasnah', 'Roslina']
const FEMALE2 = ['Aminah', 'Zubaidah', 'Hajar', 'Mariam', 'Khadijah', 'Safiyyah', 'Rahmah', 'Adibah', 'Hidayah', 'Izzati', 'Atikah', 'Huda']
const FATHER = ['Abdullah', 'Omar', 'Ibrahim', 'Ismail', 'Hassan', 'Hussin', 'Ahmad', 'Rahim', 'Yusof', 'Salleh', 'Mahmud', 'Daud', 'Kassim', 'Othman', 'Jaafar', 'Ali', 'Abu Bakar', 'Hamid', 'Harun', 'Zakaria', 'Mat Isa', 'Sulaiman', 'Ramli', 'Abdul Aziz', 'Yaakob', 'Mansor', 'Hashim', 'Idris']

export const KOPERASI = [
  'Koperasi Guru Selangor Berhad',
  'Koperasi Kakitangan Kerajaan Selangor Berhad',
  'Koperasi Kakitangan Kerajaan Johor Berhad',
  'Koperasi Jururawat Malaysia Berhad',
  'Koperasi Peneroka Pahang Berhad',
  'Koperasi Pesara Kerajaan Malaysia Berhad',
  'Koperasi Polis Diraja Malaysia Berhad',
  'Koperasi Peneroka Felda Berhad',
  'Koperasi Guru Kelantan Berhad',
  'Koperasi Kakitangan Hospital Kuala Lumpur Berhad',
  'Koperasi Tentera Berhad',
  'Koperasi Pegawai Kastam Malaysia Berhad',
]

export const FPX_BANKS = ['Maybank2u', 'CIMB Clicks', 'Bank Islam', 'RHB Now', 'Public Bank', 'Bank Rakyat', 'Hong Leong Connect', 'AmOnline', 'Bank Muamalat', 'AffinOnline', 'BSN', 'Agrobank']

function personName(r: Rand) {
  const male = chance(r, 0.5)
  const given = male ? pick(r, MALE) : `${pick(r, FEMALE1)}${chance(r, 0.55) ? ' ' + pick(r, FEMALE2) : ''}`
  return { full: `${given} ${male ? 'bin' : 'binti'} ${pick(r, FATHER)}`, male }
}

function icFor(r: Rand, male: boolean) {
  const yy = int(r, 60, 99), mm = int(r, 1, 12), dd = int(r, 1, 28)
  const state = pick(r, ['01', '03', '05', '06', '08', '10', '11', '14', '02', '04'])
  let tail = int(r, 1000, 9998)
  if ((tail % 2 === 1) !== male) tail += 1
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(yy)}${p(mm)}${p(dd)}-${state}-${tail}`
}

function emailFor(r: Rand, full: string) {
  const parts = full.toLowerCase().replace(/\b(bin|binti)\b/g, '').replace(/[^a-z\s]/g, '').trim().split(/\s+/)
  const local = `${parts[0]}.${parts[parts.length - 1]}${int(r, 10, 99)}`
  return `${local}@${pick(r, ['gmail.com', 'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com'])}`
}
const phoneFor = (r: Rand) => `01${pick(r, ['2', '3', '7', '9', '1', '6'])}-${int(r, 1000000, 9999999)}`

const iso = (d: Date) => d.toISOString()
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000)
const addHours = (d: Date, n: number) => new Date(d.getTime() + n * 3600000)

// ---------- Settings ----------

export function defaultSettings(): Settings {
  return {
    membership: { numberRegex: '^AGK-\\d{6}$', icRequired: true, otpChannel: 'email', verificationMode: 'senarai_diimport', maxFailedAttempts: 5, lockoutMinutes: 15 },
    commission: { defaultRate: 5, payoutSchedule: 'bulanan', minimumPayoutSen: 10000 },
    payment: { linkValidityHours: 48, fpxEnabled: true, duitnowEnabled: true, gateway: '[GERBANG BAYARAN · belum dipilih]', gatewayMode: 'sandbox', recipientName: brand.organiser.name },
    contact: { whatsappNumber: brand.whatsappNumber, antiScamText: antiScamText() },
    platform: { seasonLabel: brand.season, seasonStart: '2026-10-15', seasonEnd: '2027-05-19', emailSender: { spf: true, dkim: true, dmarc: false } },
    organiser: {
      name: brand.organiser.name, registrationNo: brand.organiser.registrationNo, licenceNo: brand.organiser.licenceNo,
      address: brand.organiser.address, email: brand.organiser.email, phone: brand.organiser.phone, bankAccountMasked: brand.organiser.bankAccount,
    },
  }
}

// ---------- Seed ----------

export function createSeed(now = new Date()): DB {
  const r = mulberry32(14481448)
  let idSeq = 1
  const nid = (p: string) => `${p}_${(idSeq++).toString(36).padStart(4, '0')}`
  const nowIso = iso(now)

  // --- Implementers ---
  const implementers: Implementer[] = [
    { id: 'imp-kh', name: 'Cham Relief Partners', country: 'Kemboja', contactName: 'Ahmad Sokry', contactEmail: 'kemboja@pelaksana.korbankasih.com', contactPhone: '+855 12 345 678', loginEmail: 'kemboja@pelaksana.korbankasih.com', programmeIds: ['prg-kh27', 'prg-kh26'], lastActiveAt: iso(addHours(now, -5)) },
    { id: 'imp-bd', name: 'Sylhet Field Partners', country: 'Bangladesh', contactName: 'Md. Rafiqul Islam', contactEmail: 'bangladesh@pelaksana.korbankasih.com', contactPhone: '+880 1711 234 567', loginEmail: 'bangladesh@pelaksana.korbankasih.com', programmeIds: ['prg-bd27'], lastActiveAt: iso(addDays(now, -2)) },
    { id: 'imp-tz', name: 'Tanga Qurban Services', country: 'Tanzania', contactName: 'Juma Mussa Salim', contactEmail: 'tanzania@pelaksana.korbankasih.com', contactPhone: '+255 754 123 456', loginEmail: 'tanzania@pelaksana.korbankasih.com', programmeIds: ['prg-tz27'], lastActiveAt: iso(addDays(now, -6)) },
    { id: 'imp-so', name: 'Banadir Field Services', country: 'Somalia', contactName: 'Abdirahman Ali Nur', contactEmail: 'somalia@pelaksana.korbankasih.com', contactPhone: '+252 61 555 0123', loginEmail: 'somalia@pelaksana.korbankasih.com', programmeIds: ['prg-so27'], lastActiveAt: iso(addDays(now, -20)) },
  ]

  // --- Programmes ---
  const opens = iso(addDays(now, -63))
  const mk = (p: Partial<Programme> & Pick<Programme, 'id' | 'slug' | 'title' | 'country' | 'region' | 'description' | 'implementerId' | 'tagPrefix'>, prices: [number, number, number], quotas: [number, number, number]): Programme => ({
    coverLabel: `Foto ladang & komuniti, ${p.country}`,
    season: '1448H',
    slaughterStart: '2027-05-16',
    slaughterEnd: '2027-05-19',
    opensAt: opens,
    closesAt: '2027-04-30T23:59:00+08:00',
    cattleQuota: Math.ceil(quotas[0] / 7) + quotas[1],
    goatQuota: quotas[2],
    localCostPerCow: null,
    localCurrency: null,
    status: 'dibuka',
    seoTitle: `${p.title} · Khas ahli ANGKASA | Korban Kasih`,
    seoDescription: `Sertai ${p.title} bersama Korban Kasih. Khas untuk ahli ANGKASA. Bayar penuh dengan FPX atau DuitNow QR dan terima video sembelihan, laporan agihan serta sijil digital.`,
    createdAt: opens,
    ...p,
    packages: [
      { type: 'bahagian_lembu', priceSen: prices[0] * 100, quota: quotas[0], sold: 0, held: 0 },
      { type: 'seekor_lembu', priceSen: prices[0] * 700, quota: quotas[1], sold: 0, held: 0 },
      { type: 'kambing', priceSen: prices[2] * 100, quota: quotas[2], sold: 0, held: 0 },
    ],
  })
  const programmes: Programme[] = [
    mk({ id: 'prg-kh27', slug: 'kemboja-2027', title: 'Qurban Kemboja 2027', country: 'Kemboja', region: 'Wilayah Kampong Cham & Tbong Khmum', implementerId: 'imp-kh', tagPrefix: 'K-', localCostPerCow: 1450, localCurrency: 'USD',
      description: 'Daging qurban diagihkan kepada keluarga Muslim Cham di kampung-kampung luar bandar Kampong Cham dan Tbong Khmum. Ramai keluarga di sini hanya merasa daging setahun sekali, pada musim qurban. Setiap haiwan disembelih oleh rakan pelaksana tempatan dan dirakam dengan nama peserta dibacakan.' }, [380, 2660, 720], [350, 10, 60]),
    mk({ id: 'prg-bd27', slug: 'bangladesh-2027', title: 'Qurban Bangladesh 2027', country: 'Bangladesh', region: "Daerah Cox's Bazar & Sylhet", implementerId: 'imp-bd', tagPrefix: 'B-',
      description: "Agihan kepada keluarga miskin dan komuniti pelarian di sekitar Cox's Bazar serta kampung-kampung di Sylhet. Rakan pelaksana kami membeli haiwan dari penternak tempatan, menyokong ekonomi setempat, dan mengagihkan daging dalam pek keluarga." }, [350, 2450, 650], [420, 8, 50]),
    mk({ id: 'prg-tz27', slug: 'tanzania-2027', title: 'Qurban Tanzania 2027', country: 'Tanzania', region: 'Wilayah Tanga & Pulau Pemba', implementerId: 'imp-tz', tagPrefix: 'T-',
      description: 'Qurban untuk komuniti nelayan dan petani di pesisir Tanga dan Pulau Pemba. Haiwan dibeli dari pasar ternakan tempatan dan diagihkan bersama madrasah serta masjid kampung kepada keluarga yang paling memerlukan.' }, [450, 3150, 850], [280, 6, 40]),
    mk({ id: 'prg-so27', slug: 'somalia-2027', title: 'Qurban Somalia 2027', country: 'Somalia', region: 'Wilayah Banadir & Lower Shabelle', implementerId: 'imp-so', tagPrefix: 'S-', status: 'draf',
      description: 'Agihan kepada keluarga yang terjejas akibat kemarau berpanjangan di kem-kem penempatan sementara sekitar Banadir dan Lower Shabelle. Program masih dalam penyediaan.' }, [420, 2940, 780], [210, 5, 40]),
    mk({ id: 'prg-kh26', slug: 'kemboja-2026', title: 'Qurban Kemboja 2026', country: 'Kemboja', region: 'Wilayah Kampong Cham', implementerId: 'imp-kh', tagPrefix: 'KM-', status: 'selesai', season: '1447H',
      slaughterStart: '2026-05-27', slaughterEnd: '2026-05-29', opensAt: '2026-01-10T00:00:00+08:00', closesAt: '2026-05-15T23:59:00+08:00', createdAt: '2026-01-05T00:00:00+08:00',
      description: 'Program musim lepas. Daging qurban diagihkan kepada keluarga Muslim Cham di Kampong Cham.' }, [360, 2520, 700], [140, 4, 30]),
  ]
  const prgById = Object.fromEntries(programmes.map((p) => [p.id, p]))

  // --- ANGKASA member list ---
  const members: AngkasaMember[] = []
  const listUpdated = iso(addDays(now, -9))
  members.push(
    { membershipNo: 'AGK-100245', icNo: '850312-10-5524', fullName: 'Siti Aminah binti Omar', koperasi: 'Koperasi Guru Selangor Berhad', email: 'siti.aminah@gmail.com', phone: '012-3456789', status: 'aktif', updatedAt: listUpdated },
    { membershipNo: 'AGK-100388', icNo: '900101-14-5521', fullName: 'Ahmad Fauzi bin Rahim', koperasi: 'Koperasi Pesara Kerajaan Malaysia Berhad', email: 'ahmad.fauzi90@yahoo.com', phone: '019-8812345', status: 'aktif', updatedAt: listUpdated },
    { membershipNo: 'AGK-100977', icNo: '780220-08-6612', fullName: 'Rosli bin Hassan', koperasi: 'Koperasi Peneroka Felda Berhad', email: 'rosli.hassan78@gmail.com', phone: '013-4471209', status: 'tidak_aktif', updatedAt: listUpdated },
  )
  const reserved = new Set(['AGK-100245', 'AGK-100388', 'AGK-100977', 'AGK-100500', 'AGK-999999'])
  while (members.length < 503) {
    const no = `AGK-${int(r, 100001, 198999)}`
    if (reserved.has(no)) continue
    reserved.add(no)
    const { full, male } = personName(r)
    members.push({
      membershipNo: no, icNo: icFor(r, male), fullName: full,
      koperasi: chance(r, 0.7) ? weighted(r, KOPERASI.map((k, i) => [k, i < 6 ? 3 : 1] as [string, number])) : null,
      email: emailFor(r, full), phone: phoneFor(r), status: chance(r, 0.04) ? 'tidak_aktif' : 'aktif', updatedAt: listUpdated,
    })
  }
  const memberByNo = Object.fromEntries(members.map((m) => [m.membershipNo, m]))

  // --- Member accounts (~150 verified) ---
  const accounts: MemberAccount[] = []
  const attempts: VerificationAttempt[] = []
  const pool = members.filter((m) => m.status === 'aktif' && !['AGK-100245', 'AGK-100388'].includes(m.membershipNo))
  const siti: MemberAccount = { membershipNo: 'AGK-100245', verifiedAt: '2026-04-18T21:14:00+08:00', lastLoginAt: iso(addDays(now, -24)), receiptEmail: 'siti.aminah@gmail.com', phone: '012-3456789', marketingConsent: true, savedNames: [] }
  accounts.push(siti)
  const shuffled = [...pool].sort(() => r() - 0.5)
  for (const m of shuffled.slice(0, 149)) {
    const v = addHours(now, -int(r, 2, 62 * 24))
    accounts.push({ membershipNo: m.membershipNo, verifiedAt: iso(v), lastLoginAt: iso(v), receiptEmail: m.email, phone: m.phone, marketingConsent: chance(r, 0.62), savedNames: [] })
  }

  // --- Agents ---
  const doc = (type: Agent['documents'][number]['type'], fileName: string, status: Agent['documents'][number]['status'] = 'disemak') => ({ type, fileName, status })
  const docsFor = (code: string, status: Agent['documents'][number]['status'] = 'disemak') => [
    doc('skm_cert', `Sijil_SKM_${code}.pdf`, status), doc('angkasa_proof', `Surat_Pendaftaran_ANGKASA_${code}.pdf`, status),
    doc('bank_statement', `Penyata_Bank_${code}_Sep2026.pdf`, status), doc('board_resolution', `Resolusi_Lembaga_${code}.pdf`, status),
  ]
  const agent = (a: Partial<Agent> & Pick<Agent, 'code' | 'orgName' | 'state' | 'estMembers' | 'contact'>): Agent => ({
    id: `agt-${a.code.toLowerCase()}`, angkasaRegNo: `ANGKASA/KOP/${int(r, 10000, 39999)}`, angkasaChecked: true,
    skmRegNo: `SKM-${pick(r, ['B', 'W', 'J', 'C'])}-${int(r, 1000, 9999)}`, bankName: pick(r, ['Bank Islam', 'Bank Rakyat', 'Maybank Islamic', 'CIMB Islamic']),
    bankAccountMasked: `·····${int(r, 1000, 9999)}`, documents: docsFor(a.code), status: 'aktif', specialRate: null,
    appliedAt: '2026-09-02T10:00:00+08:00', approvedAt: '2026-09-12T15:30:00+08:00', approvedBy: 'Farah Nadia binti Ismail', rejectionReason: null, ...a,
  })
  const agents: Agent[] = [
    agent({ code: 'KGS01', orgName: 'Koperasi Guru Selangor Berhad', state: 'Selangor', estMembers: 18500, contact: { name: 'Rosmah binti Ali', position: 'Pengurus Besar', phone: '03-5511 2233', email: 'urusetia@kgs.coop.my' } }),
    agent({ code: 'KKS02', orgName: 'Koperasi Kakitangan Kerajaan Selangor Berhad', state: 'Selangor', estMembers: 12200, contact: { name: 'Mohd Azlan bin Daud', position: 'Setiausaha', phone: '03-5519 8800', email: 'admin@kks.coop.my' }, approvedAt: '2026-09-14T11:00:00+08:00' }),
    agent({ code: 'KJM03', orgName: 'Koperasi Jururawat Malaysia Berhad', state: 'Wilayah Persekutuan', estMembers: 24800, specialRate: 6, contact: { name: 'Haslinda binti Mahmud', position: 'Pengurus Pemasaran', phone: '03-2691 4455', email: 'pemasaran@kjm.coop.my' }, approvedAt: '2026-09-15T09:20:00+08:00' }),
    agent({ code: 'KPK04', orgName: 'Koperasi Pesara Kerajaan Malaysia Berhad', state: 'Perak', estMembers: 9600, contact: { name: 'Hj. Kamarul bin Yusof', position: 'Pengerusi', phone: '05-241 7788', email: 'info@kpk.coop.my' }, approvedAt: '2026-09-20T14:00:00+08:00' }),
    agent({ code: 'KPF05', orgName: 'Koperasi Peneroka Felda Berhad', state: 'Pahang', estMembers: 15400, status: 'digantung', contact: { name: 'Zulkifli bin Othman', position: 'Pengurus', phone: '09-512 3344', email: 'urusan@kpf.coop.my' }, approvedAt: '2026-09-22T10:00:00+08:00' }),
    agent({ code: 'KKKJ', orgName: 'Koperasi Kakitangan Kerajaan Johor Berhad', state: 'Johor', estMembers: 11300, status: 'menunggu', angkasaChecked: false, approvedAt: null, approvedBy: null, appliedAt: iso(addDays(now, -3)), documents: docsFor('KKKJ', 'dimuat_naik'), contact: { name: 'Noraini binti Salleh', position: 'Setiausaha Kehormat', phone: '07-223 5566', email: 'setiausaha@kkkj.coop.my' } }),
    agent({ code: 'KPDRM', orgName: 'Koperasi Polis Diraja Malaysia Berhad', state: 'Wilayah Persekutuan', estMembers: 31000, status: 'menunggu', angkasaChecked: false, approvedAt: null, approvedBy: null, appliedAt: iso(addDays(now, -1)), documents: [...docsFor('KPDRM', 'dimuat_naik').slice(0, 3)], contact: { name: 'ASP Hairul bin Hamid', position: 'Pegawai Eksekutif', phone: '03-2266 9900', email: 'eksekutif@kpdrm.coop.my' } }),
  ]
  const agentByCode = Object.fromEntries(agents.map((a) => [a.code, a]))

  // --- Referral links ---
  const links: ReferralLink[] = []
  for (const a of agents.filter((x) => x.status === 'aktif' || x.status === 'digantung')) {
    links.push({ id: `lnk-${a.code}-all`, agentCode: a.code, programmeSlug: null, clicks: 0 })
    for (const p of programmes.filter((x) => x.status === 'dibuka')) links.push({ id: `lnk-${a.code}-${p.slug}`, agentCode: a.code, programmeSlug: p.slug, clicks: 0 })
  }

  // --- Bookings (season 1448H) ---
  type Draft = Omit<Booking, 'ref'> & { _payer: AngkasaMember }
  const drafts: Draft[] = []
  const settings = defaultSettings()
  const memberPool = accounts.filter((a) => a.membershipNo !== 'AGK-100245')
  const otherName = (r2: Rand) => {
    const n = personName(r2).full
    return chance(r2, 0.12) ? `${n} (arwah)` : n
  }
  const makeDraft = (o: { createdAt: Date; programmeId: string; member: AngkasaMember; account: MemberAccount; pkg: PackageType; qty: number; status: BookingStatus; agentCode: string | null; method: PaymentMethod; names?: string[] }): Draft => {
    const prg = prgById[o.programmeId]
    const pk = prg.packages.find((x) => x.type === o.pkg)!
    const nNames = o.pkg === 'seekor_lembu' ? 7 : o.qty
    const names = o.names ?? Array.from({ length: nNames }, (_, i) => (i === 0 && chance(r, 0.6) ? o.member.fullName : otherName(r)))
    const paid = o.status === 'dibayar' || o.status === 'dipulangkan'
    return {
      token: randomToken(6, r), membershipNo: o.member.membershipNo, programmeId: o.programmeId, packageType: o.pkg, quantity: o.qty,
      participants: names.map((name) => ({ name, animalTag: null, shareNo: null })), amountSen: pk.priceSen * o.qty,
      payer: { name: o.member.fullName, phone: o.account.phone, email: o.account.receiptEmail },
      source: o.agentCode ? 'rujukan_agen' : 'carian_terus', agentCode: o.agentCode, paymentMethod: o.method,
      fpxBank: o.method === 'FPX' ? weighted(r, FPX_BANKS.map((b, i) => [b, i < 4 ? 4 : 1] as [string, number])) : null,
      status: o.status, createdAt: iso(o.createdAt), expiresAt: iso(addHours(o.createdAt, 48)),
      paidAt: paid ? iso(new Date(o.createdAt.getTime() + int(r, 2, 9) * 60000)) : null, refundedAt: null, _payer: o.member,
    }
  }

  for (let i = 0; i < 200; i++) {
    const age = r() * 62
    const createdAt = addHours(now, -age * 24 - 0.5)
    const programmeId = weighted(r, [['prg-kh27', 40], ['prg-bd27', 35], ['prg-tz27', 25]] as [string, number][])
    const account = pick(r, memberPool)
    const member = memberByNo[account.membershipNo]
    let agentCode: string | null = null
    if (chance(r, 0.45)) {
      agentCode = weighted(r, [['KGS01', 34], ['KKS02', 20], ['KJM03', 26], ['KPK04', 14], ['KPF05', 6]] as [string, number][])
      // a co-operative's own members tend to come through its link
      const own = agents.find((a) => a.orgName === member.koperasi && a.status !== 'menunggu')
      if (own && chance(r, 0.6)) agentCode = own.code
      if (agentCode === 'KPF05' && age < 10) agentCode = 'KGS01' // suspended 10 days ago
    }
    const pkg = weighted(r, [['bahagian_lembu', 86], ['seekor_lembu', 4], ['kambing', 10]] as [PackageType, number][])
    const qty = pkg === 'bahagian_lembu' ? weighted(r, [[1, 64], [2, 22], [3, 8], [4, 3], [5, 2], [6, 1]] as [number, number][]) : pkg === 'kambing' ? 1 : 1
    let status: BookingStatus = weighted(r, [['dibayar', 85], ['gagal', 5], ['tamat_tempoh', 6], ['dibatalkan', 1]] as [BookingStatus, number][])
    if (age < 1.7 && chance(r, 0.45)) status = 'menunggu_bayaran'
    if (status === 'tamat_tempoh' && age < 2) status = 'dibayar'
    const method: PaymentMethod = chance(r, 0.6) ? 'FPX' : 'DuitNow QR'
    drafts.push(makeDraft({ createdAt, programmeId, member, account, pkg, qty, status, agentCode, method }))
  }
  // Siti Aminah's current-season booking (Bangladesh, 1 share, direct)
  drafts.push(makeDraft({ createdAt: addDays(now, -24), programmeId: 'prg-bd27', member: memberByNo['AGK-100245'], account: siti, pkg: 'bahagian_lembu', qty: 1, status: 'dibayar', agentCode: null, method: 'FPX', names: ['Omar bin Abdullah (arwah)'] }))

  drafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  // one refunded booking (referred, paid) — its commission is reversed
  const refundIdx = drafts.findIndex((d, i) => i > drafts.length * 0.6 && d.status === 'dibayar' && d.agentCode === 'KJM03' && d.packageType === 'bahagian_lembu')
  if (refundIdx >= 0) drafts[refundIdx].status = 'dipulangkan'

  // --- Past season (1447H) bookings in Kemboja 2026 ---
  const pastDrafts: Draft[] = []
  const pastBase = new Date('2026-03-01T09:00:00+08:00')
  pastDrafts.push(makeDraft({ createdAt: new Date('2026-04-18T21:20:00+08:00'), programmeId: 'prg-kh26', member: memberByNo['AGK-100245'], account: siti, pkg: 'bahagian_lembu', qty: 2, status: 'dibayar', agentCode: null, method: 'FPX', names: ['Siti Aminah binti Omar', 'Omar bin Abdullah (arwah)'] }))
  for (let i = 0; i < 12; i++) {
    const account = pick(r, memberPool)
    pastDrafts.push(makeDraft({ createdAt: addDays(pastBase, int(r, 0, 70)), programmeId: 'prg-kh26', member: memberByNo[account.membershipNo], account, pkg: i < 2 ? 'seekor_lembu' : 'bahagian_lembu', qty: i < 2 ? 1 : int(r, 1, 3), status: 'dibayar', agentCode: null, method: chance(r, 0.6) ? 'FPX' : 'DuitNow QR' }))
  }
  pastDrafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  // --- Allocate, pay, commission ---
  let animals: Animal[] = []
  const bookings: Booking[] = []
  const payments: Payment[] = []
  const commissions: Commission[] = []
  const events: StatusEvent[] = []
  let seq = 0
  let pastSeq = 0
  const allDrafts = [...pastDrafts.map((d) => ({ d, past: true })), ...drafts.map((d) => ({ d, past: false }))]
  for (const { d, past } of allDrafts) {
    const ref = past ? bookingRef(++pastSeq, '26') : bookingRef(++seq + 40, '27')
    const { _payer, ...rest } = d
    void _payer
    const b: Booking = { ...rest, ref }
    const prg = prgById[b.programmeId]
    const pk = prg.packages.find((x) => x.type === b.packageType)!
    events.push({ id: nid('ev'), subjectType: 'booking', subjectId: ref, status: 'menunggu_bayaran', at: b.createdAt, by: 'Sistem' })
    if (b.status === 'dibayar') {
      const res = allocate({ programme: prg, packageType: b.packageType, names: b.participants.map((p) => p.name), animals, nowIso: b.paidAt!, idFn: () => nid('ani') })
      animals = res.animals
      b.participants = res.participants
      pk.sold += b.quantity
      events.push({ id: nid('ev'), subjectType: 'booking', subjectId: ref, status: 'dibayar', at: b.paidAt!, by: 'Gerbang bayaran' })
      events.push({ id: nid('ev'), subjectType: 'booking', subjectId: ref, status: 'diagih', at: b.paidAt!, by: 'Sistem', note: [...new Set(b.participants.map((p) => p.animalTag))].join(', ') })
    } else if (b.status === 'dipulangkan') {
      b.refundedAt = iso(addDays(new Date(b.paidAt!), 2))
      events.push({ id: nid('ev'), subjectType: 'booking', subjectId: ref, status: 'dibayar', at: b.paidAt!, by: 'Gerbang bayaran' })
      events.push({ id: nid('ev'), subjectType: 'booking', subjectId: ref, status: 'dipulangkan', at: b.refundedAt, by: 'Hafiz bin Rahman', note: 'Permintaan ahli: tempahan berganda' })
    } else if (b.status === 'menunggu_bayaran') {
      pk.held += b.quantity
    } else {
      events.push({ id: nid('ev'), subjectType: 'booking', subjectId: ref, status: b.status, at: b.status === 'tamat_tempoh' ? b.expiresAt : b.createdAt, by: 'Sistem' })
    }
    const payStatus = b.status === 'dibayar' || b.status === 'dipulangkan' ? 'berjaya' : b.status === 'gagal' ? 'gagal' : b.status === 'tamat_tempoh' ? 'tamat' : 'dicipta'
    payments.push({ id: nid('pay'), bookingRef: ref, amountSen: b.amountSen, method: b.paymentMethod, bank: b.fpxBank, gatewayRef: `GW${randomToken(10, r).toUpperCase()}`, createdAt: b.paidAt ?? b.createdAt, status: payStatus })
    if (b.agentCode && (b.status === 'dibayar' || b.status === 'dipulangkan')) {
      const rate = agentByCode[b.agentCode].specialRate ?? settings.commission.defaultRate
      commissions.push({ id: nid('kom'), bookingRef: ref, agentCode: b.agentCode, baseSen: b.amountSen, rate, amountSen: computeCommissionSen(b.amountSen, rate), status: b.status === 'dipulangkan' ? 'ditarik_balik' : 'terkumpul', payoutId: null, earnedAt: b.paidAt! })
    }
    bookings.push(b)
  }

  // Saved names for rebooking
  for (const b of bookings) {
    const acc = accounts.find((a) => a.membershipNo === b.membershipNo)
    if (acc && (b.status === 'dibayar')) for (const p of b.participants) if (!acc.savedNames.includes(p.name)) acc.savedNames.push(p.name)
  }

  // --- Past season animals: slaughtered and distributed ---
  const media: MediaItem[] = []
  for (const a of animals.filter((x) => x.programmeId === 'prg-kh26')) {
    a.status = 'diagihkan'
    a.sharesFilled = a.type === 'lembu' ? 7 : 1
    a.slaughterDay = pick(r, ['2026-05-27', '2026-05-28'])
    const at = `${a.slaughterDay}T${String(int(r, 7, 11)).padStart(2, '0')}:${String(int(r, 10, 59))}:00+07:00`
    media.push({ id: nid('med'), animalTag: a.tag, type: 'video', label: `Video sembelihan ${a.tag}`, uploadedBy: 'Ahmad Sokry', createdAt: at, state: 'dimuat_naik' })
    media.push({ id: nid('med'), animalTag: a.tag, type: 'photo', label: `Foto ${a.tag} sebelum sembelihan`, uploadedBy: 'Ahmad Sokry', createdAt: at, state: 'dimuat_naik' })
    media.push({ id: nid('med'), animalTag: a.tag, type: 'photo', label: `Foto ${a.tag} bersama tag`, uploadedBy: 'Ahmad Sokry', createdAt: at, state: 'dimuat_naik' })
    events.push({ id: nid('ev'), subjectType: 'animal', subjectId: a.tag, status: 'disembelih', at, by: 'Ahmad Sokry' })
    events.push({ id: nid('ev'), subjectType: 'animal', subjectId: a.tag, status: 'diagihkan', at: iso(addHours(new Date(at), 6)), by: 'Ahmad Sokry' })
  }

  // Current season: animals still filling or full. Shares on "full" cows are waiting for Aidiladha.
  for (const a of animals.filter((x) => x.programmeId !== 'prg-kh26')) {
    if (a.type === 'lembu' && a.sharesFilled >= 7) a.status = 'penuh'
  }

  // --- Distribution reports ---
  const kh26Tags = animals.filter((a) => a.programmeId === 'prg-kh26').map((a) => a.tag)
  const reports: DistributionReport[] = [
    { id: 'rpt-1', clientUuid: 'seed-rpt-1', programmeId: 'prg-kh26', location: 'Kampung Chrouy Changvar, Kampong Cham', date: '2026-05-27', estFamilies: 420, meatPacks: 860, animalTags: kh26Tags.slice(0, Math.ceil(kh26Tags.length / 2)), photos: ['Agihan di dewan kampung', 'Barisan penerima dari jauh', 'Pek daging sedia diagih', 'Imam kampung bersama pelaksana'], submittedBy: 'imp-kh', submittedAt: '2026-05-28T18:00:00+07:00', queuedOffline: false, reviewed: true, reviewedAt: '2026-05-30T10:00:00+08:00' },
    { id: 'rpt-2', clientUuid: 'seed-rpt-2', programmeId: 'prg-kh26', location: 'Kampung Trea, Tbong Khmum', date: '2026-05-28', estFamilies: 380, meatPacks: 740, animalTags: kh26Tags.slice(Math.ceil(kh26Tags.length / 2)), photos: ['Agihan di madrasah', 'Pek daging disusun', 'Penerima beratur dari jauh'], submittedBy: 'imp-kh', submittedAt: '2026-05-29T17:30:00+07:00', queuedOffline: true, reviewed: true, reviewedAt: '2026-05-31T09:15:00+08:00' },
    { id: 'rpt-3', clientUuid: 'seed-rpt-3', programmeId: 'prg-kh26', location: 'Kampung Svay Khleang, Kampong Cham', date: '2026-05-29', estFamilies: 150, meatPacks: 300, animalTags: kh26Tags.slice(0, 2), photos: ['Agihan susulan di surau', 'Pek daging untuk warga emas', 'Suasana agihan dari jauh'], submittedBy: 'imp-kh', submittedAt: iso(addDays(now, -2)), queuedOffline: false, reviewed: false, reviewedAt: null },
  ]

  // --- Referral link clicks and verification attempts ---
  const resultsW: [VerificationResult, number][] = [['berjaya', 78], ['tidak_dijumpai', 9], ['tidak_aktif', 4], ['ic_tidak_padan', 6], ['otp_gagal', 3]]
  const agentSourceW: [string, number][] = [['carian_terus', 55], ['KGS01', 15], ['KKS02', 9], ['KJM03', 12], ['KPK04', 7], ['KPF05', 2]]
  for (const acc of accounts) {
    if (acc.membershipNo === 'AGK-100245') { attempts.push({ id: nid('ver'), membershipNo: acc.membershipNo, at: acc.verifiedAt, result: 'berjaya', source: 'carian_terus', lockout: false }); continue }
    const b = bookings.find((x) => x.membershipNo === acc.membershipNo)
    attempts.push({ id: nid('ver'), membershipNo: acc.membershipNo, at: acc.verifiedAt, result: 'berjaya', source: b?.agentCode ?? (chance(r, 0.3) ? weighted(r, agentSourceW) : 'carian_terus'), lockout: false })
  }
  while (attempts.length < 300) {
    const result = weighted(r, resultsW.filter(([k]) => k !== 'berjaya'))
    const no = result === 'tidak_dijumpai' ? `AGK-${int(r, 200000, 299999)}` : result === 'tidak_aktif' ? pick(r, members.filter((m) => m.status === 'tidak_aktif')).membershipNo : pick(r, accounts).membershipNo
    attempts.push({ id: nid('ver'), membershipNo: no, at: iso(addHours(now, -int(r, 1, 62 * 24))), result, source: weighted(r, agentSourceW), lockout: false })
  }
  // one historical lockout
  const lockNo = pick(r, members.filter((m) => m.status === 'aktif')).membershipNo
  const lockAt = addDays(now, -11)
  for (let i = 0; i < 5; i++) attempts.push({ id: nid('ver'), membershipNo: lockNo, at: iso(new Date(lockAt.getTime() + i * 50000)), result: 'ic_tidak_padan', source: 'carian_terus', lockout: i === 4 })
  attempts.sort((a, b) => b.at.localeCompare(a.at))

  for (const l of links) {
    const ver = attempts.filter((a) => a.source === l.agentCode).length
    const share = l.programmeSlug === null ? 0.5 : 0.5 / 3
    l.clicks = Math.round(ver * share * (3.2 + r() * 2.5)) + int(r, 3, 20)
  }

  // --- Commission payouts ---
  const m0 = new Date(now.getFullYear(), now.getMonth(), 1)
  const mPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const payouts: CommissionPayout[] = []
  let pSeq = 0
  const year = now.getFullYear()
  const endOf = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59)
  for (const a of agents) {
    // earliest period (before last month): paid
    const older = commissions.filter((c) => c.agentCode === a.code && c.status === 'terkumpul' && new Date(c.earnedAt) < mPrev)
    const olderSum = older.reduce((s, c) => s + c.amountSen, 0)
    if (older.length && olderSum >= settings.commission.minimumPayoutSen) {
      const id = payoutId(++pSeq, year)
      const pStart = new Date(mPrev.getFullYear(), mPrev.getMonth() - 1, 1)
      payouts.push({ id, agentCode: a.code, periodStart: iso(pStart), periodEnd: iso(endOf(pStart)), amountSen: olderSum, bookingCount: older.length, status: 'dibayar', scheduledFor: iso(new Date(mPrev.getFullYear(), mPrev.getMonth(), 25, 10)), paidAt: iso(new Date(mPrev.getFullYear(), mPrev.getMonth(), 25, 11)), bankRef: `IBG${int(r, 10000000, 99999999)}` })
      older.forEach((c) => { c.status = 'dibayar'; c.payoutId = id })
    }
    // last month: scheduled for the 25th of this month
    const last = commissions.filter((c) => c.agentCode === a.code && c.status === 'terkumpul' && new Date(c.earnedAt) < m0)
    const lastSum = last.reduce((s, c) => s + c.amountSen, 0)
    if (last.length && lastSum >= settings.commission.minimumPayoutSen) {
      const id = payoutId(++pSeq, year)
      payouts.push({ id, agentCode: a.code, periodStart: iso(mPrev), periodEnd: iso(endOf(mPrev)), amountSen: lastSum, bookingCount: last.length, status: 'dijadualkan', scheduledFor: iso(new Date(now.getFullYear(), now.getMonth(), 25, 10)), paidAt: null, bankRef: null })
      last.forEach((c) => { c.status = 'dalam_bayaran'; c.payoutId = id })
    }
  }

  // --- Users ---
  const users: User[] = [
    { id: 'usr-admin', name: 'Farah Nadia binti Ismail', email: 'admin@korbankasih.com', role: 'admin', linkedId: null, active: true, lastLoginAt: iso(addHours(now, -3)) },
    { id: 'usr-pgj', name: 'Hafiz bin Rahman', email: 'operasi@korbankasih.com', role: 'penganjur', linkedId: null, active: true, lastLoginAt: iso(addHours(now, -1)) },
    { id: 'usr-pgj2', name: 'Nurul Izzati binti Hamid', email: 'kewangan@korbankasih.com', role: 'penganjur', linkedId: null, active: true, lastLoginAt: iso(addDays(now, -2)) },
    ...agents.filter((a) => a.status !== 'menunggu').map((a) => ({ id: `usr-${a.code.toLowerCase()}`, name: a.contact.name, email: a.contact.email, role: 'agen' as const, linkedId: a.code, active: a.status === 'aktif', lastLoginAt: iso(addDays(now, -int(r, 0, 9))) })),
    ...implementers.map((im) => ({ id: `usr-${im.id}`, name: im.contactName, email: im.loginEmail, role: 'pelaksana' as const, linkedId: im.id, active: true, lastLoginAt: im.lastActiveAt })),
  ]

  // --- Imports & audit ---
  const imports: MemberListImport[] = [
    { id: 'imp-1', fileName: 'senarai_ahli_angkasa_sep2026.xlsx', at: '2026-09-28T10:12:00+08:00', rows: 47880, added: 47880, updated: 0, deactivated: 0, errors: 14, by: 'Farah Nadia binti Ismail' },
    { id: 'imp-2', fileName: 'senarai_ahli_angkasa_kemaskini.csv', at: listUpdated, rows: 48224, added: 402, updated: 1180, deactivated: 72, errors: 14, by: 'Farah Nadia binti Ismail' },
  ]
  const audit: AuditLog[] = [
    { at: '2026-09-12T15:30:00+08:00', user: 'Farah Nadia binti Ismail', role: 'Platform Admin', action: 'Luluskan agen KGS01', detail: 'Koperasi Guru Selangor Berhad · kadar lalai 5%' },
    { at: '2026-09-15T09:20:00+08:00', user: 'Farah Nadia binti Ismail', role: 'Platform Admin', action: 'Luluskan agen KJM03', detail: 'Koperasi Jururawat Malaysia Berhad · kadar khas 6%' },
    { at: '2026-09-28T10:12:00+08:00', user: 'Farah Nadia binti Ismail', role: 'Platform Admin', action: 'Import senarai ahli ANGKASA: 47,880 rekod', detail: 'senarai_ahli_angkasa_sep2026.xlsx · 14 ralat' },
    { at: opens, user: 'Hafiz bin Rahman', role: 'Penganjur', action: 'Terbitkan program Qurban Kemboja 2027', detail: 'Status: draf → dibuka' },
    { at: opens, user: 'Hafiz bin Rahman', role: 'Penganjur', action: 'Terbitkan program Qurban Bangladesh 2027', detail: 'Status: draf → dibuka' },
    { at: opens, user: 'Hafiz bin Rahman', role: 'Penganjur', action: 'Terbitkan program Qurban Tanzania 2027', detail: 'Status: draf → dibuka' },
    { at: iso(addDays(now, -10)), user: 'Farah Nadia binti Ismail', role: 'Platform Admin', action: 'Gantung agen KPF05', detail: 'Aduan ahli: pautan dikongsi bersama arahan bayaran ke akaun koperasi' },
    { at: listUpdated, user: 'Farah Nadia binti Ismail', role: 'Platform Admin', action: 'Import senarai ahli ANGKASA: 48,224 rekod', detail: '402 ditambah · 1,180 dikemas kini · 72 dinyahaktif · 14 ralat' },
    ...payouts.filter((p) => p.status === 'dibayar').map((p) => ({ at: p.paidAt!, user: 'Nurul Izzati binti Hamid', role: 'Penganjur', action: `Rekod bayaran komisen ${p.id}`, detail: `${p.agentCode} · rujukan bank ${p.bankRef}` })),
    { at: iso(addDays(now, -2)), user: 'Ahmad Sokry', role: 'Pelaksana', action: 'Hantar laporan agihan', detail: 'Kampung Svay Khleang, Kampong Cham' },
    ...(refundIdx >= 0 ? [{ at: bookings.find((b) => b.status === 'dipulangkan')!.refundedAt!, user: 'Hafiz bin Rahman', role: 'Penganjur', action: `Pulangan bayaran ${bookings.find((b) => b.status === 'dipulangkan')!.ref}`, detail: 'Komisen KJM03 ditarik balik' }] : []),
  ].map((a) => ({ ...a, id: nid('aud') })).sort((a, b) => b.at.localeCompare(a.at))

  return {
    version: SEED_VERSION, seededAt: nowIso, members, accounts, programmes, animals, agents, links, bookings, payments, commissions, payouts,
    implementers, media, reports, events, attempts, imports, users, audit, settings,
    seq: { booking: seq + 40, payout: pSeq, id: idSeq }, otps: [],
  }
}

/** The admin dashboard presents the sample as the full ANGKASA list. */
export const MEMBER_LIST_DISPLAY_TOTAL = 48210
