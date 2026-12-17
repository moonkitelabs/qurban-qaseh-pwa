/**
 * The data access layer switch. Screens import `api` from here and never touch the store.
 * VITE_API_MODE=mock (default) | http
 */
import { mockApi } from './mock'
import { httpApi } from './http'

export type Api = typeof mockApi
export const API_MODE = (import.meta.env.VITE_API_MODE as string | undefined) === 'http' ? 'http' : 'mock'
export const api: Api = API_MODE === 'http' ? httpApi : mockApi

export * from './types'
export { useSession, getSession, isVerifiedMember } from './session'
