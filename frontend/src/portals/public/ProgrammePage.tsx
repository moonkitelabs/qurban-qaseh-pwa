import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BadgeCheck, CalendarDays, Check, ChevronRight, Clock, Handshake, Image as ImageIcon, MapPin, Package, ScrollText, Truck, Video } from 'lucide-react'
import { api, type PackageType } from '@/api'
import { useApi } from '@/app/query'
import { useReferral } from '@/app/hooks'
import { Seo } from '@/components/Seo'
import { AntiScamNotice, OrganiserBlock } from '@/components/domain'
import { IconBadge } from '@/components/ContentIcon'
import { Photo } from '@/components/Photo'
import { Button, ErrorState, Placeholder, ProgressBar, RadioCard, Skeleton } from '@/components/ui'
import { fmtDate, fmtRange, money, packageLabel } from '@/lib/format'
import { pickPackage } from '@/lib/packages'
import NotFound from './NotFound'

/** "20 lembu · 50 kambing", leaving out an animal the programme does not offer. */
function quotaText(p: { cattleQuota: number; goatQuota: number; packages: { type: PackageType }[] }) {
  const cattle = p.packages.some((x) => x.type !== 'kambing'), goat = p.packages.some((x) => x.type === 'kambing')
  return [cattle && `${p.cattleQuota} lembu`, goat && `${p.goatQuota} kambing`].filter(Boolean).join(' · ') || '-'
}

const INCLUDED: Record<PackageType, string[]> = {
  bahagian_lembu: ['1 nama peserta bagi setiap bahagian', 'Video sembelihan lembu anda', 'Laporan agihan & sijil digital'],
  seekor_lembu: ['7 nama peserta, seekor lembu penuh', 'Tag haiwan khas untuk anda', 'Video, laporan agihan & 7 sijil'],
  kambing: ['1 nama peserta bagi setiap ekor', 'Video sembelihan kambing anda', 'Laporan agihan & sijil digital'],
}

export default function ProgrammePage() {
  const { slug = '' } = useParams()
  const q = useApi(['programme', slug], () => api.programmes.getProgramme(slug))
  const { referral } = useReferral()
  const nav = useNavigate()
  const [want, setPkg] = useState<PackageType>('bahagian_lembu')

  if (q.isLoading) return <div className="container-page py-10"><Skeleton className="h-8 w-72" /><Skeleton className="mt-6 h-96" /></div>
  if (q.error && (q.error as { code?: string }).code === 'NOT_FOUND') return <NotFound />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const p = q.data
  // Only the packages the programme offers (e.g. no Kambing this season); fall back to its first one.
  const pkg = pickPackage(p, want) ?? 'bahagian_lembu'
  const selected = p.packages.find((x) => x.type === pkg)
  const closed = p.isClosed || !selected
  const full = p.isFull && !!selected
  const bookHref = `/tempah/${p.slug}?pakej=${pkg}`

  return (
    <div className="container-page py-8 max-lg:pb-28">
      <Seo title={p.seoTitle} description={p.seoDescription} path={`/p/${p.slug}`} />
      <nav aria-label="Serbuk roti" className="mb-4 flex items-center gap-1 text-sm text-text-3">
        <Link to="/" className="hover:text-forest hover:underline">Utama</Link><ChevronRight className="size-4" aria-hidden />
        <Link to="/program" className="hover:text-forest hover:underline">Program</Link><ChevronRight className="size-4" aria-hidden />
        <span className="text-ink" aria-current="page">{p.title}</span>
      </nav>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text-2"><MapPin className="size-4 text-forest" aria-hidden />{p.country} · Aidiladha {p.season}</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{p.title}</h1>
          <p className="mt-1 text-text-2">{p.region}</p>
          {p.partnerNote && <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-plum-soft px-3 py-1.5 text-sm font-bold text-plum"><Handshake className="size-4" aria-hidden />{p.partnerNote}</p>}
          {p.coverUrl ? <img src={p.coverUrl} alt={p.coverLabel} className="mt-6 aspect-[16/8] w-full rounded-xl object-cover" /> : <Placeholder label={p.coverLabel} icon={<ImageIcon className="size-8" />} className="mt-6 aspect-[16/8]" />}
          <p className="mt-6 leading-relaxed text-text-2">{p.description}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[[CalendarDays, 'Tarikh sembelihan', fmtRange(p.slaughterStart, p.slaughterEnd)], [Clock, 'Tempahan ditutup', fmtDate(p.closesAt)], [Package, 'Kuota', quotaText(p)]].map(([I, l, v]) => {
              const Icon = I as typeof Clock
              return (
                <div key={l as string} className="rounded-card border border-line bg-white p-4">
                  <Icon className="size-5 text-forest" aria-hidden />
                  <p className="mt-2 text-xs font-bold uppercase tracking-wide text-text-3">{l as string}</p>
                  <p className="font-extrabold text-ink">{v as string}</p>
                </div>
              )
            })}
          </div>

          <h2 className="mt-10 text-xl font-extrabold">Perjalanan qurban anda</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2">
            {[[BadgeCheck, 'Bayaran diterima', 'Resit dan pautan status peribadi dihantar ke e-mel anda.'], [ScrollText, 'Diagih ke haiwan', `Bahagian anda diagihkan ke lembu bertag, contohnya ${p.tagPrefix}012, sehingga 7 bahagian penuh.`], [Video, 'Disembelih', 'Pelaksana merakam video dengan nama peserta dibacakan semasa lafaz.'], [Truck, 'Diagihkan', 'Laporan agihan bersama foto dan sijil digital untuk setiap nama.']].map(([I, t, d], i) => {
              const Icon = I as typeof Video
              return (
                <li key={t as string} className="flex gap-3 rounded-card border border-line bg-white p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft text-forest" aria-hidden><Icon className="size-5" /></span>
                  <div><p className="font-bold"><span className="text-text-3">{i + 1}. </span>{t as string}</p><p className="mt-0.5 text-sm text-text-2">{d as string}</p></div>
                </li>
              )
            })}
          </ol>

          {p.highlights.length > 0 && <>
            <h2 className="mt-10 text-xl font-extrabold">Mengapa <span className="text-plum">{p.country}</span>?</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {p.highlights.map((h, i) => (
                <li key={h.title} className="flex gap-3 rounded-card border border-line bg-white p-4">
                  <IconBadge name={h.icon} tone={i % 2 ? 'plum' : 'forest'} />
                  <div><p className="font-bold">{h.title}</p><p className="mt-0.5 text-sm text-text-2">{h.text}</p></div>
                </li>
              ))}
            </ul>
          </>}

          {p.gallery.length > 0 && <div className="mt-8 grid gap-3 sm:grid-cols-2">{p.gallery.map((g) => <Photo key={g.id} item={g} className="aspect-video" />)}</div>}

          <OrganiserBlock className="mt-8" />
          <AntiScamNotice className="mt-4" />
        </div>

        {/* Sticky booking card */}
        <aside id="tempah" className="scroll-mt-20 lg:sticky lg:top-24 lg:self-start" aria-label="Tempahan">
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2.5 py-1 text-xs font-bold text-forest"><BadgeCheck className="size-3.5" aria-hidden /> Terbuka kepada semua · tiada akaun diperlukan</span>
            {closed || full ? (
              <div className="mt-4 rounded-xl bg-bad-bg p-4 text-bad">
                <p className="font-extrabold">{full ? 'Kuota penuh' : 'Tempahan ditutup'}</p>
                <p className="mt-1 text-sm">{full ? 'Semua kuota untuk program ini telah ditempah.' : 'Program ini tidak lagi menerima tempahan.'} Lihat program lain yang masih dibuka.</p>
                <Button variant="outline" className="mt-3" onClick={() => nav('/program')}>Lihat program lain</Button>
              </div>
            ) : (
              <>
                <fieldset className="mt-4 space-y-2.5">
                  <legend className="mb-2 text-sm font-bold">Pilih pakej</legend>
                  {p.packages.map((pk) => {
                    const left = pk.quota - pk.sold - pk.held
                    return (
                      <RadioCard key={pk.type} name="pakej" checked={pkg === pk.type} onSelect={() => setPkg(pk.type)} disabled={left <= 0}
                        title={packageLabel[pk.type]} description={left <= 0 ? 'Kuota penuh' : `${left} lagi tersedia`}
                        right={<span className="font-extrabold text-forest">{money(pk.priceSen)}</span>} />
                    )
                  })}
                </fieldset>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs font-semibold text-text-2"><span>{selected!.sold} ditempah</span><span>Kuota {selected!.quota}</span></div>
                  <ProgressBar value={selected!.sold + selected!.held} max={selected!.quota} label="Kuota pakej" />
                </div>
                <ul className="mt-4 space-y-1.5 text-sm text-text-2">
                  {INCLUDED[pkg].map((i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />{i}</li>)}
                </ul>
                <Button variant="accent" size="lg" className="mt-5 w-full" onClick={() => nav(bookHref)}>Tempah sekarang</Button>
                <p className="mt-2 text-center text-xs text-text-3">Bayaran penuh melalui FPX atau DuitNow QR. Tiada ansuran.</p>
                {referral && <p className="mt-3 rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn">Kod rujukan <strong>{referral.code}</strong> akan direkodkan pada tempahan anda.</p>}
              </>
            )}
          </div>
          <AntiScamNotice compact className="mt-3 lg:hidden" />
        </aside>
      </div>
      {!closed && !full && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(26,24,64,0.08)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div className="min-w-0"><p className="text-xs text-text-3">{packageLabel[pkg]}</p><p className="text-lg font-extrabold text-forest">{money(selected!.priceSen)}</p></div>
            <Button variant="accent" onClick={() => document.getElementById('tempah')?.scrollIntoView({ behavior: 'smooth' })}>Tempah</Button>
          </div>
        </div>
      )}
    </div>
  )
}
