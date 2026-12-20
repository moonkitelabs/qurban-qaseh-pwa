import { useState } from 'react'
import { ExternalLink, Send, Undo2 } from 'lucide-react'
import { api, ApiError } from '@/api'
import type { AgentPageContent, MyAgentPage, ProgrammeCard } from '@/api/types'
import { queryClient, useApi } from '@/app/query'
import { brand } from '@/brand'
import { AgentPageEditor, AgentPagePreview, PageFlags, PreviewButton } from '@/components/AgentPageEditor'
import { StatusChip } from '@/components/StatusChip'
import { Seo } from '@/components/Seo'
import { Alert, Button, Card, ErrorState, PageHeader, SkeletonPage, btnClass, toast } from '@/components/ui'
import { CONTENT_LABEL, changedKeys, pageFlags } from '@/lib/agentPage'
import { fmtDateTime } from '@/lib/format'

/** What the editor starts from: pending changes, else the live page, else the generated starter. */
const base = (m: MyAgentPage): AgentPageContent => m.page?.draft ?? m.page?.published ?? m.starter
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export default function MyPage() {
  const q = useApi(['my-agent-page'], api.agentPages.getMyAgentPage)
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  return <Editor initial={q.data} programmes={progs.data ?? []} />
}

function Editor({ initial, programmes }: { initial: MyAgentPage; programmes: ProgrammeCard[] }) {
  const [m, setM] = useState(initial)
  const [c, setC] = useState<AgentPageContent>(() => base(initial))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  const page = m.page
  const status = page?.status ?? null
  const takenDown = status === 'diturunkan'
  const dirty = !same(c, base(m))
  const pending = status === 'menunggu_semakan'
  const canSubmit = !takenDown && (dirty || (!!page?.draft && (status === 'draf' || status === 'ditolak')))
  const flags = pageFlags(c)
  const changes = changedKeys(c, page?.published ?? null)

  const run = async (key: string, fn: () => Promise<MyAgentPage>, ok: string) => {
    setBusy(key); setErrors({})
    try {
      const r = await fn()
      setM(r); setC(base(r)); toast.ok(ok)
      queryClient.invalidateQueries({ queryKey: ['my-agent-page'] })
    } catch (e) {
      if (e instanceof ApiError && e.fields) setErrors(e.fields)
      toast.bad(e instanceof Error ? e.message : 'Ralat')
    } finally { setBusy(null) }
  }
  const save = () => run('save', () => api.agentPages.saveAgentPageDraft(c), 'Draf disimpan.')
  const submit = () => run('submit', async () => {
    if (dirty) await api.agentPages.saveAgentPageDraft(c)
    return api.agentPages.submitAgentPage()
  }, 'Dihantar untuk semakan. Halaman semasa kekal dipaparkan sehingga diluluskan.')
  const withdraw = () => run('withdraw', api.agentPages.withdrawAgentPage, 'Ditarik balik. Anda boleh terus menyunting.')
  const discard = () => run('discard', api.agentPages.discardAgentPageDraft, 'Perubahan dibuang.')

  return (
    <>
      <Seo title={`Halaman saya · ${brand.agentLabel}`} noindex />
      <PageHeader title="Halaman saya" subtitle={<>Pautan rujukan anda membuka halaman ini: <span className="font-mono font-bold text-ink">{brand.domain}/e/{m.code}</span>. Setiap perubahan disemak oleh Platform Admin sebelum dipaparkan.</>}
        actions={<a href={`/e/${m.code}`} target="_blank" rel="noopener noreferrer" className={btnClass('outline')}><ExternalLink className="size-4" aria-hidden /> Lihat halaman awam</a>} />

      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold">Status</span>
          {status ? <StatusChip status={status} /> : <StatusChip status="draf" label="Halaman permulaan" />}
          {page?.publishedAt && <span className="text-sm text-text-3">Diterbitkan {fmtDateTime(page.publishedAt)}</span>}
          {pending && page?.submittedAt && <span className="text-sm text-text-3">· dihantar {fmtDateTime(page.submittedAt)}</span>}
        </div>
        <div className="space-y-3 [&:not(:empty)]:mt-3">
          {!page?.published && !takenDown && <Alert>Pelanggan kini melihat halaman permulaan yang dijana daripada nama, jenis dan negeri organisasi anda. Lengkapkan dan hantar halaman anda untuk semakan.</Alert>}
          {pending && <Alert tone="warn" title="Menunggu semakan">{page?.published ? 'Versi yang diterbitkan kekal dipaparkan sehingga perubahan diluluskan.' : 'Halaman anda akan dipaparkan selepas diluluskan.'} Tarik balik jika anda mahu mengubahnya lagi.</Alert>}
          {status === 'ditolak' && <Alert tone="bad" title="Perubahan tidak diluluskan">{page?.reviewNote} Sila betulkan dan hantar semula.</Alert>}
          {takenDown && <Alert tone="bad" title="Halaman diturunkan">{page?.reviewNote} Pautan anda tidak aktif buat masa ini. Hubungi Platform Admin.</Alert>}
          {!!page?.draft && status === 'draf' && !dirty && <Alert>Anda ada perubahan yang belum dihantar untuk semakan.</Alert>}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <Card className="p-5 sm:p-6">
          <AgentPageEditor value={c} onChange={setC} errors={errors} programmes={programmes} disabled={takenDown || pending} individual={m.orgType === 'individu'} />
          {pending && <p className="mt-4 text-sm text-text-3">Tarik balik penghantaran untuk menyunting.</p>}
        </Card>
        <div className="space-y-4 xl:sticky xl:top-4 xl:self-start">
          <Card className="space-y-3 p-5">
            <PreviewButton onClick={() => setPreview(true)} />
            {!pending && (
              <>
                <Button variant="outline" className="w-full" disabled={!dirty || takenDown} loading={busy === 'save'} onClick={save}>Simpan draf</Button>
                <Button variant="accent" className="w-full" icon={<Send className="size-4" />} disabled={!canSubmit} loading={busy === 'submit'} onClick={submit}>Hantar untuk semakan</Button>
              </>
            )}
            {pending && <Button variant="outline" className="w-full" icon={<Undo2 className="size-4" />} loading={busy === 'withdraw'} onClick={withdraw}>Tarik balik</Button>}
            {!!page?.draft && !pending && !takenDown && <Button variant="ghost" className="w-full" loading={busy === 'discard'} onClick={discard}>Buang perubahan</Button>}
            {dirty && <p className="text-xs text-warn">Perubahan belum disimpan.</p>}
          </Card>
          {!!changes.length && page?.published && (
            <Card className="p-5 text-sm">
              <p className="font-bold">Berbeza daripada versi diterbitkan</p>
              <p className="mt-1 text-text-2">{changes.map((k) => CONTENT_LABEL[k]).join(', ')}</p>
            </Card>
          )}
          <PageFlags flags={flags} />
        </div>
      </div>
      <AgentPagePreview open={preview} onClose={() => setPreview(false)} content={c} programmes={programmes}
        meta={{ code: m.code, orgName: m.orgName, orgType: m.orgType, state: m.state }} />
    </>
  )
}
