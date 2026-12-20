import { Link, useParams } from 'react-router'
import { Seo } from '@/components/Seo'
import { Alert } from '@/components/ui'
import { WhatsAppButton } from '@/components/domain'
import { brand } from '@/brand'
import { FAQ } from './faq'
import { api, type PackageType } from '@/api'
import { useApi } from '@/app/query'
import { animalsWord, offeredTypes } from '@/lib/packages'
import NotFound from './NotFound'

/** The animals answer follows the open programmes' packages (e.g. lembu only this season). */
const animalsFaq = (types: PackageType[]) => ({ q: 'Apakah jenis haiwan korban?', a: `${animalsWord(types)} yang sihat, cukup umur dan memenuhi syarat syarak, dibeli dari pasaran ternakan tempatan di negara program.` })

const EXTRA_FAQ = [
  { q: 'Bilakah haiwan disembelih?', a: 'Pada 10 hingga 13 Zulhijjah, iaitu Hari Raya Aidiladha dan hari-hari tasyrik (1448H dijangka 16 hingga 19 Mei 2027, tertakluk kepada pengumuman rasmi). Tarikh sebenar setiap program dipaparkan di halaman program.' },
  { q: 'Siapa yang menerima daging korban?', a: 'Keluarga fakir, miskin, anak yatim, pelajar tahfiz, komuniti Islam dan masyarakat setempat di kawasan program, melalui kerjasama dengan pihak berautoriti Islam dan rangkaian tempatan.' },
  { q: 'Apakah yang termasuk dalam harga?', a: 'Harga ditetapkan mengikut kos semasa di negara program dan meliputi pembelian haiwan, penyembelihan, agihan, logistik serta dokumentasi (video, foto, laporan dan sijil).' },
  { q: 'Bagaimana jika bayaran saya gagal?', a: 'Tiada wang dipotong jika bayaran gagal. Anda boleh cuba semula atau menukar kaedah bayaran dari halaman keputusan bayaran. Pautan bayaran sah selama 48 jam.' },
  { q: 'Bolehkah saya membatalkan tempahan?', a: 'Pembatalan dan bayaran balik tertakluk kepada polisi bayaran balik. Selepas haiwan disembelih, bayaran balik tidak boleh dibuat.' },
  { q: 'Adakah data peribadi saya selamat?', a: 'Kami hanya mengumpul nama, e-mel dan nombor telefon pembayar serta nama peserta. Ejen tidak sekali-kali melihat nama, e-mel atau nombor telefon anda. Pelaksana hanya menerima nama peserta untuk lafaz.' },
]

export function FaqPage() {
  const types = offeredTypes(useApi(['programmes'], api.programmes.listProgrammes).data)
  const extra = [...EXTRA_FAQ.slice(0, 2), animalsFaq(types), ...EXTRA_FAQ.slice(2)]
  return (
    <div className="container-page max-w-3xl py-10">
      <Seo title="Soalan lazim" description={`Jawapan kepada soalan lazim tentang program qurban luar negara ${brand.name}: hukum, siapa boleh sertai, bayaran, bukti dan qurban untuk arwah.`} path="/soalan-lazim" />
      <h1 className="text-3xl font-extrabold">Soalan lazim</h1>
      <p className="mt-2 text-text-2">Tidak menemui jawapan anda? Hubungi kami melalui WhatsApp.</p>
      <div className="mt-6 space-y-3">
        {[...FAQ, ...extra].map((f) => (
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
    ['Data yang dikumpul', 'Nama, e-mel dan nombor telefon pembayar, nama peserta qurban, persetujuan pemasaran dan rekod transaksi. Tiada nombor kad pengenalan pelanggan dikumpul.'],
    ['Pemohon ejen', 'Untuk mengesahkan identiti dan membayar komisen, kami mengumpul nama, nombor dan salinan MyKad (pemohon individu, atau orang yang bertanggungjawab bagi organisasi), foto diri bersama MyKad (individu), butiran akaun bank dan dokumen pendaftaran organisasi. Nombor MyKad disimpan secara tersulit dan hanya 4 digit terakhir dipaparkan kepada kakitangan. Dokumen ini tidak dipaparkan kepada umum.'],
    ['Tempoh simpanan', 'Dokumen dan nombor MyKad bagi permohonan ejen yang ditolak dipadam 90 hari selepas penolakan. Bagi ejen berdaftar, dokumen disimpan sepanjang tempoh menjadi ejen dan dipadam 12 bulan selepas akaun ejen ditamatkan. Rekod transaksi dan komisen disimpan mengikut tempoh yang dikehendaki undang-undang.'],
    ['Tujuan', 'Memproses tempahan dan bayaran, melaksanakan qurban, menghantar resit, status, video dan sijil, serta mematuhi keperluan undang-undang.'],
    ['Pendedahan', 'Data dikongsi dengan gerbang bayaran berlesen dan rakan pelaksana (nama peserta sahaja). Ejen tidak menerima data peribadi pelanggan.'],
    ['Keselamatan', 'Akses ke Tempahan saya dan semakan status dilindungi dengan kod sekali guna (OTP) ke e-mel anda. Akses kakitangan dikawal mengikut peranan dan direkodkan dalam log audit.'],
    ['Hak anda', 'Anda boleh meminta akses, pembetulan atau menarik balik persetujuan pemasaran dengan menghubungi kami. E-mel pemasaran hanya dihantar jika anda bersetuju semasa menempah.'],
  ] },
  terma: { title: 'Terma penggunaan', sections: [
    ['Kelayakan', 'Tempahan terbuka kepada semua tanpa akaun. Penempah bertanggungjawab memastikan maklumat yang diberikan adalah benar.'],
    ['Wakalah', 'Dengan membuat bayaran, penempah mewakilkan penganjur untuk melaksanakan ibadah qurban bagi pihak nama-nama peserta yang diberikan.'],
    ['Bayaran', 'Bayaran penuh sahaja melalui FPX atau DuitNow QR di halaman bayaran rasmi atas nama penganjur. Tiada ansuran.'],
    ['Bayaran ke akaun lain', 'Bayaran ke akaun peribadi, akaun ejen atau mana-mana akaun selain akaun rasmi penganjur bukan tempahan yang sah, dan penganjur tidak bertanggungjawab ke atasnya.'],
    ['Pelaksanaan', 'Qurban dilaksanakan oleh rakan pelaksana di negara program pada hari-hari tasyrik. Penganjur berhak memindahkan bahagian ke haiwan lain yang setara jika perlu.'],
  ] },
  'bayaran-balik': { title: 'Polisi bayaran balik', sections: [
    ['Sebelum sembelihan', 'Permohonan bayaran balik boleh dibuat sebelum haiwan disembelih. Bayaran balik dibuat ke akaun bank penempah dalam tempoh 14 hari bekerja.'],
    ['Selepas sembelihan', 'Tiada bayaran balik selepas haiwan disembelih kerana ibadah telah dilaksanakan.'],
    ['Bayaran berganda', 'Jika anda tertempah dua kali, hubungi kami dengan kedua-dua rujukan tempahan.'],
  ] },
  'terma-agen': { title: 'Terma ejen', sections: [
    ['Kelayakan', 'Ejen boleh seorang individu atau organisasi berdaftar (yayasan, koperasi, NGO, persatuan, qariah masjid atau organisasi lain yang sah). Individu mesti berumur 18 tahun ke atas, mengesahkan identiti dengan MyKad dan foto diri bersama MyKad, dan mempunyai akaun bank atas nama sendiri. Organisasi mesti mempunyai akaun bank atas nama organisasi dan mengemukakan salinan MyKad orang yang bertanggungjawab. Seorang individu hanya boleh mendaftar satu akaun ejen.'],
    ['Peranan', 'Ejen hanya berkongsi pautan rujukan dan kod QR. Ejen tidak menempah bagi pihak orang lain.'],
    ['Larangan kutipan wang', 'Ejen tidak sekali-kali boleh mengutip bayaran qurban daripada orang ramai. Pelanggaran akan menyebabkan penggantungan serta-merta.'],
    ['Komisen', 'Komisen dikira sebagai peratusan daripada tempahan yang dibayar melalui pautan atau kod ejen, dan dibayar setiap bulan ke akaun bank atas nama organisasi. Kadar lalai 5%; kadar khas boleh ditetapkan oleh Platform Admin. Komisen ditarik balik jika tempahan dipulangkan.'],
    ['Privasi', 'Ejen tidak akan menerima nama, e-mel, nombor telefon atau nama peserta pelanggan yang menempah.'],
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
