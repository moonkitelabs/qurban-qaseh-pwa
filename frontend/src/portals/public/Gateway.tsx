import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Clock, Download, Landmark, Lock, ShieldCheck, Smartphone } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { useCountdown } from '@/app/hooks'
import { Seo } from '@/components/Seo'
import { QrCode, downloadQrPng } from '@/components/QrCode'
import { Button, ButtonLink, ErrorState, Spinner, cx } from '@/components/ui'
import { FPX_BANKS } from '@/data/seed'
import { money } from '@/lib/format'

function Shell({ children, recipient }: { children: React.ReactNode; recipient?: string }) {
  return (
    <div className="min-h-screen bg-[#EEF0F5]">
      <Seo title="Halaman bayaran" noindex />
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <span className="flex items-center gap-2 text-sm font-extrabold text-ink"><ShieldCheck className="size-5 text-ok" aria-hidden />Gerbang Bayaran Selamat</span>
          <span className="rounded-full bg-warn-bg px-2.5 py-1 text-[11px] font-bold text-warn">SIMULASI DEMO</span>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-6">
        {recipient && <p className="mb-3 flex items-center gap-1.5 text-xs text-text-3"><Lock className="size-3.5" aria-hidden />Bayaran kepada <strong className="text-ink">{recipient}</strong></p>}
        {children}
      </main>
    </div>
  )
}

function Expired({ ref_ }: { ref_: string }) {
  return (
    <div className="rounded-card border border-line bg-white p-6 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-soft-2 text-text-2"><Clock className="size-7" aria-hidden /></div>
      <h1 className="mt-4 text-xl font-extrabold">Pautan bayaran telah tamat tempoh</h1>
      <p className="mt-2 text-sm text-text-2">Pautan bayaran untuk tempahan <strong className="font-mono">{ref_}</strong> sah selama 48 jam sahaja. Tiada wang dipotong. Kuota yang ditahan telah dilepaskan.</p>
      <ButtonLink to="/program" variant="accent" className="mt-5">Buat tempahan baharu</ButtonLink>
    </div>
  )
}

export default function Gateway() {
  const { ref = '', '*': rest = '' } = useParams()
  const nav = useNavigate()
  const bill = useApi(['bill', ref], () => api.payments.getGatewayBill(ref))
  const [busy, setBusy] = useState<'berjaya' | 'gagal' | null>(null)
  const qrRef = useRef<HTMLDivElement>(null)
  const expiresAtMs = bill.data ? Math.min(new Date(bill.data.expiresAt).getTime(), Date.now() + 15 * 60000) : null
  const [qrDeadline] = useState(() => Date.now() + 15 * 60000)
  const qrCount = useCountdown(bill.data?.method === 'DuitNow QR' ? qrDeadline : expiresAtMs)

  if (bill.isLoading) return <Shell><Spinner label="Menyediakan bil…" /></Shell>
  if (bill.error || !bill.data) return <Shell><ErrorState error={bill.error} onRetry={() => bill.refetch()} /></Shell>
  const b = bill.data
  if (b.status === 'tamat_tempoh') return <Shell recipient={b.recipientName}><Expired ref_={b.ref} /></Shell>
  if (b.status !== 'menunggu_bayaran') return <Shell recipient={b.recipientName}><div className="rounded-card border border-line bg-white p-6 text-center"><p className="font-bold">Bil ini telah diproses.</p><ButtonLink to={`/bayar/${b.ref}/keputusan`} className="mt-4">Lihat keputusan</ButtonLink></div></Shell>

  const simulate = async (outcome: 'berjaya' | 'gagal', bank?: string) => {
    setBusy(outcome)
    try {
      const r = await api.payments.simulateGateway({ ref: b.ref, outcome, method: b.method, bank: bank ?? null })
      nav(r.returnUrl, { replace: true })
    } finally { setBusy(null) }
  }

  const billCard = (
    <div className="mb-4 rounded-card border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs text-text-3">Bil</p><p className="font-mono font-bold">{b.ref}</p><p className="text-sm text-text-2">{b.programmeTitle}</p></div>
        <div className="text-right"><p className="text-xs text-text-3">Jumlah</p><p className="text-2xl font-extrabold text-forest">{money(b.amountSen)}</p></div>
      </div>
    </div>
  )

  // FPX: bank approval page
  const bankMatch = /^fpx\/(.+)$/.exec(rest)
  if (b.method === 'FPX' && bankMatch) {
    const bank = decodeURIComponent(bankMatch[1])
    return (
      <Shell recipient={b.recipientName}>
        <div className="overflow-hidden rounded-card border border-line bg-white">
          <div className="flex items-center gap-3 bg-ink px-5 py-4 text-white"><Landmark className="size-6 text-gold" aria-hidden /><div><p className="font-extrabold">{bank}</p><p className="text-xs text-white/70">Halaman kelulusan bank (simulasi)</p></div></div>
          <div className="space-y-3 p-5">
            <div className="rounded-xl bg-bg p-4 text-sm">
              <div className="flex justify-between"><span className="text-text-3">Penerima</span><span className="font-bold">{b.recipientName}</span></div>
              <div className="mt-1 flex justify-between"><span className="text-text-3">Rujukan</span><span className="font-mono font-bold">{b.ref}</span></div>
              <div className="mt-1 flex justify-between"><span className="text-text-3">Amaun</span><span className="font-extrabold text-forest">{money(b.amountSen)}</span></div>
            </div>
            <p className="text-sm text-text-2">Dalam sistem sebenar, anda log masuk ke perbankan dalam talian dan meluluskan transaksi. Untuk demo, pilih keputusan:</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="primary" size="lg" loading={busy === 'berjaya'} disabled={!!busy} onClick={() => simulate('berjaya', bank)}>Berjaya</Button>
              <Button variant="danger" size="lg" loading={busy === 'gagal'} disabled={!!busy} onClick={() => simulate('gagal', bank)}>Gagal</Button>
            </div>
            <Link to={`/bayar/${b.ref}`} className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-forest"><ArrowLeft className="size-4" />Tukar bank</Link>
          </div>
        </div>
      </Shell>
    )
  }

  if (b.method === 'FPX') {
    return (
      <Shell recipient={b.recipientName}>
        {billCard}
        <div className="rounded-card border border-line bg-white p-5">
          <h1 className="flex items-center gap-2 text-lg font-extrabold"><Landmark className="size-5 text-forest" aria-hidden />FPX · pilih bank anda</h1>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FPX_BANKS.map((bank) => (
              <li key={bank}><Link to={`/bayar/${b.ref}/fpx/${encodeURIComponent(bank)}`} className="flex min-h-14 items-center justify-center rounded-xl border border-line px-2 text-center text-sm font-bold hover:border-forest hover:bg-soft">{bank}</Link></li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-text-3">Bayaran penuh sahaja. Pautan bayaran sah 48 jam.</p>
        </div>
      </Shell>
    )
  }

  // DuitNow QR
  return (
    <Shell recipient={b.recipientName}>
      {billCard}
      <div className="rounded-card border border-line bg-white p-5 text-center">
        <h1 className="flex items-center justify-center gap-2 text-lg font-extrabold"><Smartphone className="size-5 text-forest" aria-hidden />DuitNow QR</h1>
        <p className="mt-1 text-sm text-text-2">Imbas dengan aplikasi bank atau e-dompet anda.</p>
        <div ref={qrRef} className="mx-auto mt-4 w-fit rounded-2xl border-4 border-[#ED2F7B]/80 p-3"><QrCode value={`duitnow://${b.ref}/${b.amountSen}`} size={220} label={`Kod DuitNow QR untuk ${b.ref}`} /></div>
        <p className="mt-3 text-2xl font-extrabold text-forest">{money(b.amountSen)}</p>
        <p className="text-sm text-text-2">kepada <strong>{b.recipientName}</strong></p>
        <p className={cx('mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold', qrCount.left < 60000 ? 'bg-bad-bg text-bad' : 'bg-soft text-forest')} aria-live="polite"><Clock className="size-4" aria-hidden />Kod sah {qrCount.mm}:{qrCount.ss}</p>
        <div className="mt-4"><Button variant="outline" icon={<Download className="size-4" />} onClick={() => downloadQrPng(qrRef.current?.querySelector('svg') ?? null, `DuitNow-${b.ref}.png`)}>Simpan kod QR</Button></div>
        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-text-3">Demo: keputusan imbasan</p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="primary" size="lg" loading={busy === 'berjaya'} disabled={!!busy || qrCount.left === 0} onClick={() => simulate('berjaya')}>Berjaya</Button>
            <Button variant="danger" size="lg" loading={busy === 'gagal'} disabled={!!busy} onClick={() => simulate('gagal')}>Gagal</Button>
          </div>
        </div>
      </div>
    </Shell>
  )
}
