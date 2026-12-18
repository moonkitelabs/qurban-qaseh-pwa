import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { History, Landmark, Lightbulb, Lock, Mail, Minus, Plus, ShieldCheck, Smartphone } from 'lucide-react'
import { api, ApiError, type PackageType, type PaymentMethod, type ReferralCheck } from '@/api'
import { useApi } from '@/app/query'
import { useCustomer, useReferral } from '@/app/hooks'
import { Seo } from '@/components/Seo'
import { AntiScamNotice, VerifiedAgentChip } from '@/components/domain'
import { OtpInput } from '@/components/inputs'
import { Alert, Button, Checkbox, DefinitionList, ErrorState, Modal, RadioCard, Skeleton, Stepper, TextField, toast } from '@/components/ui'
import { money, packageLabel } from '@/lib/format'
import { pickPackage } from '@/lib/packages'
import { namesFor } from '@/lib/allocation'
import { EMAIL_RE, nameValid, normaliseEmail, phoneValid, spellingHint } from '@/lib/validators'
import { clearReferral, setReferralNotice } from '@/lib/referral'

const STEPS = ['Pilih pakej', 'Nama peserta', 'Maklumat pembayar', 'Semak & bayar']

/** "Pilih daripada nama lama": names from past bookings, once the email is confirmed with an OTP. */
function SavedNamesModal({ open, onClose, onPick, exclude, defaultEmail }: { open: boolean; onClose: () => void; onPick: (name: string) => void; exclude: string[]; defaultEmail: string }) {
  const { signedIn } = useCustomer()
  const saved = useApi(['saved-names'], api.customers.getSavedNames, { enabled: open && signedIn })
  const [email, setEmail] = useState(defaultEmail)
  const [stage, setStage] = useState<'email' | 'otp'>('email')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (open) { setEmail(defaultEmail); setStage('email'); setCode(''); setErr(null) } }, [open, defaultEmail])
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn() } catch (e) { setErr(e instanceof ApiError ? e.message : 'Ralat.') } finally { setBusy(false) } }
  const list = (saved.data ?? []).filter((n) => !exclude.includes(n))
  return (
    <Modal open={open} onClose={onClose} title="Pilih daripada nama lama">
      {!signedIn ? (
        stage === 'email' ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.customers.requestCustomerOtp({ email }); setStage('otp') }) }}>
            <p className="text-sm text-text-2">Masukkan e-mel yang anda gunakan untuk tempahan lepas. Kami akan hantar kod 6 digit untuk memaparkan nama peserta lama anda.</p>
            {err && <Alert tone="bad">{err}</Alert>}
            <TextField label="E-mel tempahan lepas" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            <Button type="submit" className="w-full" loading={busy} disabled={!EMAIL_RE.test(email.trim())} icon={<Mail className="size-4" />}>Hantar kod</Button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.customers.verifyCustomerOtp({ email, code }); await saved.refetch() }) }}>
            <p className="text-sm text-text-2">Kod telah dihantar ke <strong className="text-ink">{normaliseEmail(email)}</strong>.</p>
            {err && <Alert tone="bad">{err}</Alert>}
            <OtpInput value={code} onChange={setCode} />
            <p className="text-xs text-text-3">Demo: kod OTP ialah <strong className="font-mono">123456</strong>.</p>
            <Button type="submit" className="w-full" loading={busy} disabled={code.length !== 6}>Sahkan</Button>
          </form>
        )
      ) : saved.isLoading ? <Skeleton className="h-40" /> : list.length ? (
        <>
          <p className="mb-3 text-sm text-text-2">Nama daripada tempahan anda sebelum ini.</p>
          <ul className="space-y-2">
            {list.map((s) => (
              <li key={s}><button type="button" className="flex min-h-11 w-full items-center rounded-xl border border-line px-3 text-left text-sm font-semibold hover:border-forest hover:bg-soft" onClick={() => onPick(s)}>{s}</button></li>
            ))}
          </ul>
        </>
      ) : <p className="text-sm text-text-3">{saved.data?.length ? 'Semua nama lama telah digunakan.' : 'Tiada nama lama untuk e-mel ini.'}</p>}
    </Modal>
  )
}

export default function Booking() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const prog = useApi(['programme', slug], () => api.programmes.getProgramme(slug))
  const settings = useApi(['public-settings'], api.settings.getPublicSettings)
  const customer = useCustomer()
  const { referral } = useReferral()

  const [step, setStep] = useState(0)
  const [want, setPkg] = useState<PackageType>((params.get('pakej') as PackageType) || 'bahagian_lembu')
  const [qty, setQty] = useState(1)
  const [names, setNames] = useState<string[]>([''])
  const [showErrors, setShowErrors] = useState(false)
  const [pickFor, setPickFor] = useState<number | null>(null)
  const [payer, setPayer] = useState({ name: '', phone: '', email: customer.email ?? '', email2: customer.email ?? '' })
  const [consent, setConsent] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [typed, setTyped] = useState<ReferralCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>('FPX')
  const [wakalah, setWakalah] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitErr, setSubmitErr] = useState<string | null>(null)

  // Rebook from "Tempahan saya": pre-fill package and names from a past booking.
  const rebookRef = params.get('rebook')
  useEffect(() => {
    if (!rebookRef || !customer.signedIn) return
    api.customers.getRebookTemplate(rebookRef).then((t) => {
      setPkg(t.packageType)
      setQty(t.packageType === 'seekor_lembu' ? 1 : Math.min(t.quantity, t.packageType === 'kambing' ? 5 : 6))
      setNames(t.names)
      toast.info('Nama daripada tempahan lepas telah diisi')
    }).catch(() => undefined)
  }, [rebookRef, customer.signedIn])
  useEffect(() => { if (customer.signedIn && customer.name && customer.name !== customer.email) setPayer((p) => (p.name ? p : { ...p, name: customer.name! })) }, [customer.signedIn, customer.name, customer.email])

  // Only a package the programme offers: an old ?pakej=kambing link or a rebook falls back to its first package.
  const pkg: PackageType = (prog.data && pickPackage(prog.data, want)) || want
  const needed = namesFor(pkg, qty)
  useEffect(() => { setNames((n) => (n.length === needed ? n : Array.from({ length: needed }, (_, i) => n[i] ?? ''))) }, [needed])

  // Re-validate a link referral before review (the agent may have been suspended since).
  useEffect(() => {
    if (step !== 3 || !referral) return
    api.agents.validateReferralCode(referral.code).then((r) => { if (!r.valid) { clearReferral(); setReferralNotice(referral.code) } }).catch(() => undefined)
  }, [step, referral])

  const p = prog.data
  const pk = p?.packages.find((x) => x.type === pkg)
  const total = pk ? pk.priceSen * qty : 0
  const nameErrors = names.map((n) => (!nameValid(n) ? 'Masukkan nama penuh (sekurang-kurangnya 3 aksara)' : null))
  const payerErrors = useMemo(() => ({
    name: payer.name.trim().length < 3 ? 'Masukkan nama penuh' : null,
    phone: !phoneValid(payer.phone) ? 'No. telefon bimbit tidak sah, cth. 012-345 6789' : null,
    email: !EMAIL_RE.test(payer.email.trim()) ? 'E-mel tidak sah' : null,
    email2: normaliseEmail(payer.email2) !== normaliseEmail(payer.email) ? 'E-mel tidak sepadan. Taip semula e-mel yang sama.' : null,
  }), [payer])
  const refCode = referral?.code ?? (typed?.valid ? typed.code : null)

  if (prog.isLoading) return <div className="container-page py-10"><Skeleton className="h-10 w-80" /><Skeleton className="mt-6 h-96" /></div>
  if (prog.error || !p) return <ErrorState error={prog.error} onRetry={() => prog.refetch()} />
  if (p.isClosed || p.isFull || !p.packages.length) return (
    <div className="container-page max-w-xl py-12"><Alert tone="bad" title={p.isFull ? 'Kuota penuh' : 'Tempahan ditutup'}>{p.title} tidak lagi menerima tempahan.</Alert><Button className="mt-4" onClick={() => nav('/program')}>Lihat program lain</Button></div>
  )

  const left = (t: PackageType) => { const x = p.packages.find((y) => y.type === t)!; return x.quota - x.sold - x.held }
  const maxQty = Math.min(pkg === 'kambing' ? 5 : 6, left(pkg))
  const go = (n: number) => { setStep(n); setShowErrors(false); window.scrollTo(0, 0) }
  const goNames = () => { if (left(pkg) < qty) { toast.bad('Kuota tidak mencukupi'); return } go(1) }
  const goPayer = () => { setShowErrors(true); if (nameErrors.some(Boolean)) { toast.bad('Sila lengkapkan semua nama peserta'); return } go(2) }
  const goReview = () => { setShowErrors(true); if (Object.values(payerErrors).some(Boolean)) { toast.bad('Sila semak maklumat pembayar'); return } go(3) }

  const checkCode = async () => {
    if (!codeInput.trim()) return
    setChecking(true)
    try { setTyped(await api.agents.validateReferralCode(codeInput)) } finally { setChecking(false) }
  }

  const pay = async () => {
    if (!wakalah) { setSubmitErr('Sila tandakan persetujuan wakalah.'); return }
    setSubmitting(true); setSubmitErr(null)
    try {
      const r = await api.bookings.createBooking({
        programmeSlug: p.slug, packageType: pkg, quantity: qty, participants: names,
        payer: { name: payer.name, email: payer.email, emailConfirmation: payer.email2, phone: payer.phone }, marketingConsent: consent,
        paymentMethod: method, referralCode: refCode, wakalahAccepted: wakalah,
      })
      nav(r.paymentUrl)
    } catch (e) {
      setSubmitErr(e instanceof ApiError ? e.message : 'Ralat tidak dijangka.')
    } finally { setSubmitting(false) }
  }

  const summary = (
    <div className="rounded-card border border-line bg-white p-5">
      <p className="eyebrow">Ringkasan tempahan</p>
      <p className="mt-1 font-display text-lg font-bold">{p.title}</p>
      <p className="text-sm text-text-2">{p.country} · Aidiladha {p.season}</p>
      <DefinitionList className="mt-3" items={[
        ['Pakej', packageLabel[pkg]],
        ['Kuantiti', pkg === 'seekor_lembu' ? '1 ekor (7 nama)' : `${qty} × ${money(pk!.priceSen)}`],
        ['Nama peserta', `${names.filter((n) => n.trim()).length} / ${needed}`],
        ...(refCode ? [['Kod rujukan', refCode] as [string, string]] : []),
      ]} />
      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
        <span className="font-bold">Jumlah bayaran penuh</span>
        <span className="font-display text-2xl font-bold text-forest">{money(total)}</span>
      </div>
      <p className="mt-1 text-xs text-text-3">Penerima: {settings.data?.organiser.name}</p>
    </div>
  )

  return (
    <div className="container-page py-8">
      <Seo title={`Tempah · ${p.title}`} noindex />
      <div className="mb-6">
        <p className="eyebrow">{p.title}</p>
        <h1 className="mt-1 text-2xl sm:text-3xl">Tempahan qurban</h1>
        <p className="mt-1 text-sm text-text-2">Tiada akaun diperlukan. Resit dan pautan status dihantar ke e-mel anda.</p>
        <div className="mt-4"><Stepper steps={STEPS} current={step} /></div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          {step === 0 && (
            <section className="rounded-card border border-line bg-white p-5 sm:p-6">
              <h2 className="text-lg">1. Pilih pakej</h2>
              <fieldset className="mt-4 space-y-3">
                <legend className="sr-only">Pakej</legend>
                {p.packages.map((x) => (
                  <RadioCard key={x.type} name="pkg" checked={pkg === x.type} onSelect={() => { setPkg(x.type); setQty(1) }} disabled={left(x.type) <= 0}
                    title={packageLabel[x.type]} description={x.type === 'seekor_lembu' ? '7 nama peserta · tag haiwan khas' : x.type === 'bahagian_lembu' ? 'Satu nama bagi setiap bahagian, 1 hingga 6 bahagian' : 'Satu nama bagi setiap ekor'}
                    right={<><span className="block font-extrabold text-forest">{money(x.priceSen)}</span><span className="text-xs text-text-3">{left(x.type) > 0 ? `${left(x.type)} lagi` : 'Penuh'}</span></>} />
                ))}
              </fieldset>
              {pkg !== 'seekor_lembu' && (
                <div className="mt-5 flex items-center justify-between rounded-2xl bg-bg p-4">
                  <div><p className="font-bold">Kuantiti</p><p className="text-sm text-text-3">{pkg === 'bahagian_lembu' ? 'Bahagian (maksimum 6)' : 'Ekor (maksimum 5)'}</p></div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="grid size-11 place-items-center rounded-full border border-line bg-white disabled:opacity-40" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Kurangkan"><Minus className="size-4" /></button>
                    <span className="w-8 text-center text-xl font-extrabold" aria-live="polite">{qty}</span>
                    <button type="button" className="grid size-11 place-items-center rounded-full border border-line bg-white disabled:opacity-40" onClick={() => setQty(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} aria-label="Tambah"><Plus className="size-4" /></button>
                  </div>
                </div>
              )}
              <div className="mt-6 flex justify-end"><Button size="lg" onClick={goNames}>Seterusnya: nama peserta</Button></div>
            </section>
          )}

          {step === 1 && (
            <section className="rounded-card border border-line bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg">2. Nama peserta</h2>
                  <p className="mt-1 text-sm text-text-2">{needed} nama · satu bagi setiap {pkg === 'kambing' ? 'ekor' : 'bahagian'}. Peserta boleh diri anda, ahli keluarga atau arwah.</p>
                </div>
                <Button variant="outline" size="sm" icon={<History className="size-4" />} onClick={() => setPickFor(Math.max(0, names.findIndex((n) => !n.trim())))}>Pilih daripada nama lama</Button>
              </div>
              <p className="mt-3 flex gap-2 rounded-2xl bg-soft p-3 text-sm text-ink"><Lightbulb className="size-4 shrink-0 text-forest" aria-hidden />Tulis nama penuh: Nama bin/binti Nama Bapa. Tambah (arwah) jika telah meninggal dunia, cth. Omar bin Abdullah (arwah).</p>
              <ol className="mt-4 space-y-4">
                {names.map((n, i) => {
                  const hint = n.trim() ? spellingHint(n) : null
                  return (
                    <li key={i}>
                      <TextField label={`Nama peserta ${i + 1}${pkg !== 'kambing' ? ` · bahagian ${i + 1}` : ''}`} value={n} placeholder={i === 0 ? 'cth. Siti Aminah binti Omar' : 'cth. Omar bin Abdullah (arwah)'}
                        onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} error={showErrors ? nameErrors[i] : undefined} maxLength={120} autoComplete="off" />
                      {hint && (
                        <p className="mt-1.5 text-xs text-warn">Maksud anda <button type="button" className="font-bold underline" onClick={() => setNames(names.map((x, j) => (j === i ? hint : x)))}>{hint}</button>?</p>
                      )}
                    </li>
                  )
                })}
              </ol>
              <div className="mt-6 flex justify-between gap-3">
                <Button variant="ghost" onClick={() => go(0)}>Kembali</Button>
                <Button size="lg" onClick={goPayer}>Seterusnya: maklumat pembayar</Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="rounded-card border border-line bg-white p-5 sm:p-6">
              <h2 className="text-lg">3. Maklumat pembayar</h2>
              <p className="mt-1 text-sm text-text-2">Resit, pautan status peribadi dan sijil dihantar ke e-mel ini. Gunakan e-mel yang sama untuk melihat tempahan di "Tempahan saya".</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <TextField className="sm:col-span-2" label="Nama penuh pembayar" value={payer.name} onChange={(e) => setPayer({ ...payer, name: e.target.value })} error={showErrors ? payerErrors.name : undefined} autoComplete="name" required />
                <TextField label="No. telefon bimbit" type="tel" inputMode="tel" placeholder="012-345 6789" value={payer.phone} onChange={(e) => setPayer({ ...payer, phone: e.target.value })} error={showErrors ? payerErrors.phone : undefined} hint="Disimpan dalam format +60" autoComplete="tel" required />
                <div className="hidden sm:block" />
                <TextField label="E-mel" type="email" value={payer.email} onChange={(e) => setPayer({ ...payer, email: e.target.value })} error={showErrors ? payerErrors.email : undefined} autoComplete="email" required />
                <TextField label="Taip semula e-mel" type="email" value={payer.email2} onChange={(e) => setPayer({ ...payer, email2: e.target.value })} onPaste={(e) => e.preventDefault()} error={(showErrors || payer.email2.length >= payer.email.length) && payer.email2 ? payerErrors.email2 : showErrors && !payer.email2 ? 'Taip semula e-mel anda' : undefined} autoComplete="off" required />
              </div>

              <h3 className="mt-6 text-sm font-bold text-text-3">Kod rujukan ejen</h3>
              {referral ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-gold/40 bg-warn-bg p-3 text-sm">
                  <Lock className="size-4 text-warn" aria-hidden /><span className="font-mono font-bold">{referral.code}</span><span>· {referral.orgName}</span><VerifiedAgentChip />
                  <span className="w-full text-xs text-warn">Direkodkan daripada pautan rujukan dan tidak boleh diubah. Harga tidak berubah.</span>
                </div>
              ) : (
                <div className="mt-2">
                  <div className="flex gap-2">
                    <input className="field font-mono uppercase" placeholder="Pilihan, cth. KGS01" value={codeInput} onChange={(e) => { setCodeInput(e.target.value.toUpperCase()); setTyped(null) }} aria-label="Kod rujukan ejen" maxLength={8} />
                    <Button variant="outline" loading={checking} onClick={checkCode}>Semak</Button>
                  </div>
                  {typed && (typed.valid ? <p className="mt-1.5 text-xs font-semibold text-ok">Kod sah: {typed.orgName}</p> : <p className="mt-1.5 text-xs font-semibold text-bad">Kod rujukan tidak sah atau tidak aktif. Tempahan akan direkodkan sebagai carian terus.</p>)}
                  {!typed && <p className="field-hint">Pilihan. Jika organisasi anda memberikan kod, masukkan di sini. Harga tidak berubah.</p>}
                </div>
              )}

              <div className="mt-6 rounded-2xl bg-bg p-4">
                <Checkbox checked={consent} onChange={setConsent} label="Hantar maklumat program qurban akan datang ke e-mel saya" description="Pilihan. Anda boleh berhenti melanggan pada bila-bila masa." />
              </div>
              <div className="mt-6 flex justify-between gap-3">
                <Button variant="ghost" onClick={() => go(1)}>Kembali</Button>
                <Button size="lg" onClick={goReview}>Seterusnya: semak & bayar</Button>
              </div>
            </section>
          )}

          {step === 3 && (
            <>
              <section className="rounded-card border border-line bg-white p-5 sm:p-6">
                <h2 className="text-lg">4. Semak & bayar</h2>
                <h3 className="mt-4 text-sm font-bold text-text-3">Pembayar</h3>
                <DefinitionList items={[['Nama', payer.name], ['E-mel', normaliseEmail(payer.email)], ['Telefon', payer.phone]]} />
                <button type="button" className="mt-1 text-sm font-bold text-forest hover:underline" onClick={() => go(2)}>Ubah maklumat pembayar</button>
                <h3 className="mt-5 text-sm font-bold text-text-3">Nama peserta</h3>
                <ol className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">{names.map((n, i) => <li key={i} className="rounded-xl bg-bg px-3 py-2"><span className="text-text-3">{i + 1}.</span> {n}</li>)}</ol>
                <button type="button" className="mt-2 text-sm font-bold text-forest hover:underline" onClick={() => go(1)}>Ubah nama</button>
              </section>

              <section className="rounded-card border border-line bg-white p-5 sm:p-6">
                <h3 className="text-lg">Kaedah bayaran</h3>
                <p className="mt-1 text-sm font-semibold text-text-2">Bayaran penuh sahaja. Tiada ansuran.</p>
                <fieldset className="mt-3 grid gap-3 sm:grid-cols-2">
                  <legend className="sr-only">Kaedah bayaran</legend>
                  <RadioCard name="method" checked={method === 'FPX'} onSelect={() => setMethod('FPX')} disabled={!settings.data?.fpxEnabled} title={<span className="flex items-center gap-2"><Landmark className="size-4 text-forest" />FPX</span>} description="Perbankan dalam talian" />
                  <RadioCard name="method" checked={method === 'DuitNow QR'} onSelect={() => setMethod('DuitNow QR')} disabled={!settings.data?.duitnowEnabled} title={<span className="flex items-center gap-2"><Smartphone className="size-4 text-forest" />DuitNow QR</span>} description="Imbas dengan aplikasi bank atau e-dompet" />
                </fieldset>
                <p className="mt-3 text-sm text-text-2">Penerima bayaran: <strong className="text-ink">{settings.data?.organiser.name}</strong> (penganjur)</p>
                <div className="mt-5 rounded-2xl bg-bg p-4">
                  <Checkbox checked={wakalah} onChange={(v) => { setWakalah(v); setSubmitErr(null) }} label={<><strong>Wakalah.</strong> Saya mewakilkan penganjur untuk melaksanakan qurban ini bagi pihak nama-nama di atas.</>} />
                </div>
                <AntiScamNotice className="mt-4" />
                {submitErr && <Alert tone="bad" className="mt-4">{submitErr}</Alert>}
                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  <Button variant="ghost" onClick={() => go(2)}>Kembali</Button>
                  <Button variant="accent" size="lg" loading={submitting} onClick={pay} icon={<ShieldCheck className="size-5" />}>Bayar {money(total)}</Button>
                </div>
              </section>
            </>
          )}
        </div>
        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">{summary}</aside>
      </div>

      <SavedNamesModal open={pickFor != null} onClose={() => setPickFor(null)} exclude={names} defaultEmail={payer.email}
        onPick={(s) => { const idx = pickFor ?? 0; setNames(names.map((x, j) => (j === idx ? s : x))); const nextEmpty = names.findIndex((x, j) => j > idx && !x.trim()); setPickFor(nextEmpty >= 0 ? nextEmpty : null) }} />
    </div>
  )
}
