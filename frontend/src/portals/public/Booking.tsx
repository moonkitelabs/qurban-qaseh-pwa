import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { BadgeCheck, History, Lightbulb, Lock, Minus, Plus, ShieldCheck, Smartphone, Landmark, UserRound } from 'lucide-react'
import { api, ApiError, type PackageType, type PaymentMethod, type ReferralCheck } from '@/api'
import { useApi } from '@/app/query'
import { useReferral } from '@/app/hooks'
import { Seo } from '@/components/Seo'
import { AntiScamNotice, VerifiedAgentChip, VerifiedMemberChip } from '@/components/domain'
import { Alert, Button, Checkbox, DefinitionList, ErrorState, Modal, RadioCard, Skeleton, Stepper, TextField, cx, toast } from '@/components/ui'
import { money, packageLabel } from '@/lib/format'
import { namesFor } from '@/lib/allocation'
import { nameValid, spellingHint, EMAIL_RE } from '@/lib/validators'
import { clearReferral, setReferralNotice } from '@/lib/referral'

const STEPS = ['Keahlian disahkan', 'Pilih pakej', 'Nama peserta', 'Semak & bayar', 'Bayaran']

export default function Booking() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const prog = useApi(['programme', slug], () => api.programmes.getProgramme(slug))
  const me = useApi(['me'], api.members.getMe)
  const saved = useApi(['saved-names'], api.members.getSavedNames)
  const settings = useApi(['public-settings'], api.settings.getPublicSettings)
  const { referral } = useReferral()

  const [step, setStep] = useState(1)
  const [pkg, setPkg] = useState<PackageType>((params.get('pakej') as PackageType) || 'bahagian_lembu')
  const [qty, setQty] = useState(1)
  const [names, setNames] = useState<string[]>([''])
  const [showErrors, setShowErrors] = useState(false)
  const [pickFor, setPickFor] = useState<number | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('FPX')
  const [wakalah, setWakalah] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [typed, setTyped] = useState<ReferralCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [emailModal, setEmailModal] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitErr, setSubmitErr] = useState<string | null>(null)

  // Rebook: pre-fill names from a past booking
  const rebookRef = params.get('rebook')
  useEffect(() => {
    if (!rebookRef) return
    api.members.getRebookTemplate(rebookRef).then((t) => {
      setPkg(t.packageType as PackageType)
      setQty(t.packageType === 'seekor_lembu' ? 1 : Math.min(t.names.length, t.packageType === 'kambing' ? 5 : 6))
      setNames(t.names)
      toast.info('Nama daripada tempahan lepas telah diisi')
    }).catch(() => undefined)
  }, [rebookRef])

  const needed = namesFor(pkg, qty)
  useEffect(() => { setNames((n) => (n.length === needed ? n : Array.from({ length: needed }, (_, i) => n[i] ?? ''))) }, [needed])

  // Re-validate a link referral when reaching review (the agent may have been suspended since).
  useEffect(() => {
    if (step !== 3 || !referral) return
    api.agents.validateReferralCode(referral.code).then((r) => { if (!r.valid) { clearReferral(); setReferralNotice(referral.code) } }).catch(() => undefined)
  }, [step, referral])

  const p = prog.data
  const pk = p?.packages.find((x) => x.type === pkg)
  const total = pk ? pk.priceSen * qty : 0
  const nameErrors = names.map((n) => (!nameValid(n) ? 'Masukkan nama penuh (sekurang-kurangnya 3 aksara)' : null))
  const refCode = referral?.code ?? (typed?.valid ? typed.code : null)
  const savedNames = useMemo(() => (saved.data ?? []).filter((s) => !names.includes(s)), [saved.data, names])

  if (prog.isLoading || me.isLoading) return <div className="container-page py-10"><Skeleton className="h-10 w-80" /><Skeleton className="mt-6 h-96" /></div>
  if (prog.error || !p) return <ErrorState error={prog.error} onRetry={() => prog.refetch()} />
  if (me.error || !me.data) return <ErrorState error={me.error} onRetry={() => me.refetch()} />
  const m = me.data
  if (p.isClosed || p.isFull) return (
    <div className="container-page max-w-xl py-12"><Alert tone="bad" title={p.isFull ? 'Kuota penuh' : 'Tempahan ditutup'}>{p.title} tidak lagi menerima tempahan.</Alert><Button className="mt-4" onClick={() => nav('/program')}>Lihat program lain</Button></div>
  )

  const left = (t: PackageType) => { const x = p.packages.find((y) => y.type === t)!; return x.quota - x.sold - x.held }
  const maxQty = Math.min(pkg === 'kambing' ? 5 : 6, left(pkg))

  const goNames = () => { if (left(pkg) < qty) { toast.bad('Kuota tidak mencukupi'); return } setStep(2); setShowErrors(false); window.scrollTo(0, 0) }
  const goReview = () => { setShowErrors(true); if (nameErrors.some(Boolean)) { toast.bad('Sila lengkapkan semua nama peserta'); return } setStep(3); window.scrollTo(0, 0) }

  const checkCode = async () => {
    if (!codeInput.trim()) return
    setChecking(true)
    try { setTyped(await api.agents.validateReferralCode(codeInput)) } finally { setChecking(false) }
  }

  const pay = async () => {
    if (!wakalah) { setSubmitErr('Sila tandakan persetujuan wakalah.'); return }
    setSubmitting(true); setSubmitErr(null)
    try {
      const r = await api.bookings.createBooking({ programmeSlug: p.slug, packageType: pkg, quantity: qty, participants: names, paymentMethod: method, referralCode: refCode, wakalahAccepted: wakalah })
      nav(r.paymentUrl)
    } catch (e) {
      setSubmitErr(e instanceof ApiError ? e.message : 'Ralat tidak dijangka.')
    } finally { setSubmitting(false) }
  }

  const summary = (
    <div className="rounded-card border border-line bg-white p-5">
      <p className="eyebrow">Ringkasan tempahan</p>
      <p className="mt-1 font-extrabold">{p.title}</p>
      <p className="text-sm text-text-2">{p.country} · Aidiladha {p.season}</p>
      <DefinitionList className="mt-3" items={[
        ['Pakej', packageLabel[pkg]],
        ['Kuantiti', pkg === 'seekor_lembu' ? '1 ekor (7 nama)' : `${qty} × ${money(pk!.priceSen)}`],
        ['Nama peserta', `${names.filter((n) => n.trim()).length} / ${needed}`],
        ...(refCode ? [['Kod rujukan', refCode] as [string, string]] : []),
      ]} />
      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
        <span className="font-bold">Jumlah bayaran penuh</span>
        <span className="text-2xl font-extrabold text-forest">{money(total)}</span>
      </div>
      <p className="mt-1 text-xs text-text-3">Penerima: {settings.data?.organiser.name}</p>
    </div>
  )

  return (
    <div className="container-page py-8">
      <Seo title={`Tempah · ${p.title}`} noindex />
      <div className="mb-6">
        <p className="eyebrow">{p.title}</p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">Tempahan qurban</h1>
        <div className="mt-4"><Stepper steps={STEPS} current={step} /></div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          {step === 1 && (
            <section className="rounded-card border border-line bg-white p-5 sm:p-6">
              <h2 className="text-lg font-extrabold">1. Pilih pakej</h2>
              <fieldset className="mt-4 space-y-3">
                <legend className="sr-only">Pakej</legend>
                {p.packages.map((x) => (
                  <RadioCard key={x.type} name="pkg" checked={pkg === x.type} onSelect={() => { setPkg(x.type); setQty(1) }} disabled={left(x.type) <= 0}
                    title={packageLabel[x.type]} description={x.type === 'seekor_lembu' ? '7 nama peserta · tag haiwan khas' : x.type === 'bahagian_lembu' ? 'Satu nama bagi setiap bahagian, 1 hingga 6 bahagian' : 'Satu nama bagi setiap ekor'}
                    right={<><span className="block font-extrabold text-forest">{money(x.priceSen)}</span><span className="text-xs text-text-3">{left(x.type) > 0 ? `${left(x.type)} lagi` : 'Penuh'}</span></>} />
                ))}
              </fieldset>
              {pkg !== 'seekor_lembu' && (
                <div className="mt-5 flex items-center justify-between rounded-xl bg-bg p-4">
                  <div><p className="font-bold">Kuantiti</p><p className="text-sm text-text-3">{pkg === 'bahagian_lembu' ? 'Bahagian (maksimum 6)' : 'Ekor (maksimum 5)'}</p></div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="grid size-11 place-items-center rounded-full border border-line bg-white disabled:opacity-40" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Kurangkan"><Minus className="size-4" /></button>
                    <span className="w-8 text-center text-xl font-extrabold" aria-live="polite">{qty}</span>
                    <button type="button" className="grid size-11 place-items-center rounded-full border border-line bg-white disabled:opacity-40" onClick={() => setQty(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} aria-label="Tambah"><Plus className="size-4" /></button>
                  </div>
                </div>
              )}
              {pkg === 'bahagian_lembu' && qty === 7 && <Alert className="mt-3">Untuk 7 bahagian, pilih pakej seekor lembu.</Alert>}
              <div className="mt-6 flex justify-end"><Button variant="primary" size="lg" onClick={goNames}>Seterusnya: nama peserta</Button></div>
            </section>
          )}

          {step === 2 && (
            <section className="rounded-card border border-line bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold">2. Nama peserta</h2>
                  <p className="mt-1 text-sm text-text-2">{needed} nama · satu bagi setiap {pkg === 'kambing' ? 'ekor' : 'bahagian'}. Peserta boleh ahli keluarga atau arwah dan tidak perlu menjadi ahli ANGKASA.</p>
                </div>
                {!!saved.data?.length && <Button variant="outline" size="sm" icon={<History className="size-4" />} onClick={() => setPickFor(names.findIndex((n) => !n.trim()) >= 0 ? names.findIndex((n) => !n.trim()) : 0)}>Pilih daripada nama lama</Button>}
              </div>
              <p className="mt-3 flex gap-2 rounded-xl bg-soft p-3 text-sm text-ink"><Lightbulb className="size-4 shrink-0 text-forest" aria-hidden />Nama bin/binti Nama Bapa; tambah (arwah) jika telah meninggal dunia.</p>
              <ol className="mt-4 space-y-4">
                {names.map((n, i) => {
                  const hint = n.trim() ? spellingHint(n) : null
                  return (
                    <li key={i}>
                      <div className="flex items-end gap-2">
                        <TextField className="flex-1" label={`Nama peserta ${i + 1}${pkg !== 'kambing' ? ` · bahagian ${i + 1}` : ''}`} value={n} placeholder={i === 0 ? 'cth. Siti Aminah binti Omar' : 'cth. Omar bin Abdullah (arwah)'}
                          onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} error={showErrors ? nameErrors[i] : undefined} maxLength={120} autoComplete="off" />
                        {i === 0 && <Button variant="outline" className="mb-px shrink-0" icon={<UserRound className="size-4" />} onClick={() => setNames(names.map((x, j) => (j === 0 ? m.fullName : x)))}>Guna nama saya</Button>}
                      </div>
                      {hint && (
                        <p className="mt-1.5 text-xs text-warn">Maksud anda <button type="button" className="font-bold underline" onClick={() => setNames(names.map((x, j) => (j === i ? hint : x)))}>{hint}</button>?</p>
                      )}
                      {!!savedNames.length && !n.trim() && <button type="button" className="mt-1 text-xs font-bold text-forest hover:underline" onClick={() => setPickFor(i)}>Pilih daripada nama lama</button>}
                    </li>
                  )
                })}
              </ol>
              <div className="mt-6 flex justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(1)}>Kembali</Button>
                <Button size="lg" onClick={goReview}>Seterusnya: semak & bayar</Button>
              </div>
            </section>
          )}

          {step === 3 && (
            <>
              <section className="rounded-card border border-line bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold">3. Semak & bayar</h2><VerifiedMemberChip /></div>
                <h3 className="mt-4 text-sm font-bold text-text-3">Penempah (ahli ANGKASA)</h3>
                <DefinitionList items={[['Nama', m.fullName], ['No. keahlian', <span className="font-mono">{m.membershipNo}</span>], ['Koperasi', m.koperasi ?? '-'],
                  ['E-mel resit', <span className="inline-flex flex-wrap items-center justify-end gap-2">{m.receiptEmail}<button type="button" className="text-xs font-bold text-forest underline" onClick={() => { setNewEmail(m.receiptEmail); setEmailModal(true) }}>Tukar e-mel</button></span>], ['Telefon', m.phone]]} />
                <h3 className="mt-5 text-sm font-bold text-text-3">Nama peserta</h3>
                <ol className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">{names.map((n, i) => <li key={i} className="rounded-lg bg-bg px-3 py-2"><span className="text-text-3">{i + 1}.</span> {n}</li>)}</ol>
                <button type="button" className="mt-2 text-sm font-bold text-forest hover:underline" onClick={() => setStep(2)}>Ubah nama</button>

                <h3 className="mt-5 text-sm font-bold text-text-3">Kod rujukan agen</h3>
                {referral ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-gold/40 bg-warn-bg p-3 text-sm">
                    <Lock className="size-4 text-warn" aria-hidden /><span className="font-mono font-bold">{referral.code}</span><span>· {referral.orgName}</span><VerifiedAgentChip />
                    <span className="w-full text-xs text-warn">Direkodkan daripada pautan rujukan. Harga tidak berubah.</span>
                  </div>
                ) : (
                  <div className="mt-2">
                    <div className="flex gap-2">
                      <input className="field font-mono uppercase" placeholder="Pilihan, cth. KGS01" value={codeInput} onChange={(e) => { setCodeInput(e.target.value.toUpperCase()); setTyped(null) }} aria-label="Kod rujukan agen" maxLength={8} />
                      <Button variant="outline" loading={checking} onClick={checkCode}>Semak</Button>
                    </div>
                    {typed && (typed.valid ? <p className="mt-1.5 text-xs font-semibold text-ok">Kod sah: {typed.orgName}</p> : <p className="mt-1.5 text-xs font-semibold text-bad">Kod rujukan tidak sah atau tidak aktif. Tempahan akan direkodkan sebagai carian terus.</p>)}
                    {!typed && <p className="field-hint">Jika koperasi anda memberikan kod, masukkan di sini. Harga tidak berubah.</p>}
                  </div>
                )}
              </section>

              <section className="rounded-card border border-line bg-white p-5 sm:p-6">
                <h3 className="font-extrabold">Kaedah bayaran</h3>
                <p className="mt-1 text-sm font-semibold text-text-2">Bayaran penuh sahaja. Tiada ansuran.</p>
                <fieldset className="mt-3 grid gap-3 sm:grid-cols-2">
                  <legend className="sr-only">Kaedah bayaran</legend>
                  <RadioCard name="method" checked={method === 'FPX'} onSelect={() => setMethod('FPX')} disabled={!settings.data?.fpxEnabled} title={<span className="flex items-center gap-2"><Landmark className="size-4 text-forest" />FPX</span>} description="Perbankan dalam talian" />
                  <RadioCard name="method" checked={method === 'DuitNow QR'} onSelect={() => setMethod('DuitNow QR')} disabled={!settings.data?.duitnowEnabled} title={<span className="flex items-center gap-2"><Smartphone className="size-4 text-forest" />DuitNow QR</span>} description="Imbas dengan aplikasi bank atau e-dompet" />
                </fieldset>
                <div className="mt-5 rounded-xl bg-bg p-4">
                  <Checkbox checked={wakalah} onChange={(v) => { setWakalah(v); setSubmitErr(null) }} label={<><strong>Wakalah.</strong> Saya mewakilkan penganjur untuk melaksanakan qurban ini bagi pihak nama-nama di atas.</>} />
                </div>
                <AntiScamNotice className="mt-4" />
                {submitErr && <Alert tone="bad" className="mt-4">{submitErr}</Alert>}
                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  <Button variant="ghost" onClick={() => setStep(2)}>Kembali</Button>
                  <Button variant="accent" size="lg" loading={submitting} onClick={pay} icon={<ShieldCheck className="size-5" />}>Bayar {money(total)}</Button>
                </div>
              </section>
            </>
          )}
        </div>
        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          {summary}
          <div className="flex items-center gap-2 rounded-xl bg-ok-bg px-4 py-3 text-sm text-ok"><BadgeCheck className="size-4 shrink-0" aria-hidden /><span><strong>{m.fullName}</strong> · {m.membershipNo}</span></div>
        </aside>
      </div>

      <Modal open={pickFor != null} onClose={() => setPickFor(null)} title="Pilih daripada nama lama">
        <p className="mb-3 text-sm text-text-2">Nama daripada tempahan anda sebelum ini. Pilih untuk mengisi nama peserta {pickFor != null ? pickFor + 1 : ''}.</p>
        {savedNames.length ? (
          <ul className="space-y-2">
            {savedNames.map((s) => (
              <li key={s}><button type="button" className="flex min-h-11 w-full items-center rounded-xl border border-line px-3 text-left text-sm font-semibold hover:border-forest hover:bg-soft"
                onClick={() => { const idx = pickFor ?? 0; setNames(names.map((x, j) => (j === idx ? s : x))); const nextEmpty = names.findIndex((x, j) => j > idx && !x.trim()); setPickFor(nextEmpty >= 0 ? nextEmpty : null) }}>{s}</button></li>
            ))}
          </ul>
        ) : <p className="text-sm text-text-3">Semua nama lama telah digunakan.</p>}
      </Modal>

      <Modal open={emailModal} onClose={() => setEmailModal(false)} title="Tukar e-mel resit" footer={<>
        <Button variant="ghost" onClick={() => setEmailModal(false)}>Batal</Button>
        <Button disabled={!EMAIL_RE.test(newEmail)} onClick={async () => { await api.members.updateMe({ receiptEmail: newEmail }); await me.refetch(); setEmailModal(false); toast.ok('E-mel resit dikemas kini') }}>Simpan</Button>
      </>}>
        <TextField label="E-mel resit baharu" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} error={newEmail && !EMAIL_RE.test(newEmail) ? 'E-mel tidak sah' : undefined} />
        <p className={cx('mt-2 text-xs text-text-3')}>Resit dan pautan status akan dihantar ke e-mel ini. E-mel dalam rekod ANGKASA tidak berubah.</p>
      </Modal>
    </div>
  )
}
