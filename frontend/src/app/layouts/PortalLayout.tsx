import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ExternalLink, LogOut, Menu, X } from 'lucide-react'
import { api, useSession } from '@/api'
import { queryClient } from '@/app/query'
import { Logo } from '@/components/domain'
import { cx } from '@/components/ui'
import { brand } from '@/brand'
import { ScrollManager } from './PublicLayout'

export interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean; badge?: number }

/** Desktop dark-green sidebar with role label; collapses to a top bar + menu on phones. */
export function PortalLayout({ roleLabel, nav, orgLine }: { roleLabel: string; nav: NavItem[]; orgLine?: ReactNode }) {
  const s = useSession()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const navTo = useNavigate()
  useEffect(() => setOpen(false), [loc.pathname])
  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-4 pt-5">
        <Link to="/" aria-label={`Laman awam ${brand.name}`}><Logo light /></Link>
        <button type="button" className="grid size-10 place-items-center rounded-full text-white hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu"><X className="size-5" /></button>
      </div>
      <div className="mx-4 mb-4 rounded-xl bg-white/10 px-3 py-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-gold-light">{roleLabel}</p>
        <p className="truncate text-sm font-semibold text-white">{s.name}</p>
        {orgLine && <p className="truncate text-xs text-white/75">{orgLine}</p>}
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label={`Menu ${roleLabel}`}>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors', isActive ? 'bg-white text-forest' : 'text-white/85 hover:bg-white/10 hover:text-white')}>
            <span aria-hidden className="shrink-0">{n.icon}</span>
            <span className="flex-1">{n.label}</span>
            {!!n.badge && <span className="rounded-full bg-gold px-2 text-xs font-extrabold text-ink">{n.badge}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 p-3">
        <Link to="/" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/85 hover:bg-white/10"><ExternalLink className="size-4" /> Laman awam</Link>
        <button type="button" onClick={async () => { await api.auth.logout(); queryClient.clear(); navTo('/') }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/85 hover:bg-white/10"><LogOut className="size-4" /> Log keluar</button>
      </div>
    </div>
  )
  return (
    <div className="min-h-screen bg-bg lg:pl-64">
      <ScrollManager />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-forest-dark lg:block">{sidebar}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-forest-dark px-3 text-white lg:hidden">
        <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-white/10" onClick={() => setOpen(true)} aria-label="Buka menu"><Menu className="size-6" /></button>
        <span className="truncate text-sm font-bold">{roleLabel} · {nav.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))?.label}</span>
        <Logo light compact />
      </header>
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/50 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <aside className="h-full w-72 max-w-[85vw] bg-forest-dark">{sidebar}</aside>
        </div>
      )}
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  )
}
