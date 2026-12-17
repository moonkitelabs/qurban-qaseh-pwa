import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ChevronDown, LogOut, Menu, Ticket, UserRound, X, Mail, Phone } from 'lucide-react'
import { api } from '@/api'
import { useMember } from '@/app/hooks'
import { usePublicSettings, queryClient } from '@/app/query'
import { ReferralCapture } from '@/app/ReferralCapture'
import { Logo, ReferralBanner, VerifiedMemberChip, WhatsAppButton } from '@/components/domain'
import { ButtonLink, cx } from '@/components/ui'
import { brand } from '@/brand'
import { firstName } from '@/lib/format'

const NAV = [
  { to: '/program', label: 'Program' },
  { to: '/#cara', label: 'Cara ia berfungsi' },
  { to: '/#bukti', label: 'Bukti' },
  { to: '/#agen', label: 'Jadi agen' },
  { to: '/soalan-lazim', label: 'Soalan lazim' },
]

function MemberMenu() {
  const { name } = useMember()
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" className="flex min-h-11 items-center gap-2 rounded-btn px-2 hover:bg-soft">
        <span className="grid size-8 place-items-center rounded-full bg-forest text-sm font-extrabold text-white" aria-hidden>{(name ?? 'A')[0]}</span>
        <span className="hidden text-left leading-tight lg:block">
          <span className="block text-sm font-bold text-ink">{firstName(name ?? '')}</span>
          <VerifiedMemberChip className="!px-1.5 !py-0 !text-[10px]" />
        </span>
        <ChevronDown className="size-4 text-text-3" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-xl">
          <div className="border-b border-line px-3 pb-2.5 pt-1.5 lg:hidden"><p className="text-sm font-bold">{name}</p><VerifiedMemberChip className="mt-1" /></div>
          <Link role="menuitem" to="/akaun" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold hover:bg-soft"><UserRound className="size-4 text-forest" /> Akaun saya</Link>
          <Link role="menuitem" to="/akaun?tab=tempahan" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold hover:bg-soft"><Ticket className="size-4 text-forest" /> Tempahan saya</Link>
          <button role="menuitem" type="button" onClick={async () => { await api.auth.logout(); queryClient.clear(); setOpen(false); nav('/') }} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-bad hover:bg-bad-bg"><LogOut className="size-4" /> Log keluar</button>
        </div>
      )}
    </div>
  )
}

function Header() {
  const { verified } = useMember()
  const [mobile, setMobile] = useState(false)
  const loc = useLocation()
  useEffect(() => setMobile(false), [loc.pathname, loc.hash])
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <Link to="/" aria-label="Korban Kasih, laman utama"><Logo /></Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => cx('rounded-btn px-3 py-2 text-sm font-semibold hover:bg-soft', isActive && !n.to.includes('#') ? 'text-forest' : 'text-text-2')}>{n.label}</NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {verified ? <MemberMenu /> : <Link to="/sahkan-ahli" className="hidden min-h-11 items-center rounded-btn px-3 text-sm font-bold text-forest hover:bg-soft sm:inline-flex">Log masuk ahli</Link>}
          <ButtonLink to="/program" variant="accent" className="whitespace-nowrap max-sm:hidden">Sertai program</ButtonLink>
          <button type="button" className="grid size-11 place-items-center rounded-btn hover:bg-soft lg:hidden" onClick={() => setMobile(!mobile)} aria-expanded={mobile} aria-label="Menu">
            {mobile ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>
      {mobile && (
        <nav className="border-t border-line bg-white lg:hidden" aria-label="Navigasi mudah alih">
          <div className="container-page flex flex-col py-2">
            {NAV.map((n) => <Link key={n.to} to={n.to} className="flex min-h-12 items-center rounded-btn px-2 font-semibold text-ink hover:bg-soft">{n.label}</Link>)}
            {!verified && <Link to="/sahkan-ahli" className="flex min-h-12 items-center rounded-btn px-2 font-bold text-forest hover:bg-soft">Log masuk ahli</Link>}
            <ButtonLink to="/program" variant="accent" className="my-2">Sertai program</ButtonLink>
          </div>
        </nav>
      )}
    </header>
  )
}

function Footer() {
  const s = usePublicSettings()
  const o = s.data?.organiser
  return (
    <footer className="mt-16 bg-forest-dark text-white">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-3 max-w-sm text-sm text-white/80">{brand.tagline}.</p>
          <div className="mt-5 rounded-xl border border-white/15 p-4 text-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-white/70">Penganjur</p>
            <p className="mt-1 font-bold">{o?.name ?? brand.organiser.name}</p>
            <p className="text-white/80">No. pendaftaran {o?.registrationNo ?? brand.organiser.registrationNo}</p>
            <p className="text-white/80">Lesen kutipan {o?.licenceNo ?? brand.organiser.licenceNo}</p>
            <p className="text-white/80">{o?.address ?? brand.organiser.address}</p>
          </div>
        </div>
        <div>
          <p className="text-sm font-extrabold">Pautan</p>
          <ul className="mt-3 space-y-1 text-sm text-white/85">
            {[['/program', 'Program qurban'], ['/semak-status', 'Semak status tempahan'], ['/sahkan-ahli', 'Log masuk ahli'], ['/agen/daftar', 'Mohon jadi agen'], ['/soalan-lazim', 'Soalan lazim'], ['/tentang-kami', 'Tentang kami']].map(([to, l]) => (
              <li key={to}><Link to={to} className="inline-flex min-h-9 items-center hover:text-gold-light hover:underline">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-extrabold">Hubungi</p>
          <ul className="mt-3 space-y-2 text-sm text-white/85">
            <li className="flex items-center gap-2"><Mail className="size-4 text-gold-light" aria-hidden /> {o?.email ?? brand.organiser.email}</li>
            <li className="flex items-center gap-2"><Phone className="size-4 text-gold-light" aria-hidden /> {o?.phone ?? brand.organiser.phone}</li>
          </ul>
          <WhatsAppButton variant="light" className="mt-4" />
          <ul className="mt-5 space-y-1 text-sm text-white/85">
            {[['/polisi/privasi', 'Notis privasi (PDPA)'], ['/polisi/terma', 'Terma penggunaan'], ['/polisi/bayaran-balik', 'Polisi bayaran balik'], ['/polisi/terma-agen', 'Terma agen']].map(([to, l]) => (
              <li key={to}><Link to={to} className="inline-flex min-h-9 items-center hover:text-gold-light hover:underline">{l}</Link></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>Program ini khas untuk ahli ANGKASA. Bayaran penuh melalui FPX dan DuitNow QR atas nama penganjur sahaja.</p>
          <p>© 2026 Korban Kasih · {brand.season}</p>
        </div>
      </div>
    </footer>
  )
}

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) { setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); return }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-btn focus:bg-gold focus:px-4 focus:py-2 focus:font-bold">Langkau ke kandungan</a>
      <ReferralCapture />
      <ScrollManager />
      <Header />
      <ReferralBanner />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export { ScrollManager }
