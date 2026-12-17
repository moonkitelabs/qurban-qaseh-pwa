import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '@/api'
import { clearReferral, getReferral, setReferral, setReferralNotice } from '@/lib/referral'

/**
 * `?ref=CODE` on any public URL: validate with the API (records a click), store a valid code
 * for 30 days, or show a notice for an invalid / inactive code. The latest link always replaces
 * any earlier referral: an invalid or suspended code clears it, so the booking is recorded as direct.
 * The param is then removed from the address bar.
 */
export function ReferralCapture() {
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => {
    const params = new URLSearchParams(loc.search)
    const code = params.get('ref')
    if (!code) return
    const slug = /^\/p\/([^/]+)/.exec(loc.pathname)?.[1] ?? null
    params.delete('ref')
    let cancelled = false
    api.agents.checkReferral(code, slug).then((r) => {
      if (cancelled) return
      if (r.valid && r.orgName) setReferral(r.code, r.orgName)
      else { clearReferral(); setReferralNotice(r.code) }
      const qs = params.toString()
      nav({ pathname: loc.pathname, search: qs ? `?${qs}` : '' }, { replace: true })
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [loc.pathname, loc.search, nav])
  return null
}

export const hasReferral = () => !!getReferral()
