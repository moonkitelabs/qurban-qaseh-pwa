import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Plus, Printer, ScrollText } from 'lucide-react'
import { api, type AnimalRow, type AnimalStatus, type AnimalType } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { statusLabel } from '@/components/StatusChip'
import { BackLink, Logo } from '@/components/domain'
import { Alert, Button, ErrorState, Modal, PageHeader, RadioCard, SelectField, SkeletonPage, TextField } from '@/components/ui'
import { fmtDate, fmtDateLong } from '@/lib/format'

const ORDER: AnimalStatus[] = ['mengisi', 'penuh', 'disembelih', 'diagihkan']

function StatusSelect({ a }: { a: AnimalRow }) {
  const m = useApiMutation((s: AnimalStatus) => api.animals.updateAnimalStatus(a.tag, s), { success: (r) => `${r.tag}: ${statusLabel(r.status)}` })
  const idx = ORDER.indexOf(a.status)
  return (
    <select aria-label={`Status ${a.tag}`} className="field w-auto py-1.5 text-sm" value={a.status} disabled={m.isPending} onClick={(e) => e.stopPropagation()} onChange={(e) => m.mutate(e.target.value as AnimalStatus)}>
      {ORDER.map((s, i) => <option key={s} value={s} disabled={i < idx}>{statusLabel(s)}</option>)}
    </select>
  )
}

function NewAnimalModal({ onClose }: { onClose: () => void }) {
  const progs = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  const [programmeId, setP] = useState('')
  const [want, setType] = useState<AnimalType>('lembu')
  const [cost, setCost] = useState('')
  // Kambing only for a programme that offers a Kambing package.
  const goat = !!progs.data?.find((p) => p.id === programmeId)?.packages.some((k) => k.type === 'kambing')
  const type: AnimalType = goat ? want : 'lembu'
  const m = useApiMutation(() => api.animals.createAnimal({ programmeId, type, localCost: cost ? Number(cost) : null }), { success: (a) => `Haiwan ${a.tag} ditambah`, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title="Tambah haiwan" footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button disabled={!programmeId} loading={m.isPending} onClick={() => m.mutate(undefined)}>Tambah</Button></>}>
      <div className="space-y-4">
        <SelectField label="Program" value={programmeId} onChange={(e) => setP(e.target.value)}><option value="">Pilih program</option>{progs.data?.filter((p) => p.status !== 'selesai').map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</SelectField>
        {goat && <div className="grid grid-cols-2 gap-2"><RadioCard name="t" checked={type === 'lembu'} onSelect={() => setType('lembu')} title="Lembu" description="7 bahagian" /><RadioCard name="t" checked={type === 'kambing'} onSelect={() => setType('kambing')} title="Kambing" description="1 nama" /></div>}
        <TextField label="Kos tempatan (pilihan)" type="number" value={cost} onChange={(e) => setCost(e.target.value)} hint="Untuk rekod dalaman sahaja" />
        <Alert>Tag dijana secara automatik mengikut awalan program. Haiwan biasanya dicipta automatik apabila tempahan dibayar.</Alert>
      </div>
    </Modal>
  )
}

export function AnimalsPage() {
  const [sp] = useSearchParams()
  const t = useTableState({ perPage: 20, filters: { programmeId: '', status: sp.get('status') ?? '' } })
  const q = useApi(['animals', t.params], () => api.animals.listAnimals(t.params as never))
  const progs = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  const [add, setAdd] = useState(false)
  const nav = useNavigate()
  const cols: Column<AnimalRow>[] = [
    { key: 'tag', header: 'Tag', sortKey: 'tag', render: (a) => <span className="whitespace-nowrap font-mono font-bold">{a.tag}</span> },
    { key: 'type', header: 'Jenis', render: (a) => a.type === 'lembu' ? 'Lembu' : 'Kambing' },
    { key: 'prog', header: 'Program', render: (a) => <span>{a.programmeTitle}<span className="block text-xs text-text-3">{a.implementerName}</span></span> },
    { key: 'fill', header: 'Isian', render: (a) => a.type === 'lembu' ? <span className="inline-flex items-center gap-2"><span className="flex gap-0.5">{Array.from({ length: 7 }, (_, i) => <span key={i} className={`h-3 w-2 rounded-sm ${i < a.sharesFilled ? 'bg-gold' : 'bg-soft'}`} />)}</span><span className="text-xs text-text-2">{a.sharesFilled}/7</span></span> : <span className="text-xs text-text-2">{a.names.length ? '1 nama' : '-'}</span> },
    { key: 'day', header: 'Hari sembelihan', hideOnMobile: true, render: (a) => <span className="text-text-2">{fmtDate(a.slaughterDay)}</span> },
    { key: 'media', header: 'Media', align: 'right', hideOnMobile: true, render: (a) => a.mediaCount || '-' },
    { key: 'status', header: 'Status', render: (a) => <StatusSelect a={a} /> },
    { key: 'lafaz', header: '', align: 'right', render: (a) => <Link onClick={(e) => e.stopPropagation()} to={`/penganjur/haiwan/${a.tag}/lafaz`} className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"><ScrollText className="size-4" />Lafaz</Link> },
  ]
  return (
    <>
      <Seo title="Haiwan · Penganjur" noindex />
      <PageHeader title="Haiwan" subtitle="Status bergerak ke hadapan sahaja: Mengisi → Penuh → Disembelih → Diagihkan. Klik haiwan untuk melihat dan menyusun semula nama. Setiap perubahan dimaklumkan kepada pelanggan melalui e-mel." actions={<Button variant="outline" icon={<Plus className="size-4" />} onClick={() => setAdd(true)}>Tambah haiwan</Button>} />
      <DataTable rowKey={(a) => a.tag} columns={cols} onRowClick={(a) => nav(`/penganjur/haiwan/${a.tag}`)} rows={q.data?.data} total={q.data?.meta.total} page={t.page} perPage={20} onPage={t.setPage} sort={t.sort} onSort={t.setSort} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()}
        toolbar={<>
          <SearchInput className="min-w-44 flex-1" value={t.searchInput} onChange={t.setSearchInput} placeholder="Cari tag, cth. C-017" />
          <FilterSelect label="Program" value={t.filters.programmeId} onChange={(v) => t.setFilter('programmeId', v)} options={[{ value: '', label: 'Program musim ini' }, ...(progs.data ?? []).map((p) => ({ value: p.id, label: p.title }))]} />
          <FilterSelect label="Status" value={t.filters.status} onChange={(v) => t.setFilter('status', v)} options={[{ value: '', label: 'Semua status' }, ...ORDER.map((s) => ({ value: s, label: statusLabel(s) }))]} />
        </>} />
      {add && <NewAnimalModal onClose={() => setAdd(false)} />}
    </>
  )
}

export function LafazPage() {
  const { tag = '' } = useParams()
  const q = useApi(['lafaz', tag], () => api.animals.getLafaz(tag))
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const { animal: a, names } = q.data
  return (
    <>
      <Seo title={`Lafaz ${a.tag}`} noindex />
      <div className="no-print mb-4 flex items-center justify-between"><BackLink to="/penganjur/haiwan">Haiwan</BackLink><Button icon={<Printer className="size-4" />} onClick={() => window.print()}>Cetak</Button></div>
      <article className="mx-auto max-w-2xl rounded-card border border-line bg-white p-8 print:border-0">
        <div className="flex items-start justify-between"><Logo /><span className="text-right"><span className="eyebrow block">Senarai nama untuk lafaz</span><span className="font-mono text-3xl font-extrabold">{a.tag}</span></span></div>
        <p className="mt-4 text-sm text-text-2">{a.programmeTitle} · {a.type === 'lembu' ? 'Lembu' : 'Kambing'} · sembelihan {fmtDateLong(a.slaughterDay)} · pelaksana {a.implementerName}</p>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {names.length ? names.map((n) => <li key={n.n} className="flex items-baseline gap-4 py-3"><span className="w-6 text-right font-bold text-text-3">{n.n}.</span><span className="flex-1 text-lg font-semibold">{n.name}</span><span className="font-mono text-xs text-text-3 print:hidden">{n.bookingRef}</span></li>) : <li className="py-4 text-text-3">Belum ada nama.</li>}
          {a.type === 'lembu' && Array.from({ length: Math.max(0, 7 - names.length) }, (_, i) => <li key={`e${i}`} className="flex gap-4 py-3 text-text-3"><span className="w-6 text-right">{names.length + i + 1}.</span><span>(belum diisi)</span></li>)}
        </ol>
        <p className="mt-6 text-xs text-text-3">Nama peserta sahaja. Tiada maklumat hubungan pelanggan dipaparkan.</p>
      </article>
    </>
  )
}
