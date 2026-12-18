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
/**
 * Validate a code (the API records a click) and make it the active referral. A code that is invalid or
 * no longer active clears any earlier referral; `notice` also shows the "invalid code" banner.
 */
export async function captureReferral(code: string, programmeSlug: string | null, notice = true) {
  const r = await api.agents.checkReferral(code, programmeSlug)
  if (r.valid && r.orgName) setReferral(r.code, r.orgName)
  else { clearReferral(); if (notice) setReferralNotice(r.code) }
  return r
}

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
    captureReferral(code, slug).then(() => {
      if (cancelled) return
      const qs = params.toString()
      nav({ pathname: loc.pathname, search: qs ? `?${qs}` : '' }, { replace: true })
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [loc.pathname, loc.search, nav])
  return null
}

export const hasReferral = () => !!getReferral()
