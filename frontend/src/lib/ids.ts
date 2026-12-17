const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789'

export function randomToken(len = 6, rand: () => number = Math.random) {
  let s = ''
  for (let i = 0; i < len; i++) s += ALPHA[Math.floor(rand() * ALPHA.length)]
  return s
}
export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}${randomToken(4)}`
export const bookingRef = (seq: number, yy = '27') => `KK${yy}-${String(seq).padStart(4, '0')}`
export const payoutId = (seq: number, yyyy = new Date().getFullYear()) => `BK-${yyyy}-${String(seq).padStart(3, '0')}`
export const statusPath = (ref: string, token: string) => `/s/${ref}-${token}`
/** Split "KK27-0142-k7f3x9" into ref and token. */
export function parseRefToken(s: string): { ref: string; token: string } | null {
  const m = /^(KK\d{2}-\d{4})-([a-z0-9]{6,10})$/i.exec(s)
  return m ? { ref: m[1].toUpperCase(), token: m[2] } : null
}
