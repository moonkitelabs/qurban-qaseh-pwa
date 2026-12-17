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
  | 'MEMBER_NOT_FOUND'
  | 'MEMBER_INACTIVE'
  | 'IC_MISMATCH'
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

export type Role = 'ahli' | 'admin' | 'penganjur' | 'agen' | 'pelaksana'
export type MemberStatus = 'aktif' | 'tidak_aktif'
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
export type VerificationResult = 'berjaya' | 'tidak_dijumpai' | 'tidak_aktif' | 'ic_tidak_padan' | 'otp_gagal'
export type DocStatus = 'dimuat_naik' | 'disemak' | 'ditolak'
export type AgentDocType = 'skm_cert' | 'angkasa_proof' | 'bank_statement' | 'board_resolution'

// ---------- Entities ----------

export interface AngkasaMember {
  membershipNo: string
  /** Full IC is only held by the data source; responses carry `icMasked`. */
  icNo: string
  fullName: string
  koperasi: string | null
  email: string
  phone: string
  status: MemberStatus
  updatedAt: string
}

export interface MemberRecord extends Omit<AngkasaMember, 'icNo'> {
  icMasked: string
  verifiedOnPlatform: boolean
}

export interface MemberAccount {
  membershipNo: string
  verifiedAt: string
  lastLoginAt: string
  receiptEmail: string
  phone: string
  marketingConsent: boolean
  savedNames: string[]
}

export interface MemberProfile extends MemberAccount {
  fullName: string
  koperasi: string | null
  icMasked: string
  recordEmail: string
  recordPhone: string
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
  angkasaRegNo: string
  angkasaChecked: boolean
  skmRegNo: string
  state: string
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
  membershipNo: string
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

export interface VerificationAttempt {
  id: string
  membershipNo: string
  at: string
  result: VerificationResult
  /** 'carian_terus' or an agent code */
  source: string
  lockout: boolean
}

export interface MemberListImport {
  id: string
  fileName: string
  at: string
  rows: number
  added: number
  updated: number
  deactivated: number
  errors: number
  by: string
}

export interface User {
  id: string
  name: string
  email: string
  role: Exclude<Role, 'ahli'>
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
  membership: {
    numberRegex: string
    icRequired: boolean
    otpChannel: 'email' | 'sms'
    verificationMode: 'senarai_diimport' | 'api_angkasa'
    maxFailedAttempts: number
    lockoutMinutes: number
  }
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
}

// ---------- Request / response shapes ----------

export interface VerifyMemberInput {
  membershipNo: string
  ic: string
  /** agent code if the visitor arrived through a referral */
  source?: string | null
}
export interface VerifyMemberResult {
  otpSentTo: { emailMasked: string; phoneMasked: string }
}
export interface ConfirmOtpInput {
  membershipNo: string
  code: string
}
export interface ConfirmOtpResult {
  token: string
  member: MemberProfile
  isNewAccount: boolean
}
export interface UpdateMeInput {
  receiptEmail?: string
  phone?: string
  marketingConsent?: boolean
}

export interface StaffLoginResult {
  token: string
  role: Exclude<Role, 'ahli'>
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

export interface CreateBookingInput {
  programmeSlug: string
  packageType: PackageType
  quantity: number
  participants: string[]
  paymentMethod: PaymentMethod
  referralCode: string | null
  wakalahAccepted: boolean
}
export interface CreateBookingResult {
  ref: string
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
  membershipNoMasked: string
  bookedByName: string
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
  membershipNoMasked: string
  statusPath: string
  implementerName: string
  organiserName: string
}

export interface StatusLookupInput {
  ref: string
  membershipNo: string
}

export interface AgentApplicationInput {
  orgName: string
  angkasaRegNo: string
  skmRegNo: string
  state: string
  estMembers: number
  suggestedCode: string
  contact: AgentContact
  bankName: string
  bankAccount: string
  bankAccountHolder: string
  documents: { type: AgentDocType; fileName: string }[]
  termsAccepted: boolean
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
  funnel: { clicks: number; verifications: number; paidBookings: number }
  byProgramme: { programme: string; salesSen: number; bookings: number }[]
}

export interface AgentLinkView extends ReferralLink {
  /** Public URL to share, e.g. https://korbankasih.com/p/kemboja-2027?ref=KGS01 */
  url: string
  /** Same link as an in-app path (used by the demo to open it locally). */
  path: string
  programmeTitle: string | null
  verifications: number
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
  participatingMembers: number
  agentShareSen: number
  agentSharePct: number
  commissionAccruedSen: number
  commissionUnpaidSen: number
  animalsReady: number
  bySource: { label: string; code: string | null; salesSen: number }[]
  byKoperasi: { koperasi: string; members: number }[]
  actions: { kind: 'animal_ready' | 'payment_failed' | 'report_review'; label: string; href: string }[]
  programmes: { id: string; title: string; status: ProgrammeStatus; sold: number; quota: number; collectedSen: number }[]
  byMethod: { method: PaymentMethod; count: number; amountSen: number }[]
  awaitingPayment: number
}

export interface BookingRow extends Booking {
  memberName: string
  programmeTitle: string
  commissionSen: number | null
}

export interface BookingDetail extends BookingRow {
  memberKoperasi: string | null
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
  membershipNo?: string
  from?: string
  to?: string
}

export interface ParticipatingMember {
  membershipNo: string
  fullName: string
  koperasi: string | null
  bookings: number
  totalPaidSen: number
  marketingConsent: boolean
  email: string
}

export interface AgentPerformance {
  code: string
  orgName: string
  status: AgentStatus
  rate: number
  clicks: number
  verifications: number
  paidBookings: number
  salesSen: number
  conversionPct: number
  members: number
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
  verifiedMembers: number
  memberListTotalDisplay: number
  memberListSample: number
  verifiedPct: number
  verificationSuccessPct: number
  agentSharePct: number
  pendingApplications: number
  commissionOutstandingSen: number
  byMonth: { month: string; salesSen: number }[]
  bySource: { label: string; salesSen: number }[]
  verificationResults: { result: VerificationResult; count: number }[]
  recent: AuditLog[]
  health: { name: string; status: string; detail: string }[]
}

export interface MemberListSummary {
  total: number
  totalDisplay: number
  active: number
  inactive: number
  lastImportAt: string | null
  verificationMode: Settings['membership']['verificationMode']
}

export interface ImportPreviewRow {
  row: number
  membershipNo: string
  ic: string
  fullName: string
  koperasi: string
  email: string
  phone: string
  status: string
  action: 'tambah' | 'kemas_kini' | 'ralat' | 'tiada_perubahan'
  error?: string
}

export interface ImportPreview {
  fileName: string
  columns: { source: string; target: keyof Omit<ImportPreviewRow, 'row' | 'action' | 'error'> }[]
  rows: ImportPreviewRow[]
  totalRows: number
  added: number
  updated: number
  deactivated: number
  errors: { row: number; message: string }[]
  fullImport: boolean
}

export interface ImportFileInput {
  fileName: string
  /** CSV text (mock reads it); the real API takes multipart. */
  content: string
  fullImport: boolean
}

export interface VerificationFilters extends ListQuery {
  result?: VerificationResult | ''
  source?: string
}

export interface ApproveAgentInput {
  code: string
  specialRate: number | null
  angkasaChecked: boolean
}

export interface TransactionRow extends Payment {
  memberName: string
  membershipNo: string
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
  membershipNo?: string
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
  /** Participant names only, for lafaz. Never membership numbers or contacts. */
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
  memberName: string
  email: string
  booking: BookingStatusView | null
}
