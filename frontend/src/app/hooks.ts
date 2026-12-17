import { useEffect, useState, useSyncExternalStore } from 'react'
import { getReferral, getReferralNotice, type StoredReferral } from '@/lib/referral'
import { useSession, isCustomer } from '@/api/session'

function subscribe(cb: () => void) {
  window.addEventListener('kk-referral', cb)
  window.addEventListener('storage', cb)
  return () => { window.removeEventListener('kk-referral', cb); window.removeEventListener('storage', cb) }
}
let cache: { key: string; value: { referral: StoredReferral | null; notice: string | null } } | null = null
function snapshot() {
  const referral = getReferral()
  const notice = getReferralNotice()
  const key = JSON.stringify([referral, notice])
  if (!cache || cache.key !== key) cache = { key, value: { referral, notice } }
  return cache.value
}

/** The active referral (30-day localStorage) and any "invalid code" notice. */
export const useReferral = () => useSyncExternalStore(subscribe, snapshot, snapshot)

/** The "Tempahan saya" session (email OTP), if any. */
export function useCustomer() {
  const s = useSession()
  const signedIn = isCustomer(s)
  return { signedIn, email: signedIn ? s.subjectId : null, name: signedIn ? s.name : null, session: s }
}

export function useCountdown(targetMs: number | null) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!targetMs) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [targetMs])
  const left = targetMs ? Math.max(0, targetMs - now) : 0
  return { left, mm: String(Math.floor(left / 60000)).padStart(2, '0'), ss: String(Math.floor((left % 60000) / 1000)).padStart(2, '0') }
}

export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const h = () => setM(mq.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [q])
  return m
}
