import { ApiError, type ApiErrorBody } from '../types'
import { getToken, clearSession } from '../session'

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

// ---------- the one snake_case ⇄ camelCase adapter ----------
const toCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())
const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

export function mapKeys(v: unknown, fn: (k: string) => string): unknown {
  if (Array.isArray(v)) return v.map((x) => mapKeys(x, fn))
  if (v && typeof v === 'object' && !(v instanceof Blob) && !(v instanceof FormData)) {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [fn(k), mapKeys(x, fn)]))
  }
  return v
}
export const camelize = <T,>(v: unknown) => mapKeys(v, toCamel) as T
export const snakify = (v: unknown) => mapKeys(v, toSnake)

function qs(query?: object) {
  if (!query) return ''
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') p.set(toSnake(k), String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

interface Opts { query?: object; body?: unknown; raw?: boolean; envelope?: boolean }

/** fetch with bearer token, JSON, `{ data, meta }` unwrapping and `{ error }` mapping. */
async function request<T>(method: string, path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: opts.raw ? 'text/csv' : 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.body instanceof FormData) body = opts.body
  else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(snakify(opts.body)) }
  let res: Response
  try {
    res = await fetch(`${BASE}/api${path}${qs(opts.query)}`, { method, headers, body })
  } catch {
    throw new ApiError({ code: 'NETWORK_ERROR', message: 'Tiada sambungan ke pelayan. Sila cuba lagi.' }, 0)
  }
  if (res.status === 401) clearSession()
  if (!res.ok) {
    let err: ApiErrorBody = { code: res.status >= 500 ? 'SERVER_ERROR' : 'VALIDATION_ERROR', message: 'Ralat pelayan. Sila cuba lagi.' }
    try {
      const j = (await res.json()) as { error?: ApiErrorBody }
      if (j.error) err = { ...j.error, fields: j.error.fields ? camelize<Record<string, string>>(j.error.fields) : undefined }
    } catch { /* not JSON */ }
    throw new ApiError(err, res.status)
  }
  if (opts.raw) return (await res.text()) as T
  if (res.status === 204) return undefined as T
  const json = camelize<{ data: unknown; meta?: unknown } & Record<string, unknown>>(await res.json())
  // List endpoints keep { data, meta, ...extras }; single resources unwrap `data`.
  return (opts.envelope ? json : json.data) as T
}

export const http = {
  get: <T,>(path: string, query?: object, envelope = false) => request<T>('GET', path, { query, envelope }),
  list: <T,>(path: string, query?: object) => request<T>('GET', path, { query, envelope: true }),
  csv: (path: string, query?: object) => request<string>('GET', path, { query: { ...query, format: 'csv' }, raw: true }),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T,>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T,>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  del: <T,>(path: string) => request<T>('DELETE', path, {}),
}
