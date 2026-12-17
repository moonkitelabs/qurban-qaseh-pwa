import { NavLink, Outlet } from 'react-router'
import { ClipboardList, PawPrint, UserRound, CloudUpload, Wifi, WifiOff } from 'lucide-react'
import { Logo } from '@/components/domain'
import { cx } from '@/components/ui'
import { brand } from '@/brand'
import { QueueProvider, useQueue } from '@/portals/pelaksana/QueueProvider'
import { useLang, useT } from '@/portals/pelaksana/i18n'
import { ScrollManager } from './PublicLayout'

function TopBar() {
  const { online, setOnline, items } = useQueue()
  const { t } = useT()
  const { lang, setLang } = useLang()
  const pending = items.filter((i) => i.state !== 'dimuat_naik').length
  return (
    <>
      <header className="sticky top-0 z-30 bg-forest text-white">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-3">
          <div className="flex items-center gap-2"><Logo light compact /><div className="leading-tight"><p className="font-display text-sm font-bold">{brand.name}</p><p className="text-[11px] text-white/75">Field app</p></div></div>
          <div className="flex items-center gap-1.5">
            <div className="flex overflow-hidden rounded-full border border-white/25 text-xs font-bold" role="group" aria-label={t('language')}>
              {(['en', 'bm'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={cx('min-h-9 px-2.5 uppercase', lang === l ? 'bg-white text-forest' : 'text-white/85')}>{l}</button>)}
            </div>
            <button type="button" role="switch" aria-checked={online} onClick={() => setOnline(!online)} className={cx('flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold', online ? 'bg-ok text-white' : 'bg-gold text-ink')}>
              {online ? <Wifi className="size-4" /> : <WifiOff className="size-4" />}{online ? t('online') : t('offline')}
            </button>
          </div>
        </div>
      </header>
      {!online && (
        <div className="sticky top-14 z-20 bg-warn-bg text-warn">
          <p className="mx-auto flex max-w-lg items-center gap-2 px-4 py-2 text-sm font-semibold"><WifiOff className="size-4 shrink-0" aria-hidden />{t('offlineBanner')}{pending > 0 && <span className="ml-auto rounded-full bg-gold px-2 text-xs text-ink">{pending}</span>}</p>
        </div>
      )}
    </>
  )
}

function Tabs() {
  const { t } = useT()
  const { items } = useQueue()
  const pending = items.filter((i) => i.state !== 'dimuat_naik').length
  const tabs = [
    { to: '/pelaksana', end: true, label: t('animals'), icon: <PawPrint className="size-5" /> },
    { to: '/pelaksana/muat-naik', label: t('upload'), icon: <CloudUpload className="size-5" />, badge: pending },
    { to: '/pelaksana/laporan', label: t('report'), icon: <ClipboardList className="size-5" /> },
    { to: '/pelaksana/profil', label: t('profile'), icon: <UserRound className="size-5" /> },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Field app">
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((tb) => (
          <NavLink key={tb.to} to={tb.to} end={tb.end} className={({ isActive }) => cx('relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold', isActive ? 'text-forest' : 'text-text-3')}>
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute top-0 h-1 w-10 rounded-b-full bg-gold" aria-hidden />}
                <span className="relative">{tb.icon}{!!tb.badge && <span className="absolute -right-2.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] text-ink">{tb.badge}</span>}</span>
                {tb.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function PhoneAppLayout() {
  return (
    <QueueProvider>
      <ScrollManager />
      <div className="min-h-screen bg-bg pb-24">
        <TopBar />
        <main id="main" className="mx-auto max-w-lg px-4 py-4"><Outlet /></main>
        <Tabs />
      </div>
    </QueueProvider>
  )
}
