import { api } from '@/api'
import { brand } from '@/brand'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { ShareLinkCard } from '@/components/ShareLinkCard'
import { ErrorState, PageHeader, SkeletonRows } from '@/components/ui'
import { money, num } from '@/lib/format'

export default function LinksPage() {
  const q = useApi(['agent-links'], api.agents.listAgentLinks)
  const prof = useApi(['agent-profile'], api.agents.getAgentProfile)
  return (
    <>
      <Seo title="Pautan & QR · Ejen" noindex />
      <PageHeader title="Pautan & kod QR" subtitle={<>Setiap pautan membuka halaman {brand.agentLabel.toLowerCase()} anda; pautan program meletakkan program itu di atas. Kod anda: <span className="font-mono font-bold text-ink">{prof.data?.code}</span>. Pelanggan juga boleh menaip kod ini semasa menempah.</>} />
      {q.isLoading ? <SkeletonRows /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
          {q.data?.map((l) => (
            <ShareLinkCard key={l.id} title={l.programmeTitle ?? 'Semua program'} url={l.url} path={l.path} filename={`qr-${prof.data?.code}-${l.programmeSlug ?? 'semua'}.png`}
              waText={`Assalamualaikum. Jom sertai qurban luar negara${l.programmeTitle ? ` (${l.programmeTitle})` : ''}. Terbuka kepada semua, tempah terus di sini dengan FPX atau DuitNow QR: ${l.url}`}
              stats={<>{num(l.clicks)} klik · {num(l.bookingsStarted)} tempahan dimulakan · {num(l.paidBookings)} dibayar · {money(l.salesSen)}</>} />
          ))}
        </div>
      )}
    </>
  )
}
