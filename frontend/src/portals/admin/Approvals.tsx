import { useState } from 'react'
import { AlertTriangle, Building, Check, Eye, FileText, Mail, Phone, ShieldCheck, Users, X, UserRound } from 'lucide-react'
import { api, type Agent, type AgentPageReview } from '@/api'
import { AgentPagePreview, PageFlags } from '@/components/AgentPageEditor'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { Alert, Button, Card, EmptyState, ErrorState, Modal, PageHeader, Placeholder, RadioCard, SkeletonRows, TextArea, TextField } from '@/components/ui'
import { fmtDateTime, num, orgTypeLabel, regNoLabel } from '@/lib/format'

export const DOC_LABEL: Record<string, string> = { registration_cert: 'Sijil pendaftaran organisasi', bank_statement: 'Penyata bank', authority_letter: 'Surat kuasa / resolusi mesyuarat', ic_copy: 'Salinan MyKad (pemohon / orang bertanggungjawab)', selfie_ic: 'Foto diri bersama MyKad' }
/** The checklist an admin reviews: individuals prove identity, organisations prove registration. */
const checklist = (a: Agent) => (a.orgType === 'individu' ? ['ic_copy', 'selfie_ic', 'bank_statement'] : ['registration_cert', 'bank_statement', 'ic_copy', 'authority_letter'])

function ApproveModal({ a, onClose }: { a: Agent; onClose: () => void }) {
  const settings = useApi(['commission-settings'], api.commissions.getCommissionSettings)
  const [code, setCode] = useState(a.code)
  const [special, setSpecial] = useState(false)
  const [rate, setRate] = useState('6')
  const m = useApiMutation(() => api.agents.approveAgent(a.id, { code, specialRate: special ? Number(rate) : null }), { success: (r) => `Ejen ${r.code} diluluskan. Pautan kini aktif.`, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={`Luluskan ${a.orgName}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button loading={m.isPending} disabled={!code} onClick={() => m.mutate(undefined)} icon={<Check className="size-4" />}>Luluskan & hantar e-mel</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-bg p-4 text-sm">
          <div><p className="text-text-3">Jenis ejen</p><p className="font-bold">{orgTypeLabel[a.orgType]}</p></div>
          <div><p className="text-text-3">{regNoLabel(a.orgType)}</p><p className="font-mono font-bold">{a.registrationNo}</p></div>
        </div>
        <TextField label="Kod ejen" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} hint="4–8 huruf dan nombor. Digunakan dalam pautan ejen (/e/KOD) dan semasa menempah" className="font-mono" maxLength={8} />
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
      <TextArea label="Sebab penolakan" value={reason} onChange={(e) => setReason(e.target.value)} hint="Dihantar kepada pemohon melalui e-mel." placeholder="cth. Sijil pendaftaran organisasi tidak sah atau tamat tempoh" />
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
  const pages = useApi(['agent-page-reviews'], () => api.agentPages.listAgentPagesForReview('menunggu_semakan'))
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  const [preview, setPreview] = useState<{ a: Agent; r: AgentPageReview } | null>(null)
  return (
    <>
      <Seo title="Kelulusan ejen · Platform Admin" noindex />
      <PageHeader title="Kelulusan ejen" subtitle="Individu: semak nama dan 4 digit terakhir MyKad dengan salinan MyKad, wajah dalam foto bersama MyKad (sama dengan foto profil halaman ejen), dan akaun bank atas nama sendiri. Organisasi: semak no. pendaftaran, akaun bank atas nama organisasi, MyKad orang yang bertanggungjawab dan dokumen. Kemudian baru luluskan." />
      {q.isLoading ? <Card><SkeletonRows /></Card> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <Card><EmptyState icon={<ShieldCheck className="size-6" />} title="Tiada permohonan menunggu">Permohonan baharu daripada /agen/daftar akan dipaparkan di sini.</EmptyState></Card> : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {q.data.map((a) => {
            const have = new Set(a.documents.map((d) => d.type))
            const pr = pages.data?.find((r) => r.page.agentCode === a.code)
            const content = pr?.page.draft ?? null
            return (
              <Card key={a.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-soft text-forest">{a.orgType === 'individu' ? <UserRound className="size-5" /> : <Building className="size-5" />}</span>
                    <div><h2 className="font-extrabold">{a.orgName}</h2><p className="text-xs text-text-3"><span className="font-bold text-forest">{orgTypeLabel[a.orgType]}</span> · {a.state} · dimohon {fmtDateTime(a.appliedAt)}</p></div></div>
                  <StatusChip status={a.status} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-text-3">Jenis ejen</dt><dd className="font-bold">{orgTypeLabel[a.orgType]}</dd></div>
                  <div><dt className="text-xs text-text-3">{regNoLabel(a.orgType)}</dt><dd className="font-mono text-xs font-bold">{a.registrationNo}</dd></div>
                  <div><dt className="text-xs text-text-3">Kod dicadangkan</dt><dd className="font-mono font-bold">{a.code}</dd></div>
                  <div><dt className="text-xs text-text-3">{a.orgType === 'individu' ? 'Anggaran rangkaian' : 'Anggaran ahli / komuniti'}</dt><dd className="flex items-center gap-1 font-bold"><Users className="size-4 text-forest" />{num(a.estMembers)}</dd></div>
                  <div><dt className="text-xs text-text-3">{a.orgType === 'individu' ? 'Akaun bank (atas nama sendiri)' : 'Akaun bank organisasi'}</dt><dd className="font-semibold">{a.bankName} {a.bankAccountMasked}</dd></div>
                  <div className="col-span-2"><dt className="text-xs text-text-3">{a.orgType === 'individu' ? 'Hubungan' : 'Orang hubungan'}</dt><dd className="font-semibold">{[a.contact.name, a.contact.position].filter(Boolean).join(' · ')}</dd><dd className="flex flex-wrap gap-x-3 text-xs text-text-2"><span className="inline-flex items-center gap-1"><Phone className="size-3" />{a.contact.phone}</span><span className="inline-flex items-center gap-1"><Mail className="size-3" />{a.contact.email}</span></dd></div>
                </dl>
                <div className="mt-4 rounded-xl bg-bg p-3">
                  <p className="mb-2 text-xs font-bold uppercase text-text-3">Senarai semak dokumen</p>
                  <ul className="space-y-1 text-sm">{checklist(a).map((t) => <li key={t} className="flex items-center gap-2">{have.has(t as never) ? <Check className="size-4 text-ok" /> : <X className="size-4 text-bad" />}<span className={have.has(t as never) ? '' : 'text-bad'}>{DOC_LABEL[t]}{!have.has(t as never) && ' (tiada)'}</span></li>)}</ul>
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-xl border border-line p-3">
                  {content?.logoUrl ? <img src={content.logoUrl} alt="" className={a.orgType === 'individu' ? 'size-11 shrink-0 rounded-full border border-line bg-white object-cover' : 'size-11 shrink-0 rounded-lg border border-line bg-white object-contain'} /> : <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-soft text-xs font-bold text-text-3">{a.orgType === 'individu' ? 'Tiada foto' : 'Tiada logo'}</span>}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase text-text-3">Halaman ejen · /e/{a.code}</p>
                    <p className="truncate text-sm">{content?.tagline || <span className="text-text-3">Tiada kandungan halaman</span>}</p>
                    {!!pr?.flags.length && <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-warn"><AlertTriangle className="size-3.5" aria-hidden />{pr.flags.length} perkara untuk disemak</p>}
                  </div>
                  {pr && content && <Button variant="outline" size="sm" icon={<Eye className="size-4" />} onClick={() => setPreview({ a, r: pr })}>Pratonton</Button>}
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
      {preview && (
        <AgentPagePreview open onClose={() => setPreview(null)} content={preview.r.page.draft} programmes={progs.data ?? []}
          meta={{ code: preview.a.code, orgName: preview.a.orgName, orgType: preview.a.orgType, state: preview.a.state }}
          title={`Halaman ejen · ${preview.a.orgName}`}
          top={<><Alert>Halaman ini diterbitkan apabila permohonan diluluskan, dan ditolak bersama permohonan.</Alert><PageFlags flags={preview.r.flags} reviewer /></>} />
      )}
    </>
  )
}
