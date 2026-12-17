import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Mail, Search, Ticket } from 'lucide-react'
import { api, ApiError } from '@/api'
import { Seo } from '@/components/Seo'
import { OtpInput } from '@/components/inputs'
import { Alert, Button, TextField, toast } from '@/components/ui'
import { EMAIL_RE } from '@/lib/validators'

export default function StatusLookup() {
  const nav = useNavigate()
  const [ref, setRef] = useState('')
  const [contact, setContact] = useState('')
  const [step, setStep] = useState<'form' | 'otp'>('form')
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); setErr(null); try { await fn() } catch (e) { setErr(e instanceof ApiError ? e.message : 'Ralat.') } finally { setBusy(null) } }
  const isEmail = EMAIL_RE.test(contact.trim())
  return (
    <div className="container-page max-w-lg py-10">
      <Seo title="Semak status qurban" description="Semak status qurban anda dengan rujukan tempahan dan e-mel atau no. telefon yang digunakan semasa menempah." path="/semak-status" />
      <div className="mb-6 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-forest text-gold-light"><Search className="size-6" aria-hidden /></div>
        <h1 className="mt-4 text-2xl sm:text-3xl">Semak status qurban</h1>
        <p className="mt-1 text-sm text-text-2">Masukkan rujukan tempahan dan e-mel atau no. telefon yang anda gunakan. Kami akan hantar kod ke e-mel tempahan.</p>
      </div>
      <div className="rounded-card border border-line bg-white p-5 sm:p-6">
        {err && <Alert tone="bad" className="mb-4">{err}</Alert>}
        {step === 'form' ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run('otp', async () => { const r = await api.status.lookupStatus({ ref, emailOrPhone: contact }); setSentTo(r.emailMasked); setStep('otp') }) }}>
            <TextField label="Rujukan tempahan" placeholder="KK27-0142" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} className="font-mono" hint="Tertera pada e-mel resit anda" required />
            <TextField label="E-mel atau no. telefon" placeholder="cth. nama@gmail.com atau 012-345 6789" value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="email" hint="Yang digunakan semasa menempah" required />
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy === 'otp'} disabled={!ref || !contact}>Hantar kod ke e-mel</Button>
            <div className="text-center">
              <button type="button" className="mx-auto inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-forest hover:underline disabled:opacity-50 disabled:no-underline" disabled={!ref || !isEmail || !!busy}
                onClick={() => run('link', async () => { const r = await api.status.resendStatusLink({ ref, email: contact }); toast.ok(`Pautan status dihantar ke ${r.emailMasked}`) })}>
                <Mail className="size-4" aria-hidden />Hantar semula pautan status ke e-mel saya
              </button>
              {!!ref && !!contact && !isEmail && <p className="text-xs text-text-3">Untuk pautan melalui e-mel, masukkan e-mel tempahan di atas.</p>}
            </div>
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
      <p className="mt-5 flex items-center justify-center gap-2 text-sm text-text-2"><Ticket className="size-4 text-forest" aria-hidden />Ada beberapa tempahan? <Link to="/tempahan-saya" className="font-bold text-forest hover:underline">Lihat semua di Tempahan saya</Link></p>
    </div>
  )
}
