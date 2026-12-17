import { Download, ShieldCheck } from 'lucide-react'
import { api, type AgentTransaction } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { StatusChip, statusLabel } from '@/components/StatusChip'
import { Alert, Button, PageHeader, toast } from '@/components/ui'
import { fmtDateTime, money, packageLabel } from '@/lib/format'
import { downloadText } from '@/lib/csv'

export default function TransactionsPage() {
  const t = useTableState({ perPage: 20, filters: { status: '', programmeId: '' } })
  const q = useApi(['agent-tx', t.params], () => api.agents.listReferredTransactions(t.params as never))
  const progs = useApi(['public-programmes'], api.programmes.listProgrammes)
  const cols: Column<AgentTransaction>[] = [
    { key: 'd', header: 'Tarikh', sortKey: 'date', render: (r) => <span className="whitespace-nowrap text-text-2">{fmtDateTime(r.date)}</span> },
    { key: 'r', header: 'Rujukan', render: (r) => <span className="whitespace-nowrap font-mono font-bold">{r.ref}</span> },
    { key: 'p', header: 'Program', render: (r) => <span>{r.programmeTitle}<span className="block text-xs text-text-3">{packageLabel[r.packageType]} × {r.quantity}</span></span> },
    { key: 'a', header: 'Amaun', align: 'right', sortKey: 'amountSen', render: (r) => money(r.amountSen) },
    { key: 's', header: 'Status', render: (r) => <StatusChip status={r.status} /> },
    { key: 'c', header: 'Komisen', align: 'right', render: (r) => r.commissionSen != null ? <span>{money(r.commissionSen)}{r.commissionStatus && <span className="block text-xs text-text-3">{statusLabel(r.commissionStatus)}</span>}</span> : <span className="text-text-3">-</span> },
  ]
  return (
    <>
      <Seo title="Transaksi · Agen" noindex />
      <PageHeader title="Transaksi dirujuk" subtitle="Tempahan yang dibuat melalui pautan atau kod anda." />
      <Alert className="mb-5" icon={<ShieldCheck className="size-5" />}>Untuk melindungi privasi pelanggan (PDPA), nama, e-mel, telefon dan maklumat hubungan tidak dipaparkan kepada agen.</Alert>
      <DataTable rowKey={(r) => r.ref} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()}
        empty="Belum ada transaksi. Kongsi pautan anda untuk bermula."
        toolbar={<>
          <SearchInput className="min-w-44 flex-1" value={t.searchInput} onChange={t.setSearchInput} placeholder="Cari rujukan" />
          <FilterSelect label="Status" value={t.filters.status} onChange={(v) => t.setFilter('status', v)} options={[{ value: '', label: 'Semua status' }, ...['dibayar', 'menunggu_bayaran', 'gagal', 'tamat_tempoh', 'dipulangkan'].map((s) => ({ value: s, label: statusLabel(s) }))]} />
          <FilterSelect label="Program" value={t.filters.programmeId} onChange={(v) => t.setFilter('programmeId', v)} options={[{ value: '', label: 'Semua program' }, ...(progs.data ?? []).map((p) => ({ value: p.id, label: p.title }))]} />
          <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { downloadText('transaksi_rujukan.csv', await api.exports.exportCsv('agent-transactions', t.params)); toast.ok('CSV dimuat turun') }}>CSV</Button>
        </>} />
    </>
  )
}
