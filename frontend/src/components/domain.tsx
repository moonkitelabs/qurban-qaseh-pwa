import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowRight, Building, MessageCircle, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { antiScamText, brand, waLink } from '@/brand'
import { money, fmtDate, fmtDateTime } from '@/lib/format'
import { usePublicSettings } from '@/app/query'
import { useReferral } from '@/app/hooks'
import { setReferralNotice } from '@/lib/referral'
import { cx, btnClass } from './ui'

/** Built-in mark (theme-coloured circle with a heart), used until a platform logo is uploaded. */
export function LogoMark({ className = 'size-9', light }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={cx('shrink-0', className)} aria-hidden>
      <circle cx="32" cy="32" r="32" style={{ fill: light ? '#FFFFFF' : 'var(--color-forest)' }} />
      <path d="M32 47s-14.5-8.7-14.5-18.6c0-5.4 4-9.6 8.8-9.6 2.7 0 4.6 1.2 5.7 3.1 1.1-1.9 3-3.1 5.7-3.1 4.8 0 8.8 4.2 8.8 9.6C46.5 38.3 32 47 32 47z" style={{ fill: 'var(--color-gold)' }} />
    </svg>
  )
}

/**
 * The Korban Kasih platform logo. Uses the logo uploaded in Admin → Tetapan → Jenama (a light version on
 * dark backgrounds), else the built-in mark with the wordmark from `brand.name`.
 */
export function Logo({ light, className, compact }: { light?: boolean; className?: string; compact?: boolean }) {
  const b = usePublicSettings().data?.branding
  const url = light ? (b?.platformLogoLightUrl ?? b?.platformLogoUrl) : b?.platformLogoUrl
  if (url) return <span className={cx('inline-flex items-center', className)}><img src={url} alt={brand.name} className={cx('w-auto object-contain', compact ? 'h-8 max-w-28' : 'h-10 max-w-48')} /></span>
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark light={light} />
      {!compact && <span className={cx('whitespace-nowrap font-display text-xl font-bold tracking-tight', light ? 'text-white' : 'text-ink')}>{brand.name}</span>}
    </span>
  )
}

/** Logo of the organisation behind the platform (Cahaya Care Global), from Admin → Tetapan → Jenama. */
export function OrgLogo({ className = 'size-12' }: { className?: string }) {
  const s = usePublicSettings()
  const url = s.data?.branding.orgLogoUrl
  const name = s.data?.organiser.name ?? brand.organiser.name
  if (url) return <img src={url} alt={`Logo ${name}`} className={cx('shrink-0 rounded-xl bg-white object-contain', className)} />
  const initials = name.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('').slice(0, 3) || 'O'
  return <span className={cx('grid shrink-0 place-items-center rounded-xl bg-plum font-display font-bold text-white', className)} aria-hidden>{initials}</span>
}

export const MoneyText = ({ sen, className }: { sen: number; className?: string }) => <span className={cx('tabular-nums', className)}>{money(sen)}</span>
export const DateText = ({ value, time }: { value: string; time?: boolean }) => <time dateTime={value}>{time ? fmtDateTime(value) : fmtDate(value)}</time>

export function VerifiedAgentChip({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink', className)}>
      <ShieldCheck className="size-3.5" aria-hidden /> {brand.agentLabel} disahkan
    </span>
  )
}

export function AntiScamNotice({ className, compact }: { className?: string; compact?: boolean }) {
  const s = usePublicSettings()
  const text = s.data?.antiScamText ?? antiScamText()
  return (
    <div className={cx('flex gap-3 rounded-xl border border-gold/50 bg-warn-bg p-3.5 text-warn', compact ? 'text-xs' : 'text-sm', className)} role="note">
      <ShieldAlert className="size-5 shrink-0" aria-hidden />
      <p className="leading-relaxed"><strong className="font-bold">Awas penipuan. </strong>{text}</p>
    </div>
  )
}

export function OrganiserBlock({ className, compact, profileLink = true }: { className?: string; compact?: boolean; profileLink?: boolean }) {
  const s = usePublicSettings()
  const o = s.data?.organiser ?? { name: brand.organiser.name, registrationNo: brand.organiser.registrationNo, licenceNo: brand.organiser.licenceNo, address: brand.organiser.address }
  return (
    <div className={cx('flex gap-3 rounded-xl border border-line bg-white p-4 text-sm', className)}>
      {s.data ? <OrgLogo className="size-12" /> : <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-forest" aria-hidden><Building className="size-5" /></span>}
      <div className="min-w-0">
        <p className="eyebrow">Penganjur</p>
        <p className="font-bold text-ink">{o.name}</p>
        <p className="text-text-2">No. pendaftaran {o.registrationNo} · Lesen kutipan {o.licenceNo}</p>
        {!compact && <p className="text-text-3">{o.address}</p>}
        {profileLink && <Link to="/tentang-kami" className="mt-1 inline-flex min-h-9 items-center gap-1 font-bold text-forest hover:underline">Profil organisasi <ArrowRight className="size-4" aria-hidden /></Link>}
      </div>
    </div>
  )
}

export function WhatsAppButton({ text, label = 'WhatsApp kami', className, variant = 'outline' }: { text?: string; label?: string; className?: string; variant?: 'outline' | 'light' | 'accent' }) {
  const s = usePublicSettings()
  return (
    <a href={waLink(text, s.data?.whatsappNumber)} target="_blank" rel="noopener noreferrer" className={btnClass(variant, 'md', className)}>
      <MessageCircle className="size-4" aria-hidden /> {label}
    </a>
  )
}

/** Slim banner when a valid referral code is active, or a notice when the code was invalid. */
export function ReferralBanner() {
  const { referral, notice } = useReferral()
  const onAgentPage = useLocation().pathname.toLowerCase().startsWith(`/e/${referral?.code.toLowerCase()}`)
  if (notice) {
    return (
      <div className="border-b border-bad-line bg-bad-bg text-bad">
        <div className="container-page flex items-center justify-between gap-3 py-2 text-sm">
          <p><strong>Kod rujukan tidak sah atau tidak aktif</strong> ({notice}). Tempahan anda akan direkodkan sebagai carian terus. Harga tidak berubah.</p>
          <button type="button" onClick={() => setReferralNotice(null)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/50" aria-label="Tutup notis"><X className="size-4" /></button>
        </div>
      </div>
    )
  }
  // The ejen page already shows who the customer came through.
  if (!referral || onAgentPage) return null
  return (
    <div className="border-b border-gold/40 bg-warn-bg text-ink">
      <div className="container-page flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
        <VerifiedAgentChip />
        <p>Anda menyertai melalui pautan rujukan <strong>{referral.orgName}</strong> · kod <strong className="font-mono">{referral.code}</strong></p>
        <Link to={`/e/${referral.code}`} className="font-bold text-forest underline-offset-2 hover:underline">Lihat halaman {brand.agentLabel.toLowerCase()} →</Link>
      </div>
    </div>
  )
}

export function InfoRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <span className="mt-0.5 shrink-0 text-gold" aria-hidden>{icon}</span>
      <span>{children}</span>
    </li>
  )
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm font-bold text-forest hover:underline">← {children}</Link>
}
