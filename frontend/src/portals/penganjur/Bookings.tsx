import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Download, Mail, RotateCcw } from 'lucide-react'
import { api, type BookingRow, type BookingStatus } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { StatusChip, statusLabel } from '@/components/StatusChip'
import { Alert, Button, DefinitionList, Drawer, Modal, PageHeader, SkeletonRows, TextArea, Timeline, toast } from '@/components/ui'
import { fmtDateTime, money, packageLabel } from '@/lib/format'
import { downloadText } from '@/lib/csv'
import { maskPhone } from '@/lib/mask'

const STATUSES: BookingStatus[] = ['menunggu_bayaran', 'dibayar', 'gagal', 'tamat_tempoh', 'dibatalkan', 'dipulangkan']

function BookingDrawer({ refNo, onClose }: { refNo: string; onClose: () => void }) {
  const q = useApi(['booking', refNo], () => api.bookings.getBooking(refNo))
  const [refund, setRefund] = useState(false)
  const [reason, setReason] = useState('')
  const resend = useApiMutation(() => api.bookings.resendBookingEmail(refNo), { success: (r) => `E-mel dihantar semula ke ${r.sentTo}` })
  const doRefund = useApiMutation(() => api.bookings.refundBooking(refNo, reason), { success: 'Tempahan dipulangkan. Komisen berkaitan ditarik balik.', onSuccess: () => setRefund(false), silentError: true })
  const b = q.data
  return (
    <Drawer open onClose={onClose} title={<span className="font-mono">{refNo}</span>} footer={b && <>
      <Button variant="ghost" icon={<Mail className="size-4" />} loading={resend.isPending} onClick={() => resend.mutate(undefined)}>Hantar semula e-mel</Button>
      {b.status === 'dibayar' && <Button variant="danger" icon={<RotateCcw className="size-4" />} onClick={() => setRefund(true)}>Pulangan bayaran</Button>}
    </>}>
      {!b ? <SkeletonRows /> : (
        <div className="space-y-6">
          <div className="flex items-center justify-between"><StatusChip status={b.status} /><span className="text-xl font-extrabold">{money(b.amountSen)}</span></div>
          <DefinitionList items={[
            ['Ahli', <span>{b.memberName}<span className="block font-mono text-xs text-text-3">{b.membershipNo}</span></span>],
            ['Koperasi', b.memberKoperasi ?? '-'],
            ['Program', b.programmeTitle],
            ['Pakej', `${packageLabel[b.packageType]} × ${b.quantity}`],
            ['Kaedah', `${b.paymentMethod}${b.fpxBank ? ` · ${b.fpxBank}` : ''}`],
            ['Sumber', b.agentCode ? `Rujukan agen ${b.agentCode}` : 'Carian / terus'],
            ['Komisen', b.commission ? `${money(b.commission.amountSen)} (${b.commission.rate}%) · ${statusLabel(b.commission.status)}` : '-'],
            ['Penerima resit', <span>{b.payer.name}<span className="block text-xs text-text-3">{b.payer.email} · {maskPhone(b.payer.phone)}</span></span>],
            ['Dicipta', fmtDateTime(b.createdAt)],
          ]} />
          <div><p className="mb-2 text-sm font-bold">Nama peserta</p><ol className="space-y-1 text-sm">{b.participants.map((p, i) => <li key={i} className="flex justify-between gap-2"><span>{i + 1}. {p.name}</span>{p.animalTag && <span className="font-mono text-xs text-text-3">{p.animalTag}{p.shareNo ? ` · bhg ${p.shareNo}` : ''}</span>}</li>)}</ol></div>
          <div><p className="mb-2 text-sm font-bold">Bayaran</p><ul className="space-y-1 text-sm">{b.payments.map((p) => <li key={p.id} className="flex justify-between gap-2"><span className="font-mono text-xs">{p.gatewayRef}</span><span><StatusChip status={p.status} /></span></li>)}</ul></div>
          <div><p className="mb-2 text-sm font-bold">Sejarah status</p><Timeline items={b.events.map((e) => ({ label: statusLabel(e.status), detail: [e.by, e.note].filter(Boolean).join(' · '), at: fmtDateTime(e.at), done: true }))} /></div>
        </div>
      )}
      <Modal open={refund} onClose={() => setRefund(false)} title={`Pulangan bayaran ${refNo}`} footer={<><Button variant="ghost" onClick={() => setRefund(false)}>Batal</Button><Button variant="danger" disabled={!reason.trim()} loading={doRefund.isPending} onClick={() => doRefund.mutate(undefined)}>Sahkan pulangan</Button></>}>
        <Alert tone="warn">Bahagian haiwan akan dilepaskan, tempahan ditanda dipulangkan dan komisen agen (jika ada) ditarik balik. Pulangan wang diproses secara manual melalui gerbang bayaran.</Alert>
        <TextArea className="mt-4" label="Sebab" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="cth. Permintaan ahli sebelum sembelihan" />
        {doRefund.error && <Alert tone="bad" className="mt-4">{doRefund.error.message}</Alert>}
      </Modal>
    </Drawer>
  )
}

export default function BookingsPage() {
  const [sp] = useSearchParams()
  const t = useTableState({ perPage: 20, filters: { status: sp.get('status') ?? '', programmeId: '', method: '', source: '', agentCode: '' } })
  const params = t.params
  const q = useApi(['bookings', params], () => api.bookings.listBookings(params as never))
  const progs = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  const [open, setOpen] = useState<string | null>(null)
  const cols: Column<BookingRow>[] = [
    { key: 'ref', header: 'Rujukan', render: (b) => <span className="whitespace-nowrap font-mono font-bold">{b.ref}</span> },
    { key: 'at', header: 'Tarikh', sortKey: 'createdAt', hideOnMobile: true, render: (b) => <span className="whitespace-nowrap text-text-2">{fmtDateTime(b.createdAt)}</span> },
    { key: 'm', header: 'Ahli', render: (b) => <span>{b.memberName}<span className="block font-mono text-xs text-text-3">{b.membershipNo}</span></span> },
    { key: 'p', header: 'Program', render: (b) => <span>{b.programmeTitle}<span className="block text-xs text-text-3">{packageLabel[b.packageType]} × {b.quantity}</span></span> },
    { key: 'a', header: 'Amaun', align: 'right', sortKey: 'amountSen', render: (b) => money(b.amountSen) },
    { key: 's', header: 'Sumber', render: (b) => b.agentCode ? <span className="rounded-full bg-warn-bg px-2 py-0.5 font-mono text-xs font-bold text-warn">{b.agentCode}</span> : <span className="text-xs text-text-3">Terus</span> },
    { key: 'st', header: 'Status', render: (b) => <StatusChip status={b.status} /> },
  ]
  return (
    <>
      <Seo title="Tempahan · Penganjur" noindex />
      <PageHeader title="Tempahan" subtitle="Klik tempahan untuk butiran, sejarah status, hantar semula e-mel atau pulangan bayaran." />
      <DataTable rowKey={(b) => b.ref} columns={cols} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} onRowClick={(b) => setOpen(b.ref)}
        toolbar={<>
          <SearchInput className="min-w-44" value={t.searchInput} onChange={t.setSearchInput} placeholder="Rujukan, nama atau no. keahlian" />
          <FilterSelect label="Status" value={t.filters.status} onChange={(v) => t.setFilter('status', v)} options={[{ value: '', label: 'Semua status' }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))]} />
          <FilterSelect label="Program" value={t.filters.programmeId} onChange={(v) => t.setFilter('programmeId', v)} options={[{ value: '', label: 'Semua program' }, ...(progs.data ?? []).map((p) => ({ value: p.id, label: p.title }))]} />
          <FilterSelect label="Kaedah" value={t.filters.method} onChange={(v) => t.setFilter('method', v)} options={[{ value: '', label: 'Semua kaedah' }, { value: 'FPX', label: 'FPX' }, { value: 'DuitNow QR', label: 'DuitNow QR' }]} />
          <FilterSelect label="Sumber" value={t.filters.source} onChange={(v) => t.setFilter('source', v)} options={[{ value: '', label: 'Semua sumber' }, { value: 'carian_terus', label: 'Carian / terus' }, { value: 'rujukan_agen', label: 'Rujukan agen' }]} />
          <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { downloadText('tempahan.csv', await api.exports.exportCsv('bookings', params)); toast.ok('CSV dimuat turun') }}>CSV</Button>
        </>} />
      {open && <BookingDrawer refNo={open} onClose={() => setOpen(null)} />}
    </>
  )
}
