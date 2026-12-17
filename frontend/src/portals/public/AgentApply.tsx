import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CheckCircle2, Clock, Mail, ShieldCheck, Wand2, XCircle } from 'lucide-react'
import { api, ApiError, type AgentApplicationInput, type AgentDocType } from '@/api'
import { Seo } from '@/components/Seo'
import { FileUploadMock } from '@/components/inputs'
import { Alert, Button, ButtonLink, Card, Checkbox, RadioCard, SelectField, Stepper, TextField } from '@/components/ui'
import { AGENT_CODE_RE } from '@/lib/validators'

const STATES = ['Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis', 'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu', 'W.P. Kuala Lumpur', 'W.P. Labuan', 'W.P. Putrajaya']
const DOCS: { type: AgentDocType; label: string; hint: string; required?: boolean }[] = [
  { type: 'angkasa_proof', label: 'Bukti pendaftaran ANGKASA', hint: 'Surat atau sijil keahlian koperasi dengan ANGKASA', required: true },
  { type: 'skm_cert', label: 'Sijil pendaftaran SKM', hint: 'Suruhanjaya Koperasi Malaysia' },
  { type: 'bank_statement', label: 'Penyata bank organisasi', hint: 'Untuk pengesahan akaun bayaran komisen' },
  { type: 'board_resolution', label: 'Resolusi lembaga', hint: 'Melantik koperasi sebagai agen Korban Kasih' },
]
const STEPS = ['Kelayakan', 'Organisasi', 'Hubungan & bank', 'Dokumen']
const suggest = (name: string) => {
  const words = name.replace(/\bBerhad\b|\bBhd\b/gi, '').split(/\s+/).filter((w) => w && /^[A-Za-z]/.test(w))
  return words.map((w) => w[0]).join('').toUpperCase().slice(0, 4) + '06'
}
type Form = Omit<AgentApplicationInput, 'documents' | 'termsAccepted' | 'estMembers'> & { estMembers: string; docs: Partial<Record<AgentDocType, string>>; terms: boolean }
const EMPTY: Form = { orgName: '', angkasaRegNo: '', skmRegNo: '', state: '', estMembers: '', suggestedCode: '', contact: { name: '', position: '', phone: '', email: '' }, bankName: '', bankAccount: '', bankAccountHolder: '', docs: {}, terms: false }
const SAMPLE: Form = { orgName: 'Koperasi Peneroka Pahang Berhad', angkasaRegNo: 'ANGKASA/KOP/06/1187', skmRegNo: 'PHG-1-0452', state: 'Pahang', estMembers: '2400', suggestedCode: 'KPP06', contact: { name: 'Zulkifli bin Abu Bakar', position: 'Setiausaha Koperasi', phone: '019-9123456', email: 'setiausaha@kopenerokapahang.com.my' }, bankName: 'Bank Rakyat', bankAccount: '220145667890', bankAccountHolder: 'Koperasi Peneroka Pahang Berhad', docs: { angkasa_proof: 'surat_angkasa_KPP.pdf', skm_cert: 'sijil_skm_KPP.pdf', bank_statement: 'penyata_bank_okt2026.pdf', board_resolution: 'resolusi_lembaga_2026.pdf' }, terms: true }

function Received() {
  const s = (useLocation().state ?? {}) as { code?: string; orgName?: string; email?: string }
  return (
    <div className="container-page max-w-2xl py-12">
      <Seo title="Permohonan agen diterima" noindex />
      <Card className="p-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-ok-bg text-ok"><CheckCircle2 className="size-8" /></span>
        <h1 className="mt-4 text-2xl font-extrabold">Permohonan diterima</h1>
        <p className="mt-2 text-text-2">{s.orgName ?? 'Permohonan anda'}{s.code && <> · kod dicadangkan <span className="font-mono font-bold text-ink">{s.code}</span></>}</p>
        <ol className="mx-auto mt-6 max-w-sm space-y-3 text-left text-sm">
          <li className="flex gap-3"><Clock className="size-5 shrink-0 text-warn" /><span><strong>Semakan Platform Admin</strong><br /><span className="text-text-2">No. pendaftaran ANGKASA dan dokumen disemak, biasanya dalam 3 hari bekerja.</span></span></li>
          <li className="flex gap-3"><Mail className="size-5 shrink-0 text-forest" /><span><strong>E-mel kelulusan</strong><br /><span className="text-text-2">Dihantar ke {s.email ?? 'e-mel orang hubungan'} bersama butiran log masuk portal agen.</span></span></li>
          <li className="flex gap-3"><ShieldCheck className="size-5 shrink-0 text-ok" /><span><strong>Pautan aktif</strong><br /><span className="text-text-2">Pautan rujukan dan kod QR berfungsi selepas diluluskan.</span></span></li>
        </ol>
        <Alert className="mt-6 text-left">Demo: tukar ke persona <strong>Platform Admin</strong> dan buka Kelulusan agen untuk meluluskan permohonan ini.</Alert>
        <div className="mt-6 flex flex-wrap justify-center gap-2"><ButtonLink to="/admin/kelulusan">Ke Kelulusan agen (demo)</ButtonLink><ButtonLink to="/" variant="ghost">Laman utama</ButtonLink></div>
      </Card>
    </div>
  )
}

export default function AgentApply() {
  const loc = useLocation()
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [eligible, setEligible] = useState<boolean | null>(null)
  const [f, setF] = useState<Form>(EMPTY)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [topErr, setTopErr] = useState<string | null>(null)
  if (loc.pathname.endsWith('/diterima')) return <Received />
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const setC = (k: keyof Form['contact'], v: string) => setF((x) => ({ ...x, contact: { ...x.contact, [k]: v } }))

  const check = (s: number) => {
    const e: Record<string, string> = {}
    if (s === 1) {
      if (!f.orgName.trim()) e.orgName = 'Wajib diisi'
      if (!f.angkasaRegNo.trim()) e.angkasaRegNo = 'Wajib diisi'
      if (!f.skmRegNo.trim()) e.skmRegNo = 'Wajib diisi'
      if (!f.state) e.state = 'Pilih negeri'
      if (!Number(f.estMembers)) e.estMembers = 'Masukkan anggaran'
      if (!AGENT_CODE_RE.test(f.suggestedCode)) e.suggestedCode = '4–8 huruf besar dan nombor'
    }
    if (s === 2) {
      if (!f.contact.name.trim()) e.name = 'Wajib diisi'
      if (!f.contact.position.trim()) e.position = 'Wajib diisi'
      if (!/^01\d-?\d{7,8}$/.test(f.contact.phone.replace(/\s/g, ''))) e.phone = 'Contoh: 012-3456789'
      if (!/^\S+@\S+\.\S+$/.test(f.contact.email)) e.email = 'E-mel tidak sah'
      if (!f.bankName) e.bankName = 'Pilih bank'
      if (f.bankAccount.length < 8) e.bankAccount = 'No. akaun tidak sah'
      if (!f.bankAccountHolder.trim()) e.bankAccountHolder = 'Wajib diisi'
    }
    if (s === 3) {
      if (!f.docs.angkasa_proof) e.documents = 'Bukti pendaftaran ANGKASA wajib dimuat naik'
      if (!f.terms) e.termsAccepted = 'Sila bersetuju dengan terma agen'
    }
    setErr(e); return !Object.keys(e).length
  }
  const next = () => { if (check(step)) { setStep(step + 1); window.scrollTo({ top: 0 }) } }
  const submit = async () => {
    if (!check(3)) return
    setBusy(true); setTopErr(null)
    try {
      const r = await api.agents.applyAsAgent({ ...f, estMembers: Number(f.estMembers), documents: Object.entries(f.docs).filter(([, v]) => v).map(([type, fileName]) => ({ type: type as AgentDocType, fileName: fileName! })), termsAccepted: f.terms })
      nav('/agen/daftar/diterima', { state: { code: r.code, orgName: f.orgName, email: f.contact.email } })
    } catch (e) {
      if (e instanceof ApiError && e.fields) { setErr(e.fields); if (e.fields.suggestedCode) setStep(1) }
      setTopErr(e instanceof Error ? e.message : 'Ralat')
    } finally { setBusy(false) }
  }

  return (
    <div className="container-page max-w-3xl py-10">
      <Seo title="Mohon jadi agen" description="Koperasi berdaftar di bawah ANGKASA boleh memohon menjadi agen Korban Kasih dan menerima komisen atas tempahan ahli." />
      <p className="eyebrow">Untuk koperasi</p>
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-3xl font-extrabold">Mohon jadi agen</h1>
        {step > 0 && <Button size="sm" variant="ghost" icon={<Wand2 className="size-4" />} onClick={() => { setF(SAMPLE); setErr({}) }}>Isi contoh (demo)</Button>}</div>
      <p className="mt-2 text-text-2">Agen berkongsi pautan dan kod QR kepada ahli koperasi, dan menerima komisen atas tempahan yang dibayar. Agen tidak menempah bagi pihak ahli dan tidak sekali-kali menerima wang.</p>
      <div className="mt-6"><Stepper steps={STEPS} current={step} /></div>
      {topErr && <Alert tone="bad" className="mt-5">{topErr}</Alert>}
      <Card className="mt-6 p-6">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Adakah organisasi anda koperasi yang berdaftar di bawah ANGKASA?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <RadioCard name="el" checked={eligible === true} onSelect={() => setEligible(true)} title="Ya, koperasi ahli ANGKASA" description="Berdaftar dengan SKM dan ahli ANGKASA" />
              <RadioCard name="el" checked={eligible === false} onSelect={() => setEligible(false)} title="Tidak" description="Individu, yayasan, NGO, persatuan, masjid atau syarikat" />
            </div>
            {eligible === false && <Alert tone="warn" icon={<XCircle className="size-5" />} title="Tidak layak menjadi agen">Hanya koperasi yang berdaftar di bawah ANGKASA boleh menjadi agen. Anda masih boleh berkongsi pautan program awam dengan rakan-rakan yang merupakan ahli ANGKASA.</Alert>}
            <div className="flex justify-end"><Button disabled={!eligible} onClick={() => setStep(1)}>Teruskan</Button></div>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField className="sm:col-span-2" label="Nama koperasi" value={f.orgName} error={err.orgName} onChange={(e) => { set('orgName', e.target.value); if (!f.suggestedCode || f.suggestedCode === suggest(f.orgName)) set('suggestedCode', suggest(e.target.value)) }} placeholder="Koperasi ... Berhad" />
            <TextField label="No. pendaftaran ANGKASA" value={f.angkasaRegNo} error={err.angkasaRegNo} onChange={(e) => set('angkasaRegNo', e.target.value)} hint="Akan disemak dengan ANGKASA" className="font-mono" />
            <TextField label="No. pendaftaran SKM" value={f.skmRegNo} error={err.skmRegNo} onChange={(e) => set('skmRegNo', e.target.value)} className="font-mono" />
            <SelectField label="Negeri" value={f.state} error={err.state} onChange={(e) => set('state', e.target.value)}><option value="">Pilih negeri</option>{STATES.map((s) => <option key={s}>{s}</option>)}</SelectField>
            <TextField label="Anggaran bilangan ahli" inputMode="numeric" value={f.estMembers} error={err.estMembers} onChange={(e) => set('estMembers', e.target.value.replace(/\D/g, ''))} />
            <TextField label="Kod agen dicadangkan" value={f.suggestedCode} error={err.suggestedCode} onChange={(e) => set('suggestedCode', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={8} className="font-mono" hint={`Digunakan dalam pautan: korbankasih.com/?ref=${f.suggestedCode || 'KOD'}`} />
          </div>
        )}
        {step === 2 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="font-bold sm:col-span-2">Orang hubungan</p>
            <TextField label="Nama" value={f.contact.name} error={err.name} onChange={(e) => setC('name', e.target.value)} />
            <TextField label="Jawatan" value={f.contact.position} error={err.position} onChange={(e) => setC('position', e.target.value)} />
            <TextField label="Telefon" inputMode="tel" value={f.contact.phone} error={err.phone} onChange={(e) => setC('phone', e.target.value)} />
            <TextField label="E-mel" type="email" value={f.contact.email} error={err.email} onChange={(e) => setC('email', e.target.value)} />
            <p className="mt-2 font-bold sm:col-span-2">Akaun bank koperasi (untuk komisen)</p>
            <SelectField label="Bank" value={f.bankName} error={err.bankName} onChange={(e) => set('bankName', e.target.value)}><option value="">Pilih bank</option>{['Maybank', 'CIMB Bank', 'Bank Islam', 'Bank Rakyat', 'RHB Bank', 'Public Bank', 'Bank Muamalat', 'AmBank', 'Affin Bank', 'BSN', 'Agrobank'].map((b) => <option key={b}>{b}</option>)}</SelectField>
            <TextField label="No. akaun" inputMode="numeric" value={f.bankAccount} error={err.bankAccount} onChange={(e) => set('bankAccount', e.target.value.replace(/\D/g, ''))} className="font-mono" />
            <TextField className="sm:col-span-2" label="Nama pemegang akaun" value={f.bankAccountHolder} error={err.bankAccountHolder} onChange={(e) => set('bankAccountHolder', e.target.value)} hint="Mesti atas nama koperasi, bukan individu" />
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            {DOCS.map((d) => <FileUploadMock key={d.type} label={d.label} hint={d.hint} required={d.required} value={f.docs[d.type] ?? null} onChange={(v) => set('docs', { ...f.docs, [d.type]: v ?? undefined })} />)}
            {err.documents && <p className="field-error">{err.documents}</p>}
            <Checkbox checked={f.terms} onChange={(v) => set('terms', v)} label={<>Saya bersetuju dengan <Link to="/polisi/terma-agen" target="_blank" className="font-bold text-forest underline">terma agen</Link>, termasuk larangan menerima wang daripada ahli.</>} />
            {err.termsAccepted && <p className="field-error">{err.termsAccepted}</p>}
          </div>
        )}
        {step > 0 && (
          <div className="mt-6 flex justify-between gap-2 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => setStep(step - 1)}>Kembali</Button>
            {step < 3 ? <Button onClick={next}>Seterusnya</Button> : <Button loading={busy} onClick={submit}>Hantar permohonan</Button>}
          </div>
        )}
      </Card>
    </div>
  )
}
