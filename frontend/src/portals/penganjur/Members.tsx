import { Download, Mail } from 'lucide-react'
import { api, type ParticipatingMember } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { HBars } from '@/components/Charts'
import { Button, Card, CardHeader, PageHeader, toast } from '@/components/ui'
import { money } from '@/lib/format'
import { downloadText } from '@/lib/csv'
import { KOPERASI } from '@/data/seed'

export default function MembersPage() {
  const t = useTableState({ perPage: 20, filters: { koperasi: '' } })
  const q = useApi(['participating', t.params], () => api.bookings.listParticipatingMembers(t.params))
  const sum = useApi(['penganjur-summary'], api.penganjur.getPenganjurSummary)
  const cols: Column<ParticipatingMember>[] = [
    { key: 'no', header: 'No. keahlian', sortKey: 'membershipNo', render: (m) => <span className="whitespace-nowrap font-mono font-bold">{m.membershipNo}</span> },
    { key: 'n', header: 'Nama', sortKey: 'fullName', render: (m) => m.fullName },
    { key: 'k', header: 'Koperasi', render: (m) => <span className="text-text-2">{m.koperasi ?? '-'}</span> },
    { key: 'b', header: 'Tempahan', align: 'right', sortKey: 'bookings', render: (m) => m.bookings },
    { key: 't', header: 'Jumlah dibayar', align: 'right', sortKey: 'totalPaidSen', render: (m) => money(m.totalPaidSen) },
    { key: 'c', header: 'Persetujuan pemasaran', render: (m) => m.marketingConsent ? <span className="inline-flex items-center gap-1 text-xs font-bold text-ok"><Mail className="size-3.5" />Ya</span> : <span className="text-xs text-text-3">Tidak</span> },
  ]
  return (
    <>
      <Seo title="Ahli peserta · Penganjur" noindex />
      <PageHeader title="Ahli peserta" subtitle="Ahli ANGKASA yang telah membayar sekurang-kurangnya satu tempahan musim ini." />
      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[1fr_380px]">
        <DataTable rowKey={(m) => m.membershipNo} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()}
          toolbar={<>
            <SearchInput className="min-w-52 flex-1" value={t.searchInput} onChange={t.setSearchInput} placeholder="Cari nama atau no. keahlian" />
            <FilterSelect label="Koperasi" value={t.filters.koperasi} onChange={(v) => t.setFilter('koperasi', v)} options={[{ value: '', label: 'Semua koperasi' }, ...KOPERASI.map((k) => ({ value: k, label: k }))]} />
            <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { downloadText('ahli_peserta.csv', await api.exports.exportCsv('participating-members', t.params)); toast.ok('CSV dimuat turun') }}>CSV</Button>
          </>} />
        <Card className="2xl:self-start"><CardHeader title="Mengikut koperasi" subtitle="Bilangan ahli peserta" />
          <div className="p-5"><HBars format="count" items={(sum.data?.byKoperasi ?? []).map((k) => ({ label: k.koperasi, value: k.members }))} /></div>
        </Card>
      </div>
    </>
  )
}
