import { useState } from 'react'
import { Link } from 'react-router'
import { CheckCheck, FileText, RefreshCw } from 'lucide-react'
import { api, type PayoutView } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { Alert, Button, Modal, PageHeader, StatTile, Tabs, TextField } from '@/components/ui'
import { fmtDate, money } from '@/lib/format'

const today = () => new Date().toISOString().slice(0, 10)

export default function PayoutsPage() {
  const q = useApi(['payouts'], api.commissions.listPayouts)
  const settings = useApi(['commission-settings'], api.commissions.getCommissionSettings)
  const [tab, setTab] = useState<'dijadualkan' | 'dibayar'>('dijadualkan')
  const [rec, setRec] = useState<PayoutView | null>(null)
  const [all, setAll] = useState(false)
  const [paidAt, setPaidAt] = useState(today())
  const [bankRef, setBankRef] = useState('')
  const gen = useApiMutation(() => api.commissions.generatePayouts(), { success: (r) => r.created ? `${r.created} bayaran dijana${r.rolledOver.length ? `; ${r.rolledOver.join(', ')} dibawa ke bulan depan (bawah minimum)` : ''}` : 'Tiada komisen terkumpul untuk dijana' })
  const record = useApiMutation(() => api.commissions.recordPayout(rec!.id, { paidAt, bankRef }), { success: (p) => `${p.id} ditanda dibayar`, onSuccess: () => { setRec(null); setBankRef('') } })
  const markAll = useApiMutation(() => api.commissions.markAllPaid({ paidAt, bankRefPrefix: bankRef || 'IBG' }), { success: (r) => `${r.updated} bayaran ditanda dibayar`, onSuccess: () => { setAll(false); setBankRef('') } })
  const rows = (q.data ?? []).filter((p) => p.status === tab)
  const scheduled = (q.data ?? []).filter((p) => p.status === 'dijadualkan')
  const cols: Column<PayoutView>[] = [
    { key: 'id', header: 'ID', render: (p) => <span className="whitespace-nowrap font-mono font-bold">{p.id}</span> },
    { key: 'a', header: 'Agen', render: (p) => <span><span className="font-mono font-bold">{p.agentCode}</span><span className="block text-xs text-text-3">{p.orgName}</span></span> },
    { key: 'per', header: 'Tempoh', render: (p) => <span className="whitespace-nowrap text-text-2">{fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)}</span> },
    { key: 'n', header: 'Tempahan', align: 'right', render: (p) => p.bookingCount },
    { key: 'amt', header: 'Amaun', align: 'right', render: (p) => <span className="font-bold">{money(p.amountSen)}</span> },
    { key: 'bank', header: 'Akaun', hideOnMobile: true, render: (p) => <span className="text-xs text-text-2">{p.bankName}<span className="block font-mono">{p.bankAccountMasked}</span></span> },
    { key: 'd', header: tab === 'dibayar' ? 'Dibayar' : 'Dijadualkan', render: (p) => <span className="text-xs">{fmtDate(p.paidAt ?? p.scheduledFor)}{p.bankRef && <span className="block font-mono text-text-3">{p.bankRef}</span>}</span> },
    { key: 's', header: 'Status', render: (p) => <StatusChip status={p.status} /> },
    { key: 'x', header: '', align: 'right', render: (p) => <span className="flex justify-end gap-1"><Link to={`/penganjur/bayaran/${p.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-forest hover:bg-soft"><FileText className="size-3.5" />Penyata</Link>{p.status === 'dijadualkan' && <Button size="sm" variant="outline" onClick={() => setRec(p)}>Rekod bayaran</Button>}</span> },
  ]
  return (
    <>
      <Seo title="Bayaran komisen · Penganjur" noindex />
      <PageHeader title="Bayaran komisen" subtitle={`Bulanan, dibayar pada 25hb bulan berikutnya. Minimum ${money(settings.data?.minimumPayoutSen ?? 10000)}; baki di bawah minimum dibawa ke bulan depan.`}
        actions={<><Button variant="outline" icon={<RefreshCw className="size-4" />} loading={gen.isPending} onClick={() => gen.mutate(undefined)}>Jana bayaran bulan lepas</Button>{scheduled.length > 0 && <Button icon={<CheckCheck className="size-4" />} onClick={() => setAll(true)}>Tanda semua dibayar</Button>}</>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile tone="gold" label="Dijadualkan" value={money(scheduled.reduce((s, p) => s + p.amountSen, 0))} hint={`${scheduled.length} bayaran`} />
        <StatTile label="Telah dibayar" value={money((q.data ?? []).filter((p) => p.status === 'dibayar').reduce((s, p) => s + p.amountSen, 0))} />
        <StatTile label="Bayaran seterusnya" value={scheduled[0] ? fmtDate(scheduled[0].scheduledFor) : '-'} />
      </div>
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[{ id: 'dijadualkan', label: 'Dijadualkan', count: scheduled.length }, { id: 'dibayar', label: 'Dibayar' }]} />
      <DataTable rowKey={(p) => p.id} columns={cols} rows={rows} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} />

      <Modal open={!!rec} onClose={() => setRec(null)} title={`Rekod bayaran ${rec?.id}`} footer={<><Button variant="ghost" onClick={() => setRec(null)}>Batal</Button><Button disabled={!bankRef.trim()} loading={record.isPending} onClick={() => record.mutate(undefined)}>Simpan</Button></>}>
        {rec && <div className="space-y-4">
          <p className="rounded-xl bg-bg p-4 text-sm"><strong>{money(rec.amountSen)}</strong> kepada {rec.orgName}<br /><span className="text-text-2">{rec.bankName} {rec.bankAccountMasked}</span></p>
          <TextField label="Tarikh dibayar" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          <TextField label="Rujukan bank" value={bankRef} onChange={(e) => setBankRef(e.target.value)} placeholder="cth. IBG45991077" className="font-mono" />
        </div>}
      </Modal>
      <Modal open={all} onClose={() => setAll(false)} title="Tanda semua dibayar" footer={<><Button variant="ghost" onClick={() => setAll(false)}>Batal</Button><Button loading={markAll.isPending} onClick={() => markAll.mutate(undefined)}>Tanda {scheduled.length} bayaran</Button></>}>
        <div className="space-y-4">
          <Alert>Gunakan selepas pindahan pukal dibuat. Setiap bayaran mendapat rujukan berasingan berdasarkan awalan.</Alert>
          <TextField label="Tarikh dibayar" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          <TextField label="Awalan rujukan bank" value={bankRef} onChange={(e) => setBankRef(e.target.value)} placeholder="IBG" className="font-mono" />
        </div>
      </Modal>
    </>
  )
}
