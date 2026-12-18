import { brand } from '@/brand'
import { Link } from 'react-router'
import { CalendarClock, HandCoins, Percent, Receipt } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { Funnel, HBars } from '@/components/Charts'
import { VerifiedAgentChip } from '@/components/domain'
import { Alert, ButtonLink, Card, CardHeader, ErrorState, PageHeader, SkeletonPage, StatTile } from '@/components/ui'
import { fmtDateLong, money, num } from '@/lib/format'

export default function Dashboard() {
  const q = useApi(['agent-summary'], api.agents.getAgentSummary)
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const s = q.data
  return (
    <>
      <Seo title={`Papan pemuka · ${s.agent.code}`} noindex />
      <PageHeader eyebrow={<span className="inline-flex items-center gap-2">Ejen {s.agent.code} {s.agent.status === 'aktif' && <VerifiedAgentChip />}</span>} title={s.agent.orgName} subtitle="Prestasi pautan rujukan anda untuk musim Aidiladha 1448H." actions={<ButtonLink to="/agen/pautan" variant="accent">Kongsi pautan</ButtonLink>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile tone="forest" label="Jualan dirujuk" value={money(s.salesSen)} hint={`${num(s.paidBookings)} tempahan dibayar`} icon={<Receipt className="size-5" />} />
        <StatTile label="Komisen diperoleh" value={money(s.commissionEarnedSen)} hint={`Kadar ${s.rate}%`} icon={<Percent className="size-5" />} />
        <StatTile tone="gold" label="Belum dibayar" value={money(s.unpaidSen)} hint={`Telah dibayar ${money(s.commissionPaidSen)}`} icon={<HandCoins className="size-5" />} />
        <StatTile label="Bayaran seterusnya" value={fmtDateLong(s.nextPayoutDate)} hint="25hb setiap bulan, minimum RM 100" icon={<CalendarClock className="size-5" />} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card><CardHeader title="Corong rujukan" subtitle="Klik pautan → tempahan dimulakan → tempahan dibayar" />
          <div className="p-5"><Funnel steps={[{ label: 'Klik pautan', value: s.funnel.clicks }, { label: 'Tempahan dimulakan', value: s.funnel.bookingsStarted }, { label: 'Tempahan dibayar', value: s.funnel.paidBookings }]} /></div>
        </Card>
        <Card><CardHeader title="Jualan mengikut program" action={<Link to="/agen/transaksi" className="text-sm font-bold text-forest hover:underline">Transaksi</Link>} />
          <div className="p-5">{s.byProgramme.length ? <HBars items={s.byProgramme.map((p) => ({ label: p.programme, value: p.salesSen, sub: `${p.bookings} tempahan` }))} /> : <p className="text-sm text-text-3">Belum ada jualan. Kongsi pautan anda untuk bermula.</p>}</div>
        </Card>
      </div>
      <Alert className="mt-5" title="Peranan ejen">Anda berkongsi pautan dan kod QR sahaja. Pelanggan menempah dan membayar sendiri di laman {brand.name} kepada penganjur. Jangan sekali-kali menerima wang daripada ahli.</Alert>
    </>
  )
}
