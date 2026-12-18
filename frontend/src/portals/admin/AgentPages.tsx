import { useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, Check, EyeOff, PanelsTopLeft, RotateCcw, X } from 'lucide-react'
import { api } from '@/api'
import type { AgentPageReview, AgentPageReviewAction, AgentPageStatus, ProgrammeCard } from '@/api/types'
import { useApi, useApiMutation } from '@/app/query'
import { brand } from '@/brand'
import { AgentPagePreview, PageFlags } from '@/components/AgentPageEditor'
import { StatusChip } from '@/components/StatusChip'
import { Seo } from '@/components/Seo'
import { Alert, Button, Card, EmptyState, ErrorState, PageHeader, SkeletonRows, Tabs, TextArea, cx, toast } from '@/components/ui'
import { CONTENT_LABEL } from '@/lib/agentPage'
import { fmtDateTime, orgTypeLabel } from '@/lib/format'

type Tab = AgentPageStatus | 'semua'
const DONE: Record<AgentPageReviewAction, string> = {
  lulus: 'Halaman diterbitkan.', tolak: 'Perubahan ditolak; ejen dimaklumkan.', turunkan: 'Halaman diturunkan. Pautan ejen tidak aktif.', pulihkan: 'Halaman dipulihkan.',
}
const TABS: { id: Tab; label: string }[] = [
  { id: 'menunggu_semakan', label: 'Menunggu semakan' }, { id: 'diterbitkan', label: 'Diterbitkan' }, { id: 'ditolak', label: 'Ditolak' },
  { id: 'diturunkan', label: 'Diturunkan' }, { id: 'semua', label: 'Semua' },
]

/** Pending reviews Admin handles here (new applications are approved on Kelulusan ejen). */
export const pendingPageReviews = (rows: AgentPageReview[] = []) => rows.filter((r) => r.page.status === 'menunggu_semakan' && r.agentStatus !== 'menunggu').length

const initials = (name: string) => name.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('').slice(0, 3)

function Thumb({ r }: { r: AgentPageReview }) {
  const logo = (r.page.draft ?? r.page.published)?.logoUrl
  return logo
    ? <img src={logo} alt="" className="size-12 shrink-0 rounded-xl border border-line bg-white object-contain" />
    : <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-plum font-display font-bold text-white" aria-hidden>{initials(r.orgName)}</span>
}

export default function AgentPages() {
  const q = useApi(['agent-page-reviews'], () => api.agentPages.listAgentPagesForReview())
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  const [tab, setTab] = useState<Tab>('menunggu_semakan')
  const [open, setOpen] = useState<string | null>(null)
  const rows = q.data ?? []
  const shown = rows.filter((r) => tab === 'semua' || r.page.status === tab)
  const current = rows.find((r) => r.page.agentCode === open) ?? null
  return (
    <>
      <Seo title={`Halaman ${brand.agentLabel.toLowerCase()} · Platform Admin`} noindex />
      <PageHeader title={`Halaman ${brand.agentLabel.toLowerCase()}`} subtitle="Setiap perubahan halaman ejen disemak sebelum dipaparkan. Versi yang diterbitkan kekal dipaparkan sehingga perubahan diluluskan. Halaman yang mengelirukan boleh diturunkan pada bila-bila masa." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={TABS.map((t) => ({ ...t, count: t.id === 'semua' ? rows.length : rows.filter((r) => r.page.status === t.id).length }))} />
      {q.isLoading ? <Card><SkeletonRows /></Card> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !shown.length ? (
        <Card><EmptyState icon={<PanelsTopLeft className="size-6" />} title="Tiada halaman">Tiada halaman ejen dalam senarai ini.</EmptyState></Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => {
            const applicant = r.agentStatus === 'menunggu'
            return (
              <li key={r.page.agentCode}>
                <Card className="flex flex-wrap items-center gap-4 p-4">
                  <Thumb r={r} />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold">{r.orgName} <span className="font-mono text-sm text-text-3">{r.page.agentCode}</span></p>
                    <p className="text-xs text-text-3">{orgTypeLabel[r.orgType]} · {r.state}{r.page.submittedAt && <> · dihantar {fmtDateTime(r.page.submittedAt)}</>}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusChip status={r.page.status} />
                      {r.agentStatus !== 'aktif' && <StatusChip status={r.agentStatus} label={applicant ? 'Permohonan baharu' : undefined} />}
                      {!!r.flags.length && <span className="inline-flex items-center gap-1 rounded-full bg-warn-bg px-2.5 py-1 text-xs font-bold text-warn"><AlertTriangle className="size-3.5" aria-hidden />{r.flags.length} perkara</span>}
                      {r.page.status === 'menunggu_semakan' && r.page.published && r.changed.map((k) => <span key={k} className="rounded-full bg-soft px-2.5 py-1 text-xs font-semibold text-text-2">{CONTENT_LABEL[k]}</span>)}
                    </div>
                  </div>
                  {applicant
                    ? <Link to="/admin/kelulusan" className="text-sm font-bold text-forest hover:underline">Semak di Kelulusan ejen →</Link>
                    : <Button size="sm" variant={r.page.status === 'menunggu_semakan' ? 'primary' : 'outline'} onClick={() => setOpen(r.page.agentCode)}>{r.page.status === 'menunggu_semakan' ? 'Semak' : 'Lihat'}</Button>}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {current && <ReviewModal r={current} programmes={progs.data ?? []} onClose={() => setOpen(null)} />}
    </>
  )
}

function ReviewModal({ r, programmes, onClose }: { r: AgentPageReview; programmes: ProgrammeCard[]; onClose: () => void }) {
  const p = r.page
  const [view, setView] = useState<'draf' | 'terbit'>(p.draft ? 'draf' : 'terbit')
  const [note, setNote] = useState('')
  const [noteErr, setNoteErr] = useState<string | null>(null)
  const m = useApiMutation((action: AgentPageReviewAction) => api.agentPages.reviewAgentPage(p.agentCode, action, note), {
    onSuccess: (_r, action) => { toast.ok(DONE[action]); onClose() },
  })
  const act = (a: AgentPageReviewAction) => {
    if ((a === 'tolak' || a === 'turunkan') && !note.trim()) { setNoteErr('Nyatakan sebab: ia dipaparkan kepada ejen.'); return }
    m.mutate(a)
  }
  const pending = p.status === 'menunggu_semakan'
  const content = view === 'draf' ? p.draft : p.published
  return (
    <AgentPagePreview open onClose={onClose} programmes={programmes} content={content}
      meta={{ code: p.agentCode, orgName: r.orgName, orgType: r.orgType, state: r.state }}
      title={<>{r.orgName} <span className="font-mono text-base text-text-3">/e/{p.agentCode}</span></>}
      top={<>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={p.status} />
          {p.publishedAt && <span className="text-sm text-text-3">Diterbitkan {fmtDateTime(p.publishedAt)}{p.reviewedBy && ` · ${p.reviewedBy}`}</span>}
          <span className="flex-1" />
          {p.draft && p.published && (
            <div className="inline-flex rounded-full border border-line p-0.5 text-sm" role="group" aria-label="Versi">
              {(['draf', 'terbit'] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}
                  className={cx('min-h-9 rounded-full px-3 font-bold', view === v ? 'bg-forest text-white' : 'text-text-2 hover:bg-soft')}>{v === 'draf' ? 'Perubahan' : 'Diterbitkan'}</button>
              ))}
            </div>
          )}
        </div>
        {pending && p.published && !!r.changed.length && <p className="text-sm"><strong>Berubah:</strong> {r.changed.map((k) => CONTENT_LABEL[k]).join(', ')}</p>}
        {p.reviewNote && <Alert tone="bad" title="Catatan semakan">{p.reviewNote}</Alert>}
        <PageFlags flags={r.flags} reviewer />
        {!r.flags.length && pending && <Alert tone="ok">Tiada perkara yang ditanda secara automatik. Semak foto dan logo secara manual.</Alert>}
        {(pending || p.status !== 'diturunkan') && (
          <TextArea label="Catatan kepada ejen (wajib untuk tolak atau turunkan)" rows={2} value={note} error={noteErr} onChange={(e) => { setNote(e.target.value); setNoteErr(null) }} />
        )}
      </>}
      footer={<>
        {p.status !== 'diturunkan' && p.published && <Button variant="danger" icon={<EyeOff className="size-4" />} loading={m.isPending && m.variables === 'turunkan'} onClick={() => act('turunkan')}>Turunkan halaman</Button>}
        {p.status === 'diturunkan' && <Button variant="outline" icon={<RotateCcw className="size-4" />} loading={m.isPending} onClick={() => act('pulihkan')}>Pulihkan</Button>}
        <span className="flex-1" />
        {pending && <Button variant="outline" icon={<X className="size-4" />} loading={m.isPending && m.variables === 'tolak'} onClick={() => act('tolak')}>Tolak perubahan</Button>}
        {pending && <Button icon={<Check className="size-4" />} loading={m.isPending && m.variables === 'lulus'} onClick={() => act('lulus')}>Luluskan & terbitkan</Button>}
      </>} />
  )
}
