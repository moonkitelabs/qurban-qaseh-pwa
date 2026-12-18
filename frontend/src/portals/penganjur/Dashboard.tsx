import { Link } from 'react-router'
import { AlertTriangle, ArrowRight, Beef, CircleDollarSign, FileCheck2, HandCoins, Store, Users } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { HBars } from '@/components/Charts'
import { Card, CardHeader, ErrorState, PageHeader, ProgressBar, SkeletonPage, StatTile } from '@/components/ui'
import { money, num, pct } from '@/lib/format'

const ACTION_ICON = { animal_ready: <Beef className="size-5" />, payment_failed: <AlertTriangle className="size-5" />, report_review: <FileCheck2 className="size-5" /> }

export default function Dashboard() {
  const q = useApi(['penganjur-summary'], api.penganjur.getPenganjurSummary)
  const progs = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const s = q.data
  // Show kambing only when a current programme offers it or some were sold.
  const goat = s.goatsSold > 0 || !!progs.data?.some((p) => p.status !== 'selesai' && p.packages.some((k) => k.type === 'kambing'))
  return (
    <>
      <Seo title="Papan pemuka · Penganjur" noindex />
      <PageHeader eyebrow="Penganjur · Aidiladha 1448H" title="Papan pemuka" subtitle="Kutipan, haiwan, ejen dan tindakan yang perlu diambil musim ini." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile tone="forest" label="Jumlah kutipan" value={money(s.collectedSen)} hint={`${s.awaitingPayment} tempahan menunggu bayaran`} icon={<CircleDollarSign className="size-5" />} />
        {goat
          ? <StatTile label="Bahagian & kambing dijual" value={`${num(s.sharesSold)} · ${num(s.goatsSold)}`} hint="Bahagian lembu · kambing" icon={<Beef className="size-5" />} />
          : <StatTile label="Bahagian lembu dijual" value={num(s.sharesSold)} hint="Termasuk seekor lembu (7 bahagian)" icon={<Beef className="size-5" />} />}
        <StatTile label="Pelanggan unik" value={num(s.uniqueCustomers)} hint="Pembayar musim ini, mengikut e-mel" icon={<Users className="size-5" />} />
        <StatTile label="Melalui ejen" value={money(s.agentShareSen)} hint={`${pct(s.agentSharePct)} daripada kutipan`} icon={<Store className="size-5" />} />
        <StatTile label="Komisen terkumpul" value={money(s.commissionAccruedSen)} hint="Semua ejen, musim ini" icon={<HandCoins className="size-5" />} />
        <StatTile tone={s.commissionUnpaidSen ? 'gold' : 'default'} label="Komisen belum dibayar" value={money(s.commissionUnpaidSen)} hint={<Link className="font-bold hover:underline" to="/penganjur/bayaran">Urus bayaran →</Link>} icon={<HandCoins className="size-5" />} />
        <StatTile label="Haiwan sedia disembelih" value={num(s.animalsReady)} hint="Status penuh" icon={<Beef className="size-5" />} />
        <StatTile label="Kaedah bayaran" value={s.byMethod.map((m) => `${m.method === 'FPX' ? 'FPX' : 'QR'} ${m.count}`).join(' · ')} hint={s.byMethod.map((m) => money(m.amountSen)).join(' · ')} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="Perlu tindakan" subtitle={`${s.actions.length} perkara`} />
          {s.actions.length ? <ul className="divide-y divide-line">{s.actions.map((a, i) => (
            <li key={i}><Link to={a.href} className="flex items-center gap-3 px-5 py-3.5 text-sm hover:bg-bg">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${a.kind === 'payment_failed' ? 'bg-bad-bg text-bad' : a.kind === 'report_review' ? 'bg-warn-bg text-warn' : 'bg-soft text-forest'}`}>{ACTION_ICON[a.kind]}</span>
              <span className="flex-1 font-semibold">{a.label}</span><ArrowRight className="size-4 text-text-3" />
            </Link></li>
          ))}</ul> : <p className="px-5 py-6 text-sm text-text-3">Tiada tindakan tertunggak.</p>}
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Program musim ini" action={<Link to="/penganjur/program" className="text-sm font-bold text-forest hover:underline">Urus program</Link>} />
          <ul className="divide-y divide-line">{s.programmes.map((p) => (
            <li key={p.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_200px_140px] sm:items-center">
              <span><Link to={`/penganjur/program/${p.id}`} className="font-bold hover:underline">{p.title}</Link> <StatusChip status={p.status} className="ml-1" /></span>
              <span><ProgressBar value={p.sold} max={p.quota || 1} tone="gold" label={`${p.sold} / ${p.quota} unit dijual`} /></span>
              <span className="text-right font-bold tabular-nums">{money(p.collectedSen)}</span>
            </li>
          ))}</ul>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Kutipan mengikut sumber" subtitle="Carian terus berbanding setiap ejen" />
          <div className="p-5"><HBars items={s.bySource.map((b) => ({ label: b.code ? `${b.code} · ${b.label}` : b.label, value: b.salesSen, highlight: !b.code }))} /></div>
        </Card>
        <Card>
          <CardHeader title="Pelanggan baharu vs berulang" subtitle="Berulang = pernah membayar pada musim lepas" />
          <div className="p-5"><HBars format="count" items={[{ label: 'Pelanggan baharu', value: s.newVsReturning.newCustomers, highlight: true }, { label: 'Pelanggan berulang', value: s.newVsReturning.returningCustomers }]} /></div>
        </Card>
      </div>
    </>
  )
}
