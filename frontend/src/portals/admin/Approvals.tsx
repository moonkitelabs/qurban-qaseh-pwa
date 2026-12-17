import { useState } from 'react'
import { Building, Check, FileText, Mail, Phone, ShieldCheck, Users, X } from 'lucide-react'
import { api, type Agent } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { Alert, Button, Card, Checkbox, EmptyState, ErrorState, Modal, PageHeader, Placeholder, RadioCard, SkeletonRows, TextArea, TextField } from '@/components/ui'
import { fmtDateTime, num } from '@/lib/format'

export const DOC_LABEL: Record<string, string> = { skm_cert: 'Sijil pendaftaran SKM', angkasa_proof: 'Bukti pendaftaran ANGKASA', bank_statement: 'Penyata bank organisasi', board_resolution: 'Resolusi lembaga melantik agen' }
const REQUIRED = Object.keys(DOC_LABEL)

function ApproveModal({ a, onClose }: { a: Agent; onClose: () => void }) {
  const settings = useApi(['commission-settings'], api.commissions.getCommissionSettings)
  const [code, setCode] = useState(a.code)
  const [checked, setChecked] = useState(a.angkasaChecked)
  const [special, setSpecial] = useState(false)
  const [rate, setRate] = useState('6')
  const m = useApiMutation(() => api.agents.approveAgent(a.id, { code, specialRate: special ? Number(rate) : null, angkasaChecked: checked }), { success: (r) => `Agen ${r.code} diluluskan. Pautan kini aktif.`, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={`Luluskan ${a.orgName}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button loading={m.isPending} disabled={!checked || !code} onClick={() => m.mutate(undefined)} icon={<Check className="size-4" />}>Luluskan & hantar e-mel</Button></>}>
      <div className="space-y-4">
        <div className="rounded-xl bg-bg p-4 text-sm"><p className="text-text-3">No. pendaftaran ANGKASA</p><p className="font-mono text-lg font-bold">{a.angkasaRegNo}</p></div>
        <Checkbox checked={checked} onChange={setChecked} label={<><strong>Sahkan dengan ANGKASA.</strong> Saya telah menyemak no. pendaftaran ini dengan rekod ANGKASA.</>} description="Semakan manual buat masa ini; integrasi API ANGKASA akan datang." />
        <TextField label="Kod agen" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} hint="4–8 huruf dan nombor. Digunakan dalam pautan rujukan (?ref=)" className="font-mono" maxLength={8} />
        <fieldset className="space-y-2"><legend className="field-label">Kadar komisen</legend>
          <RadioCard name="rate" checked={!special} onSelect={() => setSpecial(false)} title={`Kadar lalai (${settings.data?.defaultRate ?? 5}%)`} />
          <RadioCard name="rate" checked={special} onSelect={() => setSpecial(true)} title="Kadar khas" right={special && <span className="flex items-center gap-1"><input aria-label="Kadar khas" className="field w-20" type="number" min={0} max={30} step={0.5} value={rate} onChange={(e) => setRate(e.target.value)} />%</span>} />
        </fieldset>
        <Alert>Selepas diluluskan, pautan dan kod {code} berfungsi serta-merta dan e-mel kelulusan dihantar kepada {a.contact.email}.</Alert>
      </div>
    </Modal>
  )
}

function RejectModal({ a, onClose }: { a: Agent; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const m = useApiMutation(() => api.agents.rejectAgent(a.id, reason), { success: 'Permohonan ditolak', onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={`Tolak ${a.orgName}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="danger" disabled={!reason.trim()} loading={m.isPending} onClick={() => m.mutate(undefined)}>Tolak permohonan</Button></>}>
      <TextArea label="Sebab penolakan" value={reason} onChange={(e) => setReason(e.target.value)} hint="Dihantar kepada pemohon melalui e-mel." placeholder="cth. Bukti pendaftaran ANGKASA tidak sah atau tamat tempoh" />
    </Modal>
  )
}

export function DocViewer({ a, onClose }: { a: Agent; onClose: () => void }) {
  const [idx, setIdx] = useState(0)
  const d = a.documents[idx]
  return (
    <Modal open onClose={onClose} title="Dokumen permohonan" size="lg">
      <div className="flex flex-wrap gap-2">{a.documents.map((x, i) => <button key={x.type} type="button" onClick={() => setIdx(i)} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${i === idx ? 'border-forest bg-forest text-white' : 'border-line'}`}>{DOC_LABEL[x.type]}</button>)}</div>
      {d ? <>
        <Placeholder label={`${d.fileName} (pratonton dokumen contoh)`} icon={<FileText className="size-8" />} className="mt-4 aspect-[3/4] max-h-[60vh] w-full" />
        <p className="mt-2 flex items-center justify-between text-sm"><span className="font-mono">{d.fileName}</span><StatusChip status={d.status} /></p>
      </> : <p className="mt-4 text-sm text-text-3">Tiada dokumen.</p>}
    </Modal>
  )
}

export default function Approvals() {
  const q = useApi(['applications'], api.agents.listApplications)
  const [approve, setApprove] = useState<Agent | null>(null)
  const [reject, setReject] = useState<Agent | null>(null)
  const [docs, setDocs] = useState<Agent | null>(null)
  return (
    <>
      <Seo title="Kelulusan agen · Platform Admin" noindex />
      <PageHeader title="Kelulusan agen" subtitle="Hanya koperasi berdaftar di bawah ANGKASA boleh menjadi agen. Semak no. pendaftaran ANGKASA dan dokumen sebelum meluluskan." />
      {q.isLoading ? <Card><SkeletonRows /></Card> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <Card><EmptyState icon={<ShieldCheck className="size-6" />} title="Tiada permohonan menunggu">Permohonan baharu daripada /agen/daftar akan dipaparkan di sini.</EmptyState></Card> : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {q.data.map((a) => {
            const have = new Set(a.documents.map((d) => d.type))
            return (
              <Card key={a.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-soft text-forest"><Building className="size-5" /></span>
                    <div><h2 className="font-extrabold">{a.orgName}</h2><p className="text-xs text-text-3">Koperasi · {a.state} · dimohon {fmtDateTime(a.appliedAt)}</p></div></div>
                  <StatusChip status={a.status} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-text-3">No. pendaftaran ANGKASA</dt><dd className="flex items-center gap-1.5 font-mono font-bold">{a.angkasaRegNo}{a.angkasaChecked ? <span className="inline-flex items-center gap-0.5 rounded-full bg-ok-bg px-1.5 text-[10px] font-bold text-ok"><Check className="size-3" />Disemak</span> : <span className="rounded-full bg-warn-bg px-1.5 text-[10px] font-bold text-warn">Belum disemak</span>}</dd></div>
                  <div><dt className="text-xs text-text-3">No. pendaftaran SKM</dt><dd className="font-mono font-bold">{a.skmRegNo}</dd></div>
                  <div><dt className="text-xs text-text-3">Kod dicadangkan</dt><dd className="font-mono font-bold">{a.code}</dd></div>
                  <div><dt className="text-xs text-text-3">Anggaran ahli</dt><dd className="flex items-center gap-1 font-bold"><Users className="size-4 text-forest" />{num(a.estMembers)}</dd></div>
                  <div className="col-span-2"><dt className="text-xs text-text-3">Orang hubungan</dt><dd className="font-semibold">{a.contact.name} · {a.contact.position}</dd><dd className="flex flex-wrap gap-x-3 text-xs text-text-2"><span className="inline-flex items-center gap-1"><Phone className="size-3" />{a.contact.phone}</span><span className="inline-flex items-center gap-1"><Mail className="size-3" />{a.contact.email}</span></dd></div>
                </dl>
                <div className="mt-4 rounded-xl bg-bg p-3">
                  <p className="mb-2 text-xs font-bold uppercase text-text-3">Senarai semak dokumen</p>
                  <ul className="space-y-1 text-sm">{REQUIRED.map((t) => <li key={t} className="flex items-center gap-2">{have.has(t as never) ? <Check className="size-4 text-ok" /> : <X className="size-4 text-bad" />}<span className={have.has(t as never) ? '' : 'text-bad'}>{DOC_LABEL[t]}{!have.has(t as never) && ' (tiada)'}</span></li>)}</ul>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 pt-1">
                  <Button variant="outline" size="sm" icon={<FileText className="size-4" />} onClick={() => setDocs(a)}>Lihat dokumen</Button>
                  <span className="flex-1" />
                  <Button variant="danger" size="sm" onClick={() => setReject(a)}>Tolak</Button>
                  <Button size="sm" icon={<Check className="size-4" />} onClick={() => setApprove(a)}>Luluskan</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {approve && <ApproveModal a={approve} onClose={() => setApprove(null)} />}
      {reject && <RejectModal a={reject} onClose={() => setReject(null)} />}
      {docs && <DocViewer a={docs} onClose={() => setDocs(null)} />}
    </>
  )
}
