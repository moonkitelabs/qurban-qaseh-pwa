import { Link } from 'react-router'
import { FileText } from 'lucide-react'
import { api, type CommissionPayout } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { PageHeader, StatTile } from '@/components/ui'
import { fmtDate, fmtDateLong, money } from '@/lib/format'

export default function PayoutsPage() {
  const q = useApi(['agent-payouts'], api.agents.listAgentPayouts)
  const s = useApi(['agent-summary'], api.agents.getAgentSummary)
  const cols: Column<CommissionPayout>[] = [
    { key: 'id', header: 'ID', render: (p) => <span className="font-mono font-bold">{p.id}</span> },
    { key: 'per', header: 'Tempoh', render: (p) => `${fmtDate(p.periodStart)} – ${fmtDate(p.periodEnd)}` },
    { key: 'n', header: 'Tempahan', align: 'right', render: (p) => p.bookingCount },
    { key: 'a', header: 'Amaun', align: 'right', render: (p) => <span className="font-bold">{money(p.amountSen)}</span> },
    { key: 'd', header: 'Tarikh', render: (p) => <span className="text-xs">{p.paidAt ? `Dibayar ${fmtDate(p.paidAt)}` : `Dijadualkan ${fmtDate(p.scheduledFor)}`}{p.bankRef && <span className="block font-mono text-text-3">{p.bankRef}</span>}</span> },
    { key: 's', header: 'Status', render: (p) => <StatusChip status={p.status} /> },
    { key: 'x', header: '', align: 'right', render: (p) => <Link to={`/agen/bayaran/${p.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"><FileText className="size-3.5" />Penyata</Link> },
  ]
  return (
    <>
      <Seo title="Bayaran komisen · Agen" noindex />
      <PageHeader title="Bayaran komisen" subtitle="Komisen dikira apabila tempahan dibayar dan dibayar secara bulanan pada 25hb. Baki di bawah RM 100 dibawa ke bulan berikutnya." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile tone="gold" label="Belum dibayar" value={money(s.data?.unpaidSen ?? 0)} />
        <StatTile label="Telah dibayar" value={money(s.data?.commissionPaidSen ?? 0)} />
        <StatTile label="Bayaran seterusnya" value={s.data ? fmtDateLong(s.data.nextPayoutDate) : '-'} />
      </div>
      <DataTable rowKey={(p) => p.id} columns={cols} rows={q.data} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} empty="Belum ada bayaran komisen." />
    </>
  )
}
