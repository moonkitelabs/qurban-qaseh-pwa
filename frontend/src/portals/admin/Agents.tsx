import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Ban, Building, FileText, Play } from 'lucide-react'
import { api, type AgentPerformance } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, type Column, FilterSelect } from '@/components/DataTable'
import { ORG_TYPE_OPTIONS } from '@/lib/orgFilter'
import { StatusChip } from '@/components/StatusChip'
import { BackLink } from '@/components/domain'
import { Alert, Button, Card, CardHeader, DefinitionList, ErrorState, Modal, PageHeader, SkeletonPage, StatTile, TextArea } from '@/components/ui'
import { fmtDate, fmtDateTime, money, num, packageLabel, pct, orgTypeLabel, regNoLabel } from '@/lib/format'
import { DOC_LABEL, DocViewer } from './Approvals'

function SuspendModal({ code, name, onClose }: { code: string; name: string; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const m = useApiMutation(() => api.agents.suspendAgent(code, reason), { success: `${code} digantung. Pautan tidak lagi dikreditkan.`, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={`Gantung ${code} serta-merta`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="danger" loading={m.isPending} disabled={!reason.trim()} onClick={() => m.mutate(undefined)} icon={<Ban className="size-4" />}>Gantung serta-merta</Button></>}>
      <Alert tone="warn">{name}: semua pautan dan kod {code} akan berhenti dikreditkan serta-merta. Pelanggan yang membuka pautan akan melihat notis dan tempahan direkodkan sebagai carian terus. Komisen terdahulu tidak terjejas.</Alert>
      <TextArea className="mt-4" label="Sebab" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="cth. Aduan orang ramai berkaitan kutipan wang" />
    </Modal>
  )
}

export function AgentsPage() {
  const q = useApi(['agents'], api.agents.listAgents)
  const nav = useNavigate()
  const [suspend, setSuspend] = useState<AgentPerformance | null>(null)
  const [orgType, setOrgType] = useState('')
  const react = useApiMutation((code: string) => api.agents.reactivateAgent(code), { success: (a) => `${a.code} diaktifkan semula` })
  const cols: Column<AgentPerformance>[] = [
    { key: 'code', header: 'Kod', render: (a) => <span className="font-mono font-bold">{a.code}</span> },
    { key: 'org', header: 'Organisasi', render: (a) => <span className="font-semibold">{a.orgName}</span> },
    { key: 'type', header: 'Jenis ejen', hideOnMobile: true, render: (a) => <span className="whitespace-nowrap rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-forest">{orgTypeLabel[a.orgType]}</span> },
    { key: 'st', header: 'Status', render: (a) => <StatusChip status={a.status} /> },
    { key: 'cus', header: 'Pelanggan dirujuk', align: 'right', render: (a) => num(a.customers) },
    { key: 'sales', header: 'Jualan dibayar', align: 'right', render: (a) => money(a.salesSen) },
    { key: 'rate', header: 'Kadar', align: 'right', render: (a) => `${a.rate}%` },
    { key: 'out', header: 'Komisen tertunggak', align: 'right', render: (a) => money(a.commissionOutstandingSen) },
    { key: 'paid', header: 'Komisen dibayar', align: 'right', hideOnMobile: true, render: (a) => money(a.commissionPaidSen) },
    { key: 'act', header: '', align: 'right', render: (a) => a.status === 'aktif'
      ? <Button size="sm" variant="ghost" className="text-bad" onClick={(e) => { e.stopPropagation(); setSuspend(a) }}>Gantung serta-merta</Button>
      : a.status === 'digantung' ? <Button size="sm" variant="outline" loading={react.isPending && react.variables === a.code} onClick={(e) => { e.stopPropagation(); react.mutate(a.code) }}>Aktifkan semula</Button> : null },
  ]
  return (
    <>
      <Seo title="Ejen · Platform Admin" noindex />
      <PageHeader title="Ejen" subtitle="Individu dan organisasi berdaftar yang diluluskan sebagai ejen. Klik baris untuk butiran." />
      <DataTable rowKey={(a) => a.code} columns={cols} rows={q.data?.filter((a) => !orgType || a.orgType === orgType)} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} onRowClick={(a) => nav(`/admin/agen/${a.code}`)}
        toolbar={<FilterSelect label="Jenis ejen" value={orgType} onChange={setOrgType} options={ORG_TYPE_OPTIONS} />} />
      {suspend && <SuspendModal code={suspend.code} name={suspend.orgName} onClose={() => setSuspend(null)} />}
    </>
  )
}

export function AgentDetailPage() {
  const { code = '' } = useParams()
  const q = useApi(['agent-detail', code], () => api.agents.getAgentDetail(code))
  const [suspend, setSuspend] = useState(false)
  const [docs, setDocs] = useState(false)
  const react = useApiMutation(() => api.agents.reactivateAgent(code), { success: 'Diaktifkan semula' })
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const { agent: a, performance: p, links, transactions, payouts } = q.data
  return (
    <>
      <Seo title={`${a.code} · Ejen`} noindex />
      <BackLink to="/admin/agen">Semua ejen</BackLink>
      <PageHeader eyebrow={<span className="font-mono">{a.code}</span>} title={a.orgName} subtitle={`${orgTypeLabel[a.orgType]} · ${a.registrationNo} · ${a.state} · diluluskan ${a.approvedAt ? fmtDate(a.approvedAt) : '-'} oleh ${a.approvedBy ?? '-'}`}
        actions={<><StatusChip status={a.status} className="self-center" />{a.status === 'aktif' ? <Button variant="danger" icon={<Ban className="size-4" />} onClick={() => setSuspend(true)}>Gantung serta-merta</Button> : a.status === 'digantung' && <Button icon={<Play className="size-4" />} loading={react.isPending} onClick={() => react.mutate(undefined)}>Aktifkan semula</Button>}</>} />
      {a.status === 'digantung' && <Alert tone="bad" className="mb-5" title="Ejen digantung">Pautan dan kod {a.code} tidak dikreditkan. Tempahan melalui pautan ini direkodkan sebagai carian terus.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile tone="forest" label="Jualan dibayar" value={money(p.salesSen)} hint={`${p.paidBookings} tempahan · ${p.customers} pelanggan`} />
        <StatTile label="Klik → tempahan dimulakan" value={`${num(p.clicks)} → ${num(p.bookingsStarted)}`} hint={`Penukaran ${pct(p.conversionPct)} klik ke bayaran`} />
        <StatTile label="Komisen tertunggak" value={money(p.commissionOutstandingSen)} hint={`Kadar ${p.rate}%${a.specialRate ? ' (khas)' : ''}`} />
        <StatTile label="Komisen dibayar" value={money(p.commissionPaidSen)} />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card><CardHeader title="Profil organisasi" action={<Button variant="outline" size="sm" icon={<FileText className="size-4" />} onClick={() => setDocs(true)}>Dokumen</Button>} />
          <div className="px-5 pb-3"><DefinitionList items={[['Jenis ejen', orgTypeLabel[a.orgType]], [regNoLabel(a.orgType), <span className="font-mono">{a.registrationNo}</span>], [a.orgType === 'individu' ? 'Anggaran rangkaian' : 'Anggaran ahli / komuniti', num(a.estMembers)], [a.orgType === 'individu' ? 'Hubungan' : 'Orang hubungan', a.contact.position ? `${a.contact.name} (${a.contact.position})` : a.contact.name], ['Telefon / e-mel', `${a.contact.phone} · ${a.contact.email}`], ['Akaun bank', `${a.bankName} ${a.bankAccountMasked}`], ['Dokumen', a.documents.map((d) => DOC_LABEL[d.type]).length + ' dimuat naik']]} /></div>
        </Card>
        <Card><CardHeader title="Pautan rujukan" />
          <ul className="divide-y divide-line">{links.map((l) => <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><span className="min-w-0"><span className="font-semibold">{l.programmeTitle ?? 'Semua program'}</span><span className="block truncate font-mono text-xs text-text-3">{l.url}</span></span><span className="shrink-0 text-right text-xs text-text-2">{num(l.clicks)} klik<br />{l.paidBookings} dibayar</span></li>)}</ul>
        </Card>
      </div>
      <Card className="mt-5"><CardHeader title="Transaksi rujukan" subtitle="Paparan yang sama seperti agen: tiada data peribadi pelanggan" />
        <div className="max-h-96 overflow-auto"><table className="w-full min-w-[640px] text-sm"><thead className="sticky top-0 bg-bg text-left text-xs uppercase text-text-3"><tr><th className="px-4 py-2">Tarikh</th><th className="px-4 py-2">Rujukan</th><th className="px-4 py-2">Program</th><th className="px-4 py-2 text-right">Amaun</th><th className="px-4 py-2">Status</th><th className="px-4 py-2 text-right">Komisen</th></tr></thead>
          <tbody className="divide-y divide-line">{transactions.map((t) => <tr key={t.ref}><td className="px-4 py-2 text-text-2">{fmtDate(t.date)}</td><td className="px-4 py-2 font-mono">{t.ref}</td><td className="px-4 py-2">{t.programmeTitle}<span className="block text-xs text-text-3">{packageLabel[t.packageType]}</span></td><td className="px-4 py-2 text-right">{money(t.amountSen)}</td><td className="px-4 py-2"><StatusChip status={t.status} /></td><td className="px-4 py-2 text-right">{t.commissionSen != null ? money(t.commissionSen) : '-'}</td></tr>)}</tbody></table></div>
      </Card>
      <Card className="mt-5"><CardHeader title="Bayaran komisen" />
        <ul className="divide-y divide-line">{payouts.length ? payouts.map((p2) => <li key={p2.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><span><span className="font-mono font-bold">{p2.id}</span><span className="block text-xs text-text-3">{fmtDate(p2.periodStart)} – {fmtDate(p2.periodEnd)} · {p2.bookingCount} tempahan</span></span><span className="flex items-center gap-3"><span className="font-bold">{money(p2.amountSen)}</span><StatusChip status={p2.status} /></span></li>) : <li className="px-5 py-4 text-sm text-text-3">Tiada bayaran lagi.</li>}</ul>
      </Card>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-text-3"><Building className="size-3.5" />Dimohon {fmtDateTime(a.appliedAt)}</p>
      {suspend && <SuspendModal code={a.code} name={a.orgName} onClose={() => setSuspend(false)} />}
      {docs && <DocViewer a={a} onClose={() => setDocs(false)} />}
    </>
  )
}
