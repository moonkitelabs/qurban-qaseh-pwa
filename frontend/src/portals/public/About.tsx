import { BadgeCheck, CalendarDays, Check, FileText, Mail, MapPin, Phone, Quote } from 'lucide-react'
import type { OrganisationProfile, ProfilePerson } from '@/api/types'
import { useOrganisationProfile, usePublicSettings } from '@/app/query'
import { Seo } from '@/components/Seo'
import { IconBadge } from '@/components/ContentIcon'
import { OrgLogo, OrganiserBlock, WhatsAppButton } from '@/components/domain'
import { Photo } from '@/components/Photo'
import { ButtonLink, ErrorState, Skeleton } from '@/components/ui'
import { brand } from '@/brand'
import { fmtDate, num } from '@/lib/format'

function H2({ id, eyebrow, children }: { id?: string; eyebrow: string; children: React.ReactNode }) {
  return (
    <div id={id} className="mb-6 scroll-mt-32">
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-plum">{eyebrow}</p>
      <h2 className="text-2xl font-extrabold sm:text-3xl">{children}</h2>
    </div>
  )
}

function PersonCard({ p }: { p: ProfilePerson }) {
  const initials = p.name.replace(/^(Datuk|Dato'|Prof\.|Dr\.|Ustaz)\s+/g, '').split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('')
  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-white">
      <div className="flex gap-4 p-5">
        {p.photoUrl ? <img src={p.photoUrl} alt={p.name} className="size-20 shrink-0 rounded-2xl object-cover" /> : <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-plum-soft font-display text-2xl font-bold text-plum" aria-hidden>{initials}</span>}
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-plum">{p.role}</p>
          <h3 className="mt-1 text-lg font-extrabold leading-snug">{p.name}</h3>
          {p.knownAs && <p className="text-sm font-semibold text-forest">{p.knownAs}</p>}
        </div>
      </div>
      <div className="flex-1 px-5 pb-5">
        {p.summary && <p className="text-sm leading-relaxed text-text-2">{p.summary}</p>}
        {p.credentials.filter(Boolean).length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm">
            {p.credentials.filter(Boolean).map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{c}</li>)}
          </ul>
        )}
        {p.quote && <blockquote className="mt-4 flex gap-2 rounded-xl bg-soft p-3 text-sm italic text-text-2"><Quote className="size-4 shrink-0 text-gold" aria-hidden />{p.quote}</blockquote>}
      </div>
    </article>
  )
}

function Sections({ p }: { p: OrganisationProfile }) {
  const s = usePublicSettings()
  const o = s.data?.organiser
  const reps = p.representatives
  const repCountries = new Set(reps.map((r) => r.country)).size
  const totals = p.collaborationTotals
  const nav = [
    ['visi-misi', 'Visi & misi'], ['kenapa', 'Kenapa kami'], p.people.length && ['kepimpinan', 'Kepimpinan'], ['syariah', 'Syariah'],
    reps.length && ['wakil', 'Wakil'], (totals?.animals || p.documents.length) && ['usahasama', 'Usahasama'], p.activities.length && ['aktiviti', 'Aktiviti'], ['hubungi', 'Hubungi'],
  ].filter(Boolean) as [string, string][]
  return (
    <>
      {/* Hero */}
      <section className="border-b border-line bg-white">
        <div className="container-page grid items-center gap-8 py-12 md:grid-cols-[auto_1fr] md:py-16">
          <OrgLogo className="size-32 md:size-40" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-text-3">Organisasi di sebalik {brand.name}</p>
            <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl"><span className="text-forest">{p.name.split(' ').slice(0, -1).join(' ') || p.name}</span>{p.name.includes(' ') && <span className="text-plum"> {p.name.split(' ').slice(-1)}</span>}</h1>
            {p.slogan && <p className="mt-2 font-display text-lg italic text-gold-dark">{p.slogan}</p>}
            <p className="mt-4 max-w-3xl leading-relaxed text-text-2">{p.intro}</p>
            {p.focusAreas.length > 0 && <ul className="mt-5 flex flex-wrap gap-2">{p.focusAreas.map((f) => <li key={f.title} className="rounded-full bg-soft px-3 py-1.5 text-sm font-bold text-forest">{f.title}</li>)}</ul>}
          </div>
        </div>
      </section>

      <nav className="sticky top-16 z-30 border-b border-line bg-bg/95 backdrop-blur" aria-label="Bahagian profil">
        <div className="container-page flex gap-1 overflow-x-auto py-2">
          {nav.map(([id, l]) => <a key={id} href={`#${id}`} className="inline-flex min-h-10 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-text-2 hover:bg-soft hover:text-forest">{l}</a>)}
        </div>
      </nav>

      <div className="container-page space-y-16 py-12">
        <section aria-labelledby="visi-misi">
          <H2 id="visi-misi" eyebrow="Objektif, visi & misi">Ibadah, amanah, manfaat berterusan</H2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-card bg-forest p-6 text-white"><IconBadge name="sasaran" tone="plum" /><h3 className="mt-4 text-lg font-extrabold">Objektif</h3><p className="mt-1 leading-relaxed text-white/85">{p.objective}</p></div>
            <div className="rounded-card bg-plum-soft p-6"><IconBadge name="mata" tone="plum" /><h3 className="mt-4 text-lg font-extrabold text-plum">Visi</h3><p className="mt-1 leading-relaxed text-text-2">{p.vision}</p></div>
          </div>
          {p.mission.length > 0 && (
            <div className="mt-4 rounded-card border border-line bg-white p-6">
              <h3 className="text-lg font-extrabold text-plum">Misi</h3>
              <ol className="mt-4 grid gap-4 md:grid-cols-2">{p.mission.map((m, i) => <li key={m} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-plum text-sm font-bold text-white">{i + 1}</span><p className="text-sm leading-relaxed text-text-2">{m}</p></li>)}</ol>
            </div>
          )}
          {p.coreValues.length > 0 && <>
            <h3 className="mt-10 text-lg font-extrabold">Nilai teras</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{p.coreValues.map((v) => <li key={v.title} className="rounded-card border border-line bg-white p-4 text-center"><IconBadge name={v.icon} className="mx-auto" /><p className="mt-3 font-extrabold">{v.title}</p><p className="mt-1 text-sm text-text-2">{v.text}</p></li>)}</ul>
          </>}
        </section>

        <section aria-labelledby="kenapa">
          <H2 id="kenapa" eyebrow="Kenapa pilih kami">{p.whyUs.length} sebab utama memilih {p.shortName || p.name}</H2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{p.whyUs.map((w, i) => <li key={w.title} className="flex gap-4 rounded-card border border-line bg-white p-5"><IconBadge name={w.icon} tone={i % 2 ? 'plum' : 'forest'} /><div><p className="font-extrabold">{w.title}</p><p className="mt-1 text-sm text-text-2">{w.text}</p></div></li>)}</ul>
          {p.process.length > 0 && <>
            <h3 className="mt-10 text-lg font-extrabold">Proses pelaksanaan</h3>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{p.process.map((st, i) => <li key={st.title} className="rounded-card border border-line bg-white p-4"><span className="text-xs font-bold text-plum">Langkah {i + 1}</span><p className="mt-1 font-extrabold">{st.title}</p><p className="mt-1 text-sm text-text-2">{st.text}</p></li>)}</ol>
          </>}
        </section>

        {p.people.length > 0 && <section aria-labelledby="kepimpinan">
          <H2 id="kepimpinan" eyebrow="Siapa di sebalik kami">Kepimpinan</H2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{p.people.map((x) => <PersonCard key={x.id} p={x} />)}</div>
        </section>}

        <section aria-labelledby="syariah">
          <H2 id="syariah" eyebrow="Hukum korban di luar negara">Panduan syariah</H2>
          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <div className="rounded-card border border-line bg-white p-6">
              <p className="flex items-center gap-2 text-sm font-bold text-forest"><BadgeCheck className="size-5" aria-hidden />Keputusan fatwa Malaysia</p>
              <p className="mt-2 font-semibold">{p.shariah.rulingTitle} memutuskan bahawa:</p>
              <ul className="mt-3 space-y-2">{p.shariah.rulingPoints.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden />{x}</li>)}</ul>
              {p.shariah.note && <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-text-2">{p.shariah.note}</p>}
            </div>
            <div className="rounded-card bg-plum-soft p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-plum">Penasihat syariah</p>
              <p className="mt-2 text-lg font-extrabold">{p.shariah.advisorName}</p>
              <p className="mt-2 text-sm text-text-2">Program dilaksanakan dengan bimbingan penasihat syariah dan rujukan ulama.</p>
            </div>
          </div>
        </section>

        {reps.length > 0 && <section aria-labelledby="wakil">
          <H2 id="wakil" eyebrow="Rangkaian antarabangsa">{reps.length} wakil di {repCountries} negara</H2>
          {(['afrika', 'asia', 'lain'] as const).map((c) => {
            const list = reps.filter((r) => r.continent === c)
            if (!list.length) return null
            return (
              <div key={c} className="mb-6">
                <h3 className="mb-3 font-extrabold">{c === 'afrika' ? 'Afrika' : c === 'asia' ? 'Asia' : 'Lain-lain'}</h3>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{list.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3">
                    {r.photoUrl ? <img src={r.photoUrl} alt="" className="size-10 rounded-full object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft text-forest" aria-hidden><MapPin className="size-5" /></span>}
                    <div className="min-w-0"><p className="truncate font-bold">{r.country}{r.region && <span className="font-normal text-text-3"> · {r.region}</span>}</p>{r.name && <p className="truncate text-sm text-text-2">{r.name}</p>}</div>
                  </li>
                ))}</ul>
              </div>
            )
          })}
        </section>}

        {(!!totals?.animals || p.documents.length > 0) && <section aria-labelledby="usahasama">
          <H2 id="usahasama" eyebrow="Usahasama">Pengalaman menguruskan korban</H2>
          {!!totals?.animals && (
            <div className="mb-5 flex flex-wrap items-center gap-6 rounded-card bg-forest p-6 text-white">
              <div><p className="text-4xl font-extrabold text-gold-light">{num(totals.animals)}</p><p className="text-sm text-white/85">ekor haiwan korban diuruskan</p></div>
              <div><p className="text-4xl font-extrabold text-gold-light">{totals.partners}</p><p className="text-sm text-white/85">NGO dari Malaysia dan luar negara</p></div>
            </div>
          )}
          {p.collaborations.length > 0 && <ul className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{p.collaborations.map((c) => <li key={c.id} className="rounded-xl border border-line bg-white p-4"><p className="font-bold">{c.partner}</p><p className="text-sm text-text-2">{num(c.animals)} ekor</p></li>)}</ul>}
          {p.documents.length > 0 && <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{p.documents.map((d) => (
            <article key={d.id} className="flex flex-col rounded-card border border-line bg-white p-5">
              <FileText className="size-6 text-plum" aria-hidden />
              <h3 className="mt-3 font-extrabold">{d.title}</h3>
              <p className="text-sm font-semibold text-forest">{d.issuer}</p>
              {d.date && <p className="mt-1 flex items-center gap-1 text-xs text-text-3"><CalendarDays className="size-3.5" aria-hidden />{fmtDate(d.date)}</p>}
              <p className="mt-2 flex-1 text-sm text-text-2">{d.summary}</p>
              {d.fileUrl ? <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="mt-3 font-bold text-forest hover:underline">Lihat dokumen</a> : <p className="mt-3 text-xs text-text-3">Dokumen asal boleh disemak atas permintaan.</p>}
            </article>
          ))}</div>}
        </section>}

        {p.activities.length > 0 && <section aria-labelledby="aktiviti">
          <H2 id="aktiviti" eyebrow="Aktiviti">Di lapangan</H2>
          <div className="grid gap-5 lg:grid-cols-2">{p.activities.map((a) => (
            <article key={a.id} className="rounded-card border border-line bg-white p-5">
              <h3 className="text-lg font-extrabold">{a.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-text-2">{a.text}</p>
              {a.photos.length > 0 && <div className="mt-4 grid grid-cols-2 gap-3">{a.photos.map((ph) => <Photo key={ph.id} item={ph} className="aspect-[4/3]" />)}</div>}
            </article>
          ))}</div>
        </section>}

        <section aria-labelledby="hubungi">
          <H2 id="hubungi" eyebrow="Maklumat perhubungan">Hubungi kami</H2>
          <div className="grid gap-4 lg:grid-cols-2">
            <OrganiserBlock profileLink={false} />
            <ul className="space-y-3 rounded-xl border border-line bg-white p-4 text-sm">
              <li className="flex items-center gap-2"><Phone className="size-4 text-forest" aria-hidden />{o?.phone ?? brand.organiser.phone}</li>
              <li className="flex items-center gap-2"><Mail className="size-4 text-forest" aria-hidden />{o?.email ?? brand.organiser.email}</li>
              <li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden />{o?.address ?? brand.organiser.address}</li>
              <li><WhatsAppButton /></li>
            </ul>
          </div>
          <div className="mt-8 flex flex-wrap gap-3"><ButtonLink to="/program" variant="accent" size="lg">Lihat program</ButtonLink><ButtonLink to="/agen/daftar" variant="outline" size="lg">Jadi {brand.agentLabel.toLowerCase()}</ButtonLink></div>
        </section>
      </div>
    </>
  )
}

export default function AboutPage() {
  const q = useOrganisationProfile()
  return (
    <>
      <Seo title={q.data ? `Tentang ${q.data.name}` : 'Tentang kami'} description={q.data ? `${q.data.name}: organisasi di sebalik ${brand.name}. ${q.data.slogan}.` : undefined} path="/tentang-kami" />
      {q.isLoading ? <div className="container-page py-12"><Skeleton className="h-40" /><Skeleton className="mt-6 h-96" /></div>
        : q.error || !q.data ? <div className="container-page py-12"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>
        : <Sections p={q.data} />}
    </>
  )
}
