import { useState } from 'react'
import { Check, Download, Minus } from 'lucide-react'
import { api, type CustomerRow } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { Alert, Button, DefinitionList, Drawer, PageHeader, SkeletonRows, toast } from '@/components/ui'
import { fmtDate, fmtDateTime, money, num } from '@/lib/format'
import { downloadText } from '@/lib/csv'

const sourceLabel = (s: string) => (s === 'carian_terus' ? 'Carian / terus' : s)

function CustomerDrawer({ c, onClose }: { c: CustomerRow; onClose: () => void }) {
  const q = useApi(['customer-bookings', c.id], () => api.bookings.listBookings({ customerId: c.id, page: 1, perPage: 50, sort: '-createdAt' }))
  return (
    <Drawer open onClose={onClose} title={c.name}>
      <div className="space-y-6">
        <DefinitionList items={[
          ['E-mel', c.email],
          ['Telefon', c.phone],
          ['Persetujuan pemasaran', c.marketingConsent ? 'Ya' : 'Tidak'],
          ['Sumber', sourceLabel(c.source)],
          ['Jumlah dibayar', money(c.totalPaidSen)],
          ['Tempahan pertama', c.firstBookingAt ? fmtDate(c.firstBookingAt) : '-'],
          ['Tempahan terakhir', c.lastBookingAt ? fmtDate(c.lastBookingAt) : '-'],
        ]} />
        <section>
          <h3 className="mb-2 text-sm font-bold text-text-3">Tempahan ({c.bookings})</h3>
          {q.isLoading ? <SkeletonRows /> : (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {q.data?.data.map((b) => (
                <li key={b.ref} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0"><span className="block font-mono font-bold">{b.ref}</span><span className="block truncate text-xs text-text-3">{b.programmeTitle} · {fmtDateTime(b.createdAt)}</span></span>
                  <span className="text-right"><StatusChip status={b.status} /><span className="mt-0.5 block font-bold tabular-nums">{money(b.amountSen)}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  )
}

/**
 * Customer list. Penganjur gets search, filters and CSV export; Platform Admin gets the same list read-only.
 * The CSV only carries email and phone for customers who gave marketing consent.
 */
export function CustomersPage({ mode }: { mode: 'penganjur' | 'admin' }) {
  const t = useTableState({ perPage: 20, sort: '-lastBookingAt', filters: { source: '', consent: '', season: '' } })
  const params = t.params
  const list = mode === 'admin' ? api.customers.listCustomersAdmin : api.customers.listCustomers
  const q = useApi(['customers', mode, params], () => list(params as never))
  const agents = useApi(['agent-performance'], api.agents.listAgentPerformance)
  const [open, setOpen] = useState<CustomerRow | null>(null)
  const cols: Column<CustomerRow>[] = [
    { key: 'n', header: 'Nama', sortKey: 'name', render: (c) => <span className="font-semibold">{c.name}</span> },
    { key: 'e', header: 'E-mel', render: (c) => <span className="text-text-2">{c.email}</span> },
    { key: 'p', header: 'Telefon', hideOnMobile: true, render: (c) => <span className="whitespace-nowrap text-text-2">{c.phone}</span> },
    { key: 'b', header: 'Tempahan', align: 'right', sortKey: 'bookings', render: (c) => num(c.bookings) },
    { key: 't', header: 'Jumlah dibayar', align: 'right', sortKey: 'totalPaidSen', render: (c) => money(c.totalPaidSen) },
    { key: 's', header: 'Musim terakhir', hideOnMobile: true, render: (c) => c.lastSeason ?? '-' },
    { key: 'src', header: 'Sumber', render: (c) => c.source === 'carian_terus' ? <span className="text-xs text-text-3">Carian / terus</span> : <span className="rounded-full bg-warn-bg px-2 py-0.5 font-mono text-xs font-bold text-warn">{c.source}</span> },
    { key: 'c', header: 'Setuju', align: 'center', hideOnMobile: true, render: (c) => c.marketingConsent ? <Check className="mx-auto size-4 text-ok" aria-label="Ya" /> : <Minus className="mx-auto size-4 text-text-3" aria-label="Tidak" /> },
  ]
  return (
    <>
      <Seo title={`Pelanggan · ${mode === 'admin' ? 'Platform Admin' : 'Penganjur'}`} noindex />
      <PageHeader title="Pelanggan" subtitle={mode === 'admin' ? 'Paparan baca sahaja. Pelanggan dikenal pasti dengan e-mel; tiada akaun atau kata laluan.' : 'Semua pembayar, dikenal pasti dengan e-mel. Klik baris untuk tempahan pelanggan.'} />
      {mode === 'penganjur' && <Alert className="mb-4">Eksport CSV hanya mengandungi e-mel dan telefon bagi pelanggan yang bersetuju menerima maklumat program.</Alert>}
      <DataTable rowKey={(c) => c.id} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} onRowClick={setOpen}
        toolbar={<>
          <SearchInput className="min-w-52" value={t.searchInput} onChange={t.setSearchInput} placeholder="Nama, e-mel atau telefon" />
          <FilterSelect label="Sumber" value={t.filters.source} onChange={(v) => t.setFilter('source', v)} options={[{ value: '', label: 'Semua sumber' }, { value: 'carian_terus', label: 'Carian / terus' }, { value: 'agen', label: 'Semua ejen' }, ...(agents.data ?? []).map((a) => ({ value: a.code, label: `Ejen ${a.code}` }))]} />
          <FilterSelect label="Musim terakhir" value={t.filters.season} onChange={(v) => t.setFilter('season', v)} options={[{ value: '', label: 'Semua musim' }, { value: '1448H', label: '1448H' }, { value: '1447H', label: '1447H' }]} />
          <FilterSelect label="Persetujuan" value={t.filters.consent} onChange={(v) => t.setFilter('consent', v)} options={[{ value: '', label: 'Semua persetujuan' }, { value: 'ya', label: 'Setuju dihubungi' }, { value: 'tidak', label: 'Tidak setuju' }]} />
          {mode === 'penganjur' && <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { downloadText('pelanggan.csv', await api.exports.exportCsv('customers', params)); toast.ok('CSV dimuat turun') }}>CSV</Button>}
        </>} />
      {open && <CustomerDrawer c={open} onClose={() => setOpen(null)} />}
    </>
  )
}
