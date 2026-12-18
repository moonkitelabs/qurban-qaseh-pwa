import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CheckCircle2, Clock, Mail, ShieldCheck, Wand2 } from 'lucide-react'
import { useApi, useOrganisationProfile } from '@/app/query'
import { AgentPageEditor, AgentPagePreview, PageFlags, PreviewButton } from '@/components/AgentPageEditor'
import { UploaderContext } from '@/components/editors'
import { emptyPageContent, monogramLogo, pageFlags, validatePageContent } from '@/lib/agentPage'
import { IconBadge } from '@/components/ContentIcon'
import { api, ApiError, type AgentApplicationInput, type AgentDocType, type OrgType } from '@/api'
import { Seo } from '@/components/Seo'
import { FileUploadMock } from '@/components/inputs'
import { Alert, Button, ButtonLink, Card, Checkbox, SelectField, Stepper, TextField, cx } from '@/components/ui'
import { AGENT_CODE_RE } from '@/lib/validators'
import { ORG_TYPES, orgTypeLabel } from '@/lib/format'
import { brand } from '@/brand'

const STATES = ['Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis', 'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu', 'W.P. Kuala Lumpur', 'W.P. Labuan', 'W.P. Putrajaya']
const DOCS: { type: AgentDocType; label: string; hint: string; required?: boolean }[] = [
  { type: 'registration_cert', label: 'Sijil pendaftaran organisasi', hint: 'SSM, ROS, SKM atau surat pelantikan jawatankuasa masjid', required: true },
  { type: 'bank_statement', label: 'Penyata bank organisasi', hint: 'Akaun atas nama organisasi, untuk bayaran komisen', required: true },
  { type: 'authority_letter', label: 'Surat kuasa atau resolusi mesyuarat', hint: 'Melantik organisasi sebagai ejen dan menamakan orang hubungan' },
]
const ORG_HINT: Record<OrgType, { reg: string; regLabel: string; name: string }> = {
  yayasan: { regLabel: 'No. pendaftaran SSM / ROS', reg: 'cth. 201901012345 (1234567-X)', name: 'Yayasan ...' },
  koperasi: { regLabel: 'No. pendaftaran SKM', reg: 'cth. SEL-2-0123', name: 'Koperasi ... Berhad' },
  ngo: { regLabel: 'No. pendaftaran ROS / SSM', reg: 'cth. PPM-001-10-12345678', name: 'Pertubuhan ...' },
  persatuan: { regLabel: 'No. pendaftaran ROS', reg: 'cth. PPM-012-14-01022015', name: 'Persatuan ...' },
  qariah_masjid: { regLabel: 'No. surat pelantikan / pendaftaran masjid', reg: 'cth. MAIS/JK/2024/0456', name: 'Qariah Masjid ...' },
  lain_lain: { regLabel: 'No. pendaftaran organisasi', reg: 'SSM, ROS atau badan berkaitan', name: 'Nama organisasi' },
}
const STEPS = ['Jenis organisasi', 'Organisasi', 'Halaman ejen', 'Hubungan & bank', 'Dokumen & terma']
const LAST = STEPS.length - 1
const PAGE_FIELDS = ['logoUrl', 'tagline', 'message', 'signatory', 'programmes', 'gallery', 'whatsapp', 'socials']
const suggest = (name: string) => {
  const words = name.replace(/\bBerhad\b|\bBhd\b/gi, '').split(/\s+/).filter((w) => w && /^[A-Za-z]/.test(w) && !/^(dan|di|ke|negeri|taman)$/i.test(w))
  return words.map((w) => w[0]).join('').toUpperCase().slice(0, 3) + '06'
}
type Form = Omit<AgentApplicationInput, 'documents' | 'termsAccepted' | 'estMembers' | 'orgType'> & { orgType: OrgType | ''; estMembers: string; docs: Partial<Record<AgentDocType, string>>; terms: boolean }
const EMPTY: Form = { orgType: '', orgName: '', registrationNo: '', state: '', estMembers: '', suggestedCode: '', contact: { name: '', position: '', phone: '', email: '' }, bankName: '', bankAccount: '', bankAccountHolder: '', docs: {}, terms: false, page: emptyPageContent() }
const SAMPLE: Form = { orgType: 'persatuan', orgName: 'Persatuan Penduduk Taman Melati', registrationNo: 'PPM-014-10-22032011', state: 'W.P. Kuala Lumpur', estMembers: '850', suggestedCode: 'PTM06', contact: { name: 'Rosli bin Hamzah', position: 'Setiausaha', phone: '019-9123456', email: 'setiausaha@ppmelati.org.my' }, bankName: 'Bank Islam', bankAccount: '14023010045671', bankAccountHolder: 'Persatuan Penduduk Taman Melati', docs: { registration_cert: 'sijil_ros_PPTM.pdf', bank_statement: 'penyata_bank_nov2026.pdf', authority_letter: 'minit_mesyuarat_agen_2026.pdf' }, terms: true,
  page: {
    ...emptyPageContent(), logoUrl: monogramLogo('PTM'),
    tagline: 'Persatuan penduduk Taman Melati: qurban bersama jiran dan keluarga, untuk ummah di Chad.',
    message: 'Setiap tahun penduduk bergotong-royong untuk ibadah korban di surau taman. Tahun ini kami berkongsi program qurban luar negara supaya daging sampai kepada keluarga yang benar-benar memerlukan. Tempah sendiri di laman ini; persatuan tidak mengutip wang.',
    signatory: { name: 'Rosli bin Hamzah', position: 'Setiausaha' },
  } }

function Received() {
  const s = (useLocation().state ?? {}) as { code?: string; orgName?: string; email?: string }
  return (
    <div className="container-page max-w-2xl py-12">
      <Seo title="Permohonan ejen diterima" noindex />
      <Card className="p-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-ok-bg text-ok"><CheckCircle2 className="size-8" /></span>
        <h1 className="mt-4 text-2xl font-extrabold">Permohonan diterima</h1>
        <p className="mt-2 text-text-2">{s.orgName ?? 'Permohonan anda'}{s.code && <> · kod dicadangkan <span className="font-mono font-bold text-ink">{s.code}</span></>}</p>
        <ol className="mx-auto mt-6 max-w-sm space-y-3 text-left text-sm">
          <li className="flex gap-3"><Clock className="size-5 shrink-0 text-warn" /><span><strong>Semakan Platform Admin</strong><br /><span className="text-text-2">No. pendaftaran, akaun bank dan dokumen organisasi disemak, biasanya dalam 3 hari bekerja.</span></span></li>
          <li className="flex gap-3"><Mail className="size-5 shrink-0 text-forest" /><span><strong>E-mel kelulusan</strong><br /><span className="text-text-2">Dihantar ke {s.email ?? 'e-mel orang hubungan'} bersama butiran log masuk portal ejen.</span></span></li>
          <li className="flex gap-3"><ShieldCheck className="size-5 shrink-0 text-ok" /><span><strong>Pautan aktif</strong><br /><span className="text-text-2">Halaman ejen anda diterbitkan, dan pautan rujukan serta kod QR berfungsi selepas diluluskan.</span></span></li>
        </ol>
        <Alert className="mt-6 text-left">Demo: tukar ke persona <strong>Platform Admin</strong> dan buka Kelulusan ejen untuk meluluskan permohonan ini.</Alert>
        <div className="mt-6 flex flex-wrap justify-center gap-2"><ButtonLink to="/admin/kelulusan">Ke Kelulusan ejen (demo)</ButtonLink><ButtonLink to="/" variant="ghost">Laman utama</ButtonLink></div>
      </Card>
    </div>
  )
}

export default function AgentApply() {
  const loc = useLocation()
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [f, setF] = useState<Form>(EMPTY)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [topErr, setTopErr] = useState<string | null>(null)
  const [pageErr, setPageErr] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState(false)
  const prof = useOrganisationProfile()
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  if (loc.pathname.endsWith('/diterima')) return <Received />
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const setC = (k: keyof Form['contact'], v: string) => setF((x) => ({ ...x, contact: { ...x.contact, [k]: v } }))

  const check = (s: number) => {
    const e: Record<string, string> = {}
    if (s === 0 && !f.orgType) e.orgType = 'Pilih jenis organisasi'
    if (s === 1) {
      if (!f.orgName.trim()) e.orgName = 'Wajib diisi'
      if (!f.registrationNo.trim()) e.registrationNo = 'Wajib diisi'
      if (!f.state) e.state = 'Pilih negeri'
      if (!Number(f.estMembers)) e.estMembers = 'Masukkan anggaran'
      if (!AGENT_CODE_RE.test(f.suggestedCode)) e.suggestedCode = '4–8 huruf besar dan nombor'
    }
    if (s === 2) {
      const pe = validatePageContent(f.page)
      setPageErr(pe)
      if (Object.keys(pe).length) e.page = 'Sila lengkapkan halaman ejen'
    }
    if (s === 3) {
      if (!f.contact.name.trim()) e.name = 'Wajib diisi'
      if (!f.contact.position.trim()) e.position = 'Wajib diisi'
      if (!/^01\d-?\d{7,8}$/.test(f.contact.phone.replace(/\s/g, ''))) e.phone = 'Contoh: 012-3456789'
      if (!/^\S+@\S+\.\S+$/.test(f.contact.email)) e.email = 'E-mel tidak sah'
      if (!f.bankName) e.bankName = 'Pilih bank'
      if (f.bankAccount.length < 8) e.bankAccount = 'No. akaun tidak sah'
      if (!f.bankAccountHolder.trim()) e.bankAccountHolder = 'Wajib diisi'
      else if (f.bankAccountHolder.trim().toLowerCase() !== f.orgName.trim().toLowerCase()) e.bankAccountHolder = 'Akaun mesti atas nama organisasi yang sama'
    }
    if (s === 4) {
      if (!f.docs.registration_cert || !f.docs.bank_statement) e.documents = 'Sijil pendaftaran dan penyata bank organisasi wajib dimuat naik'
      if (!f.terms) e.termsAccepted = 'Sila bersetuju dengan terma ejen'
    }
    setErr(e); return !Object.keys(e).length
  }
  const next = () => { if (check(step)) { setStep(step + 1); window.scrollTo({ top: 0 }) } }
  const submit = async () => {
    if (!check(LAST)) return
    setBusy(true); setTopErr(null)
    try {
      const r = await api.agents.applyAsAgent({ ...f, page: f.page, orgType: f.orgType as OrgType, estMembers: Number(f.estMembers), documents: Object.entries(f.docs).filter(([, v]) => v).map(([type, fileName]) => ({ type: type as AgentDocType, fileName: fileName! })), termsAccepted: f.terms })
      nav('/agen/daftar/diterima', { state: { code: r.code, orgName: f.orgName, email: f.contact.email } })
    } catch (e) {
      if (e instanceof ApiError && e.fields) {
        setErr(e.fields)
        const pf = Object.fromEntries(Object.entries(e.fields).filter(([k]) => PAGE_FIELDS.includes(k)))
        setPageErr(pf)
        if (e.fields.suggestedCode) setStep(1)
        else if (Object.keys(pf).length) setStep(2)
      }
      setTopErr(e instanceof Error ? e.message : 'Ralat')
    } finally { setBusy(false) }
  }

  return (
    <div className="container-page max-w-3xl py-10">
      <Seo title="Mohon jadi ejen" path="/agen/daftar" description={`Yayasan, koperasi, NGO, persatuan dan qariah masjid berdaftar boleh memohon menjadi ejen ${brand.name} dan menerima komisen atas tempahan yang dirujuk.`} />
      <p className="eyebrow">Untuk organisasi berdaftar</p>
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-3xl font-extrabold">Mohon jadi ejen</h1>
        <Button size="sm" variant="ghost" icon={<Wand2 className="size-4" />} onClick={() => { setF(SAMPLE); setErr({}); setPageErr({}) }}>Isi contoh (demo)</Button></div>
      <p className="mt-2 text-text-2">Ejen berkongsi pautan dan kod QR kepada ahli dan komuniti organisasi, dan menerima komisen atas tempahan yang dibayar. Ejen tidak menempah bagi pihak orang lain dan tidak sekali-kali menerima wang qurban. Individu tidak layak menjadi ejen.</p>
      {step === 0 && !!prof.data?.agentBenefits.length && (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {prof.data.agentBenefits.map((b) => (
            <li key={b.title} className="flex gap-3 rounded-xl border border-line bg-white p-4"><IconBadge name={b.icon} tone="soft" /><div><p className="font-bold">{b.title}</p><p className="mt-0.5 text-sm text-text-2">{b.text}</p></div></li>
          ))}
        </ul>
      )}
      <div className="mt-6"><Stepper steps={STEPS} current={step} /></div>
      {topErr && <Alert tone="bad" className="mt-5">{topErr}</Alert>}
      <Card className="mt-6 p-6">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-lg">Jenis organisasi anda</h2>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Jenis organisasi">
              {ORG_TYPES.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={f.orgType === t} onClick={() => { set('orgType', t); setErr({}) }}
                  className={cx('min-h-11 rounded-full border px-4 text-sm font-bold transition', f.orgType === t ? 'border-forest bg-forest text-white' : 'border-line bg-white text-ink hover:border-forest')}>{orgTypeLabel[t]}</button>
              ))}
            </div>
            {err.orgType && <p className="field-error">{err.orgType}</p>}
            <p className="text-sm text-text-3">Organisasi mesti berdaftar secara sah dan mempunyai akaun bank atas nama organisasi.</p>
            <div className="flex justify-end"><Button onClick={next}>Teruskan</Button></div>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="sm:col-span-2"><span className="rounded-full bg-soft px-3 py-1 text-xs font-bold text-forest">{f.orgType ? orgTypeLabel[f.orgType] : '-'}</span></p>
            <TextField className="sm:col-span-2" label="Nama organisasi" value={f.orgName} error={err.orgName} onChange={(e) => { set('orgName', e.target.value); if (!f.suggestedCode || f.suggestedCode === suggest(f.orgName)) set('suggestedCode', suggest(e.target.value)) }} placeholder={f.orgType ? ORG_HINT[f.orgType].name : ''} />
            <TextField className="font-mono sm:col-span-2" label={f.orgType ? ORG_HINT[f.orgType].regLabel : 'No. pendaftaran'} value={f.registrationNo} error={err.registrationNo} onChange={(e) => set('registrationNo', e.target.value)} hint={`${f.orgType ? ORG_HINT[f.orgType].reg : ''} · SSM, ROS, SKM atau surat pelantikan masjid`} />
            <SelectField label="Negeri" value={f.state} error={err.state} onChange={(e) => set('state', e.target.value)}><option value="">Pilih negeri</option>{STATES.map((s) => <option key={s}>{s}</option>)}</SelectField>
            <TextField label="Anggaran ahli / saiz komuniti" inputMode="numeric" value={f.estMembers} error={err.estMembers} onChange={(e) => set('estMembers', e.target.value.replace(/\D/g, ''))} />
            <TextField label="Kod ejen dicadangkan" value={f.suggestedCode} error={err.suggestedCode} onChange={(e) => set('suggestedCode', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={8} className="font-mono" hint={`Pautan halaman anda: ${brand.domain}/e/${f.suggestedCode || 'KOD'}`} />
          </div>
        )}
        {step === 2 && (
          <UploaderContext.Provider value={api.uploads.uploadApplicationFile}>
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg">Halaman {brand.agentLabel.toLowerCase()} anda</h2>
                  <p className="mt-1 max-w-xl text-sm text-text-2">Pautan rujukan anda membuka halaman ini: <span className="font-mono font-bold text-ink">{brand.domain}/e/{f.suggestedCode || 'KOD'}</span>. Ia disemak bersama permohonan dan diterbitkan apabila diluluskan. Logo dan slogan wajib; yang lain boleh dikemas kini kemudian.</p>
                </div>
                <PreviewButton onClick={() => setPreview(true)} />
              </div>
              {err.page && <Alert tone="bad">{err.page}</Alert>}
              <PageFlags flags={pageFlags(f.page)} />
              <AgentPageEditor value={f.page} onChange={(page) => set('page', page)} errors={pageErr} programmes={progs.data ?? []} />
            </div>
            <AgentPagePreview open={preview} onClose={() => setPreview(false)} content={f.page} programmes={progs.data ?? []}
              meta={{ code: f.suggestedCode || 'KOD', orgName: f.orgName || 'Nama organisasi', orgType: (f.orgType || 'lain_lain') as OrgType, state: f.state || 'Negeri' }} />
          </UploaderContext.Provider>
        )}
        {step === 3 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="font-bold sm:col-span-2">Orang hubungan</p>
            <TextField label="Nama" value={f.contact.name} error={err.name} onChange={(e) => setC('name', e.target.value)} />
            <TextField label="Jawatan" value={f.contact.position} error={err.position} onChange={(e) => setC('position', e.target.value)} />
            <TextField label="Telefon" inputMode="tel" value={f.contact.phone} error={err.phone} onChange={(e) => setC('phone', e.target.value)} />
            <TextField label="E-mel" type="email" value={f.contact.email} error={err.email} onChange={(e) => setC('email', e.target.value)} />
            <p className="mt-2 font-bold sm:col-span-2">Akaun bank organisasi (untuk komisen)</p>
            <SelectField label="Bank" value={f.bankName} error={err.bankName} onChange={(e) => set('bankName', e.target.value)}><option value="">Pilih bank</option>{['Maybank', 'CIMB Bank', 'Bank Islam', 'Bank Rakyat', 'RHB Bank', 'Public Bank', 'Bank Muamalat', 'AmBank', 'Affin Bank', 'BSN', 'Agrobank'].map((b) => <option key={b}>{b}</option>)}</SelectField>
            <TextField label="No. akaun" inputMode="numeric" value={f.bankAccount} error={err.bankAccount} onChange={(e) => set('bankAccount', e.target.value.replace(/\D/g, ''))} className="font-mono" />
            <TextField className="sm:col-span-2" label="Nama pemegang akaun" value={f.bankAccountHolder} error={err.bankAccountHolder} onChange={(e) => set('bankAccountHolder', e.target.value)} hint="Mesti atas nama organisasi, bukan individu" />
          </div>
        )}
        {step === 4 && (
          <div className="space-y-4">
            {DOCS.map((d) => <FileUploadMock key={d.type} label={d.label} hint={d.hint} required={d.required} value={f.docs[d.type] ?? null} onChange={(v) => set('docs', { ...f.docs, [d.type]: v ?? undefined })} />)}
            {err.documents && <p className="field-error">{err.documents}</p>}
            <Checkbox checked={f.terms} onChange={(v) => set('terms', v)} label={<>Saya bersetuju dengan <Link to="/polisi/terma-agen" target="_blank" className="font-bold text-forest underline">terma ejen</Link>, termasuk tidak sekali-kali mengutip bayaran qurban daripada orang ramai. Semua bayaran dibuat terus kepada penganjur.</>} />
            {err.termsAccepted && <p className="field-error">{err.termsAccepted}</p>}
          </div>
        )}
        {step > 0 && (
          <div className="mt-6 flex justify-between gap-2 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => setStep(step - 1)}>Kembali</Button>
            {step < LAST ? <Button onClick={next}>Seterusnya</Button> : <Button loading={busy} onClick={submit}>Hantar permohonan</Button>}
          </div>
        )}
      </Card>
    </div>
  )
}
