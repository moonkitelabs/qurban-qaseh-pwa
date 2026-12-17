import { useState } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, Banknote, Camera, Check, ClipboardCheck, FileText, Gift, HandHeart, Link as LinkIcon, ListChecks, QrCode, ShieldCheck, Users, Video, Wallet } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { ButtonLink, FilterChips, Placeholder, Skeleton, ErrorState } from '@/components/ui'
import { EligibilityNotice } from '@/components/domain'
import { ProgrammeCard, SectionTitle } from './shared'
import { FAQ } from './faq'

function HeroStatusCard() {
  return (
    <div className="relative mx-auto w-full max-w-sm rounded-card bg-white p-5 text-ink shadow-2xl" aria-label="Contoh kad status">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wider text-text-3">Status qurban</p>
        <span className="rounded-full bg-ok-bg px-2.5 py-1 text-xs font-bold text-ok">Disembelih</span>
      </div>
      <p className="mt-2 font-mono text-sm font-bold text-forest">KK27-0142</p>
      <p className="text-sm text-text-2">Qurban Kemboja 2027 · 2 bahagian</p>
      <Placeholder label="Video sembelihan K-012" icon={<Video className="size-6" />} className="mt-4 aspect-video" />
      <ol className="mt-4 space-y-2.5 text-sm">
        {[['Bayaran diterima', 'FPX · Maybank2u', true], ['Diagih ke haiwan', 'Lembu K-012 · 7/7 penuh', true], ['Disembelih', 'Video & foto tersedia', true], ['Diagihkan', 'Menunggu laporan', false]].map(([l, d, done]) => (
          <li key={l as string} className="flex items-start gap-2.5">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${done ? 'bg-ok text-white' : 'border-2 border-sand'}`} aria-hidden>{done && <Check className="size-3" strokeWidth={3} />}</span>
            <span><span className="font-bold">{l}</span><span className="block text-xs text-text-3">{d}</span></span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const STEPS = [
  { icon: BadgeCheck, title: 'Sahkan keahlian ANGKASA', text: 'Masukkan nombor keahlian dan IC, kemudian kod OTP ke e-mel anda.' },
  { icon: ListChecks, title: 'Pilih program', text: 'Kemboja, Bangladesh, Tanzania dan lain-lain. Bahagian lembu, seekor lembu atau kambing.' },
  { icon: Users, title: 'Isi nama peserta', text: 'Satu nama bagi setiap bahagian. Boleh untuk keluarga dan arwah.' },
  { icon: Wallet, title: 'Bayar penuh', text: 'FPX atau DuitNow QR di halaman bayaran rasmi atas nama penganjur.' },
  { icon: Camera, title: 'Terima bukti', text: 'Video sembelihan, foto, laporan agihan dan sijil digital untuk setiap nama.' },
]

export default function Home() {
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  const [filter, setFilter] = useState<'semua' | 'lembu' | 'kambing'>('semua')
  const list = progs.data?.filter((p) => filter === 'semua' || p.packages.some((pk) => (filter === 'kambing' ? pk.type === 'kambing' : pk.type !== 'kambing') && pk.quota - pk.sold - pk.held > 0))
  return (
    <>
      <Seo title="Korban Kasih · Program qurban luar negara khas untuk ahli ANGKASA" path="/" />
      {/* Hero */}
      <section className="bg-forest text-white">
        <div className="container-page grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-extrabold text-ink"><ShieldCheck className="size-3.5" aria-hidden /> Khas untuk ahli ANGKASA</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-[56px]">Qurban anda sampai ke yang memerlukan.</h1>
            <p className="mt-5 max-w-xl text-base text-white/85 sm:text-lg">Program qurban luar negara untuk ahli ANGKASA. Sahkan keahlian, bayar penuh dengan FPX atau DuitNow QR, dan terima video, laporan agihan serta sijil digital.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink to="/sahkan-ahli?next=/program" variant="accent" size="lg">Sahkan keahlian & sertai</ButtonLink>
              <ButtonLink to="/program" variant="light" size="lg">Lihat program</ButtonLink>
            </div>
            <ul className="mt-7 grid gap-2.5 text-sm text-white/90 sm:grid-cols-3">
              {['Disahkan dengan no. keahlian ANGKASA', 'FPX & DuitNow QR', 'Video untuk setiap haiwan'].map((t) => (
                <li key={t} className="flex items-start gap-2"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gold text-ink" aria-hidden><Check className="size-3" strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
          </div>
          <HeroStatusCard />
        </div>
      </section>

      {/* Eligibility strip */}
      <section className="border-b border-line bg-white">
        <div className="container-page grid gap-6 py-8 md:grid-cols-[auto_1fr_auto] md:items-center">
          <div className="grid size-12 place-items-center rounded-2xl bg-soft text-forest" aria-hidden><Users className="size-6" /></div>
          <div>
            <h2 className="text-lg font-extrabold">Siapa boleh menyertai?</h2>
            <p className="mt-1 text-sm text-text-2">Ahli ANGKASA yang aktif, dengan nombor keahlian dan nombor kad pengenalan. Nama peserta boleh terdiri daripada ahli keluarga atau arwah.</p>
          </div>
          <Link to="/soalan-lazim" className="text-sm font-bold text-forest underline-offset-4 hover:underline">Tidak pasti nombor keahlian anda? Hubungi koperasi anda atau ANGKASA.</Link>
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

      {/* How it works */}
      <section id="cara" className="scroll-mt-20 bg-white py-14">
        <div className="container-page">
          <SectionTitle eyebrow="Cara ia berfungsi" title="Lima langkah, dari pengesahan hingga bukti" center />
          <ol className="grid grid-cols-1 gap-4 md:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-card border border-line bg-bg p-5">
                <span className="absolute right-4 top-4 text-3xl font-extrabold text-sand" aria-hidden>{i + 1}</span>
                <span className="grid size-11 place-items-center rounded-xl bg-forest text-gold" aria-hidden><s.icon className="size-5" /></span>
                <h3 className="mt-4 font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-text-2">{s.text}</p>
              </li>
            ))}
          </ol>
          <EligibilityNotice className="mx-auto mt-8 max-w-3xl" />
        </div>
      </section>

      {/* Proof */}
      <section id="bukti" className="scroll-mt-20 py-14">
        <div className="container-page">
          <SectionTitle eyebrow="Bukti" title="Qurban kami tahun lepas" sub="Aidiladha 1447H · angka sampel untuk demo" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[['1,240', 'haiwan disembelih', HandHeart], ['4', 'negara', Gift], ['18,500', 'keluarga menerima daging', Users]].map(([n, l, I]) => {
              const Icon = I as typeof Users
              return (
                <div key={l as string} className="flex items-center gap-4 rounded-card border border-line bg-white p-5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-warn-bg text-warn" aria-hidden><Icon className="size-6" /></span>
                  <div><p className="text-3xl font-extrabold text-forest">{n as string}</p><p className="text-sm text-text-2">{l as string}</p></div>
                </div>
              )
            })}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Placeholder label="Video sembelihan KM-003, Kampong Cham" icon={<Video className="size-6" />} className="aspect-video sm:col-span-2 sm:row-span-2 sm:aspect-auto" />
            <Placeholder label="Agihan di Kampung Chrouy Changvar" icon={<Camera className="size-5" />} className="aspect-video" />
            <Placeholder label="Pek daging sedia diagih" icon={<Camera className="size-5" />} className="aspect-video" />
            <Placeholder label="Laporan agihan & sijil digital" icon={<FileText className="size-5" />} className="aspect-video" />
            <Placeholder label="Barisan penerima dari jauh" icon={<Camera className="size-5" />} className="aspect-video" />
          </div>
        </div>
      </section>

      {/* Agent */}
      <section id="agen" className="scroll-mt-20 bg-forest py-14 text-white">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionTitle light eyebrow="Untuk koperasi" title="Jadi agen Korban Kasih" sub="Program agen hanya untuk koperasi yang berdaftar di bawah ANGKASA. Individu, yayasan, NGO, persatuan dan masjid tidak layak memohon." />
            <ButtonLink to="/agen/daftar" variant="accent" size="lg">Mohon jadi agen</ButtonLink>
            <p className="mt-3 text-sm text-white/75">Setiap permohonan disemak dan diluluskan oleh Platform Admin.</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {[[LinkIcon, 'Pautan rujukan khas', 'Satu pautan untuk semua program dan satu untuk setiap program.'], [QrCode, 'Kod QR & bahan promosi', 'Poster, banner dan teks WhatsApp siap dengan kod koperasi anda.'], [Banknote, 'Komisen atas tempahan dibayar', 'Peratusan daripada setiap tempahan yang dibayar melalui pautan anda, dibayar setiap bulan.']].map(([I, t, d]) => {
              const Icon = I as typeof LinkIcon
              return (
                <li key={t as string} className="flex gap-3 rounded-card border border-white/15 bg-white/5 p-4">
                  <Icon className="size-6 shrink-0 text-gold" aria-hidden />
                  <div><p className="font-bold">{t as string}</p><p className="mt-0.5 text-sm text-white/80">{d as string}</p></div>
                </li>
              )
            })}
            <li className="flex gap-3 rounded-card border border-gold/40 bg-gold/10 p-4 text-sm text-white/90"><ClipboardCheck className="size-6 shrink-0 text-gold" aria-hidden />Agen hanya berkongsi pautan dan kod QR. Agen tidak menempah bagi pihak ahli dan tidak sekali-kali menerima wang.</li>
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
