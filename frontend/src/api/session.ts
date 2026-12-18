import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Role } from './types'

/**
 * The one auth module. Holds the bearer token and role; the http client and
 * route guards read only from here. Demo personas simply set a mock token.
 */
export interface Session {
  token: string | null
  role: Role | null
  /** customer email (pelanggan), agent code (role agen), implementer id (pelaksana) */
  subjectId: string | null
  name: string | null
  /** customers stay signed in to "Tempahan saya" for 30 days on this device */
  expiresAt: string | null
}

const empty: Session = { token: null, role: null, subjectId: null, name: null, expiresAt: null }

export const useSession = create<Session & { set: (s: Partial<Session>) => void; clear: () => void }>()(
  persist(
    (set) => ({
      ...empty,
      set: (s) => set(s),
      clear: () => set(empty),
    }),
    { name: 'kk-session', partialize: ({ token, role, subjectId, name, expiresAt }) => ({ token, role, subjectId, name, expiresAt }) },
  ),
)

export const getSession = (): Session => {
  const s = useSession.getState()
  if (s.expiresAt && new Date(s.expiresAt).getTime() < Date.now()) {
    s.clear()
    return empty
  }
  return s
}
export const setSession = (s: Session) => useSession.getState().set(s)
export const clearSession = () => useSession.getState().clear()
export const getToken = () => getSession().token

export const isCustomer = (s: Session) => s.role === 'pelanggan' && !!s.subjectId
