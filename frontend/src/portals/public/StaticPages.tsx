import { Link, useParams } from 'react-router'
import { Building, HandHeart, ShieldCheck, Video } from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Alert, ButtonLink } from '@/components/ui'
import { OrganiserBlock, WhatsAppButton } from '@/components/domain'
import { brand } from '@/brand'
import { FAQ } from './faq'
import NotFound from './NotFound'

const EXTRA_FAQ = [
  { q: 'Bilakah haiwan disembelih?', a: 'Pada hari-hari tasyrik Aidiladha 1448H (dijangka 16 hingga 19 Mei 2027, tertakluk kepada pengumuman rasmi). Tarikh sebenar setiap program dipaparkan di halaman program.' },
  { q: 'Bagaimana jika bayaran saya gagal?', a: 'Tiada wang dipotong jika bayaran gagal. Anda boleh cuba semula atau menukar kaedah bayaran dari halaman keputusan bayaran. Pautan bayaran sah selama 48 jam.' },
  { q: 'Bolehkah saya membatalkan tempahan?', a: 'Pembatalan dan bayaran balik tertakluk kepada polisi bayaran balik. Selepas haiwan disembelih, bayaran balik tidak boleh dibuat.' },
  { q: 'Adakah data peribadi saya selamat?', a: 'Kami hanya mengumpul nama, e-mel dan nombor telefon pembayar serta nama peserta. Agen tidak sekali-kali melihat nama, e-mel atau nombor telefon anda. Pelaksana hanya menerima nama peserta untuk lafaz.' },
]

export function FaqPage() {
  return (
    <div className="container-page max-w-3xl py-10">
      <Seo title="Soalan lazim" description={`Jawapan kepada soalan lazim tentang program qurban luar negara ${brand.name}: hukum, siapa boleh sertai, bayaran, bukti dan qurban untuk arwah.`} path="/soalan-lazim" />
      <h1 className="text-3xl font-extrabold">Soalan lazim</h1>
      <p className="mt-2 text-text-2">Tidak menemui jawapan anda? Hubungi kami melalui WhatsApp.</p>
      <div className="mt-6 space-y-3">
        {[...FAQ, ...EXTRA_FAQ].map((f) => (
          <details key={f.q} className="group rounded-card border border-line bg-white">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-bold">{f.q}<span className="text-xl text-forest transition-transform group-open:rotate-45" aria-hidden>+</span></summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-text-2">{f.a}</p>
          </details>
        ))}
      </div>
      <WhatsAppButton className="mt-6" label="Tanya di WhatsApp" />
    </div>
  )
}

const POLICIES: Record<string, { title: string; sections: [string, string][] }> = {
  privasi: { title: 'Notis privasi (PDPA)', sections: [
    ['Data yang dikumpul', 'Nama, e-mel dan nombor telefon pembayar, nama peserta qurban, persetujuan pemasaran dan rekod transaksi. Tiada nombor kad pengenalan dikumpul.'],
    ['Tujuan', 'Memproses tempahan dan bayaran, melaksanakan qurban, menghantar resit, status, video dan sijil, serta mematuhi keperluan undang-undang.'],
    ['Pendedahan', 'Data dikongsi dengan gerbang bayaran berlesen dan rakan pelaksana (nama peserta sahaja). Agen tidak menerima data peribadi pelanggan.'],
    ['Keselamatan', 'Akses ke Tempahan saya dan semakan status dilindungi dengan kod sekali guna (OTP) ke e-mel anda. Akses kakitangan dikawal mengikut peranan dan direkodkan dalam log audit.'],
    ['Hak anda', 'Anda boleh meminta akses, pembetulan atau menarik balik persetujuan pemasaran dengan menghubungi kami. E-mel pemasaran hanya dihantar jika anda bersetuju semasa menempah.'],
  ] },
  terma: { title: 'Terma penggunaan', sections: [
    ['Kelayakan', 'Tempahan terbuka kepada semua tanpa akaun. Penempah bertanggungjawab memastikan maklumat yang diberikan adalah benar.'],
    ['Wakalah', 'Dengan membuat bayaran, penempah mewakilkan penganjur untuk melaksanakan ibadah qurban bagi pihak nama-nama peserta yang diberikan.'],
    ['Bayaran', 'Bayaran penuh sahaja melalui FPX atau DuitNow QR di halaman bayaran rasmi atas nama penganjur. Tiada ansuran.'],
    ['Pelaksanaan', 'Qurban dilaksanakan oleh rakan pelaksana di negara program pada hari-hari tasyrik. Penganjur berhak memindahkan bahagian ke haiwan lain yang setara jika perlu.'],
  ] },
  'bayaran-balik': { title: 'Polisi bayaran balik', sections: [
    ['Sebelum sembelihan', 'Permohonan bayaran balik boleh dibuat sebelum haiwan disembelih. Bayaran balik dibuat ke akaun bank penempah dalam tempoh 14 hari bekerja.'],
    ['Selepas sembelihan', 'Tiada bayaran balik selepas haiwan disembelih kerana ibadah telah dilaksanakan.'],
    ['Bayaran berganda', 'Jika anda tertempah dua kali, hubungi kami dengan kedua-dua rujukan tempahan.'],
  ] },
  'terma-agen': { title: 'Terma agen', sections: [
    ['Kelayakan', 'Agen mesti organisasi berdaftar: yayasan, koperasi, NGO, persatuan, qariah masjid atau organisasi lain yang sah, dengan akaun bank atas nama organisasi. Individu tidak layak.'],
    ['Peranan', 'Agen hanya berkongsi pautan rujukan dan kod QR. Agen tidak menempah bagi pihak orang lain.'],
    ['Larangan kutipan wang', 'Agen tidak sekali-kali boleh mengutip bayaran qurban daripada orang ramai. Pelanggaran akan menyebabkan penggantungan serta-merta.'],
    ['Komisen', 'Komisen dikira sebagai peratusan daripada tempahan yang dibayar melalui pautan atau kod agen, dan dibayar setiap bulan ke akaun bank atas nama organisasi. Kadar lalai 5%; kadar khas boleh ditetapkan oleh Platform Admin. Komisen ditarik balik jika tempahan dipulangkan.'],
    ['Privasi', 'Agen tidak akan menerima nama, e-mel, nombor telefon atau nama peserta pelanggan yang menempah.'],
  ] },
}

export function PolicyPage() {
  const { doc = 'privasi' } = useParams()
  const p = POLICIES[doc]
  if (!p) return <NotFound />
  return (
    <div className="container-page max-w-3xl py-10">
      <Seo title={p.title} path={`/polisi/${doc}`} />
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Polisi">
        {Object.entries(POLICIES).map(([k, v]) => <Link key={k} to={`/polisi/${k}`} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${k === doc ? 'border-forest bg-forest text-white' : 'border-line bg-white text-text-2 hover:border-forest'}`}>{v.title}</Link>)}
      </nav>
      <h1 className="text-3xl font-extrabold">{p.title}</h1>
      <Alert tone="warn" className="mt-4" title="Templat, perlu semakan peguam">Teks ini ialah templat untuk tujuan demo dan belum disemak oleh penasihat undang-undang atau syariah.</Alert>
      <div className="mt-6 space-y-6">
        {p.sections.map(([h, t]) => <section key={h}><h2 className="text-lg font-extrabold">{h}</h2><p className="mt-1 leading-relaxed text-text-2">{t}</p></section>)}
      </div>
      <p className="mt-8 text-sm text-text-3">Kemas kini terakhir: 1 Okt 2026 · {brand.organiser.name}</p>
    </div>
  )
}

export function AboutPage() {
  return (
    <div className="container-page max-w-4xl py-10">
      <Seo title="Tentang kami" path="/tentang-kami" />
      <h1 className="text-3xl font-extrabold">Tentang {brand.name}</h1>
      <p className="mt-3 text-lg leading-relaxed text-text-2">{brand.name} ialah platform qurban luar negara untuk semua. Kami menghubungkan rakyat Malaysia dengan komuniti yang memerlukan di Kemboja, Bangladesh, Tanzania dan negara lain, dengan bukti yang jelas untuk setiap haiwan.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[[ShieldCheck, 'Bayaran terus kepada penganjur', 'Bayaran penuh melalui FPX dan DuitNow QR atas nama penganjur sahaja.'], [Video, 'Bukti setiap haiwan', 'Video sembelihan dengan nama dibacakan, foto dan laporan agihan.'], [HandHeart, 'Rakan tempatan', 'Pelaksana di setiap negara membeli haiwan dan mengagih daging secara terus.']].map(([I, t, d]) => {
          const Icon = I as typeof Video
          return <div key={t as string} className="rounded-card border border-line bg-white p-5"><Icon className="size-6 text-forest" aria-hidden /><p className="mt-3 font-extrabold">{t as string}</p><p className="mt-1 text-sm text-text-2">{d as string}</p></div>
        })}
      </div>
      <h2 className="mt-10 flex items-center gap-2 text-xl font-extrabold"><Building className="size-5 text-forest" aria-hidden />Penganjur</h2>
      <OrganiserBlock className="mt-3" />
      <div className="mt-8 flex flex-wrap gap-3"><ButtonLink to="/program" variant="accent">Lihat program</ButtonLink><WhatsAppButton /></div>
    </div>
  )
}
