import { Check, Copy, MessageCircle, Printer } from 'lucide-react'
import { api } from '@/api'
import { useApi, useOrganisationProfile } from '@/app/query'
import { fmtDate, joinList } from '@/lib/format'
import { brand, waShare } from '@/brand'
import { Seo } from '@/components/Seo'
import { QrCode } from '@/components/QrCode'
import { Logo } from '@/components/domain'
import { Button, Card, CardHeader, ErrorState, PageHeader, Skeleton, btnClass, useCopy } from '@/components/ui'

function printPoster() {
  const root = document.documentElement
  root.classList.add('print-poster')
  window.addEventListener('afterprint', () => root.classList.remove('print-poster'), { once: true })
  window.print()
}

export default function PromoPage() {
  const prof = useApi(['agent-profile'], api.agents.getAgentProfile)
  const links = useApi(['agent-links'], api.agents.listAgentLinks)
  const { copied, copy } = useCopy()
  const code = prof.data?.code ?? ''
  const main = links.data?.find((l) => !l.programmeTitle)
  const url = main?.url ?? ''
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  const pr = useOrganisationProfile().data
  // Only the approved (live) page content goes on the poster and in the texts, never an unreviewed draft.
  const myPage = useApi(['my-agent-page'], api.agentPages.getMyAgentPage)
  const live = myPage.data?.page
  const pub = live && live.status !== 'diturunkan' ? live.published : null
  const logoUrl = pub?.logoUrl ?? null
  const tagline = pub?.tagline.trim() ?? ''
  const countries = joinList(progs.data?.map((p) => p.country) ?? [])
  const closes = progs.data?.length ? fmtDate(progs.data.map((p) => p.closesAt).sort()[0]) : ''
  const texts = [
    { id: 'umum', title: 'Pengumuman umum', text: `Assalamualaikum.\n\n${brand.name} membuka tempahan qurban luar negara untuk Aidiladha 1448H, terbuka kepada semua.${countries ? ` Program: ${countries}.` : ''}${pr ? ` Dikendalikan oleh ${pr.name}.` : ''}\n\n✔ Tiada akaun diperlukan\n✔ Bayar penuh melalui FPX / DuitNow QR\n✔ Video sembelihan & sijil digital\n\nTempah di: ${url}\nKod rujukan: ${code}` },
    { id: 'peringatan', title: 'Peringatan tarikh tutup', text: `Peringatan: tempahan qurban ${brand.name} ditutup ${closes || 'tidak lama lagi'}. Bahagian lembu terhad.\n\nTempah sekarang: ${url}` },
    { id: 'arwah', title: 'Qurban untuk arwah', text: `Qurban boleh dibuat atas nama ahli keluarga, termasuk arwah ibu bapa. Satu nama bagi setiap bahagian lembu.\n\nTempah melalui pautan ini: ${url}\nKod rujukan: ${code}` },
    ...(tagline ? [{ id: 'halaman', title: `Halaman ${brand.agentLabel.toLowerCase()} kami`, text: `${prof.data?.orgName ?? ''}: ${tagline}\n\nKenali kami dan program qurban yang kami sokong di halaman kami:\n${url}\n\nBayaran hanya di laman rasmi ${brand.name} (FPX / DuitNow QR). Kami tidak menerima wang.` }] : []),
    ...(pr?.whyUs.length ? [{ id: 'kenapa', title: `Kenapa ${pr.shortName || pr.name}`, text: `Kenapa korban bersama ${pr.name}?\n\n${pr.whyUs.map((w) => `✔ ${w.title}: ${w.text}`).join('\n')}\n\nTempah sendiri di laman rasmi: ${url}\nKod rujukan: ${code}` }] : []),
  ]
  // Wait for the code, link and page: never offer a text or poster with a blank link.
  if (!prof.data || !links.data || !myPage.data) {
    return (
      <>
        <Seo title="Bahan promosi · Ejen" noindex />
        <PageHeader title="Bahan promosi" />
        {prof.error || links.error || myPage.error ? <ErrorState error={prof.error ?? links.error ?? myPage.error} onRetry={() => { void prof.refetch(); void links.refetch(); void myPage.refetch() }} /> : <div className="grid gap-4 xl:grid-cols-[1fr_420px]"><Skeleton className="h-96" /><Skeleton className="h-[30rem]" /></div>}
      </>
    )
  }
  return (
    <>
      <Seo title="Bahan promosi · Ejen" noindex />
      <PageHeader title="Bahan promosi" subtitle="Teks WhatsApp dan poster yang sudah mengandungi pautan dan kod anda. Jangan ubah harga atau tambah arahan bayaran." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          {texts.map((t) => (
            <Card key={t.id}><CardHeader title={t.title} />
              <pre className="whitespace-pre-wrap px-5 py-4 font-sans text-sm text-text-2">{t.text}</pre>
              <div className="flex gap-2 border-t border-line px-5 py-3">
                <button type="button" className={btnClass('outline', 'sm')} onClick={() => copy(t.text, t.id)}>{copied === t.id ? <Check className="size-4" /> : <Copy className="size-4" />} Salin teks</button>
                <a className={btnClass('accent', 'sm')} href={waShare(t.text)} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" /> WhatsApp</a>
              </div>
            </Card>
          ))}
        </div>
        <div className="xl:sticky xl:top-6 xl:self-start">
          <div id="poster" className="overflow-hidden rounded-card border border-line bg-forest text-white shadow-sm">
            <div className="p-7">
              <Logo light />
              <p className="mt-6 text-sm font-bold uppercase tracking-wider text-gold">Aidiladha 1448H · terbuka kepada semua</p>
              <h2 className="mt-2 text-3xl font-extrabold leading-tight">Qurban anda sampai ke yang memerlukan</h2>
              <p className="mt-3 text-sm text-white/80">{countries ? `${countries}. ` : ''}Video sembelihan, laporan agihan dan sijil digital.</p>
              {pr?.slogan && <p className="mt-4 font-display text-lg italic text-gold-light">{pr.slogan}</p>}
            </div>
            <div className="bg-white p-5 text-ink">
              {(logoUrl || tagline) && (
                <div className="mb-4 flex items-center gap-3 border-b border-line pb-4">
                  {logoUrl && (prof.data?.orgType === 'individu'
                    ? <img src={logoUrl} alt={`Foto ${prof.data.orgName}`} className="size-14 shrink-0 rounded-full border border-line bg-white object-cover" />
                    : <img src={logoUrl} alt={`Logo ${prof.data?.orgName ?? ''}`} className="size-14 shrink-0 rounded-xl border border-line bg-white object-contain p-1" />)}
                  <div className="min-w-0"><p className="text-xs text-text-3">Dikongsi oleh</p><p className="font-bold leading-snug">{prof.data?.orgName}</p>{tagline && <p className="mt-0.5 text-xs italic text-text-2">{tagline}</p>}</div>
                </div>
              )}
              <div className="flex items-center gap-4">
                {url && <QrCode value={url} size={110} label="Kod QR poster" />}
                <div><p className="text-xs text-text-3">Imbas atau taip kod</p><p className="font-mono text-3xl font-extrabold text-forest">{code}</p>{!(logoUrl || tagline) && <p className="mt-1 text-xs text-text-2">{prof.data?.orgName}</p>}</div>
              </div>
            </div>
            <p className="bg-gold px-5 py-2 text-center text-xs font-bold text-ink">Bayaran hanya di laman {brand.name}. Jangan bayar kepada individu.</p>
          </div>
          {!logoUrl && <p className="mt-3 text-xs text-text-3">{prof.data?.orgType === 'individu' ? 'Foto profil' : 'Logo organisasi'} anda akan dipaparkan pada poster selepas halaman {brand.agentLabel.toLowerCase()} anda diluluskan (menu Halaman saya).</p>}
          <Button variant="outline" className="mt-3 w-full" icon={<Printer className="size-4" />} onClick={printPoster}>Cetak poster A4</Button>
        </div>
      </div>
    </>
  )
}
