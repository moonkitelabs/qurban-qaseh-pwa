import { brand } from '@/brand'
import { useParams } from 'react-router'
import { Printer } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from './Seo'
import { Logo, BackLink } from './domain'
import { StatusChip } from './StatusChip'
import { Button, ErrorState, SkeletonPage } from './ui'
import { fmtDate, money } from '@/lib/format'

/** Printable commission statement, shared by Penganjur and Agen. Route param :id. */
export function PayoutStatementPage({ back }: { back: string }) {
  const { id = '' } = useParams()
  const q = useApi(['payout-statement', id], () => api.commissions.getPayoutStatement(id))
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const { payout: p, lines, organiser: o } = q.data
  const base = lines.reduce((s, l) => s + l.baseSen, 0)
  return (
    <>
      <Seo title={`Penyata ${p.id}`} noindex />
      <div className="no-print mb-4 flex items-center justify-between gap-3"><BackLink to={back}>Kembali</BackLink><Button icon={<Printer className="size-4" />} onClick={() => window.print()}>Cetak / simpan PDF</Button></div>
      <article className="mx-auto max-w-3xl rounded-card border border-line bg-white p-8 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div><Logo /><p className="mt-3 text-xs text-text-2">{o.name}<br />No. pendaftaran {o.registrationNo}<br />{o.address}</p></div>
          <div className="text-right"><p className="eyebrow">Penyata komisen</p><p className="font-mono text-xl font-extrabold">{p.id}</p><StatusChip status={p.status} className="mt-1" /></div>
        </header>
        <section className="grid gap-4 py-5 text-sm sm:grid-cols-2">
          <div><p className="text-xs text-text-3">Kepada</p><p className="font-bold">{p.orgName}</p><p>Kod agen <span className="font-mono">{p.agentCode}</span></p><p>{p.bankName} {p.bankAccountMasked}</p></div>
          <div className="sm:text-right"><p className="text-xs text-text-3">Tempoh</p><p className="font-bold">{fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)}</p>
            <p className="mt-1">{p.status === 'dibayar' ? <>Dibayar {fmtDate(p.paidAt!)} · rujukan bank <span className="font-mono">{p.bankRef}</span></> : <>Dijadualkan {fmtDate(p.scheduledFor)}</>}</p></div>
        </section>
        <table className="w-full text-sm">
          <thead className="border-y border-line text-left text-xs uppercase text-text-3"><tr><th className="py-2">Rujukan</th><th className="py-2">Tarikh</th><th className="py-2">Program</th><th className="py-2 text-right">Amaun</th><th className="py-2 text-right">Kadar</th><th className="py-2 text-right">Komisen</th></tr></thead>
          <tbody className="divide-y divide-line">{lines.map((l) => <tr key={l.ref}><td className="py-2 font-mono">{l.ref}</td><td className="py-2">{fmtDate(l.date)}</td><td className="py-2">{l.programmeTitle}</td><td className="py-2 text-right tabular-nums">{money(l.baseSen)}</td><td className="py-2 text-right">{l.rate}%</td><td className="py-2 text-right tabular-nums">{money(l.amountSen)}</td></tr>)}</tbody>
          <tfoot className="border-t-2 border-ink font-bold"><tr><td className="py-3" colSpan={3}>{lines.length} tempahan</td><td className="py-3 text-right tabular-nums">{money(base)}</td><td /><td className="py-3 text-right text-lg tabular-nums">{money(p.amountSen)}</td></tr></tfoot>
        </table>
        <p className="mt-6 text-xs text-text-3">Penyata ini dijana oleh sistem {brand.name}. Tiada data peribadi pelanggan dipaparkan. Pertanyaan: {o.email} · {o.phone}</p>
      </article>
    </>
  )
}
