import { CheckCircle2, FileCheck2, MapPin, WifiOff } from 'lucide-react'
import { api } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { Button, Card, EmptyState, ErrorState, PageHeader, Placeholder, SkeletonRows } from '@/components/ui'
import { fmtDate, fmtDateTime, num } from '@/lib/format'

export default function ReportsPage() {
  const q = useApi(['reports'], api.reports.listReports)
  const review = useApiMutation((id: string) => api.reports.reviewReport(id), { success: 'Laporan ditanda disemak. Kini dipaparkan kepada pelanggan berkaitan.' })
  return (
    <>
      <Seo title="Laporan agihan · Penganjur" noindex />
      <PageHeader title="Laporan agihan" subtitle="Laporan daripada pelaksana dipaparkan kepada pelanggan hanya selepas disemak." />
      {q.isLoading ? <Card><SkeletonRows /></Card> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <Card><EmptyState icon={<FileCheck2 className="size-6" />} title="Belum ada laporan" /></Card> : (
        <div className="space-y-5">
          {[...q.data].sort((a, b) => Number(a.reviewed) - Number(b.reviewed) || b.submittedAt.localeCompare(a.submittedAt)).map((r) => (
            <Card key={r.id} className={`p-5 ${!r.reviewed ? 'ring-2 ring-gold' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="eyebrow">{r.programmeTitle}</p><h2 className="flex items-center gap-1.5 text-lg font-extrabold"><MapPin className="size-4 text-forest" />{r.location}</h2>
                  <p className="text-xs text-text-3">Agihan {fmtDate(r.date)} · dihantar {fmtDateTime(r.submittedAt)} oleh {r.submittedByName}{r.queuedOffline && <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-soft px-1.5 font-bold text-forest"><WifiOff className="size-3" />dihantar dari baris gilir luar talian</span>}</p></div>
                <StatusChip status={r.reviewed ? 'disemak' : 'belum_disemak'} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-sm sm:max-w-md">
                <div className="rounded-xl bg-bg p-3"><p className="text-xs text-text-3">Keluarga</p><p className="text-lg font-extrabold">{num(r.estFamilies)}</p></div>
                <div className="rounded-xl bg-bg p-3"><p className="text-xs text-text-3">Pek daging</p><p className="text-lg font-extrabold">{num(r.meatPacks)}</p></div>
                <div className="rounded-xl bg-bg p-3"><p className="text-xs text-text-3">Haiwan</p><p className="text-lg font-extrabold">{r.animalTags.length}</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">{r.animalTags.map((t) => <span key={t} className="rounded-md bg-soft px-1.5 py-0.5 font-mono text-xs font-bold text-forest">{t}</span>)}</div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{r.photos.map((p, i) => <Placeholder key={i} label={p} className="aspect-[4/3]" />)}</div>
              {!r.reviewed ? <div className="mt-4 flex justify-end"><Button icon={<CheckCircle2 className="size-4" />} loading={review.isPending && review.variables === r.id} onClick={() => review.mutate(r.id)}>Tanda disemak</Button></div>
                : <p className="mt-4 text-right text-xs text-ok">Disemak {r.reviewedAt && fmtDateTime(r.reviewedAt)}</p>}
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
