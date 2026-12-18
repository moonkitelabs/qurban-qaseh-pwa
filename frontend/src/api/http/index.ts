/**
 * The real API implementation (Laravel, see docs/api-contract.md at the repo root). Fully written, unused while
 * VITE_API_MODE=mock. Every function mirrors the mock signature so screens do not change.
 */
import type { mockApi } from '../mock'
import { http } from './client'
import { setSession, clearSession } from '../session'
import type * as T from '../types'
import type { PublicSettings } from '../mock/settings'
import type { ExportResource } from '../mock/exports'
import type { PersonaId } from '../mock/demo'
import { customers } from './customers'

type Api = typeof mockApi
const enc = encodeURIComponent

const auth: Api['auth'] = {
  staffLogin: async (i) => {
    const r = await http.post<T.StaffLoginResult>('/auth/login', i)
    setSession({ token: r.token, role: r.role, subjectId: r.subjectId, name: r.name, expiresAt: null })
    return r
  },
  logout: async () => { try { await http.post('/auth/logout') } finally { clearSession() } },
}

const programmes: Api['programmes'] = {
  listProgrammes: () => http.get('/programmes'),
  getProgramme: (slug) => http.get(`/programmes/${enc(slug)}`),
  listAllProgrammes: () => http.get('/penganjur/programmes'),
  getProgrammeById: (id) => http.get(`/penganjur/programmes/${enc(id)}`),
  saveProgramme: (id, i) => (id ? http.put(`/penganjur/programmes/${enc(id)}`, i) : http.post('/penganjur/programmes', i)),
  setProgrammeStatus: (id, status) => http.post(`/penganjur/programmes/${enc(id)}/${status === 'dibuka' ? 'publish' : status === 'ditutup' ? 'close' : 'status'}`, { status }),
}

const bookings: Api['bookings'] = {
  createBooking: (i) => http.post('/bookings', i),
  listBookings: (f) => http.list('/penganjur/bookings', f),
  getBooking: (ref) => http.get(`/penganjur/bookings/${enc(ref)}`),
  refundBooking: (ref, reason) => http.post(`/penganjur/bookings/${enc(ref)}/refund`, { reason }),
  resendBookingEmail: (ref) => http.post(`/penganjur/bookings/${enc(ref)}/resend-email`),
}

const payments: Api['payments'] = {
  // The hosted gateway page belongs to the gateway; the backend MockGateway serves it on staging.
  getGatewayBill: (ref) => http.get(`/gateway/mock/bills/${enc(ref)}`),
  simulateGateway: (i) => http.post(`/gateway/mock/bills/${enc(i.ref)}/simulate`, i),
  getPaymentResult: (ref, token) => http.get(`/bookings/${enc(ref)}/payment-result`, { t: token }),
  retryPayment: (ref, token, method) => http.post(`/bookings/${enc(ref)}/retry-payment`, { token, paymentMethod: method }),
  listTransactions: (f) => http.list('/admin/transactions', f),
}

const status: Api['status'] = {
  getStatus: (refToken) => http.get(`/status/${enc(refToken)}`),
  lookupStatus: (i) => http.post('/status/lookup', i),
  confirmLookupOtp: (i) => http.post('/status/lookup/otp', i),
  resendStatusLink: (i) => http.post('/status/resend-link', i),
  getCertificate: (ref, n, token) => http.get(`/certificates/${enc(ref)}/${n}`, { t: token }),
}

const agents: Api['agents'] = {
  checkReferral: (code, programmeSlug) => http.get(`/referrals/${enc(code)}`, { programme: programmeSlug ?? undefined }),
  validateReferralCode: (code) => http.get(`/referrals/${enc(code)}`, { validate_only: 1 }),
  applyAsAgent: (i) => http.post('/agent-applications', i),
  getAgentSummary: () => http.get('/agen/summary'),
  listAgentLinks: () => http.get('/agen/links'),
  listReferredTransactions: (f) => http.list('/agen/transactions', f),
  listAgentPayouts: () => http.get('/agen/payouts'),
  getAgentProfile: () => http.get('/agen/profile'),
  updateAgentProfile: (i) => http.patch('/agen/profile', i),
  listApplications: () => http.get('/admin/agent-applications'),
  approveAgent: (id, i) => http.post(`/admin/agent-applications/${enc(id)}/approve`, i),
  rejectAgent: (id, reason) => http.post(`/admin/agent-applications/${enc(id)}/reject`, { reason }),
  listAgents: () => http.get('/admin/agents'),
  getAgentDetail: (code) => http.get(`/admin/agents/${enc(code)}`),
  suspendAgent: (code, reason) => http.post(`/admin/agents/${enc(code)}/suspend`, { reason }),
  reactivateAgent: (code) => http.post(`/admin/agents/${enc(code)}/reactivate`),
  setAgentRate: (code, specialRate) => http.patch(`/admin/agents/${enc(code)}/rate`, { specialRate }),
  listAgentPerformance: () => http.get('/penganjur/agents/performance'),
}

const commissions: Api['commissions'] = {
  getCommissionSettings: () => http.get('/admin/commission-settings'),
  updateCommissionSettings: (i) => http.put('/admin/commission-settings', i),
  listPayouts: () => http.get('/penganjur/payouts'),
  generatePayouts: () => http.post('/penganjur/payouts/generate'),
  recordPayout: (id, i) => http.post(`/penganjur/payouts/${enc(id)}/record-payment`, i),
  markAllPaid: (i) => http.post('/penganjur/payouts/mark-all-paid', i),
  getPayoutStatement: (id) => http.get(`/penganjur/payouts/${enc(id)}/statement`),
}

const animals: Api['animals'] = {
  listAnimals: (q) => http.list('/penganjur/animals', q),
  createAnimal: (i) => http.post('/penganjur/animals', i),
  updateAnimalStatus: (tag, s) => http.patch(`/penganjur/animals/${enc(tag)}/status`, { status: s }),
  getLafaz: (tag) => http.get(`/penganjur/animals/${enc(tag)}/lafaz`),
  getAnimalAllocation: (tag) => http.get(`/penganjur/animals/${enc(tag)}/allocation`),
  moveParticipant: (i) => http.post('/penganjur/allocations/move', i),
  swapParticipants: (i) => http.post('/penganjur/allocations/swap', i),
  moveBookingToAnimal: (i) => http.post('/penganjur/allocations/move-booking', i),
  emptyAnimal: (tag) => http.post(`/penganjur/animals/${enc(tag)}/empty`),
  deleteAnimal: (tag) => http.del(`/penganjur/animals/${enc(tag)}`),
  listFieldAnimals: () => http.get('/pelaksana/animals'),
  getFieldAnimal: (tag) => http.get(`/pelaksana/animals/${enc(tag)}`),
  updateFieldAnimalStatus: (tag, s) => http.patch(`/pelaksana/animals/${enc(tag)}/status`, { status: s }),
}

const media: Api['media'] = {
  requestUploadUrl: (i) => http.post('/pelaksana/media/upload-url', i),
  completeUpload: (id) => http.post(`/pelaksana/media/${enc(id)}/complete`),
  listMyUploads: () => http.get('/pelaksana/media'),
}

const reports: Api['reports'] = {
  submitReport: (i) => http.post('/pelaksana/reports', i),
  listMyReports: () => http.get('/pelaksana/reports'),
  listReports: () => http.get('/penganjur/reports'),
  reviewReport: (id) => http.post(`/penganjur/reports/${enc(id)}/review`),
}

const admin: Api['admin'] = {
  getAdminSummary: () => http.get('/admin/summary'),
  listUsers: () => http.get('/admin/users'),
  inviteUser: (i) => http.post('/admin/users', i),
  setUserActive: (id, active) => http.post(`/admin/users/${enc(id)}/${active ? 'activate' : 'deactivate'}`),
  resetUserAccess: (id) => http.post(`/admin/users/${enc(id)}/reset`),
  listAuditLogs: (q) => http.list('/admin/audit-logs', q),
}

const settings: Api['settings'] = {
  getPublicSettings: () => http.get<PublicSettings>('/settings/public'),
  getSettings: () => http.get('/admin/settings'),
  updateSettings: (group, values, confirmCode) => http.put(`/admin/settings/${String(group)}`, { values, confirmCode }),
}

const penganjur: Api['penganjur'] = {
  getPenganjurSummary: () => http.get('/penganjur/summary'),
  listImplementers: () => http.get('/penganjur/implementers'),
  inviteImplementer: (i) => http.post('/penganjur/implementers', i),
  assignImplementer: (id, programmeIds) => http.put(`/penganjur/implementers/${enc(id)}/programmes`, { programmeIds }),
}

const EXPORT_PATHS: Record<ExportResource, string> = {
  transactions: '/admin/transactions', bookings: '/penganjur/bookings', customers: '/penganjur/customers', 'agent-transactions': '/agen/transactions',
}
const exportsApi: Api['exports'] = {
  exportCsv: (resource, filters) => http.csv(EXPORT_PATHS[resource], filters),
}

const demo: Api['demo'] = {
  demoLogin: async (persona: PersonaId) => {
    if (persona === 'pelanggan-tetamu') { clearSession(); return }
    const r = await http.post<T.StaffLoginResult>('/demo/login', { persona })
    setSession({ token: r.token, role: r.role, subjectId: r.subjectId, name: r.name, expiresAt: null })
  },
  resetDemo: () => http.post('/demo/reset'),
}

const content: Api['content'] = {
  getOrganisationProfile: () => http.get('/organisation/profile'),
  getOrganisationProfileForEdit: () => http.get('/penganjur/organisation/profile'),
  updateOrganisationProfile: (i) => http.put('/penganjur/organisation/profile', i),
  getClosingKit: () => http.get('/agen/closing-kit'),
  updateClosingKit: (i) => http.put('/penganjur/closing-kit', i),
}

const uploads: Api['uploads'] = {
  uploadFile: (file, purpose) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('purpose', purpose)
    return http.post('/uploads', fd)
  },
  uploadApplicationFile: (file, purpose) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('purpose', purpose)
    return http.post('/applications/uploads', fd)
  },
}

const REVIEW_PATH = { lulus: 'approve', tolak: 'reject', turunkan: 'takedown', pulihkan: 'restore' } as const

const agentPages: Api['agentPages'] = {
  getPublicAgentPage: (code, programmeSlug) => http.get(`/agents/${enc(code)}/page`, { programme: programmeSlug ?? undefined }),
  getMyAgentPage: () => http.get('/agen/page'),
  saveAgentPageDraft: (content) => http.put('/agen/page/draft', content),
  submitAgentPage: () => http.post('/agen/page/submit'),
  withdrawAgentPage: () => http.post('/agen/page/withdraw'),
  discardAgentPageDraft: () => http.del('/agen/page/draft'),
  listAgentPagesForReview: (status) => http.get('/admin/agent-pages', { status }),
  reviewAgentPage: (code, action, note) => http.post(`/admin/agent-pages/${enc(code)}/${REVIEW_PATH[action]}`, { note }),
}

export const httpApi: Api = { agentPages, auth, customers, programmes, bookings, payments, status, agents, commissions, animals, media, reports, admin, settings, penganjur, exports: exportsApi, demo, content, uploads }
