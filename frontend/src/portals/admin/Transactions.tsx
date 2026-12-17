import { Download } from 'lucide-react'
import { api, type TransactionRow } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { Button, PageHeader, StatTile, toast } from '@/components/ui'
import { fmtDateTime, money, num } from '@/lib/format'
import { downloadText } from '@/lib/csv'

export function TransactionFiltersBar({ t, programmes }: { t: ReturnType<typeof useTableState>; programmes: { id: string; title: string }[] }) {
  return (
    <>
      <FilterSelect label="Program" value={t.filters.programmeId} onChange={(v) => t.setFilter('programmeId', v)} options={[{ value: '', label: 'Semua program' }, ...programmes.map((p) => ({ value: p.id, label: p.title }))]} />
      <FilterSelect label="Kaedah" value={t.filters.method} onChange={(v) => t.setFilter('method', v)} options={[{ value: '', label: 'Semua kaedah' }, { value: 'FPX', label: 'FPX' }, { value: 'DuitNow QR', label: 'DuitNow QR' }]} />
      <FilterSelect label="Sumber" value={t.filters.source} onChange={(v) => t.setFilter('source', v)} options={[{ value: '', label: 'Semua sumber' }, { value: 'carian_terus', label: 'Carian / terus' }, { value: 'rujukan_agen', label: 'Rujukan agen' }]} />
      <FilterSelect label="Agen" value={t.filters.agentCode} onChange={(v) => t.setFilter('agentCode', v)} options={[{ value: '', label: 'Semua agen' }, ...['KGS01', 'KKS02', 'KJM03', 'KPK04', 'KPF05'].map((c) => ({ value: c, label: c }))]} />
      <input type="date" aria-label="Dari tarikh" className="field w-auto text-sm" value={t.filters.from} onChange={(e) => t.setFilter('from', e.target.value)} />
      <input type="date" aria-label="Hingga tarikh" className="field w-auto text-sm" value={t.filters.to} onChange={(e) => t.setFilter('to', e.target.value)} />
    </>
  )
}

export default function Transactions() {
  const t = useTableState({ perPage: 20, filters: { programmeId: '', method: '', source: '', agentCode: '', status: '', from: '', to: '' } })
  const params = { ...t.params, membershipNo: t.search || undefined, search: undefined }
  const q = useApi(['transactions', params], () => api.payments.listTransactions(params as never))
  const progs = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  const cols: Column<TransactionRow>[] = [
    { key: 'at', header: 'Masa', sortKey: 'createdAt', render: (r) => <span className="whitespace-nowrap text-text-2">{fmtDateTime(r.createdAt)}</span> },
    { key: 'ref', header: 'Rujukan', render: (r) => <span className="font-mono font-bold">{r.bookingRef}</span> },
    { key: 'mem', header: 'Ahli', render: (r) => <span>{r.memberName}<span className="block font-mono text-xs text-text-3">{r.membershipNo}</span></span> },
    { key: 'prg', header: 'Program', hideOnMobile: true, render: (r) => r.programmeTitle },
    { key: 'amt', header: 'Amaun', align: 'right', sortKey: 'amountSen', render: (r) => money(r.amountSen) },
    { key: 'm', header: 'Kaedah', render: (r) => <span>{r.method}{r.bank && <span className="block text-xs text-text-3">{r.bank}</span>}</span> },
    { key: 'src', header: 'Sumber', render: (r) => r.agentCode ? <span className="rounded-full bg-warn-bg px-2 py-0.5 font-mono text-xs font-bold text-warn">{r.agentCode}</span> : <span className="text-xs text-text-3">Carian / terus</span> },
    { key: 'st', header: 'Status', render: (r) => <StatusChip status={r.bookingStatus === 'dipulangkan' ? 'dipulangkan' : r.status} /> },
  ]
  return (
    <>
      <Seo title="Transaksi · Platform Admin" noindex />
      <PageHeader title="Transaksi" subtitle="Semua bayaran, termasuk yang gagal dan tamat tempoh." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile tone="forest" label="Jumlah dibayar (penapis semasa)" value={money(q.data?.totals.paidSen ?? 0)} />
        <StatTile label="Transaksi berjaya" value={num(q.data?.totals.count ?? 0)} />
        <StatTile label="Rekod dipaparkan" value={num(q.data?.meta.total ?? 0)} />
      </div>
      <DataTable rowKey={(r) => r.id} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()}
        toolbar={<>
          <SearchInput className="min-w-44" value={t.searchInput} onChange={t.setSearchInput} placeholder="No. keahlian" />
          <TransactionFiltersBar t={t} programmes={progs.data ?? []} />
          <FilterSelect label="Status" value={t.filters.status} onChange={(v) => t.setFilter('status', v)} options={[{ value: '', label: 'Semua status' }, { value: 'berjaya', label: 'Berjaya' }, { value: 'gagal', label: 'Gagal' }, { value: 'dicipta', label: 'Dicipta' }, { value: 'tamat', label: 'Tamat' }]} />
          <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { downloadText('transaksi.csv', await api.exports.exportCsv('transactions', params)); toast.ok('CSV dimuat turun') }}>CSV</Button>
        </>} />
    </>
  )
}
