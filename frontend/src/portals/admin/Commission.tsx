import { useEffect, useState } from 'react'
import { Calculator } from 'lucide-react'
import { api } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { Alert, Button, Card, CardHeader, ErrorState, PageHeader, SkeletonPage, TextField } from '@/components/ui'
import { computeCommissionSen } from '@/lib/commission'
import { money } from '@/lib/format'

export default function Commission() {
  const q = useApi(['commission-settings'], api.commissions.getCommissionSettings)
  const agents = useApi(['agents'], api.agents.listAgents)
  const [rate, setRate] = useState('5')
  const [min, setMin] = useState('100')
  const [example, setExample] = useState('1000')
  const [edit, setEdit] = useState<Record<string, string>>({})
  useEffect(() => { if (q.data) { setRate(String(q.data.defaultRate)); setMin(String(q.data.minimumPayoutSen / 100)) } }, [q.data])
  const save = useApiMutation(() => api.commissions.updateCommissionSettings({ defaultRate: Number(rate), minimumPayoutSen: Math.round(Number(min) * 100) }), { success: 'Tetapan komisen disimpan. Terpakai untuk komisen akan datang sahaja.' })
  const setAgentRate = useApiMutation((v: { code: string; rate: number | null }) => api.agents.setAgentRate(v.code, v.rate), { success: 'Kadar ejen dikemas kini' })
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const exSen = Math.round(Number(example || 0) * 100)
  return (
    <>
      <Seo title="Komisen · Platform Admin" noindex />
      <PageHeader title="Komisen" subtitle="Komisen = amaun tempahan dibayar × kadar ejen. Dicipta hanya apabila tempahan dibayar; ditarik balik jika dipulangkan." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Tetapan lalai" />
          <div className="space-y-4 p-5">
            <TextField label="Kadar lalai (%)" type="number" min={0} max={30} step={0.5} value={rate} onChange={(e) => setRate(e.target.value)} />
            <TextField label="Jadual bayaran" value="Bulanan · dibayar pada 25hb bulan berikutnya" readOnly />
            <TextField label="Bayaran minimum (RM)" type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} hint="Baki di bawah minimum dibawa ke bulan seterusnya." />
            <Alert tone="warn">Perubahan direkodkan dalam log audit dan terpakai untuk komisen akan datang sahaja. Komisen sedia ada kekal pada kadar asal.</Alert>
            <Button loading={save.isPending} onClick={() => save.mutate(undefined)}>Simpan tetapan</Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Contoh pengiraan" action={<Calculator className="size-5 text-forest" />} />
          <div className="space-y-4 p-5">
            <TextField label="Amaun tempahan dibayar (RM)" type="number" value={example} onChange={(e) => setExample(e.target.value)} />
            <div className="rounded-xl bg-forest p-5 text-white">
              <p className="text-sm text-white/80">{money(exSen)} × {rate}%</p>
              <p className="mt-1 text-3xl font-extrabold text-gold">= {money(computeCommissionSen(exSen, Number(rate)))}</p>
              <p className="mt-2 text-xs text-white/75">Kadar khas 6%: {money(computeCommissionSen(exSen, 6))}</p>
            </div>
          </div>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title="Kadar khas mengikut ejen" subtitle="Kosongkan untuk guna kadar lalai" />
        <ul className="divide-y divide-line">
          {agents.data?.map((a) => (
            <li key={a.code} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <span className="min-w-0 text-sm"><span className="font-mono font-bold">{a.code}</span> · {a.orgName}<span className="block text-xs text-text-3">Kadar semasa {a.rate}%{q.data.specialRates.some((s) => s.code === a.code) ? ' (khas)' : ' (lalai)'}</span></span>
              <span className="flex items-center gap-2">
                <input aria-label={`Kadar khas ${a.code}`} className="field w-24" type="number" min={0} max={30} step={0.5} placeholder="Lalai" value={edit[a.code] ?? (q.data.specialRates.find((s) => s.code === a.code)?.rate ?? '')} onChange={(e) => setEdit({ ...edit, [a.code]: e.target.value })} />
                <Button size="sm" variant="outline" disabled={edit[a.code] === undefined} onClick={() => { setAgentRate.mutate({ code: a.code, rate: edit[a.code] === '' ? null : Number(edit[a.code]) }); setEdit(({ [a.code]: _, ...r }) => r) }}>Simpan</Button>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
