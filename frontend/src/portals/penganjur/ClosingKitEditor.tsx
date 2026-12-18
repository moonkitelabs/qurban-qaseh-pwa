import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { api, ApiError, type ClosingKit, type ClosingObjection } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { CardListEditor, FileField, ListEditor, StringListEditor } from '@/components/editors'
import { Alert, Button, Card, CardHeader, ErrorState, PageHeader, SkeletonPage, TextArea, TextField } from '@/components/ui'
import { brand } from '@/brand'

/** Penganjur → Kit ejen: the sales kit ejen see at /agen/kit. */
export default function ClosingKitEditorPage() {
  const q = useApi(['closing-kit'], api.content.getClosingKit)
  const [k, setK] = useState<ClosingKit | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (q.data) setK(structuredClone(q.data)) }, [q.data])
  const save = useApiMutation((v: ClosingKit) => api.content.updateClosingKit(v), { success: `Kit ${brand.agentLabel.toLowerCase()} disimpan`, silentError: true, onSuccess: () => setErr(null) })
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (!k) return <SkeletonPage />
  const set = <K extends keyof ClosingKit>(key: K, v: ClosingKit[K]) => setK({ ...k, [key]: v })
  const submit = () => save.mutate(k, { onError: (e) => setErr(e instanceof ApiError && e.fields ? Object.values(e.fields).join(' · ') : e.message) })
  const label = brand.agentLabel.toLowerCase()
  return (
    <>
      <Seo title={`Kit ${label} · Penganjur`} noindex />
      <PageHeader title={`Kit ${label}`} subtitle={`Jawapan kepada bantahan pelanggan dan formula closing, dipaparkan kepada ${label} di portal mereka.`} actions={<Button icon={<Save className="size-4" />} loading={save.isPending} onClick={submit}>Simpan</Button>} />
      {err && <Alert tone="bad" className="mb-4" title="Belum disimpan">{err}</Alert>}
      <Alert className="mb-4">Jangan sebut "bayar ke akaun", "isi borang melalui {label}" atau "simpan tempat". {brand.agentLabel} hanya berkongsi pautan; pelanggan menempah dan membayar sendiri melalui FPX atau DuitNow QR di laman rasmi.</Alert>
      <div className="space-y-5">
        <Card><CardHeader title="Pengenalan" /><div className="space-y-4 p-5">
          <TextArea label="Teks pengenalan" rows={3} value={k.intro} onChange={(e) => set('intro', e.target.value)} />
          <FileField label={`Kit penuh (PDF) untuk dimuat turun ${label}`} value={k.pdfUrl} onChange={(v) => set('pdfUrl', v)} hint="Muat naik versi PDF yang telah diselaraskan dengan aliran bayaran platform." />
        </div></Card>
        <Card><CardHeader title="Formula closing" /><div className="p-5"><CardListEditor items={k.formula} onChange={(v) => set('formula', v)} addLabel="Tambah langkah" max={6} /></div></Card>
        <Card><CardHeader title="Bantahan & jawapan" subtitle={`${k.objections.length} bantahan`} /><div className="p-5">
          <ListEditor<ClosingObjection> items={k.objections} onChange={(v) => set('objections', v)} addLabel="Tambah bantahan"
            newItem={() => ({ id: `ojk-${Date.now().toString(36)}`, objection: '', quote: '', answer: '' })} title={(o) => o.objection || 'Bantahan baharu'}
            render={(o, upd) => (
              <div className="grid gap-3 md:grid-cols-2">
                <TextField label="Bantahan" value={o.objection} onChange={(e) => upd({ objection: e.target.value })} />
                <TextField label="Kata-kata pelanggan" value={o.quote} onChange={(e) => upd({ quote: e.target.value })} />
                <TextArea className="md:col-span-2" label="Jawapan / strategi" rows={3} value={o.answer} onChange={(e) => upd({ answer: e.target.value })} />
              </div>
            )} />
        </div></Card>
        <Card><CardHeader title={`Formula rakan (untuk organisasi ${label})`} /><div className="p-5"><StringListEditor items={k.partnerFormula} onChange={(v) => set('partnerFormula', v)} label={(i) => `Langkah ${i + 1}`} addLabel="Tambah langkah" /></div></Card>
      </div>
    </>
  )
}
