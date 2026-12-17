import { useParams } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { ErrorState, Skeleton } from '@/components/ui'
import { StatusView } from './StatusView'
import NotFound from './NotFound'

export default function StatusPage() {
  const { refToken = '' } = useParams()
  const q = useApi(['status', refToken], () => api.status.getStatus(refToken))
  if (q.isLoading) return <div className="container-page max-w-4xl space-y-4 py-8"><Skeleton className="h-32" /><Skeleton className="h-72" /></div>
  if (q.error && (q.error as { code?: string }).code === 'NOT_FOUND') return <NotFound title="Pautan tidak sah" text="Pautan status ini tidak sah atau telah diubah. Semak semula pautan dalam e-mel anda, atau cari tempahan dengan rujukan dan e-mel atau no. telefon anda." />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  return (
    <div className="container-page max-w-4xl py-8">
      <Seo title={`Status ${q.data.ref}`} noindex />
      <p className="mb-4 flex items-center gap-2 text-xs text-text-3"><ShieldCheck className="size-4 text-ok" aria-hidden />Pautan status peribadi. Sesiapa yang mempunyai pautan ini boleh melihat halaman ini.</p>
      <StatusView v={q.data} />
    </div>
  )
}
