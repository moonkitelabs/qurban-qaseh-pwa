import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Camera, Check, ClipboardCheck, ListChecks, ShieldCheck, Users, Video, Wallet } from 'lucide-react'
import { api, type ProgrammeCard as PC } from '@/api'
import { useApi, useOrganisationProfile } from '@/app/query'
import { Seo } from '@/components/Seo'
import { IconBadge } from '@/components/ContentIcon'
import { OrgLogo } from '@/components/domain'
import { Photo } from '@/components/Photo'
import { ButtonLink, FilterChips, Placeholder, Skeleton, ErrorState } from '@/components/ui'
import { brand } from '@/brand'
import { joinList } from '@/lib/format'
import { ProgrammeCard, SectionTitle } from './shared'
import { FAQ } from './faq'

function HeroStatusCard({ p }: { p?: PC }) {
  const tag = `${p?.tagPrefix ?? 'C-'}012`
  return (
    <div className="relative mx-auto w-full max-w-sm rounded-card bg-white p-5 text-ink shadow-2xl" aria-label="Contoh kad status">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wider text-text-3">Status qurban</p>
        <span className="rounded-full bg-ok-bg px-2.5 py-1 text-xs font-bold text-ok">Disembelih</span>
      </div>
      <p className="mt-2 font-mono text-sm font-bold text-forest">KK27-0142</p>
      <p className="text-sm text-text-2">{p?.title ?? 'Qurban 2027'} · 2 bahagian</p>
      <Placeholder label={`Contoh: video sembelihan ${tag}`} icon={<Video className="size-6" />} className="mt-4 aspect-video" />
      <ol className="mt-4 space-y-2.5 text-sm">
        {[['Bayaran diterima', 'FPX · Maybank2u', true], ['Diagih ke haiwan', `Lembu ${tag} · 7/7 penuh`, true], ['Disembelih', 'Video & foto tersedia', true], ['Diagihkan', 'Menunggu laporan', false]].map(([l, d, done]) => (
          <li key={l as string} className="flex items-start gap-2.5">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${done ? 'bg-ok text-white' : 'border-2 border-sand'}`} aria-hidden>{done && <Check className="size-3" strokeWidth={3} />}</span>
            <span><span className="font-bold">{l}</span><span className="block text-xs text-text-3">{d}</span></span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const steps = (countries: string) => [
  { icon: ListChecks, title: 'Pilih program', text: `${countries ? `${countries}. ` : ''}Bahagian lembu, seekor lembu atau kambing.` },
  { icon: Users, title: 'Isi nama peserta', text: 'Satu nama bagi setiap bahagian. Boleh untuk diri sendiri, keluarga dan arwah. Tiada akaun diperlukan.' },
  { icon: Wallet, title: 'Bayar (FPX / DuitNow QR)', text: 'FPX atau DuitNow QR di halaman bayaran rasmi atas nama penganjur.' },
  { icon: Camera, title: 'Terima bukti', text: 'Video sembelihan, foto, laporan agihan dan sijil digital untuk setiap nama.' },
]

export default function Home() {
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  const [filter, setFilter] = useState<'semua' | 'lembu' | 'kambing'>('semua')
  const prof = useOrganisationProfile()
  const pr = prof.data
  const countries = joinList(progs.data?.map((p) => p.country) ?? [])
  const STEPS = steps(countries)
  const list = progs.data?.filter((p) => filter === 'semua' || p.packages.some((pk) => (filter === 'kambing' ? pk.type === 'kambing' : pk.type !== 'kambing') && pk.quota - pk.sold - pk.held > 0))
  return (
    <>
      <Seo title={`Qurban luar negara 2027${countries ? ` · ${countries}` : ''}`} description={`${brand.tagline}${pr ? ` oleh ${pr.name}` : ''}. Qurban${countries ? ` di ${countries}` : ' luar negara'} untuk Aidiladha 1448H. Tiada akaun diperlukan, bayar penuh dengan FPX atau DuitNow QR, dan terima video, laporan agihan serta sijil digital.`} path="/" />
      {/* Hero */}
      <section className="bg-forest text-white">
        <div className="container-page grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-extrabold text-ink"><ShieldCheck className="size-3.5" aria-hidden /> Qurban luar negara{countries ? ` · ${countries}` : ''} · Aidiladha 1448H</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-[56px]">Qurban anda <span className="text-gold-light">sampai ke yang memerlukan.</span></h1>
            <p className="mt-5 max-w-xl text-base text-white/85 sm:text-lg">Pilih program, bayar penuh dengan FPX atau DuitNow QR, dan terima video, laporan agihan serta sijil digital.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink to="/program" variant="accent" size="lg">Sertai program</ButtonLink>
              <ButtonLink to="/semak-status" variant="light" size="lg">Semak status qurban</ButtonLink>
            </div>
            <ul className="mt-7 grid gap-2.5 text-sm text-white/90 sm:grid-cols-3">
              {['Tiada akaun diperlukan', 'FPX & DuitNow QR', 'Video untuk setiap haiwan'].map((t) => (
                <li key={t} className="flex items-start gap-2"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gold text-ink" aria-hidden><Check className="size-3" strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
          </div>
          <HeroStatusCard p={progs.data?.[0]} />
        </div>
      </section>

      {/* Programmes */}
      <section className="container-page py-14" aria-labelledby="program-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-forest-muted">Aidiladha 1448H</p>
            <h2 id="program-title" className="text-2xl font-extrabold sm:text-3xl">Program dibuka</h2>
          </div>
          <FilterChips label="Tapis jenis haiwan" value={filter} onChange={setFilter} options={[{ id: 'semua', label: 'Semua' }, { id: 'lembu', label: 'Lembu' }, { id: 'kambing', label: 'Kambing' }]} />
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {progs.isLoading && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-96" />)}
          {progs.error && <ErrorState error={progs.error} onRetry={() => progs.refetch()} />}
          {list?.map((p) => <ProgrammeCard key={p.id} p={p} />)}
        </div>
      </section>

      {/* Why us */}
      {pr && pr.whyUs.length > 0 && (
        <section className="container-page pb-14" aria-labelledby="kenapa-title">
          <SectionTitle eyebrow={pr.slogan || 'Kenapa kami'} title={`Kenapa pilih ${pr.shortName || pr.name}`} />
          <ul id="kenapa-title" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pr.whyUs.map((w, i) => (
              <li key={w.title} className="flex gap-4 rounded-card border border-line bg-white p-5">
                <IconBadge name={w.icon} tone={i % 2 ? 'plum' : 'forest'} />
                <div><p className="font-extrabold">{w.title}</p><p className="mt-1 text-sm text-text-2">{w.text}</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* How it works */}
      <section id="cara" className="scroll-mt-20 bg-white py-14">
        <div className="container-page">
          <SectionTitle eyebrow="Cara ia berfungsi" title="Empat langkah, dari pilihan hingga bukti" center />
          <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-card border border-line bg-bg p-5">
                <span className="absolute right-4 top-4 text-3xl font-extrabold text-sand" aria-hidden>{i + 1}</span>
                <span className="grid size-11 place-items-center rounded-xl bg-forest text-gold" aria-hidden><s.icon className="size-5" /></span>
                <h3 className="mt-4 font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-text-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Proof: figures and real photos, edited in Penganjur → Profil organisasi → Bukti */}
      {pr && (
        <section id="bukti" className="scroll-mt-20 py-14">
          <div className="container-page">
            <SectionTitle eyebrow="Bukti" title={pr.proof.title} sub={pr.proof.note} />
            {pr.proof.stats.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-3">
                {pr.proof.stats.map((st, i) => (
                  <div key={st.label} className="flex items-center gap-4 rounded-card border border-line bg-white p-5">
                    <IconBadge name={(['lembu', 'komuniti', 'peta', 'dunia'] as const)[i % 4]} tone={i % 2 ? 'plum' : 'soft'} />
                    <div><p className="text-3xl font-extrabold text-forest">{st.value}</p><p className="text-sm text-text-2">{st.label}</p></div>
                  </div>
                ))}
              </div>
            )}
            {pr.proof.gallery.length > 0 && (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {pr.proof.gallery.slice(0, 5).map((g, i) => <Photo key={g.id} item={g} className={i === 0 ? 'aspect-video sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:h-full' : 'aspect-video'} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {/* The organisation behind the platform */}
      {pr && (
        <section className="bg-plum-soft py-12">
          <div className="container-page grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
            <OrgLogo className="size-24" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-plum">Di sebalik {brand.name}</p>
              <h2 className="mt-1 text-2xl font-extrabold">{pr.name}</h2>
              <p className="mt-2 line-clamp-3 max-w-3xl text-sm leading-relaxed text-text-2">{pr.intro}</p>
            </div>
            <ButtonLink to="/tentang-kami" variant="outline" icon={<ArrowRight className="size-4" />}>Profil organisasi</ButtonLink>
          </div>
        </section>
      )}

      {/* Agent */}
      <section id="agen" className="scroll-mt-20 bg-forest py-14 text-white">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionTitle light eyebrow="Untuk organisasi" title={`Jadi ${brand.agentLabel.toLowerCase()} ${brand.name}`} sub="Untuk organisasi berdaftar: yayasan, koperasi, NGO, persatuan dan qariah masjid. Bersama sebarkan kebaikan dan jana dana organisasi: kongsi pautan kepada ahli dan komuniti anda, dan terima komisen atas setiap tempahan yang dibayar." />
            <ButtonLink to="/agen/daftar" variant="accent" size="lg">Mohon jadi {brand.agentLabel.toLowerCase()}</ButtonLink>
            <p className="mt-3 text-sm text-white/75">Setiap permohonan disemak dan diluluskan oleh Platform Admin.</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {(pr?.agentBenefits ?? []).map((bn) => (
              <li key={bn.title} className="flex gap-3 rounded-card border border-white/15 bg-white/5 p-4">
                <IconBadge name={bn.icon} tone="ghost" />
                <div><p className="font-bold">{bn.title}</p><p className="mt-0.5 text-sm text-white/80">{bn.text}</p></div>
              </li>
            ))}
            <li className="flex gap-3 rounded-card border border-gold/40 bg-gold/10 p-4 text-sm text-white/90"><ClipboardCheck className="size-6 shrink-0 text-gold" aria-hidden />{brand.agentLabel} hanya berkongsi pautan dan kod QR. {brand.agentLabel} tidak menempah bagi pihak orang lain dan tidak sekali-kali menerima wang.</li>
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page py-14" aria-labelledby="faq-title">
        <SectionTitle eyebrow="Soalan lazim" title="Ada soalan?" center />
        <div className="mx-auto max-w-3xl space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-card border border-line bg-white">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-bold text-ink">
                {f.q}<span className="text-xl text-forest transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-text-2">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-6 text-center"><Link to="/soalan-lazim" className="font-bold text-forest hover:underline">Lihat semua soalan lazim</Link></div>
      </section>
    </>
  )
}
