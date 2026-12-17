const KEY = 'kk-referral'
const NOTICE_KEY = 'kk-referral-notice'
const TTL = 30 * 24 * 3600 * 1000

export interface StoredReferral { code: string; orgName: string; at: number }

/** The latest agent link opened wins (an invalid one clears it); kept for 30 days on this device. */
export function getReferral(): StoredReferral | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const r = JSON.parse(raw) as StoredReferral
    if (Date.now() - r.at > TTL) { localStorage.removeItem(KEY); return null }
    return r
  } catch { return null }
}
export function setReferral(code: string, orgName: string) {
  localStorage.setItem(KEY, JSON.stringify({ code: code.toUpperCase(), orgName, at: Date.now() }))
  sessionStorage.removeItem(NOTICE_KEY)
  window.dispatchEvent(new Event('kk-referral'))
}
export function clearReferral() {
  localStorage.removeItem(KEY)
  window.dispatchEvent(new Event('kk-referral'))
}
/** An invalid or inactive code was used: show a one-off notice for this session. */
export function setReferralNotice(code: string | null) {
  if (code) sessionStorage.setItem(NOTICE_KEY, code.toUpperCase())
  else sessionStorage.removeItem(NOTICE_KEY)
  window.dispatchEvent(new Event('kk-referral'))
}
export const getReferralNotice = () => sessionStorage.getItem(NOTICE_KEY)
