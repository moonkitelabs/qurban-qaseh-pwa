/**
 * Customers over HTTP: "Tempahan saya" (email OTP, no account) and the customer lists for Penganjur and Admin.
 * Mirrors src/api/mock/customers.ts.
 */
import type { mockApi } from '../mock'
import { http } from './client'
import { setSession } from '../session'
import type * as T from '../types'

const enc = encodeURIComponent

export const customers: (typeof mockApi)['customers'] = {
  requestCustomerOtp: (i) => http.post('/customers/otp', i),
  verifyCustomerOtp: async (i) => {
    const r = await http.post<T.CustomerOtpVerifyResult>('/customers/otp/verify', i)
    setSession({ token: r.token, role: 'pelanggan', subjectId: r.email, name: r.name ?? r.email, expiresAt: new Date(Date.now() + 30 * 86400000).toISOString() })
    return r
  },
  listMyBookings: () => http.get('/me/bookings'),
  getMyBooking: (ref) => http.get(`/me/bookings/${enc(ref)}`),
  getSavedNames: () => http.get('/me/saved-names'),
  getRebookTemplate: (ref) => http.get(`/me/bookings/${enc(ref)}/rebook`),
  listCustomers: (f) => http.list('/penganjur/customers', f),
  listCustomersAdmin: (f) => http.list('/admin/customers', f),
}

