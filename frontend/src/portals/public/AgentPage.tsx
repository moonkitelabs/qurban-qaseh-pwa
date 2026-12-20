import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowRight, Ban, Globe, Info, Mail, MessageCircle, Quote, ShieldCheck, Wallet, HandCoins } from 'lucide-react'
import { api } from '@/api'
import type { AgentPageContent, AgentPublicPage, AgentSocialKind } from '@/api/types'
import { useApi, usePublicSettings } from '@/app/query'
import { captureReferral } from '@/app/ReferralCapture'
import { brand, waLink } from '@/brand'
import { Seo } from '@/components/Seo'
import { Photo } from '@/components/Photo'
import { AntiScamNotice, OrgLogo, VerifiedAgentChip } from '@/components/domain'
import { Alert, ButtonLink, ErrorState, Skeleton, btnClass, cx } from '@/components/ui'
import { joinList, orgTypeLabel } from '@/lib/format'
import { offeredTypes } from '@/lib/packages'
import { ProgrammeCard, SectionTitle, howItWorks } from './shared'

/** Malaysian number as typed by the ejen → wa.me format (60…). */
const waNumber = (raw: string) => { const d = raw.replace(/\D/g, ''); return d.startsWith('0') ? `6${d}` : d }
const SOCIAL_LABEL: Record<AgentSocialKind, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', website: 'Laman web' }

const initials = (name: string) => name.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('').slice(0, 3) || 'E'

/** An organisation's logo, or an individual ejen's own photo (round, filling the frame). */
function AgentLogo({ name, url, className, photo }: { name: string; url: string | null; className?: string; photo?: boolean }) {
  if (url && photo) return <img src={url} alt={`Foto ${name}`} className={cx('shrink-0 rounded-full border-4 border-white bg-white object-cover shadow-md', className)} />
  if (url) return <img src={url} alt={`Logo ${name}`} className={cx('shrink-0 rounded-2xl border-4 border-white bg-white object-contain shadow-md', className)} />
  return <span className={cx('grid shrink-0 place-items-center rounded-2xl border-4 border-white bg-plum font-display text-2xl font-bold text-white shadow-md', className)} aria-hidden>{initials(name)}</span>
}

/**
 * /e/:code and /e/:code/:slug: the ejen's own landing page. Fixed template; the ejen supplies the logo,
 * cover, text, programme choice, photos and opt-in contact. Opening it makes this ejen the active referral.
 */
export default function AgentPage() {
  const { code = '', slug = null } = useParams()
  const q = useApi(['agent-page', code.toUpperCase(), slug], () => api.agentPages.getPublicAgentPage(code, slug), { staleTime: 60_000 })

  // Record the click and attribute once per link opened (not on every refetch).
  const done = useRef('')
  useEffect(() => {
    const key = `${code}|${slug ?? ''}`
    if (!code || done.current === key) return
    done.current = key
    captureReferral(code, slug, false).catch(() => undefined)
  }, [code, slug])

  if (q.isLoading) return <div className="container-page space-y-4 py-10"><Skeleton className="h-56 w-full" /><Skeleton className="h-8 w-1/2" /><Skeleton className="h-40 w-full" /></div>
  if (q.error) return <div className="container-page py-10"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>
  const p = q.data!
  if (!p.active) return <Inactive code={p.code} />
  return <ActivePage p={p} />
}

function Inactive({ code }: { code: string }) {
  return (
    <div className="container-page max-w-2xl py-14">
      <Seo title={`Pautan ${brand.agentLabel.toLowerCase()} tidak aktif`} noindex />
      <Alert tone="warn" title={`Halaman ${brand.agentLabel.toLowerCase()} ${code} tidak aktif`}>
        Pautan ini tidak lagi aktif atau kod tidak wujud. Anda masih boleh menempah terus di laman rasmi; tempahan direkodkan sebagai carian terus dan harga tidak berubah.
      </Alert>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink to="/program" variant="accent">Lihat program qurban</ButtonLink>
        <ButtonLink to="/" variant="outline">Laman utama</ButtonLink>
      </div>
    </div>
  )
}

/** The page body. `preview` (editor and review screens) skips the page title and meta tags. */
export function ActivePage({ p, preview }: { p: Extract<AgentPublicPage, { active: true }>; preview?: boolean }) {
  const c = p.content
  const settings = usePublicSettings().data
  const organiser = settings?.organiser.name ?? brand.organiser.name
  const countries = joinList([...new Set(p.programmes.map((x) => x.programme.country))])
  const featured = p.programmes.find((x) => x.programme.slug === p.featuredSlug)
  const rest = p.programmes.filter((x) => x !== featured)
  const typeLine = `${orgTypeLabel[p.orgType] ?? 'Organisasi'} · ${p.state}`
  return (
    <>
      {!preview && <Seo title={`${p.orgName} · ${brand.agentLabel} ${brand.name}`} description={c.tagline} path={`/e/${p.code}${p.featuredSlug ? `/${p.featuredSlug}` : ''}`} />}

      {/* Hero: cover, logo, name, verified chip, tagline */}
      <section className="bg-forest text-white">
        <div className="relative h-40 overflow-hidden sm:h-56 md:h-64">
          {c.coverUrl
            ? <img src={c.coverUrl} alt="" className="size-full object-cover" />
            : <div className="size-full bg-[radial-gradient(circle_at_20%_20%,var(--color-forest-hover),var(--color-forest-dark)_70%)]" aria-hidden />}
          <div className="absolute inset-0 bg-gradient-to-t from-forest-dark/80 to-transparent" aria-hidden />
        </div>
        <div className="container-page relative -mt-14 pb-10 sm:-mt-16">
          <AgentLogo name={p.orgName} url={c.logoUrl} photo={p.orgType === 'individu'} className="size-24 sm:size-28" />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <VerifiedAgentChip />
            <span className="text-sm text-white/80">{typeLine}</span>
          </div>
          <h1 className="mt-2 max-w-3xl font-display text-3xl font-bold leading-tight sm:text-4xl">{p.orgName}</h1>
          {c.tagline && <p className="mt-3 max-w-2xl text-lg text-white/85">{c.tagline}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#program" className={btnClass('accent')}>Lihat program{countries ? ` · ${countries}` : ''} <ArrowRight className="size-4" aria-hidden /></a>
            {c.contact.showWhatsapp && c.contact.whatsapp && (
              <a href={waLink(`Assalamualaikum ${p.orgName}, saya ada soalan tentang program qurban.`, waNumber(c.contact.whatsapp))} target="_blank" rel="noopener noreferrer" className={btnClass('light')}>
                <MessageCircle className="size-4" aria-hidden /> Tanya kami
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Programme from the shared link, first */}
      {p.featuredClosed && (
        <div className="container-page pt-8"><Alert tone="warn">Program dalam pautan ini telah ditutup atau penuh. Program lain yang masih dibuka ada di bawah.</Alert></div>
      )}

      {/* Message */}
      <section className="container-page py-12">
          <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <SectionTitle eyebrow="Mesej daripada kami" title={`Kenapa ${p.orgName} berkongsi program ini`} />
              <figure className="relative rounded-card border border-line bg-white p-6">
                <Quote className="absolute right-5 top-5 size-8 text-sand" aria-hidden />
                <blockquote className="whitespace-pre-line text-text-2">{c.message}</blockquote>
                {c.signatory && <figcaption className="mt-4 text-sm"><strong className="text-ink">{c.signatory.name}</strong><span className="text-text-3"> · {c.signatory.position}</span></figcaption>}
              </figure>
            </div>
            <TrustCard organiser={organiser} orgName={p.orgName} />
          </div>
      </section>

      {/* Programmes */}
      <section id="program" className="scroll-mt-20 border-y border-line bg-white py-12">
        <div className="container-page">
          <SectionTitle eyebrow="Program yang dikongsi" title={featured ? featured.programme.title : 'Pilih program qurban'} sub="Harga, kuota dan tarikh tutup adalah maklumat rasmi penganjur. Tempah sendiri; bayaran terus kepada penganjur." />
          {p.programmes.length === 0 ? (
            <Alert tone="info">Tiada program dibuka buat masa ini. Sila semak semula kemudian.</Alert>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[...(featured ? [featured] : []), ...rest].map((x) => (
                <li key={x.programme.id} className={cx('flex flex-col gap-3', x === featured && 'sm:col-span-2 lg:col-span-1')}>
                  {x.note && <p className="rounded-xl bg-plum-soft px-3 py-2 text-sm text-plum-dark"><strong>Nota {brand.agentLabel.toLowerCase()}:</strong> {x.note}</p>}
                  <ProgrammeCard p={x.programme} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Community photos */}
      {c.gallery.length > 0 && (
        <section className="container-page py-12">
          <SectionTitle eyebrow="Komuniti kami" title={`Bersama ${p.orgName}`} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {c.gallery.map((g) => <Photo key={g.id} item={g} className="aspect-[4/3]" />)}
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="bg-soft py-12">
        <div className="container-page">
          <SectionTitle eyebrow="Cara menempah" title="Empat langkah mudah" center />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks(countries, offeredTypes(p.programmes.map((x) => x.programme))).map((s, i) => (
              <li key={s.title} className="rounded-card border border-line bg-white p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-forest text-gold" aria-hidden><s.icon className="size-5" /></span>
                <h3 className="mt-3 font-extrabold">{i + 1}. {s.title}</h3>
                <p className="mt-1 text-sm text-text-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Contact (opt-in) and socials */}
      <ContactSection c={c} orgName={p.orgName} />
    </>
  )
}

function TrustCard({ organiser, orgName }: { organiser: string; orgName: string }) {
  const items = [
    { icon: Wallet, text: 'Bayaran hanya di laman ini melalui FPX atau DuitNow QR, atas nama penganjur.' },
    { icon: Ban, text: `${brand.agentLabel} tidak menerima wang dan tidak menempah bagi pihak anda.` },
    { icon: HandCoins, text: `Harga sama sama ada melalui ${brand.agentLabel.toLowerCase()} atau terus.` },
  ]
  return (
    <aside className="self-start rounded-card bg-forest p-6 text-white">
      <div className="flex items-center gap-3">
        <OrgLogo className="size-12" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-gold">Dilaksanakan oleh</p>
          <p className="font-display text-lg font-bold">{organiser}</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-white/80">{orgName} ialah {brand.agentLabel.toLowerCase()} berdaftar yang disahkan oleh {brand.name}. Program, kuota, penyembelihan dan agihan diurus oleh penganjur.</p>
      <ul className="mt-4 space-y-2.5">
        {items.map((it) => (
          <li key={it.text} className="flex gap-2.5 text-sm"><it.icon className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{it.text}</li>
        ))}
      </ul>
      <Link to="/tentang-kami" className="mt-5 inline-flex min-h-10 items-center gap-1 text-sm font-bold text-gold hover:underline"><ShieldCheck className="size-4" aria-hidden /> Profil {organiser}</Link>
    </aside>
  )
}

function ContactSection({ c, orgName }: { c: AgentPageContent; orgName: string }) {
  const wa = c.contact.showWhatsapp && c.contact.whatsapp
  const mail = c.contact.showEmail && c.contact.email
  // The payment warning shows on every ejen page, also when the ejen publishes no contact.
  if (!wa && !mail && !c.socials.length) return <section className="container-page pb-12"><AntiScamNotice className="mx-auto max-w-2xl" /></section>
  return (
    <section className="container-page py-12">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <SectionTitle eyebrow="Ada soalan?" title={`Hubungi ${orgName}`} sub="Untuk pertanyaan sahaja. Tempahan dan bayaran dibuat sendiri di laman ini." />
          <div className="flex flex-wrap gap-3">
            {wa && <a href={waLink(`Assalamualaikum ${orgName}, saya ada soalan tentang program qurban.`, waNumber(c.contact.whatsapp))} target="_blank" rel="noopener noreferrer" className={btnClass('accent')}><MessageCircle className="size-4" aria-hidden /> WhatsApp</a>}
            {mail && <a href={`mailto:${c.contact.email}`} className={btnClass('outline')}><Mail className="size-4" aria-hidden /> {c.contact.email}</a>}
            {c.socials.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className={btnClass('outline')}><Globe className="size-4" aria-hidden /> {SOCIAL_LABEL[s.kind]}</a>
            ))}
          </div>
        </div>
        <AntiScamNotice className="h-fit self-start" />
      </div>
      <p className="mt-6 flex items-center gap-1.5 text-xs text-text-3"><Info className="size-3.5 shrink-0" aria-hidden /> Maklumat di halaman ini disediakan oleh {orgName} dan disemak oleh {brand.name}.</p>
    </section>
  )
}
