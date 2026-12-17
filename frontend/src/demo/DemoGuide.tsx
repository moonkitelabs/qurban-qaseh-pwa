import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FlaskConical, Mail, Play, RotateCcw } from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Alert, Button, Card, CardHeader, toast } from '@/components/ui'
import { clearReferral, setReferralNotice } from '@/lib/referral'
import type { PersonaId } from '@/api/mock/demo'
import { PERSONAS, resetDemoData, switchPersona } from './PersonaSwitcher'

interface Script { n: number; title: string; persona: PersonaId; start: string; steps: string[] }

export const SCRIPTS: Script[] = [
  { n: 1, title: 'Ahli dari carian', persona: 'pelawat', start: '/p/kemboja-2027', steps: [
    'Sebagai tetamu, buka Qurban Kemboja dan klik "Sahkan keahlian untuk menempah".',
    'Masukkan AGK-100388 / 900101-14-5521, OTP 123456, dan sahkan e-mel resit.',
    'Tempah 2 bahagian (satu nama dengan "(arwah)") dan bayar dengan FPX (Maybank2u → Berjaya).',
    'Lihat halaman berjaya, kemudian buka pautan status.'] },
  { n: 2, title: 'Ahli dirujuk agen', persona: 'pelawat', start: '/p/tanzania-2027?ref=KGS01', steps: [
    'Buka /p/tanzania-2027?ref=KGS01 dan lihat banner rujukan.',
    'Sahkan sebagai AGK-100245 (IC 850312-10-5524) dan tempah seekor lembu (7 nama).',
    'Bayar dengan DuitNow QR → Berjaya.',
    'Tukar ke Agen KGS01: tempahan dan komisennya dipaparkan, tanpa nama atau nombor keahlian.'] },
  { n: 3, title: 'Pengesahan gagal', persona: 'pelawat', start: '/sahkan-ahli', steps: [
    'Cuba AGK-999999 (tidak dijumpai), AGK-100977 (tidak aktif), kemudian AGK-100245 dengan IC salah (tidak padan).',
    'Tukar ke Platform Admin dan lihat ketiga-tiganya dalam Log pengesahan.'] },
  { n: 4, title: 'Pelaksana kepada ahli', persona: 'pelaksana-kh', start: '/pelaksana', steps: [
    'Sebagai Pelaksana, buka haiwan daripada skrip 1 dan tandakan Slaughtered.',
    'Rakam video dan foto, tukar ke Offline, hantar laporan agihan, kemudian tukar ke Online.',
    'Sebagai Penganjur, tandakan laporan sebagai disemak.',
    'Sebagai ahli (AGK-100388), buka Akaun saya → tempahan: video, foto, laporan dan sijil tersedia. Cetak sijil.'] },
  { n: 5, title: 'Import senarai ahli', persona: 'admin', start: '/admin/ahli', steps: [
    'Sebagai Platform Admin, import CSV contoh yang menambah AGK-100500 (Nur Hidayah binti Kassim).',
    'Semak pratonton dan sahkan.',
    'Sebagai tetamu, sahkan dengan AGK-100500 (IC 920815-10-5678): kini berjaya.'] },
  { n: 6, title: 'Pendaftaran agen', persona: 'pelawat', start: '/agen/daftar', steps: [
    'Sebagai tetamu, mohon sebagai agen ("Koperasi Peneroka Pahang Berhad", kod KPP06).',
    'Tukar ke Platform Admin, semak dokumen dan luluskan pada 5%.',
    'Buka pautan dengan ?ref=KPP06 dan banner menunjukkan agen baharu.'] },
  { n: 7, title: 'Penggantungan', persona: 'admin', start: '/admin/agen', steps: [
    'Sebagai Platform Admin, gantung KJM03.',
    'Buka pautan KJM03 (/p/kemboja-2027?ref=KJM03): notis dipaparkan dan tempahan direkodkan sebagai carian terus.'] },
  { n: 8, title: 'Operasi penganjur', persona: 'penganjur', start: '/penganjur/program', steps: [
    'Sebagai Penganjur, sunting dan terbitkan "Qurban Somalia 2027"; ia dipaparkan di laman utama.',
    'Kemas kini status haiwan daripada senarai pilihan.',
    'Cetak senarai lafaz.',
    'Lihat ahli peserta mengikut koperasi.',
    'Rekod bayaran komisen bulan ini untuk KGS01.'] },
  { n: 9, title: 'Ahli kembali', persona: 'pelawat', start: '/sahkan-ahli?next=/akaun', steps: [
    'Log masuk sebagai AGK-100245 dengan OTP: Akaun saya menunjukkan tempahan lepas, termasuk musim 1447H.',
    '"Tempah semula" mengisi nama secara automatik.'] },
  { n: 10, title: 'Bayaran gagal', persona: 'ahli', start: '/p/bangladesh-2027', steps: [
    'Tempah dan bayar dengan DuitNow QR → Gagal → halaman gagal.',
    'Cuba semula dengan FPX → Berjaya.'] },
]

const MEMBERS: [string, string, string][] = [
  ['AGK-100245', '850312-10-5524', 'Ahli aktif, Siti Aminah binti Omar'],
  ['AGK-100388', '900101-14-5521', 'Ahli aktif, Ahmad Fauzi bin Rahim'],
  ['AGK-100977', '780220-08-6612', 'Keahlian tidak aktif'],
  ['AGK-999999', 'sebarang', 'Tidak dijumpai'],
  ['AGK-100245', '000000-00-0000', 'IC tidak sepadan'],
  ['AGK-100500', '920815-10-5678', 'Tiada sehingga diimport (skrip 5)'],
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
          <h1 className="mt-1 text-3xl font-extrabold">Panduan demo Korban Kasih</h1>
          <p className="mt-2 max-w-2xl text-text-2">Prototaip boleh klik untuk mengesahkan keperluan. Semua data ialah sampel dan disimpan dalam pelayar ini. Tukar persona pada bila-bila masa melalui butang "Mod demo" di bawah kiri.</p>
        </div>
        <Button variant="outline" icon={<RotateCcw className="size-4" />} onClick={async () => { if (!confirm('Pulihkan semua data demo kepada asal?')) return; await resetDemoData(); toast.ok('Data demo dipulihkan') }}>Reset data demo</Button>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Nombor keahlian contoh" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg text-left text-xs uppercase text-text-3"><tr><th className="px-4 py-2">No. keahlian</th><th className="px-4 py-2">IC</th><th className="px-4 py-2">Keputusan</th></tr></thead>
              <tbody className="divide-y divide-line">{MEMBERS.map(([a, b, c], i) => <tr key={i}><td className="px-4 py-2.5 font-mono font-bold">{a}</td><td className="px-4 py-2.5 font-mono">{b}</td><td className="px-4 py-2.5">{c}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Peraturan simulasi" />
          <ul className="list-disc space-y-1.5 py-4 pl-10 pr-5 text-sm text-text-2">
            <li>Setiap OTP ialah <strong className="font-mono text-ink">123456</strong> (juga kod pengesahan tetapan bayaran admin).</li>
            <li>Halaman bank FPX dan DuitNow QR masing-masing mempunyai butang <strong>Berjaya / Gagal</strong>.</li>
            <li>Aplikasi Pelaksana mempunyai suis <strong>Online / Offline</strong>.</li>
            <li>Format nombor keahlian (AGK- + 6 digit) ialah format sementara sehingga ANGKASA mengesahkan format sebenar.</li>
            <li>Semua angka, negara dan nama ialah data sampel. Butiran penganjur ditanda [KURUNGAN] sebagai pemegang tempat.</li>
            <li>Agen hanya melihat rujukan dan amaun, tanpa data peribadi ahli.</li>
          </ul>
        </Card>
      </div>

      <h2 className="mt-10 text-xl font-extrabold">Skrip demo</h2>
      <Alert className="mt-3">Jalankan skrip mengikut urutan untuk hasil terbaik. Skrip 4 menggunakan tempahan daripada skrip 1. Tekan "Reset data demo" untuk bermula semula.</Alert>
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
        {[['otp', 'OTP pengesahan'], ['resit', 'Resit & pautan status'], ['diagih', 'Diagih ke haiwan'], ['disembelih', 'Disembelih (video sedia)'], ['laporan', 'Laporan agihan & sijil']].map(([k, l]) => (
          <Link key={k} to={`/demo/emel/${k}`} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold text-forest hover:border-forest">{l}</Link>
        ))}
      </div>
    </div>
  )
}
