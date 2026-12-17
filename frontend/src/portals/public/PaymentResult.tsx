import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { CircleCheck, CircleX, Clock, Copy, LoaderCircle, Mail, MessageCircle, Landmark, Smartphone, Ticket } from 'lucide-react'
import { api, type PaymentMethod } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { Alert, Button, ButtonLink, ErrorState, btnClass, useCopy } from '@/components/ui'
import { siteUrl, waShare } from '@/brand'
import { money, fmtDateTime } from '@/lib/format'

export default function PaymentResult() {
  const { ref = '' } = useParams()
  // The gateway's return URL carries the booking's private token (guest checkout, no session).
  const token = useSearchParams()[0].get('t') ?? ''
  const nav = useNavigate()
  const q = useApi(['payment-result', ref, token], () => api.payments.getPaymentResult(ref, token))
  const { copy } = useCopy()
  const [retrying, setRetrying] = useState<PaymentMethod | null>(null)

  if (q.isLoading) return (
    <div className="container-page grid min-h-[50vh] max-w-md place-items-center py-12 text-center">
      <div><LoaderCircle className="mx-auto size-10 animate-spin text-forest" aria-hidden /><p className="mt-4 font-bold">Mengesahkan bayaran dengan gerbang…</p><p className="mt-1 text-sm text-text-3">Jangan tutup halaman ini.</p></div>
    </div>
  )
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const r = q.data

  const retry = async (method: PaymentMethod) => {
    setRetrying(method)
    try { const x = await api.payments.retryPayment(r.ref, token, method); nav(x.paymentUrl) } catch { setRetrying(null) }
  }

  if (r.status === 'dibayar' && r.statusPath) {
    const url = siteUrl(r.statusPath)
    return (
      <div className="container-page max-w-xl py-10">
        <Seo title="Bayaran berjaya" noindex />
        <div className="rounded-card border border-line bg-white p-6 text-center sm:p-8">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-ok-bg text-ok"><CircleCheck className="size-9" aria-hidden /></div>
          <h1 className="mt-4 text-2xl font-extrabold">Bayaran berjaya. Terima kasih!</h1>
          <p className="mt-1 text-text-2">{r.programmeTitle}</p>
          <div className="mt-5 rounded-xl bg-bg p-4">
            <p className="text-xs text-text-3">Rujukan tempahan</p>
            <p className="font-mono text-2xl font-extrabold text-forest">{r.ref}</p>
            <p className="mt-1 text-sm text-text-2">{money(r.amountSen)} · {r.method}{r.bank ? ` · ${r.bank}` : ''}{r.paidAt ? ` · ${fmtDateTime(r.paidAt)}` : ''}</p>
          </div>
          <div className="mt-5 text-left">
            <p className="text-sm font-bold">Pautan status peribadi</p>
            <p className="text-xs text-text-3">Kongsi dengan keluarga untuk melihat status, video dan sijil. Tidak perlu log masuk.</p>
            <p className="mt-2 break-all rounded-lg border border-line px-3 py-2 font-mono text-xs">{url}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Button variant="outline" icon={<Copy className="size-4" />} onClick={() => copy(url)}>Salin pautan</Button>
              <a className={btnClass('accent')} href={waShare(`Status qurban ${r.ref} (${r.programmeTitle}): ${url}`)} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" />Kongsi ke WhatsApp</a>
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <ButtonLink to={r.statusPath} variant="primary">Buka halaman status</ButtonLink>
            <ButtonLink to="/tempahan-saya" variant="outline" icon={<Ticket className="size-4" />}>Tempahan saya</ButtonLink>
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-sm text-text-2"><Mail className="size-4 text-forest" aria-hidden />Resit telah dihantar ke <strong>{r.receiptEmail}</strong>.</p>
          <Link to="/demo/emel/resit" target="_blank" className="mt-1 inline-block text-xs font-bold text-forest hover:underline">Pratonton e-mel resit (demo)</Link>
        </div>
      </div>
    )
  }

  if (r.status === 'tamat_tempoh') return (
    <div className="container-page max-w-xl py-10">
      <Seo title="Pautan bayaran tamat tempoh" noindex />
      <div className="rounded-card border border-line bg-white p-6 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-soft-2 text-text-2"><Clock className="size-9" aria-hidden /></div>
        <h1 className="mt-4 text-2xl font-extrabold">Pautan bayaran tamat tempoh</h1>
        <p className="mt-2 text-text-2">Tempahan <strong className="font-mono">{r.ref}</strong> tidak dibayar dalam masa 48 jam. Tiada wang dipotong.</p>
        <ButtonLink to="/program" variant="accent" className="mt-5">Buat tempahan baharu</ButtonLink>
      </div>
    </div>
  )

  if (r.status === 'menunggu_bayaran') return (
    <div className="container-page max-w-xl py-10">
      <Alert tone="warn" title="Bayaran belum disahkan">Kami belum menerima pengesahan daripada gerbang bayaran untuk {r.ref}. Jika anda telah membayar, status akan dikemas kini secara automatik.</Alert>
      <div className="mt-4 flex gap-3"><Button onClick={() => q.refetch()}>Semak semula</Button><ButtonLink to={`/bayar/${r.ref}`} variant="outline">Kembali ke halaman bayaran</ButtonLink></div>
    </div>
  )

  // gagal
  return (
    <div className="container-page max-w-xl py-10">
      <Seo title="Bayaran gagal" noindex />
      <div className="rounded-card border border-line bg-white p-6 text-center sm:p-8">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-bad-bg text-bad"><CircleX className="size-9" aria-hidden /></div>
        <h1 className="mt-4 text-2xl font-extrabold">Bayaran tidak berjaya</h1>
        <p className="mt-2 text-text-2">Tiada wang dipotong daripada akaun anda. Tempahan <strong className="font-mono">{r.ref}</strong> ({money(r.amountSen)}) masih boleh dibayar.</p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Button variant="accent" loading={retrying === r.method} disabled={!!retrying} onClick={() => retry(r.method)} icon={r.method === 'FPX' ? <Landmark className="size-4" /> : <Smartphone className="size-4" />}>Cuba lagi ({r.method})</Button>
          <Button variant="outline" loading={retrying === (r.method === 'FPX' ? 'DuitNow QR' : 'FPX')} disabled={!!retrying} onClick={() => retry(r.method === 'FPX' ? 'DuitNow QR' : 'FPX')}>Tukar ke {r.method === 'FPX' ? 'DuitNow QR' : 'FPX'}</Button>
        </div>
        <p className="mt-4 text-xs text-text-3">Jika wang telah dipotong tetapi status gagal, hubungi kami dengan rujukan {r.ref}. Bank biasanya memulangkan dalam 1–3 hari bekerja.</p>
      </div>
    </div>
  )
}
