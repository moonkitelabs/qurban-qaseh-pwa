import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Eye, Plus, Send } from 'lucide-react'
import { api, type ProgrammeInput, type PackageType, type ProgrammeStatus } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { BackLink } from '@/components/domain'
import { CardListEditor, GalleryEditor, ImageField } from '@/components/editors'
import { Alert, Button, ButtonLink, Card, CardHeader, Checkbox, EmptyState, ErrorState, PageHeader, Placeholder, ProgressBar, SelectField, SkeletonPage, SkeletonRows, TextArea, TextField } from '@/components/ui'
import { fmtRange, money, packageLabel } from '@/lib/format'

export function ProgrammesPage() {
  const q = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  const status = useApiMutation((v: { id: string; status: ProgrammeStatus }) => api.programmes.setProgrammeStatus(v.id, v.status), { success: (p) => `${p.title}: ${p.status}` })
  return (
    <>
      <Seo title="Program · Penganjur" noindex />
      <PageHeader title="Program" subtitle="Setiap program ialah satu negara untuk satu musim. Program dibuka dipaparkan di laman awam." actions={<ButtonLink to="/penganjur/program/baru" icon={<Plus className="size-4" />}>Program baharu</ButtonLink>} />
      {q.isLoading ? <Card><SkeletonRows /></Card> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState title="Belum ada program" /> : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {q.data.map((p) => {
            const sold = p.packages.reduce((s, k) => s + k.sold, 0), quota = p.packages.reduce((s, k) => s + k.quota, 0)
            return (
              <Card key={p.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2"><div><p className="eyebrow">{p.country} · {p.season}</p><h2 className="text-lg font-extrabold">{p.title}</h2></div><StatusChip status={p.status} /></div>
                <p className="mt-1 text-sm text-text-2">{p.region}</p>
                <p className="mt-3 text-xs text-text-3">Sembelihan {fmtRange(p.slaughterStart, p.slaughterEnd)}</p>
                <ul className="mt-3 space-y-1 text-sm">{p.packages.map((k) => <li key={k.type} className="flex justify-between"><span>{packageLabel[k.type]}</span><span className="font-bold tabular-nums">{money(k.priceSen)} <span className="font-normal text-text-3">· {k.sold}/{k.quota}</span></span></li>)}</ul>
                <ProgressBar className="mt-3" value={sold} max={quota || 1} tone="gold" label={`${sold} / ${quota} unit`} />
                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  <ButtonLink size="sm" variant="outline" to={`/penganjur/program/${p.id}`}>Sunting</ButtonLink>
                  {p.status !== 'draf' && <ButtonLink size="sm" variant="ghost" to={`/p/${p.slug}`} icon={<Eye className="size-4" />}>Lihat</ButtonLink>}
                  <span className="flex-1" />
                  {p.status === 'draf' && <Button size="sm" icon={<Send className="size-4" />} loading={status.isPending} onClick={() => status.mutate({ id: p.id, status: 'dibuka' })}>Terbitkan</Button>}
                  {p.status === 'dibuka' && <Button size="sm" variant="ghost" onClick={() => status.mutate({ id: p.id, status: 'ditutup' })}>Tutup tempahan</Button>}
                  {p.status === 'ditutup' && <Button size="sm" variant="ghost" onClick={() => status.mutate({ id: p.id, status: 'dibuka' })}>Buka semula</Button>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}

const EMPTY: ProgrammeInput = { title: '', slug: '', country: '', region: '', description: '', coverLabel: '', implementerId: '', slaughterStart: '', slaughterEnd: '', opensAt: '', closesAt: '', cattleQuota: 0, goatQuota: 0, tagPrefix: '', localCostPerCow: null, localCurrency: null, packages: [{ type: 'bahagian_lembu', priceSen: 0, quota: 0 }, { type: 'seekor_lembu', priceSen: 0, quota: 0 }, { type: 'kambing', priceSen: 0, quota: 0 }], seoTitle: '', seoDescription: '', coverUrl: null, highlights: [], gallery: [], partnerNote: '', publish: false }
const slugify = (s: string) => s.toLowerCase().replace(/qurban\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const dateOnly = (v: string) => v ? v.slice(0, 10) : ''

export function ProgrammeForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const existing = useApi(['programme', id], () => api.programmes.getProgrammeById(id!), { enabled: !!id })
  const imps = useApi(['implementers'], api.penganjur.listImplementers)
  const [f, setF] = useState<ProgrammeInput>(EMPTY)
  const [err, setErr] = useState<Record<string, string>>({})
  useEffect(() => {
    const p = existing.data
    if (!p) return
    setF({ ...p, slaughterStart: dateOnly(p.slaughterStart), slaughterEnd: dateOnly(p.slaughterEnd), opensAt: dateOnly(p.opensAt), closesAt: dateOnly(p.closesAt), packages: (['bahagian_lembu', 'seekor_lembu', 'kambing'] as PackageType[]).map((t) => { const k = p.packages.find((x) => x.type === t); return { type: t, priceSen: k?.priceSen ?? 0, quota: k?.quota ?? 0 } }), publish: p.status !== 'draf' })
  }, [existing.data])
  const goatOffered = f.packages.some((k) => k.type === 'kambing' && k.priceSen > 0)
  const save = useApiMutation((publish: boolean) => api.programmes.saveProgramme(id ?? null, { ...f, publish, goatQuota: goatOffered ? f.goatQuota : 0, packages: f.packages.filter((k) => k.priceSen > 0) }), {
    success: (p) => p.status === 'dibuka' ? `${p.title} diterbitkan dan kini dipaparkan di laman awam` : `${p.title} disimpan sebagai draf`,
    onSuccess: () => nav('/penganjur/program'),
  })
  if (id && existing.isLoading) return <SkeletonPage />
  if (id && existing.error) return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />
  const set = <K extends keyof ProgrammeInput>(k: K, v: ProgrammeInput[K]) => setF((x) => ({ ...x, [k]: v }))
  const setPkg = (i: number, patch: Partial<ProgrammeInput['packages'][number]>) => setF((x) => ({ ...x, packages: x.packages.map((k, j) => j === i ? { ...k, ...patch } : k) }))
  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = 'Wajib diisi'
    if (!/^[a-z0-9-]+$/.test(f.slug)) e.slug = 'Huruf kecil, nombor dan sengkang sahaja'
    if (!f.country.trim()) e.country = 'Wajib diisi'
    if (!f.implementerId) e.implementerId = 'Pilih pelaksana'
    if (!f.slaughterStart || !f.slaughterEnd) e.slaughter = 'Tarikh sembelihan wajib'
    if (!f.closesAt) e.closesAt = 'Wajib diisi'
    if (!/^[A-Z]{1,3}-?$/.test(f.tagPrefix.replace(/-$/, '') + '-') && f.tagPrefix) e.tagPrefix = '1–3 huruf besar, cth. SM'
    if (!f.packages.some((k) => k.priceSen > 0)) e.packages = 'Sekurang-kurangnya satu pakej dengan harga'
    setErr(e); return !Object.keys(e).length
  }
  const status = existing.data?.status
  return (
    <>
      <Seo title={id ? `Sunting ${f.title}` : 'Program baharu'} noindex />
      <BackLink to="/penganjur/program">Semua program</BackLink>
      <PageHeader title={id ? `Sunting ${existing.data?.title ?? ''}` : 'Program baharu'} subtitle={status ? <StatusChip status={status} /> : 'Mula sebagai draf. Terbitkan apabila sedia.'} />
      {Object.keys(err).length > 0 && <Alert tone="bad" className="mb-4" title="Sila semak borang">{Object.values(err).join(' · ')}</Alert>}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card><CardHeader title="Butiran" />
            <div className="grid gap-4 p-5 md:grid-cols-2">
              <TextField label="Tajuk" value={f.title} error={err.title} onChange={(e) => { set('title', e.target.value); if (!id) set('slug', slugify(e.target.value)) }} placeholder="Qurban Chad 2027" />
              <TextField label="Slug URL" value={f.slug} error={err.slug} onChange={(e) => set('slug', e.target.value)} hint={`/p/${f.slug || 'slug'}`} className="font-mono" />
              <TextField label="Negara" value={f.country} error={err.country} onChange={(e) => set('country', e.target.value)} />
              <TextField label="Wilayah / kawasan" value={f.region} onChange={(e) => set('region', e.target.value)} />
              <TextArea className="md:col-span-2" label="Penerangan" value={f.description} onChange={(e) => set('description', e.target.value)} rows={4} />
              <SelectField label="Pelaksana" value={f.implementerId} error={err.implementerId} onChange={(e) => set('implementerId', e.target.value)}>
                <option value="">Pilih pelaksana</option>{imps.data?.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.country})</option>)}
              </SelectField>
              <TextField label="Label gambar muka depan" value={f.coverLabel} onChange={(e) => set('coverLabel', e.target.value)} hint="Dipaparkan sehingga foto muka depan dimuat naik" />
              <TextField className="md:col-span-2" label="Nota rakan" value={f.partnerNote} onChange={(e) => set('partnerNote', e.target.value)} hint="cth. Dengan kerjasama National Council for Islamic Affairs of Chad" />
            </div>
          </Card>
          <Card><CardHeader title="Foto & sebab memilih negara ini" subtitle="Gunakan foto sebenar pelaksanaan sahaja. Slot tanpa foto dipaparkan sebagai pemegang tempat berlabel." />
            <div className="space-y-6 p-5">
              <ImageField label="Foto muka depan" value={f.coverUrl} onChange={(v) => set('coverUrl', v)} purpose="programme" aspect="aspect-[16/8]" hint="Kad program dan bahagian atas halaman program" />
              <div><p className="field-label">Mengapa {f.country || 'negara ini'}</p><CardListEditor items={f.highlights} onChange={(v) => set('highlights', v)} addLabel="Tambah sebab" max={8} /></div>
              <div><p className="field-label">Galeri program</p><GalleryEditor items={f.gallery} onChange={(v) => set('gallery', v)} purpose="programme" /></div>
            </div>
          </Card>
          <Card><CardHeader title="Tarikh" />
            <div className="grid gap-4 p-5 md:grid-cols-2">
              <TextField label="Tempahan dibuka" type="date" value={f.opensAt} onChange={(e) => set('opensAt', e.target.value)} />
              <TextField label="Tempahan ditutup" type="date" value={f.closesAt} error={err.closesAt} onChange={(e) => set('closesAt', e.target.value)} />
              <TextField label="Sembelihan bermula" type="date" value={f.slaughterStart} error={err.slaughter} onChange={(e) => set('slaughterStart', e.target.value)} />
              <TextField label="Sembelihan tamat" type="date" value={f.slaughterEnd} onChange={(e) => set('slaughterEnd', e.target.value)} />
            </div>
          </Card>
          <Card><CardHeader title="Pakej & kuota" subtitle="Kosongkan harga untuk tidak menawarkan pakej: pakej itu tidak dipaparkan kepada pelanggan. Kuota dalam unit: bahagian, lembu atau kambing." />
            <div className="divide-y divide-line">{f.packages.map((k, i) => (
              <div key={k.type} className="grid gap-3 p-5 sm:grid-cols-[1fr_160px_120px] sm:items-end">
                <div className="sm:pb-2.5"><p className="font-bold">{packageLabel[k.type]}</p>{k.type === 'kambing' && <p className="text-xs text-text-3">Kosongkan harga jika kambing tidak ditawarkan musim ini.</p>}</div>
                <TextField label="Harga (RM)" type="number" min={0} value={k.priceSen ? k.priceSen / 100 : ''} onChange={(e) => setPkg(i, { priceSen: Math.round(Number(e.target.value) * 100) })} />
                <TextField label="Kuota" type="number" min={0} value={k.quota || ''} onChange={(e) => setPkg(i, { quota: Number(e.target.value) })} />
              </div>
            ))}</div>
            {err.packages && <p className="field-error px-5 pb-4">{err.packages}</p>}
          </Card>
          <Card><CardHeader title="Operasi & SEO" />
            <div className="grid gap-4 p-5 md:grid-cols-2">
              <TextField label="Kuota lembu" type="number" value={f.cattleQuota || ''} onChange={(e) => set('cattleQuota', Number(e.target.value))} />
              {goatOffered && <TextField label="Kuota kambing" type="number" value={f.goatQuota || ''} onChange={(e) => set('goatQuota', Number(e.target.value))} />}
              <TextField label="Awalan tag haiwan" value={f.tagPrefix} error={err.tagPrefix} onChange={(e) => set('tagPrefix', e.target.value.toUpperCase())} hint="cth. SM menjadi SM-001" className="font-mono" maxLength={3} />
              <TextField label="Kos tempatan seekor lembu (dalaman)" type="number" value={f.localCostPerCow ?? ''} onChange={(e) => set('localCostPerCow', e.target.value ? Number(e.target.value) : null)} hint={f.localCurrency ?? 'Mata wang tempatan'} />
              <TextField label="Tajuk SEO" value={f.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} />
              <TextField label="Penerangan SEO" value={f.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} />
            </div>
          </Card>
        </div>
        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <Card className="p-5">
            <p className="eyebrow">Pratonton kad</p>
            {f.coverUrl ? <img src={f.coverUrl} alt="" className="mt-3 aspect-[16/10] w-full rounded-xl object-cover" /> : <Placeholder label={f.coverLabel || 'Foto program'} className="mt-3 aspect-[16/10] w-full" />}
            <p className="mt-3 font-extrabold">{f.title || 'Tajuk program'}</p>
            <p className="text-sm text-text-2">{f.region || f.country || 'Kawasan'}</p>
            <p className="mt-2 text-lg font-extrabold text-forest">{(() => { const p = f.packages.filter((k) => k.priceSen > 0).map((k) => k.type === 'seekor_lembu' ? k.priceSen / 7 : k.priceSen); return p.length ? `Dari ${money(Math.min(...f.packages.filter((k) => k.priceSen > 0).map((k) => k.priceSen)))}` : 'Harga belum ditetapkan' })()}</p>
          </Card>
          <Card className="space-y-3 p-5">
            <Checkbox checked={!!f.publish} onChange={(v) => set('publish', v)} label="Terbitkan sekarang" description="Program akan dipaparkan di laman awam dan boleh ditempah." />
            <Button className="w-full" loading={save.isPending} icon={f.publish ? <Send className="size-4" /> : undefined} onClick={() => validate() && save.mutate(!!f.publish)}>{f.publish ? 'Simpan & terbitkan' : 'Simpan draf'}</Button>
            {id && status !== 'draf' && <Link to={`/p/${f.slug}`} className="block text-center text-sm font-bold text-forest hover:underline">Lihat halaman awam</Link>}
          </Card>
        </div>
      </div>
    </>
  )
}
