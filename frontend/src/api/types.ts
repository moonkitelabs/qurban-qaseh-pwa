/**
 * Shared request/response types for the Korban Kasih API.
 *
 * Field names are camelCase here. The real Laravel API uses snake_case JSON;
 * the single adapter in `api/http/client.ts` converts in both directions.
 * Money is always integer sen (`*Sen`). Dates are ISO-8601 strings.
 */

// ---------- Common ----------

export interface Paginated<T> {
  data: T[]
  meta: { page: number; perPage: number; total: number }
}

export interface ListQuery {
  page?: number
  perPage?: number
  search?: string
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'OTP_INVALID'
  | 'OTP_EXPIRED'
  | 'LOCKED_OUT'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'QUOTA_EXCEEDED'
  | 'PROGRAMME_CLOSED'
  | 'REFERRAL_INVALID'
  | 'PAYMENT_EXPIRED'
  | 'CONFIRMATION_REQUIRED'
  | 'CONFLICT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'

export interface ApiErrorBody {
  code: ApiErrorCode
  message: string
  fields?: Record<string, string>
}

export class ApiError extends Error {
  code: ApiErrorCode
  fields?: Record<string, string>
  status: number
  constructor(body: ApiErrorBody, status = 400) {
    super(body.message)
    this.code = body.code
    this.fields = body.fields
    this.status = status
  }
}

// ---------- Enums ----------

export type Role = 'pelanggan' | 'admin' | 'penganjur' | 'agen' | 'pelaksana'
export type ProgrammeStatus = 'draf' | 'dibuka' | 'ditutup' | 'selesai'
export type PackageType = 'bahagian_lembu' | 'seekor_lembu' | 'kambing'
export type AnimalType = 'lembu' | 'kambing'
export type AnimalStatus = 'mengisi' | 'penuh' | 'disembelih' | 'diagihkan'
export type AgentStatus = 'menunggu' | 'aktif' | 'ditolak' | 'digantung'
export type BookingSource = 'carian_terus' | 'rujukan_agen'
export type PaymentMethod = 'FPX' | 'DuitNow QR'
export type BookingStatus = 'menunggu_bayaran' | 'dibayar' | 'gagal' | 'tamat_tempoh' | 'dibatalkan' | 'dipulangkan'
export type PaymentStatus = 'dicipta' | 'berjaya' | 'gagal' | 'tamat'
export type CommissionStatus = 'terkumpul' | 'dalam_bayaran' | 'dibayar' | 'ditarik_balik'
export type PayoutStatus = 'dijadualkan' | 'dibayar'
export type MediaType = 'video' | 'photo'
export type UploadState = 'dimuat_naik' | 'menunggu_internet' | 'memuat_naik'
export type DocStatus = 'dimuat_naik' | 'disemak' | 'ditolak'
/** `individu` is a person applying in their own name; every other value is a registered organisation. */
export type OrgType = 'individu' | 'yayasan' | 'koperasi' | 'ngo' | 'persatuan' | 'qariah_masjid' | 'lain_lain'
/** Organisations: registration_cert (required), bank_statement, authority_letter. Individuals: ic_copy, selfie_ic and bank_statement (all required). */
export type AgentDocType = 'registration_cert' | 'bank_statement' | 'authority_letter' | 'ic_copy' | 'selfie_ic'

// ---------- Entities ----------

/** A member of the public. Created automatically from the first booking, keyed by email (no sign-up). */
export interface Customer {
  id: string
  /** unique, lower-cased */
  email: string
  name: string
  /** +60 format */
  phone: string
  marketingConsent: boolean
  /** participant names from paid bookings, for "Pilih daripada nama lama" */
  savedNames: string[]
  firstBookingAt: string
  lastBookingAt: string
}

export interface Organiser {
  name: string
  registrationNo: string
  licenceNo: string
  address: string
  email: string
  phone: string
  bankAccountMasked: string
}

export interface Package {
  type: PackageType
  priceSen: number
  quota: number
  sold: number
  held: number
}

export interface Programme {
  id: string
  slug: string
  title: string
  country: string
  region: string
  description: string
  coverLabel: string
  implementerId: string
  season: string
  slaughterStart: string
  slaughterEnd: string
  opensAt: string
  closesAt: string
  cattleQuota: number
  goatQuota: number
  tagPrefix: string
  localCostPerCow: number | null
  localCurrency: string | null
  packages: Package[]
  status: ProgrammeStatus
  seoTitle: string
  seoDescription: string
  createdAt: string
  /** Cover photo (uploaded); null shows the `coverLabel` placeholder. */
  coverUrl: string | null
  /** "Mengapa {country}" reasons shown on the programme page. */
  highlights: ContentCard[]
  /** Programme photos (field, market, distribution). Real photos only. */
  gallery: GalleryItem[]
  /** Short partner line, e.g. "Dengan kerjasama National Council for Islamic Affairs of Chad". */
  partnerNote: string
}

export interface Animal {
  id: string
  tag: string
  type: AnimalType
  programmeId: string
  sharesFilled: number
  status: AnimalStatus
  implementerId: string
  localCost: number | null
  createdAt: string
  slaughterDay: string
}

export interface AgentContact {
  name: string
  position: string
  phone: string
  email: string
}

export interface AgentDocument {
  type: AgentDocType
  fileName: string
  status: DocStatus
}

export interface Agent {
  id: string
  code: string
  orgName: string
  orgType: OrgType
  /** SSM, ROS, SKM or mosque appointment letter number. Individuals: the MyKad number, masked (••••••-••-1234) in every response. */
  registrationNo: string
  state: string
  /** estimated members or community size */
  estMembers: number
  contact: AgentContact
  bankName: string
  bankAccountMasked: string
  documents: AgentDocument[]
  status: AgentStatus
  /** Special rate in percent, or null for the default rate. */
  specialRate: number | null
  appliedAt: string
  approvedAt: string | null
  approvedBy: string | null
  rejectionReason: string | null
}

// --- Halaman ejen (agent landing page) ---

export type AgentPageStatus = 'draf' | 'menunggu_semakan' | 'diterbitkan' | 'ditolak' | 'diturunkan'
export type AgentSocialKind = 'facebook' | 'instagram' | 'tiktok' | 'website'

/** What an ejen fills into the fixed page template. Name, type and state come from the approved application. */
export interface AgentPageContent {
  logoUrl: string | null
  coverUrl: string | null
  /** max 120 characters */
  tagline: string
  /** "Mesej daripada kami", max 600 characters */
  message: string
  signatory: { name: string; position: string } | null
  /** Programmes promoted, in order. Empty = every open programme. */
  programmes: { programmeId: string; note: string }[]
  /** max 6 */
  gallery: GalleryItem[]
  /** Opt-in contact for questions only. */
  contact: { showWhatsapp: boolean; whatsapp: string; showEmail: boolean; email: string }
  socials: { kind: AgentSocialKind; url: string }[]
}

export interface AgentPage {
  agentCode: string
  status: AgentPageStatus
  /** What customers see. */
  published: AgentPageContent | null
  /** Pending changes awaiting review (phase 2). */
  draft: AgentPageContent | null
  reviewNote: string | null
  submittedAt: string | null
  publishedAt: string | null
  reviewedBy: string | null
}

/** Something a reviewer should look at (payment instructions, phone numbers, outside links…). Not an error. */
export interface AgentPageFlag {
  field: string
  /** Where it was found, e.g. "Mesej" */
  label: string
  reason: string
  excerpt: string
}

/** GET /agen/page */
export interface MyAgentPage {
  code: string
  orgName: string
  orgType: OrgType
  state: string
  /** null until the ejen saves or submits one (customers see `starter` meanwhile) */
  page: AgentPage | null
  starter: AgentPageContent
}

/** GET /admin/agent-pages */
export interface AgentPageReview {
  page: AgentPage
  orgName: string
  orgType: OrgType
  state: string
  agentStatus: AgentStatus
  /** Flags in the content under review (the draft, else the published version). */
  flags: AgentPageFlag[]
  /** Content keys that differ between draft and published. */
  changed: (keyof AgentPageContent)[]
}

export type AgentPageReviewAction = 'lulus' | 'tolak' | 'turunkan' | 'pulihkan'

/** GET /agents/{code}/page — the public view. Never carries bank, registration or unpublished contact data. */
export type AgentPublicPage =
  | { active: false; code: string }
  | {
      active: true
      code: string
      orgName: string
      orgType: OrgType
      state: string
      /** true when the ejen has not published their own page yet (generated starter content) */
      starter: boolean
      content: AgentPageContent
      programmes: { programme: ProgrammeCard; note: string }[]
      /** The programme from /e/{code}/{slug}, when it is open; also first in `programmes`. */
      featuredSlug: string | null
      /** The slug was given but that programme is closed or unknown. */
      featuredClosed: boolean
    }

export interface ReferralLink {
  id: string
  agentCode: string
  /** null = all programmes */
  programmeSlug: string | null
  clicks: number
}

export interface Participant {
  name: string
  animalTag: string | null
  shareNo: number | null
}

export interface Booking {
  ref: string
  token: string
  customerId: string
  programmeId: string
  packageType: PackageType
  quantity: number
  participants: Participant[]
  amountSen: number
  payer: { name: string; phone: string; email: string }
  source: BookingSource
  agentCode: string | null
  paymentMethod: PaymentMethod
  fpxBank: string | null
  status: BookingStatus
  createdAt: string
  expiresAt: string
  paidAt: string | null
  refundedAt: string | null
}

export interface Payment {
  id: string
  bookingRef: string
  amountSen: number
  method: PaymentMethod
  bank: string | null
  gatewayRef: string
  createdAt: string
  status: PaymentStatus
}

export interface Commission {
  id: string
  bookingRef: string
  agentCode: string
  baseSen: number
  rate: number
  amountSen: number
  status: CommissionStatus
  payoutId: string | null
  earnedAt: string
}

export interface CommissionPayout {
  id: string
  agentCode: string
  periodStart: string
  periodEnd: string
  amountSen: number
  bookingCount: number
  status: PayoutStatus
  scheduledFor: string
  paidAt: string | null
  bankRef: string | null
}

export interface Implementer {
  id: string
  name: string
  country: string
  contactName: string
  contactEmail: string
  contactPhone: string
  loginEmail: string
  programmeIds: string[]
  lastActiveAt: string
}

export interface MediaItem {
  id: string
  animalTag: string
  type: MediaType
  label: string
  uploadedBy: string
  createdAt: string
  state: UploadState
}

export interface DistributionReport {
  id: string
  clientUuid: string
  programmeId: string
  location: string
  date: string
  estFamilies: number
  meatPacks: number
  animalTags: string[]
  photos: string[]
  submittedBy: string
  submittedAt: string
  queuedOffline: boolean
  reviewed: boolean
  reviewedAt: string | null
}

export interface StatusEvent {
  id: string
  subjectType: 'booking' | 'animal'
  subjectId: string
  status: string
  at: string
  by: string
  note?: string
}

export interface User {
  id: string
  name: string
  email: string
  role: Exclude<Role, 'pelanggan'>
  linkedId: string | null
  active: boolean
  lastLoginAt: string | null
}

export interface AuditLog {
  id: string
  at: string
  user: string
  role: string
  action: string
  detail: string
}

export interface Settings {
  commission: {
    defaultRate: number
    payoutSchedule: 'bulanan'
    minimumPayoutSen: number
  }
  payment: {
    linkValidityHours: number
    fpxEnabled: boolean
    duitnowEnabled: boolean
    gateway: string
    gatewayMode: 'sandbox' | 'live'
    recipientName: string
  }
  contact: {
    whatsappNumber: string
    antiScamText: string
  }
  platform: {
    seasonLabel: string
    seasonStart: string
    seasonEnd: string
    emailSender: { spf: boolean; dkim: boolean; dmarc: boolean }
  }
  organiser: Organiser
  branding: Branding
}

// ---------- Branding & organisation content (admin / penganjur editable) ----------

/** Platform look: three base colours (shades are derived) and uploaded logos. Admin only. */
export interface Branding {
  preset: 'ccg' | 'asal' | 'custom'
  colors: { primary: string; accent: string; secondary: string }
  /** Korban Kasih platform logo (header, portals). null = the built-in mark. */
  platformLogoUrl: string | null
  /** Platform logo for dark backgrounds (footer, sidebars, poster). */
  platformLogoLightUrl: string | null
  /** Logo of the organisation behind the platform (Cahaya Care Global). */
  orgLogoUrl: string | null
}

/** Icon names the editors offer; mapped to lucide icons in components/ContentIcon.tsx. */
export type ContentIconName =
  | 'masjid' | 'syariah' | 'perisai' | 'tangan' | 'komuniti' | 'kamera' | 'dunia' | 'hati' | 'buku' | 'graduan'
  | 'syiling' | 'lembu' | 'peta' | 'dokumen' | 'jabat' | 'megafon' | 'sokongan' | 'sasaran' | 'mata' | 'berlian'
  | 'gear' | 'telinga' | 'tumbuh' | 'carta'

export interface ContentCard { icon: ContentIconName; title: string; text: string }

export interface GalleryItem {
  id: string
  /** Uploaded image URL; null shows a labelled placeholder until a real photo is uploaded. */
  url: string | null
  caption: string
  /** Optional link, e.g. a video on YouTube or the full report. */
  linkUrl?: string
}

export interface ProfilePerson {
  id: string
  name: string
  /** Public name, e.g. "Ustaz Syamsul Debat". */
  knownAs: string
  role: string
  photoUrl: string | null
  summary: string
  credentials: string[]
  quote: string
  /** Shown on the public profile only when true (needs the person's consent). */
  public: boolean
}

export interface ProfileRepresentative {
  id: string
  name: string
  country: string
  region: string
  continent: 'afrika' | 'asia' | 'lain'
  photoUrl: string | null
  /** false = public page shows the country only (default, for safety in some regions). */
  showName: boolean
}

export interface ProfileCollaboration { id: string; partner: string; animals: number; public: boolean }

export interface ProfileDocument {
  id: string
  title: string
  issuer: string
  date: string
  summary: string
  /** Uploaded file (PDF or image). Publish redacted copies only. */
  fileUrl: string | null
  public: boolean
}

export interface ProfileActivity { id: string; title: string; text: string; photos: GalleryItem[] }

/** The organisation behind the platform: GET /organisation/profile (public), PUT /penganjur/organisation/profile. */
export interface OrganisationProfile {
  name: string
  shortName: string
  slogan: string
  intro: string
  focusAreas: ContentCard[]
  objective: string
  vision: string
  mission: string[]
  coreValues: ContentCard[]
  whyUs: ContentCard[]
  process: ContentCard[]
  shariah: { advisorName: string; rulingTitle: string; rulingPoints: string[]; note: string }
  people: ProfilePerson[]
  representatives: ProfileRepresentative[]
  collaborations: ProfileCollaboration[]
  documents: ProfileDocument[]
  activities: ProfileActivity[]
  /** Home "Bukti" section: figures and real photos, all editable. */
  proof: { title: string; note: string; stats: { value: string; label: string }[]; gallery: GalleryItem[] }
  /** Benefits listed on "Jadi ejen" and the Home ejen section. */
  agentBenefits: ContentCard[]
  updatedAt: string
  /** Public view only: totals over all collaborations, including partners whose names are private. */
  collaborationTotals?: { partners: number; animals: number }
}

export interface ClosingObjection { id: string; objection: string; quote: string; answer: string }

/** Sales kit for ejen: GET /agen/closing-kit, PUT /penganjur/closing-kit. */
export interface ClosingKit {
  intro: string
  formula: ContentCard[]
  objections: ClosingObjection[]
  partnerFormula: string[]
  pdfUrl: string | null
  updatedAt: string
}

export type UploadPurpose = 'logo' | 'profile' | 'programme' | 'proof' | 'document' | 'agent_logo' | 'agent_cover' | 'agent_gallery'
export interface UploadResult { url: string; name: string; sizeBytes: number; mime: string }

// ---------- Request / response shapes ----------

export interface CustomerOtpInput {
  email: string
}
export interface CustomerOtpVerifyInput {
  email: string
  code: string
}
export interface CustomerOtpVerifyResult {
  token: string
  email: string
  /** null when no booking has been made with this email yet */
  name: string | null
}

export interface StaffLoginResult {
  token: string
  role: Exclude<Role, 'pelanggan'>
  subjectId: string | null
  name: string
}

export interface ProgrammeCard extends Programme {
  priceFromSen: number
  fillingAnimal: { tag: string; sharesFilled: number } | null
  isFull: boolean
  isClosed: boolean
}

export interface ReferralCheck {
  valid: boolean
  code: string
  orgName: string | null
}

export interface PayerInput {
  name: string
  email: string
  /** must equal `email` */
  emailConfirmation: string
  phone: string
}

/** POST /api/bookings — no auth (guest checkout). */
export interface CreateBookingInput {
  programmeSlug: string
  packageType: PackageType
  quantity: number
  participants: string[]
  payer: PayerInput
  marketingConsent: boolean
  paymentMethod: PaymentMethod
  referralCode: string | null
  wakalahAccepted: boolean
}
export interface CreateBookingResult {
  ref: string
  /** the booking's private token; the gateway return URL carries it */
  token: string
  paymentUrl: string
  expiresAt: string
}

export interface GatewayBooking {
  ref: string
  amountSen: number
  method: PaymentMethod
  recipientName: string
  programmeTitle: string
  expiresAt: string
  status: BookingStatus
}

export interface PaymentResult {
  ref: string
  status: BookingStatus
  amountSen: number
  method: PaymentMethod
  bank: string | null
  statusPath: string | null
  programmeTitle: string
  receiptEmail: string
  paidAt: string | null
}

export interface SimulateGatewayInput {
  ref: string
  outcome: 'berjaya' | 'gagal'
  method: PaymentMethod
  bank?: string | null
}

export interface StatusAnimal {
  tag: string
  type: AnimalType
  sharesFilled: number
  status: AnimalStatus
  media: MediaItem[]
}

export interface BookingStatusView {
  ref: string
  statusPath: string
  programme: Pick<Programme, 'title' | 'country' | 'season' | 'slaughterStart' | 'slaughterEnd' | 'slug'>
  implementerName: string
  packageType: PackageType
  quantity: number
  amountSen: number
  /** payer's first name only */
  bookedByFirstName: string
  participants: Participant[]
  status: BookingStatus
  overall: 'menunggu_bayaran' | 'dibayar' | 'diagih' | 'disembelih' | 'diagihkan' | 'gagal' | 'tamat_tempoh' | 'dipulangkan' | 'dibatalkan'
  paymentMethod: PaymentMethod
  fpxBank: string | null
  paidAt: string | null
  createdAt: string
  timeline: { key: string; label: string; detail: string | null; at: string | null; done: boolean }[]
  animals: StatusAnimal[]
  reports: DistributionReport[]
  certificates: { n: number; name: string; animalTag: string | null; shareNo: number | null; available: boolean }[]
}

export interface CertificateView {
  ref: string
  n: number
  name: string
  animalTag: string | null
  shareNo: number | null
  programmeTitle: string
  country: string
  slaughterDate: string | null
  /** payer's first name only */
  bookedByFirstName: string
  statusPath: string
  implementerName: string
  organiserName: string
}

export interface StatusLookupInput {
  ref: string
  /** the email or phone used for the booking */
  emailOrPhone: string
}
export interface ResendStatusLinkInput {
  ref: string
  email: string
}

export interface AgentApplicationInput {
  orgType: OrgType
  orgName: string
  registrationNo: string
  state: string
  estMembers: number
  suggestedCode: string
  contact: AgentContact
  bankName: string
  bankAccount: string
  bankAccountHolder: string
  documents: { type: AgentDocType; fileName: string }[]
  termsAccepted: boolean
  /** Halaman ejen content, reviewed with the application. Logo and tagline required. */
  page: AgentPageContent
}

// --- Agent portal ---

export interface AgentSummary {
  agent: Agent
  rate: number
  salesSen: number
  paidBookings: number
  commissionEarnedSen: number
  commissionPaidSen: number
  unpaidSen: number
  nextPayoutDate: string
  funnel: { clicks: number; bookingsStarted: number; paidBookings: number }
  byProgramme: { programme: string; salesSen: number; bookings: number }[]
}

export interface AgentLinkView extends ReferralLink {
  /** Public URL to share: the ejen page, e.g. https://korbankasih.com/e/KGS01/chad-2027 */
  url: string
  /** Same link as an in-app path (used by the demo to open it locally). */
  path: string
  programmeTitle: string | null
  bookingsStarted: number
  paidBookings: number
  salesSen: number
}

/** Deliberately contains no personal data. */
export interface AgentTransaction {
  date: string
  ref: string
  programmeTitle: string
  packageType: PackageType
  quantity: number
  amountSen: number
  status: BookingStatus
  commissionSen: number | null
  commissionStatus: CommissionStatus | null
}

export interface AgentTransactionFilters extends ListQuery {
  status?: BookingStatus | ''
  programmeId?: string
}

// --- Penganjur portal ---

export interface PenganjurSummary {
  collectedSen: number
  sharesSold: number
  goatsSold: number
  uniqueCustomers: number
  agentShareSen: number
  agentSharePct: number
  commissionAccruedSen: number
  commissionUnpaidSen: number
  animalsReady: number
  bySource: { label: string; code: string | null; salesSen: number }[]
  newVsReturning: { newCustomers: number; returningCustomers: number }
  actions: { kind: 'animal_ready' | 'payment_failed' | 'report_review'; label: string; href: string }[]
  programmes: { id: string; title: string; status: ProgrammeStatus; sold: number; quota: number; collectedSen: number }[]
  byMethod: { method: PaymentMethod; count: number; amountSen: number }[]
  awaitingPayment: number
}

export interface BookingRow extends Booking {
  customerName: string
  customerEmail: string
  customerPhone: string
  programmeTitle: string
  commissionSen: number | null
}

export interface BookingDetail extends BookingRow {
  events: StatusEvent[]
  payments: Payment[]
  commission: Commission | null
}

export interface BookingFilters extends ListQuery {
  status?: BookingStatus | ''
  method?: PaymentMethod | ''
  source?: BookingSource | ''
  agentCode?: string
  programmeId?: string
  customerId?: string
  from?: string
  to?: string
}

/** Penganjur (full) and Admin (read-only) customer list row. */
export interface CustomerRow {
  id: string
  name: string
  email: string
  phone: string
  marketingConsent: boolean
  bookings: number
  totalPaidSen: number
  lastSeason: string | null
  /** 'carian_terus' or the agent code of the customer's first paid booking */
  source: string
  firstBookingAt: string
  lastBookingAt: string
}

export interface CustomerFilters extends ListQuery {
  /** 'carian_terus', 'agen' (any agent) or a specific agent code */
  source?: string
  consent?: 'ya' | 'tidak' | ''
  season?: string
}

export interface AgentPerformance {
  code: string
  orgName: string
  orgType: OrgType
  status: AgentStatus
  rate: number
  clicks: number
  bookingsStarted: number
  paidBookings: number
  salesSen: number
  conversionPct: number
  customers: number
  commissionOutstandingSen: number
  commissionPaidSen: number
}

export interface PayoutView extends CommissionPayout {
  orgName: string
  bankAccountMasked: string
  bankName: string
}

export interface PayoutStatement {
  payout: PayoutView
  lines: { ref: string; date: string; programmeTitle: string; baseSen: number; rate: number; amountSen: number }[]
  organiser: Organiser
}

export interface AnimalRow extends Animal {
  programmeTitle: string
  country: string
  implementerName: string
  mediaCount: number
  names: string[]
}

export interface LafazSheet {
  animal: AnimalRow
  names: { n: number; name: string; bookingRef: string }[]
}

/** A participant of a paid booking: `index` is its position in `booking.participants`. */
export interface ParticipantRef { bookingRef: string; index: number }

/** One filled share on an animal (Penganjur → Haiwan → tag, "Agihan nama"). */
export interface AllocationSlot extends ParticipantRef {
  shareNo: number
  name: string
  packageType: PackageType
  /** Other tags holding names of the same booking (a split bahagian booking). */
  otherTags: string[]
  /** Names in the whole booking. */
  bookingSize: number
}

/** Another cow of the same programme that names can move to. */
export interface AllocationTarget {
  tag: string
  status: AnimalStatus
  sharesFilled: number
  free: number
  /** Names from one-name bahagian bookings: "Satukan tempahan" can swap them out when the cow is full. */
  swappable: number
}

export interface AnimalAllocation {
  animal: AnimalRow
  slots: AllocationSlot[]
  /** true once slaughtered: the lafaz has been read, names can no longer move. */
  locked: boolean
  /** Open cows of the same programme (excluding this one), oldest first. */
  targets: AllocationTarget[]
  /** The animal can be deleted: no names, no media, not slaughtered. */
  deletable: boolean
}

/** Result of a move: the bookings whose tags changed; each payer gets an "Agihan dikemas kini" email. */
export interface AllocationChange {
  changedBookings: string[]
  emailsSent: number
}

export interface ProgrammeInput {
  title: string
  slug: string
  country: string
  region: string
  description: string
  coverLabel: string
  implementerId: string
  slaughterStart: string
  slaughterEnd: string
  opensAt: string
  closesAt: string
  cattleQuota: number
  goatQuota: number
  tagPrefix: string
  localCostPerCow: number | null
  localCurrency: string | null
  packages: { type: PackageType; priceSen: number; quota: number }[]
  seoTitle: string
  seoDescription: string
  coverUrl: string | null
  highlights: ContentCard[]
  gallery: GalleryItem[]
  partnerNote: string
  publish: boolean
}

export interface ImplementerView extends Implementer {
  programmeTitles: string[]
  animals: number
  slaughtered: number
}

export interface ReportView extends DistributionReport {
  programmeTitle: string
  country: string
  submittedByName: string
}

// --- Admin portal ---

export interface AdminSummary {
  collectedSen: number
  bookings: number
  paidBookings: number
  uniqueCustomers: number
  returningCustomers: number
  agentSharePct: number
  pendingApplications: number
  commissionOutstandingSen: number
  byMonth: { month: string; salesSen: number }[]
  bySource: { label: string; salesSen: number }[]
  recent: AuditLog[]
  health: { name: string; status: string; detail: string }[]
}

export interface ApproveAgentInput {
  code: string
  specialRate: number | null
}

export interface TransactionRow extends Payment {
  customerName: string
  customerEmail: string
  programmeTitle: string
  programmeId: string
  source: BookingSource
  agentCode: string | null
  bookingStatus: BookingStatus
}

export interface TransactionFilters extends ListQuery {
  programmeId?: string
  method?: PaymentMethod | ''
  source?: BookingSource | ''
  agentCode?: string
  status?: PaymentStatus | ''
  from?: string
  to?: string
}

export interface AgentDetail {
  agent: Agent
  performance: AgentPerformance
  links: AgentLinkView[]
  transactions: AgentTransaction[]
  payouts: CommissionPayout[]
}

// --- Pelaksana ---

export interface FieldAnimal {
  tag: string
  programmeId: string
  type: AnimalType
  programmeTitle: string
  country: string
  status: AnimalStatus
  sharesFilled: number
  namesCount: number
  slaughterDay: string
  mediaCount: number
}

export interface FieldAnimalDetail extends FieldAnimal {
  /** Participant names only, for lafaz. Never customer contact details. */
  names: string[]
  media: MediaItem[]
}

export interface UploadUrlInput {
  animalTag: string
  type: MediaType
  mime: string
  sizeBytes: number
  capturedAt: string
  label: string
}

export interface UploadUrlResult {
  uploadUrl: string
  mediaId: string
}

export interface SubmitReportInput {
  clientUuid: string
  programmeId: string
  location: string
  date: string
  estFamilies: number
  meatPacks: number
  animalTags: string[]
  photos: string[]
  queuedOffline: boolean
}

export interface EmailPreviewData {
  customerName: string
  email: string
  booking: BookingStatusView | null
}
