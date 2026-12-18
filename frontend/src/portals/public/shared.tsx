import { Link } from 'react-router'
import { CalendarDays, Camera, Image as ImageIcon, ListChecks, MapPin, Users, Wallet } from 'lucide-react'
import type { PackageType, ProgrammeCard as PC } from '@/api/types'
import { packagesPhrase } from '@/lib/packages'
import { fmtDate, money } from '@/lib/format'
import { Placeholder, ProgressBar, cx } from '@/components/ui'
import { StatusChip } from '@/components/StatusChip'

/** The four booking steps, shown on Home and the ejen page. */
export const howItWorks = (countries: string, types: PackageType[]) => [
  { icon: ListChecks, title: 'Pilih program', text: `${countries ? `${countries}. ` : ''}${packagesPhrase(types)}`.trim() },
  { icon: Users, title: 'Isi nama peserta', text: 'Satu nama bagi setiap bahagian. Boleh untuk diri sendiri, keluarga dan arwah. Tiada akaun diperlukan.' },
  { icon: Wallet, title: 'Bayar (FPX / DuitNow QR)', text: 'FPX atau DuitNow QR di halaman bayaran rasmi atas nama penganjur.' },
  { icon: Camera, title: 'Terima bukti', text: 'Video sembelihan, foto, laporan agihan dan sijil digital untuk setiap nama.' },
]

const FROM_UNIT: Record<PackageType, string> = { bahagian_lembu: 'sebahagian lembu (1/7)', seekor_lembu: 'seekor lembu', kambing: 'seekor kambing' }

export function ProgrammeCard({ p }: { p: PC }) {
  const share = p.packages.find((x) => x.type === 'bahagian_lembu')
  const cheapest = p.packages.reduce<PC['packages'][number] | null>((m, x) => (!m || x.priceSen < m.priceSen ? x : m), null)
  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-line bg-white transition-shadow hover:shadow-lg">
      <Link to={`/p/${p.slug}`} className="flex flex-1 flex-col focus-visible:outline-offset-[-3px]">
        <div className="relative">
          {p.coverUrl ? <img src={p.coverUrl} alt={p.coverLabel} loading="lazy" className="aspect-[16/9] w-full border-b border-line object-cover" /> : <Placeholder label={p.coverLabel} icon={<ImageIcon className="size-6" />} className="aspect-[16/9] rounded-none border-0 border-b" />}
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ink shadow-sm"><MapPin className="size-3.5 text-forest" aria-hidden />{p.country}</span>
          {(p.isClosed || p.isFull) && <StatusChip status={p.isFull ? 'ditutup' : p.status} label={p.isFull ? 'Kuota penuh' : 'Tempahan ditutup'} className="absolute right-3 top-3" />}
        </div>
        <div className="flex flex-1 flex-col p-5">
          <h3 className="text-lg font-extrabold text-ink group-hover:text-forest">{p.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-text-2">{p.region}</p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-text-3">Harga dari</p>
              <p className="text-xl font-extrabold text-forest">{money(p.priceFromSen)}</p>
              {cheapest && <p className="text-xs text-text-3">{FROM_UNIT[cheapest.type]}</p>}
            </div>
            <p className="flex items-center gap-1 text-xs font-semibold text-text-2"><CalendarDays className="size-3.5" aria-hidden /> Tutup {fmtDate(p.closesAt)}</p>
          </div>
          <div className="mt-4 border-t border-line pt-3">
            {p.fillingAnimal ? (
              <>
                <p className="mb-1.5 text-xs font-semibold text-text-2">Lembu {p.fillingAnimal.tag} · {p.fillingAnimal.sharesFilled}/7 bahagian terisi</p>
                <ProgressBar value={p.fillingAnimal.sharesFilled} max={7} tone="gold" label={`Lembu ${p.fillingAnimal.tag} terisi`} />
              </>
            ) : share ? (
              <>
                <p className="mb-1.5 text-xs font-semibold text-text-2">{share.sold} / {share.quota} bahagian ditempah</p>
                <ProgressBar value={share.sold} max={share.quota} label="Kuota ditempah" />
              </>
            ) : null}
          </div>
        </div>
      </Link>
    </article>
  )
}

export function SectionTitle({ eyebrow, title, sub, center, light }: { eyebrow?: string; title: string; sub?: string; center?: boolean; light?: boolean }) {
  return (
    <div className={cx('mb-8', center && 'mx-auto max-w-2xl text-center')}>
      {eyebrow && <p className={cx('mb-2 text-xs font-bold uppercase tracking-wider', light ? 'text-gold' : 'text-plum')}>{eyebrow}</p>}
      <h2 className={cx('text-2xl font-extrabold sm:text-3xl', light ? 'text-white' : 'text-ink')}>{title}</h2>
      {sub && <p className={cx('mt-2', light ? 'text-white/85' : 'text-text-2')}>{sub}</p>}
    </div>
  )
}
