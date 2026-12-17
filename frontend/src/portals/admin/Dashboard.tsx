import { Link } from 'react-router'
import { BadgeCheck, CircleCheck, Percent, ShieldCheck, Users, Wallet, Receipt, Store } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { Card, CardHeader, ErrorState, PageHeader, SkeletonPage, StatTile } from '@/components/ui'
import { CountBarChart, HBars, MoneyBarChart } from '@/components/Charts'
import { money, num, pct, relTime } from '@/lib/format'
import { verificationResultLabel } from '@/lib/member'

export default function Dashboard() {
  const q = useApi(['admin-summary'], api.admin.getAdminSummary)
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const s = q.data
  return (
    <>
      <Seo title="Papan pemuka · Platform Admin" noindex />
      <PageHeader eyebrow="Platform Admin · Aidiladha 1448H" title="Papan pemuka" subtitle="Gambaran keseluruhan platform, pengesahan ahli, agen dan kutipan." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile tone="forest" label="Jumlah kutipan (dibayar)" value={money(s.collectedSen)} hint={`${num(s.paidBookings)} tempahan dibayar daripada ${num(s.bookings)}`} icon={<Wallet className="size-5" />} />
        <StatTile label="Ahli disahkan" value={num(s.verifiedMembers)} hint={`${pct(s.verifiedPct)} daripada senarai sampel (${num(s.memberListSample)}) · senarai penuh ${num(s.memberListTotalDisplay)} ahli`} icon={<BadgeCheck className="size-5" />} />
        <StatTile label="Kadar pengesahan berjaya" value={pct(s.verificationSuccessPct)} hint="Semua cubaan pengesahan" icon={<CircleCheck className="size-5" />} />
        <StatTile label="Kutipan melalui agen" value={pct(s.agentSharePct)} hint="Daripada jumlah kutipan" icon={<Store className="size-5" />} />
        <StatTile tone={s.pendingApplications ? 'gold' : 'default'} label="Permohonan agen menunggu" value={<Link to="/admin/kelulusan" className="hover:underline">{s.pendingApplications}</Link>} hint="Perlu semakan Platform Admin" icon={<ShieldCheck className="size-5" />} />
        <StatTile label="Komisen belum dibayar" value={money(s.commissionOutstandingSen)} hint="Terkumpul + dijadualkan" icon={<Percent className="size-5" />} />
        <StatTile label="Tempahan musim ini" value={num(s.bookings)} hint="Semua status" icon={<Receipt className="size-5" />} />
        <StatTile label="Senarai ahli ANGKASA" value={num(s.memberListTotalDisplay)} hint="Sampel demo" icon={<Users className="size-5" />} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2"><CardHeader title="Kutipan mengikut bulan" subtitle="Tempahan dibayar" /><div className="p-4"><MoneyBarChart data={s.byMonth} xKey="month" yKey="salesSen" /></div></Card>
        <Card><CardHeader title="Kutipan mengikut sumber" /><div className="p-5"><HBars items={s.bySource.map((b, i) => ({ label: b.label, value: b.salesSen, highlight: i === 1 }))} /></div></Card>
        <Card className="xl:col-span-2"><CardHeader title="Keputusan pengesahan" subtitle="Berjaya, tidak dijumpai, tidak aktif, IC tidak padan" action={<Link to="/admin/pengesahan" className="text-sm font-bold text-forest hover:underline">Log pengesahan</Link>} />
          <div className="p-4"><CountBarChart data={s.verificationResults.map((v) => ({ label: verificationResultLabel[v.result], count: v.count }))} xKey="label" yKey="count" colors={['#1E6B45', '#8A1C14', '#7A5410', '#0070B0', '#2A84B8']} valueLabel="Cubaan" /></div></Card>
        <Card><CardHeader title="Kesihatan sistem" />
          <ul className="divide-y divide-line">{s.health.map((h) => (
            <li key={h.name} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><span><span className="font-semibold">{h.name}</span><span className="block text-xs text-text-3">{h.detail}</span></span><span className="inline-flex items-center gap-1.5 rounded-full bg-ok-bg px-2.5 py-1 text-xs font-bold text-ok"><span className="size-2 rounded-full bg-ok" />{h.status}</span></li>
          ))}</ul>
        </Card>
      </div>
      <Card className="mt-5"><CardHeader title="Aktiviti terkini" action={<Link to="/admin/audit" className="text-sm font-bold text-forest hover:underline">Log audit penuh</Link>} />
        <ul className="divide-y divide-line">{s.recent.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm"><span className="min-w-0"><span className="font-semibold">{a.action}</span><span className="block text-xs text-text-3">{a.user} · {a.role}{a.detail && ` · ${a.detail}`}</span></span><span className="shrink-0 text-xs text-text-3">{relTime(a.at)}</span></li>
        ))}</ul>
      </Card>
    </>
  )
}
