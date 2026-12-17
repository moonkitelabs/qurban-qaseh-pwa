import { Download, Lock } from 'lucide-react'
import { api, type VerificationAttempt } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { Button, PageHeader, StatTile, toast } from '@/components/ui'
import { fmtDateTime, num } from '@/lib/format'
import { verificationResultLabel } from '@/lib/member'
import { downloadText } from '@/lib/csv'
import type { VerificationResult } from '@/api/types'

export default function Verifications() {
  const t = useTableState({ perPage: 20, filters: { result: '', source: '' } })
  const q = useApi(['verifications', t.params], () => api.admin.listVerifications(t.params as never))
  const cols: Column<VerificationAttempt>[] = [
    { key: 'at', header: 'Masa', sortKey: 'at', render: (a) => <span className="whitespace-nowrap text-text-2">{fmtDateTime(a.at)}</span> },
    { key: 'no', header: 'No. keahlian', sortKey: 'membershipNo', render: (a) => <span className="font-mono font-bold">{a.membershipNo}</span> },
    { key: 'res', header: 'Keputusan', render: (a) => <span className="inline-flex items-center gap-2"><StatusChip status={a.result} label={verificationResultLabel[a.result]} />{a.lockout && <span className="inline-flex items-center gap-1 text-xs font-bold text-bad"><Lock className="size-3.5" />Sekatan 15 min</span>}</span> },
    { key: 'src', header: 'Sumber', render: (a) => a.source === 'carian_terus' ? <span className="text-text-2">Carian / terus</span> : <span className="rounded-full bg-warn-bg px-2 py-0.5 font-mono text-xs font-bold text-warn">{a.source}</span> },
  ]
  const c = q.data?.counts
  return (
    <>
      <Seo title="Log pengesahan · Platform Admin" noindex />
      <PageHeader title="Log pengesahan" subtitle="Setiap cubaan pengesahan keahlian, termasuk sekatan selepas 5 cubaan gagal." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {(['berjaya', 'tidak_dijumpai', 'tidak_aktif', 'ic_tidak_padan', 'otp_gagal'] as VerificationResult[]).map((r) => <StatTile key={r} label={verificationResultLabel[r]} value={num(c?.[r] ?? 0)} />)}
        <StatTile label="Sekatan" value={num(q.data?.lockouts ?? 0)} />
      </div>
      <div className="mt-5">
        <DataTable rowKey={(a) => a.id} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()}
          toolbar={<>
            <SearchInput className="min-w-52 flex-1" value={t.searchInput} onChange={t.setSearchInput} placeholder="Cari no. keahlian atau kod agen" />
            <FilterSelect label="Keputusan" value={t.filters.result} onChange={(v) => t.setFilter('result', v)} options={[{ value: '', label: 'Semua keputusan' }, ...Object.entries(verificationResultLabel).map(([k, l]) => ({ value: k, label: l }))]} />
            <FilterSelect label="Sumber" value={t.filters.source} onChange={(v) => t.setFilter('source', v)} options={[{ value: '', label: 'Semua sumber' }, { value: 'carian_terus', label: 'Carian / terus' }, { value: 'agen', label: 'Melalui agen' }, ...['KGS01', 'KKS02', 'KJM03', 'KPK04', 'KPF05'].map((k) => ({ value: k, label: k }))]} />
            <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { downloadText('log_pengesahan.csv', await api.exports.exportCsv('verifications', t.params)); toast.ok('CSV dimuat turun') }}>CSV</Button>
          </>} />
      </div>
    </>
  )
}
