import { api, type AuditLog } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/ui'
import { fmtDateTime } from '@/lib/format'

export default function Audit() {
  const t = useTableState({ perPage: 25, filters: { role: '' } })
  const q = useApi(['audit', t.params], () => api.admin.listAuditLogs(t.params))
  const cols: Column<AuditLog>[] = [
    { key: 'at', header: 'Masa', render: (a) => <span className="whitespace-nowrap text-text-2">{fmtDateTime(a.at)}</span> },
    { key: 'u', header: 'Pengguna', render: (a) => <span>{a.user}<span className="block text-xs text-text-3">{a.role}</span></span> },
    { key: 'a', header: 'Tindakan', render: (a) => <span className="font-semibold">{a.action}</span> },
    { key: 'd', header: 'Butiran', render: (a) => <span className="text-text-2">{a.detail}</span> },
  ]
  return (
    <>
      <Seo title="Log audit · Platform Admin" noindex />
      <PageHeader title="Log audit" subtitle="Setiap tindakan Admin, Penganjur dan Pelaksana: import, kelulusan, penggantungan, kadar, tetapan, status, pulangan dan bayaran." />
      <DataTable rowKey={(a) => a.id} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={25} onPage={t.setPage} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()}
        toolbar={<>
          <SearchInput className="min-w-60 flex-1" value={t.searchInput} onChange={t.setSearchInput} placeholder="Cari tindakan, butiran atau pengguna" />
          <FilterSelect label="Peranan" value={t.filters.role} onChange={(v) => t.setFilter('role', v)} options={[{ value: '', label: 'Semua peranan' }, { value: 'Platform Admin', label: 'Platform Admin' }, { value: 'Penganjur', label: 'Penganjur' }, { value: 'Pelaksana', label: 'Pelaksana' }, { value: 'Agen', label: 'Agen' }]} />
        </>} />
    </>
  )
}
