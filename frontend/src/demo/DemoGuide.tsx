import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FlaskConical, Mail, Play, RotateCcw } from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Alert, Button, Card, CardHeader, toast } from '@/components/ui'
import { clearReferral, setReferralNotice } from '@/lib/referral'
import type { PersonaId } from '@/api/mock/demo'
import { brand } from '@/brand'
import { PERSONAS, resetDemoData, switchPersona } from './PersonaSwitcher'

interface Script { n: number; title: string; persona: PersonaId; start: string; steps: string[] }

export const SCRIPTS: Script[] = [
  { n: 1, title: 'Pelanggan dari carian', persona: 'pelanggan-tetamu', start: '/', steps: [
    'Sebagai tetamu, buka Laman utama → Qurban Chad 2027 → Tempah sekarang.',
    'Pilih 2 bahagian; isi dua nama, satu dengan "(arwah)".',
    'Isi maklumat pembayar (nama, telefon, e-mel dua kali), kemudian bayar dengan FPX (Maybank2u → Berjaya).',
    'Lihat halaman berjaya, kemudian buka pautan status.'] },
  { n: 2, title: 'Pelanggan dirujuk ejen', persona: 'pelanggan-tetamu', start: '/e/MAF03/chad-2027', steps: [
    'Buka /e/MAF03/chad-2027: halaman ejen Qariah Masjid Al-Falah dengan mesej, nota program dan butang tempah. (Pautan lama /p/chad-2027?ref=MAF03 masih berfungsi.)',
    'Buka program; banner rujukan dipaparkan dengan pautan kembali ke halaman ejen.',
    'Tempah seekor lembu (7 nama); kod MAF03 dikunci pada langkah pembayar.',
    'Bayar dengan DuitNow QR → Berjaya.',
    'Tukar ke Ejen MAF03: tempahan dan komisen pada kadar 6% dipaparkan, tanpa nama, e-mel atau telefon pelanggan.'] },
  { n: 3, title: 'Pelaksana kepada pelanggan', persona: 'pelaksana-td', start: '/pelaksana', steps: [
    'Sebagai Pelaksana, buka haiwan daripada skrip 1 dan tandakan Slaughtered.',
    'Rakam video dan foto, tukar ke Offline, hantar laporan agihan, kemudian tukar ke Online.',
    'Sebagai Penganjur, tandakan laporan sebagai disemak.',
    'Buka pautan status pelanggan: video, foto, laporan dan sijil tersedia. Cetak sijil.'] },
  { n: 4, title: 'Pelanggan berulang', persona: 'pelanggan-tetamu', start: '/tempahan-saya', steps: [
    'Buka Tempahan saya dan masukkan siti.aminah@gmail.com, OTP 123456.',
    'Tempahan lepas dipaparkan mengikut musim, termasuk 1447H.',
    '"Tempah semula dengan nama yang sama" mengisi nama peserta secara automatik.'] },
  { n: 5, title: 'Semak status', persona: 'pelanggan-tetamu', start: '/semak-status', steps: [
    'Masukkan rujukan KK27-0158 (tempahan Siti) dan no. telefon 012-3456789.',
    'Masukkan OTP 123456 → halaman status dibuka.',
    'Cuba juga "Hantar semula pautan status ke e-mel saya" dengan e-mel tempahan.'] },
  { n: 6, title: 'Pendaftaran ejen', persona: 'pelanggan-tetamu', start: '/agen/daftar', steps: [
    'Sebagai tetamu, mohon sebagai agen: Persatuan → "Persatuan Penduduk Taman Melati", kod PTM06 (atau tekan "Isi contoh").',
    'Langkah "Halaman ejen" sudah berisi logo, slogan dan mesej; tekan Pratonton.',
    'Tukar ke Platform Admin, semak jenis organisasi, no. pendaftaran, dokumen dan pratonton halaman, kemudian luluskan pada 5%.',
    'Buka /e/PTM06: halaman yang dihantar bersama permohonan kini diterbitkan.',
    'Sebagai Platform Admin, buka Halaman ejen: YIK02 menunggu semakan dengan 3 perkara ditanda (arahan bayaran, nombor telefon, harga). Tolak dengan catatan, atau luluskan perubahan KGS01 selepas Ejen KGS01 menghantar suntingan di Halaman saya.'] },
  { n: 7, title: 'Penggantungan', persona: 'admin', start: '/admin/agen', steps: [
    'Sebagai Platform Admin, gantung PPM04.',
    'Buka /e/PPM04: halaman ejen tidak aktif dipaparkan, dan tempahan direkodkan sebagai carian terus. Pautan lama /p/chad-2027?ref=PPM04 menunjukkan notis yang sama.'] },
  { n: 8, title: 'Operasi penganjur', persona: 'penganjur', start: '/penganjur/program', steps: [
    'Sebagai Penganjur, sunting dan terbitkan "Qurban Chad 2027 · Wilayah Ouaddaï"; ia dipaparkan di laman utama.',
    'Kemas kini status haiwan daripada senarai pilihan.',
    'Buka Haiwan → C-002: tempahan KK27-0046 terpisah ke C-003. Tekan "Satukan tempahan" → C-002; nama satu bahagian bertukar tempat dan kedua-dua pembayar dimaklumkan melalui e-mel. Cuba juga Pindah dan Tukar.',
    'Cetak senarai lafaz.',
    'Buka Pelanggan: cari, tapis dan eksport CSV.',
    'Rekod bayaran komisen bulan ini untuk KGS01.'] },
  { n: 9, title: 'Bayaran gagal', persona: 'pelanggan-tetamu', start: '/p/chad-2027', steps: [
    'Tempah dan bayar dengan DuitNow QR → Gagal → halaman gagal.',
    'Cuba semula dengan FPX → Berjaya.'] },
  { n: 10, title: 'Halaman ejen: suntingan hingga komisen', persona: 'agen-kgs01', start: '/agen/halaman', steps: [
    'Sebagai Ejen KGS01, buka Halaman saya: tukar slogan dan tambah nota pada Qurban Chad 2027, tekan Pratonton, kemudian Hantar untuk semakan. Halaman awam masih memaparkan versi lama.',
    'Tukar ke Platform Admin → Halaman ejen: bahagian yang berubah ditandakan; bandingkan draf dengan versi semasa, kemudian Luluskan.',
    'Tukar ke Ejen KGS01 → Bahan promosi: poster kini memaparkan logo dan slogan baharu; salin teks "Halaman ejen kami".',
    'Sebagai tetamu, buka /e/KGS01/chad-2027: slogan dan nota baharu dipaparkan. Tempah 1 bahagian dan bayar dengan FPX → Berjaya.',
    'Tukar ke Ejen KGS01: tempahan dan komisen 5% dipaparkan tanpa maklumat peribadi pelanggan.'] },
]

const SAMPLES: [string, string][] = [
  ['siti.aminah@gmail.com', 'Pelanggan berulang (Siti Aminah binti Omar), tempahan sejak 1447H'],
  ['KK27-0158 · 012-3456789', 'Rujukan dan telefon Siti, untuk Semak status'],
  ['KGS01 · YIK02 · PPM04', 'Ejen aktif, kadar lalai 5%'],
  ['MAF03', 'Qariah Masjid, kadar khas 6%'],
  ['NGO05', 'Digantung: pautan direkodkan sebagai carian terus'],
  ['PTM06', 'Tiada sehingga dimohon dan diluluskan (skrip 6)'],
]

export default function DemoGuide() {
  const nav = useNavigate()
  const [busy, setBusy] = useState<number | null>(null)
  const start = async (s: Script) => {
    setBusy(s.n)
    clearReferral(); setReferralNotice(null)
    await switchPersona(s.persona)
    setBusy(null)
    toast.info(`Skrip ${s.n}: ${PERSONAS.find((p) => p.id === s.persona)?.label}`)
    nav(s.start)
  }
  return (
    <div className="container-page max-w-5xl py-10">
      <Seo title="Panduan demo" noindex />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-1.5"><FlaskConical className="size-4" aria-hidden />Mod demo</p>
          <h1 className="mt-1 text-3xl font-extrabold">Panduan demo {brand.name}</h1>
          <p className="mt-2 max-w-2xl text-text-2">Prototaip boleh klik untuk mengesahkan keperluan. Semua data ialah sampel dan disimpan dalam pelayar ini. Tukar persona pada bila-bila masa melalui butang "Mod demo" di bawah kiri.</p>
        </div>
        <Button variant="outline" icon={<RotateCcw className="size-4" />} onClick={async () => { if (!confirm('Pulihkan semua data demo kepada asal?')) return; await resetDemoData(); toast.ok('Data demo dipulihkan') }}>Reset data demo</Button>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Data contoh" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg text-left text-xs uppercase text-text-3"><tr><th className="px-4 py-2">Nilai</th><th className="px-4 py-2">Kegunaan</th></tr></thead>
              <tbody className="divide-y divide-line">{SAMPLES.map(([a, b], i) => <tr key={i}><td className="whitespace-nowrap px-4 py-2.5 font-mono font-bold">{a}</td><td className="px-4 py-2.5">{b}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Peraturan simulasi" />
          <ul className="list-disc space-y-1.5 py-4 pl-10 pr-5 text-sm text-text-2">
            <li>Setiap OTP ialah <strong className="font-mono text-ink">123456</strong> (juga kod pengesahan tetapan bayaran admin).</li>
            <li>Halaman bank FPX dan DuitNow QR masing-masing mempunyai butang <strong>Berjaya / Gagal</strong>.</li>
            <li>Aplikasi Pelaksana mempunyai suis <strong>Online / Offline</strong>.</li>
            <li>Tempahan tidak memerlukan akaun. Pelanggan dikenal pasti dengan e-mel (huruf kecil).</li>
            <li>Semua angka, negara dan nama ialah data sampel. Butiran penganjur ditanda [KURUNGAN] sebagai pemegang tempat.</li>
            <li>Ejen hanya melihat rujukan dan amaun, tanpa nama, e-mel, telefon atau nama peserta.</li>
          </ul>
        </Card>
      </div>

      <h2 className="mt-10 text-xl font-extrabold">Skrip demo</h2>
      <Alert className="mt-3">Jalankan skrip mengikut urutan untuk hasil terbaik. Skrip 3 menggunakan tempahan daripada skrip 1. Tekan "Reset data demo" untuk bermula semula.</Alert>
      <ol className="mt-4 grid gap-4 md:grid-cols-2">
        {SCRIPTS.map((s) => (
          <li key={s.n}>
            <Card className="flex h-full flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs font-bold uppercase tracking-wide text-text-3">Skrip {s.n} · {PERSONAS.find((p) => p.id === s.persona)?.label}</p><h3 className="mt-0.5 text-lg font-extrabold">{s.title}</h3></div>
                <Button size="sm" variant="accent" icon={<Play className="size-4" />} loading={busy === s.n} onClick={() => start(s)}>Mulakan</Button>
              </div>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-text-2">{s.steps.map((st) => <li key={st}>{st}</li>)}</ol>
            </Card>
          </li>
        ))}
      </ol>

      <h2 className="mt-10 flex items-center gap-2 text-xl font-extrabold"><Mail className="size-5 text-forest" aria-hidden />Pratonton e-mel</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {[['otp', 'OTP (Tempahan saya / semak status)'], ['resit', 'Resit & pautan status'], ['diagih', 'Diagih ke haiwan'], ['pindah', 'Agihan dikemas kini'], ['disembelih', 'Disembelih (video sedia)'], ['laporan', 'Laporan agihan & sijil']].map(([k, l]) => (
          <Link key={k} to={`/demo/emel/${k}`} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold text-forest hover:border-forest">{l}</Link>
        ))}
      </div>
    </div>
  )
}
