import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, Building, MessageCircle, ShieldAlert, ShieldCheck, Users, X } from 'lucide-react'
import { brand, waLink } from '@/brand'
import { money, fmtDate, fmtDateTime } from '@/lib/format'
import { usePublicSettings } from '@/app/query'
import { useReferral } from '@/app/hooks'
import { setReferralNotice } from '@/lib/referral'
import { cx, btnClass } from './ui'

/** Green circle with a gold heart; wordmark in Fraunces. The name comes from `brand.name` only. */
export function LogoMark({ className = 'size-9', light }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={cx('shrink-0', className)} aria-hidden>
      <circle cx="32" cy="32" r="32" fill={light ? '#FFFFFF' : brand.colors.forest} />
      <path d="M32 47s-14.5-8.7-14.5-18.6c0-5.4 4-9.6 8.8-9.6 2.7 0 4.6 1.2 5.7 3.1 1.1-1.9 3-3.1 5.7-3.1 4.8 0 8.8 4.2 8.8 9.6C46.5 38.3 32 47 32 47z" fill={brand.colors.gold} />
    </svg>
  )
}

export function Logo({ light, className, compact }: { light?: boolean; className?: string; compact?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark light={light} />
      {!compact && <span className={cx('whitespace-nowrap font-display text-xl font-bold tracking-tight', light ? 'text-white' : 'text-ink')}>{brand.name}</span>}
    </span>
  )
}

export const MoneyText = ({ sen, className }: { sen: number; className?: string }) => <span className={cx('tabular-nums', className)}>{money(sen)}</span>
export const DateText = ({ value, time }: { value: string; time?: boolean }) => <time dateTime={value}>{time ? fmtDateTime(value) : fmtDate(value)}</time>

export function VerifiedMemberChip({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full bg-ok-bg px-2 py-0.5 text-xs font-bold text-ok', className)}>
      <BadgeCheck className="size-3.5" aria-hidden /> Ahli ANGKASA disahkan
    </span>
  )
}
export function VerifiedAgentChip({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink', className)}>
      <ShieldCheck className="size-3.5" aria-hidden /> Agen disahkan
    </span>
  )
}

export function AntiScamNotice({ className, compact }: { className?: string; compact?: boolean }) {
  const s = usePublicSettings()
  const text = s.data?.antiScamText ?? `Korban Kasih tidak menerima bayaran ke akaun peribadi atau akaun agen. Bayar hanya melalui halaman bayaran rasmi atas nama ${brand.organiser.name}.`
  return (
    <div className={cx('flex gap-3 rounded-xl border border-gold/50 bg-warn-bg p-3.5 text-warn', compact ? 'text-xs' : 'text-sm', className)} role="note">
      <ShieldAlert className="size-5 shrink-0" aria-hidden />
      <p className="leading-relaxed"><strong className="font-bold">Awas penipuan. </strong>{text}</p>
    </div>
  )
}

export function EligibilityNotice({ className }: { className?: string }) {
  return (
    <div className={cx('flex gap-3 rounded-xl border border-sand bg-soft p-3.5 text-sm text-ink', className)}>
      <Users className="size-5 shrink-0 text-forest" aria-hidden />
      <p>Tempahan <strong>khas untuk ahli ANGKASA yang aktif</strong>. Sahkan dengan nombor keahlian dan nombor kad pengenalan anda. Nama peserta boleh terdiri daripada ahli keluarga atau arwah.</p>
    </div>
  )
}

export function OrganiserBlock({ className, compact }: { className?: string; compact?: boolean }) {
  const s = usePublicSettings()
  const o = s.data?.organiser ?? { name: brand.organiser.name, registrationNo: brand.organiser.registrationNo, licenceNo: brand.organiser.licenceNo, address: brand.organiser.address }
  return (
    <div className={cx('flex gap-3 rounded-xl border border-line bg-white p-4 text-sm', className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft text-forest" aria-hidden><Building className="size-5" /></span>
      <div>
        <p className="eyebrow">Penganjur</p>
        <p className="font-bold text-ink">{o.name}</p>
        <p className="text-text-2">No. pendaftaran {o.registrationNo} · Lesen kutipan {o.licenceNo}</p>
        {!compact && <p className="text-text-3">{o.address}</p>}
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
  if (notice) {
    return (
      <div className="border-b border-bad-line bg-bad-bg text-bad">
        <div className="container-page flex items-center justify-between gap-3 py-2 text-sm">
          <p><strong>Kod rujukan tidak sah atau tidak aktif</strong> ({notice}). {referral ? <>Rujukan sah terdahulu ({referral.code}, {referral.orgName}) dikekalkan.</> : <>Tempahan anda akan direkodkan sebagai carian terus.</>} Harga tidak berubah.</p>
          <button type="button" onClick={() => setReferralNotice(null)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/50" aria-label="Tutup notis"><X className="size-4" /></button>
        </div>
      </div>
    )
  }
  if (!referral) return null
  return (
    <div className="border-b border-gold/40 bg-warn-bg text-ink">
      <div className="container-page flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
        <VerifiedAgentChip />
        <p>Anda menyertai melalui pautan rujukan <strong>{referral.orgName}</strong> · kod <strong className="font-mono">{referral.code}</strong></p>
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
