import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { BadgeCheck, CircleHelp, Lock, Mail, ShieldCheck } from 'lucide-react'
import { api, ApiError, type MemberProfile } from '@/api'
import { useMember, useReferral, useCountdown } from '@/app/hooks'
import { queryClient } from '@/app/query'
import { Seo } from '@/components/Seo'
import { IcInput, MembershipNoInput, OtpInput } from '@/components/inputs'
import { Alert, Button, Checkbox, Modal, Stepper, TextField, toast } from '@/components/ui'
import { VerifiedMemberChip } from '@/components/domain'
import { EMAIL_RE, IC_RE, memberNoValid } from '@/lib/validators'
import { fmtTime } from '@/lib/format'

type Step = 'form' | 'otp' | 'done'
interface Err { code: string; message: string; fields?: Record<string, string> }

const HELP: Record<string, { title: string; help: string }> = {
  MEMBER_NOT_FOUND: { title: 'Nombor keahlian tidak dijumpai', help: 'Pastikan format betul (contoh AGK-100245). Jika masih tidak dijumpai, rekod anda mungkin belum dikemas kini dalam senarai ANGKASA terkini. Hubungi koperasi anda atau ANGKASA.' },
  MEMBER_INACTIVE: { title: 'Keahlian tidak aktif', help: 'Rekod ANGKASA menunjukkan keahlian anda tidak aktif. Hanya ahli aktif boleh menempah. Hubungi ANGKASA atau koperasi anda untuk mengaktifkan semula keahlian.' },
  IC_MISMATCH: { title: 'No. kad pengenalan tidak sepadan', help: 'Semak semula nombor IC anda. Selepas 5 cubaan gagal, pengesahan disekat selama 15 minit demi keselamatan.' },
  OTP_INVALID: { title: 'Kod OTP tidak betul', help: 'Semak e-mel anda dan masukkan kod 6 digit terkini. Kod sah selama 10 minit.' },
  OTP_EXPIRED: { title: 'Kod telah tamat tempoh', help: 'Minta kod baharu dan cuba lagi.' },
  LOCKED_OUT: { title: 'Pengesahan disekat sementara', help: 'Terlalu banyak cubaan gagal untuk nombor keahlian ini. Sila cuba semula selepas 15 minit, atau hubungi kami jika anda perlukan bantuan.' },
  VALIDATION_ERROR: { title: 'Semak maklumat anda', help: 'Nombor keahlian mesti dalam format AGK- diikuti 6 digit, dan IC mesti 12 digit.' },
}

function ErrorPanel({ err }: { err: Err }) {
  const h = HELP[err.code] ?? { title: 'Pengesahan gagal', help: err.message }
  const remaining = err.fields?.remaining
  return (
    <Alert tone={err.code === 'LOCKED_OUT' ? 'bad' : err.code === 'MEMBER_INACTIVE' ? 'warn' : 'bad'} title={h.title} icon={err.code === 'LOCKED_OUT' ? <Lock className="size-5" /> : undefined}>
      <p>{err.message}</p>
      <p className="mt-1 opacity-90">{h.help}</p>
      {remaining && <p className="mt-1 font-bold">Baki cubaan: {remaining}</p>}
      {err.fields?.until && <p className="mt-1 font-bold">Cuba semula selepas {fmtTime(err.fields.until)}.</p>}
    </Alert>
  )
}

function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Di mana nombor keahlian saya?">
      <div className="space-y-3 text-sm text-text-2">
        <p>Nombor keahlian ANGKASA anda boleh didapati di:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>kad keahlian atau surat pengesahan keahlian koperasi anda</li>
          <li>penyata potongan gaji atau pencen (potongan ANGKASA)</li>
          <li>pejabat atau laman web koperasi anda</li>
        </ul>
        <p>Jika masih tidak pasti, hubungi koperasi anda atau ANGKASA. Kod OTP akan dihantar ke e-mel yang direkodkan dalam rekod keahlian ANGKASA anda.</p>
        <Alert tone="info">Format nombor keahlian dalam demo ini (AGK- diikuti 6 digit) ialah format sementara sehingga ANGKASA mengesahkan format sebenar.</Alert>
      </div>
    </Modal>
  )
}

export default function Verify() {
  const [params] = useSearchParams()
  const next = params.get('next') || '/program'
  const nav = useNavigate()
  const member = useMember()
  const { referral } = useReferral()
  const [step, setStep] = useState<Step>('form')
  const [no, setNo] = useState('')
  const [ic, setIc] = useState('')
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState<{ emailMasked: string; phoneMasked: string } | null>(null)
  const [err, setErr] = useState<Err | null>(null)
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(false)
  const [resendAt, setResendAt] = useState<number | null>(null)
  const { left, ss } = useCountdown(resendAt)
  const [profile, setProfile] = useState<MemberProfile | null>(null)
  const [email, setEmail] = useState('')
  const [email2, setEmail2] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({})

  useEffect(() => { if (profile) { setEmail(profile.receiptEmail); setEmail2(profile.receiptEmail); setPhone(profile.phone); setConsent(profile.marketingConsent) } }, [profile])

  const handle = (e: unknown) => {
    if (e instanceof ApiError) setErr({ code: e.code, message: e.message, fields: e.fields })
    else setErr({ code: 'SERVER_ERROR', message: 'Ralat tidak dijangka. Sila cuba lagi.' })
  }

  const submitForm = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const fe: Record<string, string> = {}
    if (!memberNoValid(no, '^AGK-\\d{6}$')) fe.no = 'Format: AGK- diikuti 6 digit'
    if (!IC_RE.test(ic)) fe.ic = 'IC mesti 12 digit (######-##-####)'
    setFieldErr(fe)
    if (Object.keys(fe).length) return
    setBusy(true); setErr(null)
    try {
      const r = await api.auth.verifyMember({ membershipNo: no, ic, source: referral?.code ?? null })
      setSentTo(r.otpSentTo); setStep('otp'); setCode(''); setResendAt(Date.now() + 60000)
    } catch (e) { handle(e) } finally { setBusy(false) }
  }

  const submitOtp = async (ev?: React.FormEvent) => {
    ev?.preventDefault()
    if (code.length !== 6) { setErr({ code: 'OTP_INVALID', message: 'Masukkan kod 6 digit.' }); return }
    setBusy(true); setErr(null)
    try {
      const r = await api.auth.confirmOtp({ membershipNo: no, code })
      queryClient.invalidateQueries()
      setProfile(r.member); setStep('done')
    } catch (e) { handle(e); setCode('') } finally { setBusy(false) }
  }

  const finish = async () => {
    const fe: Record<string, string> = {}
    if (!EMAIL_RE.test(email)) fe.email = 'E-mel tidak sah'
    if (email !== email2) fe.email2 = 'E-mel tidak sepadan'
    if (phone.replace(/\D/g, '').length < 10) fe.phone = 'No. telefon tidak sah'
    setFieldErr(fe)
    if (Object.keys(fe).length) return
    setBusy(true)
    try {
      await api.members.updateMe({ receiptEmail: email, phone, marketingConsent: consent })
      queryClient.invalidateQueries()
      toast.ok('Keahlian disahkan')
      nav(next)
    } catch (e) { handle(e) } finally { setBusy(false) }
  }

  // Already verified on this device
  if (member.verified && step !== 'done') {
    return (
      <div className="container-page max-w-xl py-12">
        <Seo title="Log masuk ahli" path="/sahkan-ahli" noindex />
        <div className="rounded-card border border-line bg-white p-6 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-ok-bg text-ok"><BadgeCheck className="size-7" aria-hidden /></div>
          <h1 className="mt-4 text-2xl font-extrabold">Anda telah disahkan</h1>
          <p className="mt-1 text-text-2">{member.name} · {member.membershipNo}</p>
          <VerifiedMemberChip className="mt-2" />
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="accent" onClick={() => nav(next)}>Teruskan</Button>
            <Button variant="outline" onClick={async () => { await api.auth.logout(); queryClient.clear() }}>Log keluar & guna nombor lain</Button>
          </div>
        </div>
      </div>
    )
  }

  const stepIdx = step === 'form' ? 0 : step === 'otp' ? 1 : 2
  return (
    <div className="container-page max-w-xl py-10">
      <Seo title="Sahkan keahlian ANGKASA" description="Sahkan keahlian ANGKASA anda dengan nombor keahlian, nombor kad pengenalan dan kod OTP untuk menempah qurban." path="/sahkan-ahli" />
      <div className="mb-6 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-forest text-gold"><ShieldCheck className="size-6" aria-hidden /></div>
        <h1 className="mt-4 text-2xl font-extrabold sm:text-3xl">Sahkan keahlian ANGKASA</h1>
        <p className="mt-1 text-sm text-text-2">Untuk log masuk dan menempah. Hanya ahli ANGKASA yang aktif boleh menyertai.</p>
      </div>
      <div className="mb-5 flex justify-center"><Stepper steps={['Maklumat keahlian', 'Kod OTP', 'Disahkan']} current={stepIdx} /></div>

      <div className="rounded-card border border-line bg-white p-5 sm:p-7">
        {step === 'form' && (
          <form onSubmit={submitForm} noValidate className="space-y-5">
            <h2 className="text-lg font-extrabold">Maklumat keahlian</h2>
            {err && <ErrorPanel err={err} />}
            <MembershipNoInput value={no} onChange={(v) => { setNo(v); setErr(null) }} error={fieldErr.no} autoFocus />
            <IcInput value={ic} onChange={(v) => { setIc(v); setErr(null) }} error={fieldErr.ic} />
            <p className="flex gap-2 rounded-xl bg-bg p-3 text-xs text-text-2"><Lock className="size-4 shrink-0 text-forest" aria-hidden />Maklumat ini digunakan untuk mengesahkan keahlian anda dengan rekod ANGKASA sahaja (PDPA).</p>
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy} disabled={err?.code === 'LOCKED_OUT'}>Hantar kod OTP</Button>
            <button type="button" onClick={() => setHelp(true)} className="mx-auto flex min-h-10 items-center gap-1.5 text-sm font-bold text-forest hover:underline"><CircleHelp className="size-4" aria-hidden /> Di mana saya boleh dapatkan nombor keahlian?</button>
          </form>
        )}

        {step === 'otp' && sentTo && (
          <form onSubmit={submitOtp} className="space-y-5">
            <h2 className="text-lg font-extrabold">Masukkan kod OTP</h2>
            <p className="flex gap-2 text-sm text-text-2"><Mail className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden /><span>Kod 6 digit telah dihantar ke <strong className="text-ink">{sentTo.emailMasked}</strong> dan <strong className="text-ink">{sentTo.phoneMasked}</strong>.</span></p>
            {err && <ErrorPanel err={err} />}
            <OtpInput value={code} onChange={(v) => { setCode(v); setErr(null) }} error={!!err} />
            <p className="text-xs text-text-3">Demo: kod OTP ialah <strong className="font-mono">123456</strong>.</p>
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy} disabled={err?.code === 'LOCKED_OUT'}>Sahkan</Button>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <button type="button" className="min-h-10 font-bold text-forest hover:underline disabled:text-text-3 disabled:no-underline" disabled={left > 0}
                onClick={async () => { await api.auth.verifyMember({ membershipNo: no, ic, source: referral?.code ?? null }).catch(handle); setResendAt(Date.now() + 60000); toast.info('Kod baharu dihantar') }}>
                {left > 0 ? `Hantar semula dalam ${Math.ceil(left / 1000)}s` : 'Hantar semula kod'}<span className="sr-only">{ss}</span>
              </button>
              <button type="button" className="min-h-10 font-bold text-text-2 hover:underline" onClick={() => { setStep('form'); setErr(null) }}>Tukar nombor keahlian</button>
            </div>
          </form>
        )}

        {step === 'done' && profile && (
          <div className="space-y-5">
            <div className="rounded-xl border border-ok/30 bg-ok-bg p-4">
              <p className="flex items-center gap-2 font-extrabold text-ok"><BadgeCheck className="size-5" aria-hidden /> Ahli ANGKASA disahkan</p>
              <p className="mt-1 text-sm text-ink"><strong>{profile.fullName}</strong> · <span className="font-mono">{profile.membershipNo}</span>{profile.koperasi && <> · {profile.koperasi}</>}</p>
            </div>
            <div>
              <h2 className="text-lg font-extrabold">E-mel untuk resit</h2>
              <p className="text-sm text-text-2">Diisi daripada rekod ANGKASA. Anda boleh guna e-mel lain untuk resit dan pautan status.</p>
            </div>
            <TextField label="E-mel resit" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErr.email} autoComplete="email" required />
            <TextField label="Taip semula e-mel" type="email" value={email2} onChange={(e) => setEmail2(e.target.value)} error={fieldErr.email2} autoComplete="off" onPaste={(e) => e.preventDefault()} required />
            <TextField label="No. telefon" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={fieldErr.phone} autoComplete="tel" required />
            <Checkbox checked={consent} onChange={setConsent} label="Saya bersetuju menerima maklumat program qurban akan datang melalui e-mel." description="Pilihan. Anda boleh menarik balik persetujuan pada bila-bila masa di Akaun saya." />
            <Button variant="accent" size="lg" className="w-full" loading={busy} onClick={finish}>Teruskan</Button>
            <p className="text-center text-xs text-text-3">Peranti ini akan diingati selama 30 hari.</p>
          </div>
        )}
      </div>
      <HelpModal open={help} onClose={() => setHelp(false)} />
    </div>
  )
}
