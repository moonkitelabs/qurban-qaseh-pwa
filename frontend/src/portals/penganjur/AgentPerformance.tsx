import { api, type AgentPerformance } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { HBars } from '@/components/Charts'
import { Card, CardHeader, PageHeader } from '@/components/ui'
import { money, num, pct, orgTypeLabel } from '@/lib/format'

export default function AgentPerformancePage() {
  const q = useApi(['agent-performance'], api.agents.listAgentPerformance)
  const cols: Column<AgentPerformance>[] = [
    { key: 'c', header: 'Agen', render: (a) => <span><span className="font-mono font-bold">{a.code}</span><span className="block text-xs text-text-3">{a.orgName}</span></span> },
    { key: 't', header: 'Jenis organisasi', hideOnMobile: true, render: (a) => orgTypeLabel[a.orgType] },
    { key: 's', header: 'Status', render: (a) => <StatusChip status={a.status} /> },
    { key: 'cl', header: 'Klik', align: 'right', render: (a) => num(a.clicks) },
    { key: 'v', header: 'Tempahan dimulakan', align: 'right', render: (a) => num(a.bookingsStarted) },
    { key: 'b', header: 'Dibayar', align: 'right', render: (a) => num(a.paidBookings) },
    { key: 'cv', header: 'Penukaran', align: 'right', render: (a) => pct(a.conversionPct) },
    { key: 'sl', header: 'Jualan', align: 'right', render: (a) => money(a.salesSen) },
    { key: 'r', header: 'Kadar', align: 'right', render: (a) => `${a.rate}%` },
    { key: 'o', header: 'Tertunggak', align: 'right', render: (a) => money(a.commissionOutstandingSen) },
    { key: 'p', header: 'Dibayar', align: 'right', render: (a) => money(a.commissionPaidSen) },
  ]
  return (
    <>
      <Seo title="Prestasi agen · Penganjur" noindex />
      <PageHeader title="Prestasi agen" subtitle="Klik → tempahan dimulakan → tempahan dibayar, mengikut organisasi agen." />
      <Card className="mb-5"><CardHeader title="Jualan mengikut agen" />
        <div className="p-5"><HBars items={(q.data ?? []).map((a, i) => ({ label: `${a.code} · ${a.orgName}`, value: a.salesSen, highlight: i === 0, sub: `${a.paidBookings} tempahan · ${a.customers} pelanggan` }))} /></div>
      </Card>
      <DataTable rowKey={(a) => a.code} columns={cols} rows={q.data} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} />
    </>
  )
}
