import { useState } from 'react'
import { Check, Copy, Download, MessageCircle, Quote } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { brand, waShare } from '@/brand'
import { Seo } from '@/components/Seo'
import { IconBadge } from '@/components/ContentIcon'
import { SearchInput } from '@/components/DataTable'
import { Alert, Card, CardHeader, EmptyState, ErrorState, PageHeader, SkeletonPage, btnClass, useCopy } from '@/components/ui'

/** Ejen → Kit closing: objection handling with copy / WhatsApp, the closing formula and the full PDF. */
export default function KitPage() {
  const q = useApi(['closing-kit'], api.content.getClosingKit)
  const links = useApi(['agent-links'], api.agents.listAgentLinks)
  const { copied, copy } = useCopy()
  const [search, setSearch] = useState('')
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (!q.data) return <SkeletonPage />
  const k = q.data
  const url = links.data?.find((l) => !l.programmeTitle)?.url ?? ''
  const s = search.trim().toLowerCase()
  const list = k.objections.filter((o) => !s || `${o.objection} ${o.quote} ${o.answer}`.toLowerCase().includes(s))
  const withLink = (t: string) => (url ? `${t}\n\nTempah sendiri di laman rasmi: ${url}` : t)
  return (
    <>
      <Seo title={`Kit closing · ${brand.agentLabel}`} noindex />
      <PageHeader title="Kit closing" subtitle="Jawapan sedia untuk bantahan biasa pelanggan, untuk disalin atau dikongsi melalui WhatsApp." actions={k.pdfUrl ? <a className={btnClass('outline')} href={k.pdfUrl} target="_blank" rel="noopener noreferrer"><Download className="size-4" /> Muat turun kit (PDF)</a> : undefined} />
      <Alert className="mb-5">{k.intro}</Alert>

      <Card className="mb-5"><CardHeader title="Formula closing" />
        <ol className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
          {k.formula.map((f, i) => (
            <li key={f.title} className="flex gap-3 rounded-xl bg-soft p-4">
              <IconBadge name={f.icon} tone={i % 2 ? 'plum' : 'forest'} />
              <div><p className="font-extrabold"><span className="text-plum">{i + 1}. </span>{f.title}</p><p className="mt-0.5 text-sm text-text-2">{f.text}</p></div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-xl font-extrabold">Bantahan biasa & jawapan</h2>
        <SearchInput className="w-full sm:w-72" value={search} onChange={setSearch} placeholder="Cari, cth. harga, sah, Chad" />
      </div>
      {!list.length ? <EmptyState title="Tiada padanan" /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((o, i) => (
            <Card key={o.id} className="flex flex-col">
              <div className="flex-1 p-5">
                <p className="flex items-start gap-2 font-extrabold"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-plum text-sm text-white">{k.objections.indexOf(o) + 1 || i + 1}</span>{o.objection}</p>
                {o.quote && <p className="mt-3 flex gap-2 rounded-xl bg-plum-soft p-3 text-sm italic text-plum-dark"><Quote className="size-4 shrink-0" aria-hidden />"{o.quote}"</p>}
                <p className="mt-3 text-xs font-bold uppercase tracking-wider text-forest-muted">Jawapan / strategi</p>
                <p className="mt-1 text-sm leading-relaxed text-text-2">{o.answer}</p>
              </div>
              <div className="flex gap-2 border-t border-line px-5 py-3">
                <button type="button" className={btnClass('outline', 'sm')} onClick={() => copy(o.answer, o.id)}>{copied === o.id ? <Check className="size-4" /> : <Copy className="size-4" />} Salin jawapan</button>
                <a className={btnClass('accent', 'sm')} href={waShare(withLink(o.answer))} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" /> WhatsApp</a>
              </div>
            </Card>
          ))}
        </div>
      )}

      {k.partnerFormula.length > 0 && (
        <Card className="mt-5"><CardHeader title="Formula rakan" subtitle="Untuk organisasi anda: mudah, teratur dan berimpak." />
          <ol className="flex flex-wrap items-center gap-2 p-5 text-sm font-semibold">
            {k.partnerFormula.map((step, i) => <li key={step} className="flex items-center gap-2">{i > 0 && <span className="text-gold" aria-hidden>→</span>}<span className="rounded-full border border-line bg-white px-3 py-1.5">{step}</span></li>)}
          </ol>
        </Card>
      )}
    </>
  )
}
