import { Check, Copy, MessageCircle, Printer } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { waShare } from '@/brand'
import { Seo } from '@/components/Seo'
import { QrCode } from '@/components/QrCode'
import { Logo } from '@/components/domain'
import { Button, Card, CardHeader, PageHeader, btnClass, useCopy } from '@/components/ui'

export default function PromoPage() {
  const prof = useApi(['agent-profile'], api.agents.getAgentProfile)
  const links = useApi(['agent-links'], api.agents.listAgentLinks)
  const { copied, copy } = useCopy()
  const code = prof.data?.code ?? ''
  const main = links.data?.find((l) => !l.programmeTitle)
  const url = main?.url ?? ''
  const texts = [
    { id: 'umum', title: 'Pengumuman umum', text: `Assalamualaikum ahli ${prof.data?.orgName ?? ''}.\n\nKorban Kasih membuka tempahan qurban luar negara untuk Aidiladha 1448H, khas untuk ahli ANGKASA. Pilihan: Kemboja, Bangladesh dan Tanzania.\n\n✔ Sahkan dengan no. keahlian ANGKASA\n✔ Bayar penuh melalui FPX / DuitNow QR\n✔ Video sembelihan & sijil digital\n\nTempah di: ${url}\nKod koperasi: ${code}` },
    { id: 'peringatan', title: 'Peringatan tarikh tutup', text: `Peringatan: tempahan qurban Korban Kasih ditutup 30 April 2027. Bahagian lembu terhad.\n\nTempah sekarang: ${url}` },
    { id: 'arwah', title: 'Qurban untuk arwah', text: `Qurban boleh dibuat atas nama ahli keluarga, termasuk arwah ibu bapa. Satu nama bagi setiap bahagian lembu.\n\nTempah melalui pautan koperasi kita: ${url}` },
  ]
  return (
    <>
      <Seo title="Bahan promosi · Agen" noindex />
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
              <p className="mt-6 text-sm font-bold uppercase tracking-wider text-gold">Aidiladha 1448H · khas ahli ANGKASA</p>
              <h2 className="mt-2 text-3xl font-extrabold leading-tight">Qurban luar negara bersama koperasi anda</h2>
              <p className="mt-3 text-sm text-white/80">Kemboja · Bangladesh · Tanzania. Video sembelihan, laporan agihan dan sijil digital.</p>
            </div>
            <div className="flex items-center gap-4 bg-white p-5 text-ink">
              {url && <QrCode value={url} size={110} label="Kod QR poster" />}
              <div><p className="text-xs text-text-3">Imbas atau taip kod</p><p className="font-mono text-3xl font-extrabold text-forest">{code}</p><p className="mt-1 text-xs text-text-2">{prof.data?.orgName}</p></div>
            </div>
            <p className="bg-gold px-5 py-2 text-center text-xs font-bold text-ink">Bayaran hanya di laman Korban Kasih. Jangan bayar kepada individu.</p>
          </div>
          <Button variant="outline" className="mt-3 w-full" icon={<Printer className="size-4" />} onClick={() => window.print()}>Cetak poster A4</Button>
        </div>
      </div>
    </>
  )
}
