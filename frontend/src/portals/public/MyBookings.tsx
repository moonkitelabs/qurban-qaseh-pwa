import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronDown, LogOut, Mail, Repeat, Ticket } from 'lucide-react'
import { api, ApiError, type BookingStatusView } from '@/api'
import { useApi, queryClient } from '@/app/query'
import { useCustomer } from '@/app/hooks'
import { Seo } from '@/components/Seo'
import { OtpInput } from '@/components/inputs'
import { StatusChip } from '@/components/StatusChip'
import { Alert, Button, ButtonLink, EmptyState, ErrorState, Skeleton, TextField, cx, toast } from '@/components/ui'
import { fmtDate, money, packageLabel } from '@/lib/format'
import { EMAIL_RE, normaliseEmail } from '@/lib/validators'
import { StatusView } from './StatusView'

/** Email → 6-digit code. No account and no password. */
function SignIn() {
  const [email, setEmail] = useState('')
  const [stage, setStage] = useState<'email' | 'otp'>('email')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn() } catch (e) { setErr(e instanceof ApiError ? e.message : 'Ralat.') } finally { setBusy(false) } }
  return (
    <div className="container-page max-w-lg py-10">
      <div className="mb-6 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-forest text-gold-light"><Ticket className="size-6" aria-hidden /></div>
        <h1 className="mt-4 text-2xl sm:text-3xl">Tempahan saya</h1>
        <p className="mt-1 text-sm text-text-2">Lihat semua tempahan anda dengan e-mel yang digunakan semasa menempah. Tiada akaun atau kata laluan diperlukan.</p>
      </div>
      <div className="rounded-card border border-line bg-white p-5 sm:p-6">
        {err && <Alert tone="bad" className="mb-4">{err}</Alert>}
        {stage === 'email' ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.customers.requestCustomerOtp({ email }); setStage('otp') }) }}>
            <TextField label="E-mel" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="nama@contoh.com" required />
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy} disabled={!EMAIL_RE.test(email.trim())} icon={<Mail className="size-4" />}>Hantar kod ke e-mel</Button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.customers.verifyCustomerOtp({ email, code }); toast.ok('Selamat kembali') }) }}>
            <p className="text-sm text-text-2">Jika e-mel ini mempunyai tempahan, kod 6 digit telah dihantar ke <strong className="text-ink">{normaliseEmail(email)}</strong>.</p>
            <OtpInput value={code} onChange={setCode} />
            <p className="text-xs text-text-3">Demo: kod OTP ialah <strong className="font-mono">123456</strong>.</p>
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy} disabled={code.length !== 6}>Lihat tempahan saya</Button>
            <button type="button" className="min-h-10 text-sm font-bold text-text-2 hover:underline" onClick={() => { setStage('email'); setCode('') }}>Tukar e-mel</button>
          </form>
        )}
      </div>
      <p className="mt-5 text-center text-sm text-text-2">Ada rujukan tempahan? <Link to="/semak-status" className="font-bold text-forest hover:underline">Semak status satu tempahan</Link></p>
    </div>
  )
}

function BookingCard({ b, defaultOpen }: { b: BookingStatusView; defaultOpen: boolean }) {
  const nav = useNavigate()
  const [open, setOpen] = useState(defaultOpen)
  const [busy, setBusy] = useState(false)
  const rebook = async () => {
    setBusy(true)
    try {
      const t = await api.customers.getRebookTemplate(b.ref)
      if (!t.programmeSlug) { toast.info('Tiada program dibuka untuk negara ini. Pilih program lain.'); nav('/program'); return }
      nav(`/tempah/${t.programmeSlug}?rebook=${b.ref}&pakej=${t.packageType}`)
    } catch (e) { toast.bad(e instanceof ApiError ? e.message : 'Ralat.') } finally { setBusy(false) }
  }
  const paid = b.status === 'dibayar'
  return (
    <li className="overflow-hidden rounded-card border border-line bg-white">
      <button type="button" className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left hover:bg-bg sm:p-5" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="min-w-0 basis-full sm:basis-auto sm:flex-1">
          <span className="block font-mono text-sm font-bold text-forest">{b.ref}</span>
          <span className="block font-display text-lg font-bold">{b.programme.title}</span>
          <span className="block text-sm text-text-2">{packageLabel[b.packageType]} × {b.quantity} · {b.participants.length} nama · {fmtDate(b.createdAt)}</span>
        </span>
        <span className="flex w-full items-center gap-3 sm:w-auto">
          <span className="flex flex-1 items-center justify-between gap-3 sm:block sm:text-right"><StatusChip status={b.overall} /><span className="block font-bold tabular-nums sm:mt-1">{money(b.amountSen)}</span></span>
          <ChevronDown className={cx('size-5 text-text-3 transition-transform', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      {open && (
        <div className="border-t border-line bg-bg p-4 sm:p-5">
          <StatusView v={b} />
          <div className="mt-4 flex flex-wrap gap-2">
            {paid && <Button variant="accent" icon={<Repeat className="size-4" />} loading={busy} onClick={rebook}>Tempah semula dengan nama yang sama</Button>}
            <ButtonLink to={b.statusPath} variant="outline">Pautan status untuk dikongsi</ButtonLink>
          </div>
        </div>
      )}
    </li>
  )
}

export default function MyBookings() {
  const { signedIn, email } = useCustomer()
  const q = useApi(['my-bookings', email], api.customers.listMyBookings, { enabled: signedIn })
  if (!signedIn) return <><Seo title="Tempahan saya" description="Lihat semua tempahan qurban anda dengan e-mel dan kod OTP. Tiada akaun diperlukan." path="/tempahan-saya" /><SignIn /></>

  const bySeason = new Map<string, BookingStatusView[]>()
  for (const b of q.data ?? []) bySeason.set(b.programme.season, [...(bySeason.get(b.programme.season) ?? []), b])
  const seasons = [...bySeason.keys()].sort().reverse()

  return (
    <div className="container-page max-w-4xl py-8">
      <Seo title="Tempahan saya" noindex />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Tempahan saya</p>
          <h1 className="mt-1 text-2xl sm:text-3xl">Tempahan anda</h1>
          <p className="mt-1 text-sm text-text-2">Semua tempahan dengan <strong className="text-ink">{email}</strong>.</p>
        </div>
        <Button variant="ghost" icon={<LogOut className="size-4" />} onClick={async () => { await api.auth.logout(); queryClient.removeQueries({ queryKey: ['my-bookings'] }); queryClient.removeQueries({ queryKey: ['saved-names'] }); toast.info('Anda telah log keluar') }}>Log keluar</Button>
      </div>
      {q.isLoading ? <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
        : !q.data?.length ? (
          <div className="rounded-card border border-line bg-white"><EmptyState icon={<Ticket className="size-6" />} title="Tiada tempahan untuk e-mel ini" action={<ButtonLink to="/program" variant="accent">Sertai program</ButtonLink>}>Tempahan yang dibuat dengan e-mel ini akan dipaparkan di sini.</EmptyState></div>
        ) : (
          <div className="space-y-8">
            {seasons.map((season, si) => (
              <section key={season}>
                <h2 className="mb-3 text-lg">Aidiladha {season} <span className="text-sm font-normal text-text-3">· {bySeason.get(season)!.length} tempahan</span></h2>
                <ul className="space-y-3">{bySeason.get(season)!.map((b, i) => <BookingCard key={b.ref} b={b} defaultOpen={si === 0 && i === 0} />)}</ul>
              </section>
            ))}
          </div>
        )}
    </div>
  )
}
