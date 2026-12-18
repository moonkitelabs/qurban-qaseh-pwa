import { useEffect } from 'react'
import { themeVars, type ThemeColors } from '@/lib/color'
import type { PublicSettings } from '@/api/mock/settings'
import { queryClient, usePublicSettings } from './query'

const KEY = 'kk-theme'
let last = ''

/** Set the theme tokens on <html> and remember them for the pre-paint script in index.html. */
export function applyTheme(colors: ThemeColors) {
  const sig = `${colors.primary}${colors.accent}${colors.secondary}`
  if (sig === last) return
  last = sig
  const vars = themeVars(colors)
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.primary)
  try { localStorage.setItem(KEY, JSON.stringify(vars)) } catch { /* private mode */ }
}

/**
 * Applies the branding from public settings (mounted once in main.tsx). It also listens to the query cache,
 * so a fetch from any screen applies new colours even after a persona switch has cleared this component's query.
 */
export function ThemeSync() {
  const s = usePublicSettings()
  const c = s.data?.branding.colors
  useEffect(() => { if (c) applyTheme(c) }, [c])
  useEffect(() => queryClient.getQueryCache().subscribe((e) => {
    if (e.type !== 'updated' || e.query.queryKey[0] !== 'public-settings') return
    const data = e.query.state.data as PublicSettings | undefined
    if (data?.branding) applyTheme(data.branding.colors)
  }), [])
  return null
}
