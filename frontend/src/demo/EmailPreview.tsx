import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { antiScamText, brand } from '@/brand'
import { Seo } from '@/components/Seo'
import { cx } from '@/components/ui'

const TYPES = [['otp', 'OTP pengesahan'], ['resit', 'Resit & pautan status'], ['diagih', 'Diagih ke haiwan'], ['pindah', 'Agihan dikemas kini'], ['disembelih', 'Disembelih'], ['laporan', 'Laporan agihan & sijil']] as const
type T = typeof TYPES[number][0]
const TO = 'siti.aminah@gmail.com'
const STATUS = `https://${brand.domain}/s/KK27-0142-h7q2mx`

const Btn = ({ children }: { children: React.ReactNode }) => <p className="my-6 text-center"><span className="inline-block rounded-xl bg-gold px-6 py-3 font-bold text-ink">{children}</span></p>
const Rows = ({ rows }: { rows: [string, string][] }) => <table className="my-4 w-full text-sm"><tbody>{rows.map(([k, v]) => <tr key={k} className="border-b border-[#E6E0D2]"><td className="py-2 pr-3 text-[#5B6B60]">{k}</td><td className="py-2 text-right font-semibold">{v}</td></tr>)}</tbody></table>

const CONTENT: Record<T, { subject: string; preheader: string; body: React.ReactNode }> = {
  otp: { subject: `Kod pengesahan ${brand.name}: 123456`, preheader: 'Sah selama 10 minit', body: <>
    <p>Assalamualaikum Siti Aminah,</p>
    <p>Gunakan kod ini untuk membuka <strong>Tempahan saya</strong> atau menyemak status qurban anda di {brand.name}:</p>
    <p className="my-6 text-center font-mono text-4xl font-extrabold tracking-[0.3em] text-[#085233]">123456</p>
    <p>Kod sah selama <strong>10 minit</strong>. Jangan kongsi kod ini dengan sesiapa, termasuk ejen atau kakitangan kami.</p>
    <p className="text-sm text-[#5B6B60]">Jika anda tidak meminta kod ini, abaikan e-mel ini.</p>
  </> },
  resit: { subject: 'Resit KK27-0142 · Qurban Chad 2027', preheader: 'Bayaran RM 760.00 diterima', body: <>
    <p>Assalamualaikum Siti Aminah,</p>
    <p>Terima kasih. Bayaran anda telah diterima. Simpan e-mel ini sebagai resit.</p>
    <Rows rows={[['No. rujukan', 'KK27-0142'], ['Program', 'Qurban Chad 2027'], ['Pakej', '1/7 bahagian lembu × 2'], ['Nama peserta', 'Siti Aminah binti Omar; Omar bin Ahmad (arwah)'], ['Kaedah', 'FPX · Maybank2u'], ['Jumlah dibayar', 'RM 760.00'], ['Dibayar kepada', brand.organiser.name]]} />
    <p>Ikuti perjalanan qurban anda (video, laporan dan sijil) di halaman status peribadi:</p>
    <Btn>Buka halaman status</Btn>
    <p className="break-all text-xs text-[#5B6B60]">{STATUS}</p>
  </> },
  diagih: { subject: 'KK27-0142: diagihkan ke Lembu C-012', preheader: 'Bahagian anda telah ditetapkan', body: <>
    <p>Assalamualaikum Siti Aminah,</p>
    <p>Bahagian qurban anda telah ditetapkan kepada haiwan berikut:</p>
    <Rows rows={[['Haiwan', 'Lembu C-012'], ['Bahagian', '2 dan 3 daripada 7'], ['Lokasi', "N'Djamena, Chad"], ['Jangkaan sembelihan', '16–19 Mei 2027']]} />
    <p>Kami akan menghantar e-mel sebaik sahaja video sembelihan tersedia.</p>
    <Btn>Lihat status</Btn>
  </> },
  pindah: { subject: 'KK27-0142: agihan bahagian dikemas kini', preheader: 'Tag haiwan anda telah ditukar', body: <>
    <p>Assalamualaikum Siti Aminah,</p>
    <p>Penganjur telah mengemas kini agihan bahagian qurban anda, contohnya supaya nama dalam satu tempahan berada pada lembu yang sama. Qurban anda tidak berubah: program, harga dan tarikh sembelihan kekal.</p>
    <Rows rows={[['Omar bin Ahmad (arwah)', 'C-013 bhg 7 → C-012 bhg 3'], ['Program', 'Qurban Chad 2027'], ['Jangkaan sembelihan', '16–19 Mei 2027']]} />
    <p>Sijil digital dan halaman status anda telah dikemas kini dengan tag baharu.</p>
    <Btn>Lihat status</Btn>
    <p className="text-sm text-[#5B6B60]">Tiada tindakan diperlukan. Tiada bayaran tambahan dikenakan.</p>
  </> },
  disembelih: { subject: 'Alhamdulillah, Lembu C-012 telah disembelih', preheader: 'Video sembelihan kini tersedia', body: <>
    <p>Assalamualaikum Siti Aminah,</p>
    <p>Alhamdulillah, qurban anda telah disembelih pada <strong>16 Mei 2027</strong> di N'Djamena, Chad. Nama peserta dibacakan semasa lafaz.</p>
    <div className="my-5 grid aspect-video place-items-center rounded-xl bg-[#F1ECDF] text-sm text-[#4A5A50]">▶ Video sembelihan C-012</div>
    <Btn>Tonton video</Btn>
    <p className="text-sm">Laporan agihan dan sijil digital akan menyusul selepas daging diagihkan.</p>
  </> },
  laporan: { subject: 'Laporan agihan & sijil qurban anda', preheader: '420 keluarga menerima daging', body: <>
    <p>Assalamualaikum Siti Aminah,</p>
    <p>Daging qurban anda telah diagihkan. Terima kasih kerana bersama kami.</p>
    <Rows rows={[['Lokasi', "Kampung Gaoui, N'Djamena"], ['Keluarga menerima', '420'], ['Pek daging', '860']]} />
    <p>Sijil qurban digital tersedia untuk setiap nama peserta:</p>
    <ul className="my-3 list-disc pl-5 text-sm"><li>Siti Aminah binti Omar</li><li>Omar bin Ahmad (arwah)</li></ul>
    <Btn>Muat turun sijil</Btn>
    <p className="text-sm">Kongsikan video dan sijil bersama keluarga melalui butang WhatsApp di halaman status.</p>
  </> },
}

export default function EmailPreview() {
  const { type = 'otp' } = useParams()
  const k = (TYPES.some(([t]) => t === type) ? type : 'otp') as T
  const c = CONTENT[k]
  return (
    <div className="min-h-screen bg-[#EEE8DA] py-6">
      <Seo title={`Pratonton e-mel: ${c.subject}`} noindex />
      <div className="mx-auto max-w-2xl px-4">
        <Link to="/demo" className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-forest"><ArrowLeft className="size-4" />Panduan demo</Link>
        <nav className="mt-2 flex flex-wrap gap-2" aria-label="Jenis e-mel">{TYPES.map(([t, l]) => <Link key={t} to={`/demo/emel/${t}`} aria-current={t === k ? 'page' : undefined} className={cx('rounded-full border px-3 py-1.5 text-sm font-bold', t === k ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest')}>{l}</Link>)}</nav>
        <div className="mt-4 overflow-hidden rounded-card border border-line bg-white shadow-sm">
          <dl className="grid grid-cols-[70px_1fr] gap-y-1 border-b border-line bg-bg px-5 py-3 text-sm">
            <dt className="text-text-3">Daripada</dt><dd>{brand.name} &lt;no-reply@{brand.domain}&gt;</dd>
            <dt className="text-text-3">Kepada</dt><dd>{TO}</dd>
            <dt className="text-text-3">Subjek</dt><dd className="font-bold">{c.subject}</dd>
          </dl>
          <div className="bg-[#FBF8F1] p-4 sm:p-8">
            <div className="mx-auto max-w-[560px] overflow-hidden rounded-xl bg-white text-[15px] leading-relaxed text-[#1C2B22] shadow-sm">
              <div className="flex items-center gap-2 bg-[#085233] px-6 py-4 text-white"><span className="grid size-8 place-items-center rounded-lg bg-[#C9962E] font-extrabold text-[#1C2B22]">♥</span><span className="font-extrabold">{brand.name}</span><span className="ml-auto text-xs text-white/70">{c.preheader}</span></div>
              <div className="space-y-3 px-6 py-6">{c.body}</div>
              <div className="border-t border-[#E6E0D2] bg-[#FBF8F1] px-6 py-4 text-xs text-[#5B6B60]">
                <p className="font-bold text-[#4A5A50]">{antiScamText()}</p>
                <p className="mt-2">{brand.organiser.name} · {brand.organiser.registrationNo} · Lesen kutipan {brand.organiser.licenceNo}<br />{brand.organiser.address} · {brand.organiser.email}</p>
                <p className="mt-2">Anda menerima e-mel ini kerana membuat tempahan di {brand.domain}. Notis privasi: {brand.domain}/polisi/privasi</p>
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-text-3">Pratonton demo. E-mel sebenar dihantar oleh API (Laravel) melalui penyedia e-mel transaksional.</p>
      </div>
    </div>
  )
}
