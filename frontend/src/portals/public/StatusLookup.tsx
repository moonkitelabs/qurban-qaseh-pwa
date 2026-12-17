import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Mail, Search } from 'lucide-react'
import { api, ApiError } from '@/api'
import { Seo } from '@/components/Seo'
import { MembershipNoInput, OtpInput } from '@/components/inputs'
import { Alert, Button, TextField, toast } from '@/components/ui'

export default function StatusLookup() {
  const nav = useNavigate()
  const [ref, setRef] = useState('')
  const [no, setNo] = useState('')
  const [step, setStep] = useState<'form' | 'otp'>('form')
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); setErr(null); try { await fn() } catch (e) { setErr(e instanceof ApiError ? e.message : 'Ralat.') } finally { setBusy(null) } }
  return (
    <div className="container-page max-w-lg py-10">
      <Seo title="Semak status tempahan" description="Semak status qurban anda dengan rujukan tempahan dan nombor keahlian ANGKASA." path="/semak-status" />
      <div className="mb-6 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-forest text-gold"><Search className="size-6" aria-hidden /></div>
        <h1 className="mt-4 text-2xl font-extrabold">Semak status tempahan</h1>
        <p className="mt-1 text-sm text-text-2">Masukkan rujukan tempahan dan nombor keahlian. Kami akan hantar kod ke e-mel resit anda.</p>
      </div>
      <div className="rounded-card border border-line bg-white p-5 sm:p-6">
        {err && <Alert tone="bad" className="mb-4">{err}</Alert>}
        {step === 'form' ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run('otp', async () => { const r = await api.status.lookupStatus({ ref, membershipNo: no }); setSentTo(r.emailMasked); setStep('otp') }) }}>
            <TextField label="Rujukan tempahan" placeholder="KK27-0142" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} className="font-mono" required />
            <MembershipNoInput value={no} onChange={setNo} />
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy === 'otp'} disabled={!ref || !no}>Hantar kod ke e-mel</Button>
            <button type="button" className="mx-auto flex min-h-10 items-center gap-1.5 text-sm font-bold text-forest hover:underline disabled:opacity-50" disabled={!ref || !no || !!busy}
              onClick={() => run('link', async () => { const r = await api.status.resendStatusLink({ ref, membershipNo: no }); toast.ok(`Pautan status dihantar ke ${r.emailMasked}`) })}>
              <Mail className="size-4" aria-hidden />Hantar semula pautan status ke e-mel saya
            </button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run('confirm', async () => { const r = await api.status.confirmLookupOtp({ ref, code }); nav(r.statusPath) }) }}>
            <p className="text-sm text-text-2">Kod 6 digit telah dihantar ke <strong className="text-ink">{sentTo}</strong>.</p>
            <OtpInput value={code} onChange={setCode} />
            <p className="text-xs text-text-3">Demo: kod OTP ialah <strong className="font-mono">123456</strong>.</p>
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy === 'confirm'} disabled={code.length !== 6}>Buka halaman status</Button>
            <button type="button" className="min-h-10 text-sm font-bold text-text-2 hover:underline" onClick={() => setStep('form')}>Kembali</button>
          </form>
        )}
      </div>
    </div>
  )
}
