import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Camera, ChevronDown, ChevronLeft, ChevronRight, Film, ScanLine, Search, Video } from 'lucide-react'
import { api, type AnimalStatus, type FieldAnimal } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Button, ErrorState, Modal, Skeleton, cx, toast } from '@/components/ui'
import { fmtDate } from '@/lib/format'
import { useQueue } from './QueueProvider'
import { useT } from './i18n'

export function useStatusLabel() {
  const { t } = useT()
  return (s: AnimalStatus) => ({ mengisi: t('filling'), penuh: t('ready'), disembelih: t('slaughtered'), diagihkan: t('distributed') })[s]
}
const TONE: Record<AnimalStatus, string> = { mengisi: 'bg-soft text-forest', penuh: 'bg-warn-bg text-warn', disembelih: 'bg-ok-bg text-ok', diagihkan: 'bg-ok-bg text-ok' }

export function FieldChip({ s }: { s: AnimalStatus }) {
  const label = useStatusLabel()
  return <span className={cx('rounded-full px-2.5 py-1 text-xs font-bold', TONE[s])}>{label(s)}</span>
}

function ScanModal({ animals, onClose }: { animals: FieldAnimal[]; onClose: () => void }) {
  const { t } = useT()
  const nav = useNavigate()
  useEffect(() => {
    const pick = animals.find((a) => a.status === 'penuh') ?? animals[0]
    const id = setTimeout(() => { if (pick) nav(`/pelaksana/haiwan/${pick.tag}`); onClose() }, 1600)
    return () => clearTimeout(id)
  }, [animals, nav, onClose])
  return (
    <Modal open onClose={onClose} title={t('scan')} size="sm">
      <div className="relative mx-auto grid aspect-square w-full max-w-64 place-items-center overflow-hidden rounded-2xl bg-ink">
        <ScanLine className="size-16 text-gold" aria-hidden />
        <span className="absolute inset-x-6 top-1/2 h-0.5 animate-pulse bg-gold" />
      </div>
      <p className="mt-4 text-center text-sm text-text-2">{t('scanning')}</p>
    </Modal>
  )
}

export function AnimalsPage() {
  const { t } = useT()
  const label = useStatusLabel()
  const q = useApi(['field-animals'], api.animals.listFieldAnimals)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<AnimalStatus | 'all'>('all')
  const [scan, setScan] = useState(false)
  const list = useMemo(() => (q.data ?? []).filter((a) => (filter === 'all' || a.status === filter) && a.tag.toLowerCase().includes(search.trim().toLowerCase())), [q.data, filter, search])
  const all = q.data ?? []
  const count = (s: AnimalStatus) => all.filter((a) => a.status === s).length
  return (
    <div className="space-y-4 pb-20">
      <section className="rounded-card bg-white p-4 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-text-3">{t('today')}</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-warn-bg p-2"><p className="text-2xl font-extrabold text-warn">{count('penuh') + count('mengisi')}</p><p className="text-xs text-warn">{t('toSlaughter')}</p></div>
          <div className="rounded-xl bg-ok-bg p-2"><p className="text-2xl font-extrabold text-ok">{count('disembelih')}</p><p className="text-xs text-ok">{t('slaughteredToday')}</p></div>
          <div className="rounded-xl bg-soft p-2"><p className="text-2xl font-extrabold text-forest">{all.filter((a) => a.mediaCount === 0 && a.status !== 'mengisi').length}</p><p className="text-xs text-forest">{t('mediaMissing')}</p></div>
        </div>
      </section>
      <div className="flex gap-2">
        <label className="relative flex-1"><span className="sr-only">{t('search')}</span><Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-text-3" /><input className="field min-h-12 pl-10 text-base" placeholder={t('search')} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <Button size="lg" variant="primary" onClick={() => setScan(true)} icon={<ScanLine className="size-5" />} disabled={!all.length}>{t('scan')}</Button>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(['all', 'mengisi', 'penuh', 'disembelih', 'diagihkan'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={cx('min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold', filter === s ? 'border-forest bg-forest text-white' : 'border-line bg-white text-text-2')}>
            {s === 'all' ? t('all') : label(s)} <span className="opacity-70">{s === 'all' ? all.length : count(s)}</span>
          </button>
        ))}
      </div>
      {q.isLoading ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !list.length ? (
        <p className="rounded-card bg-white p-6 text-center text-text-3">{all.length ? t('noMatch') : t('noAnimals')}</p>
      ) : (
        <ul className="space-y-2">{list.map((a) => (
          <li key={a.tag}><Link to={`/pelaksana/haiwan/${a.tag}`} className="flex min-h-20 items-center gap-3 rounded-card bg-white p-3.5 shadow-sm active:bg-bg">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-forest font-mono text-sm font-extrabold text-white">{a.tag.split('-')[1]}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2"><span className="font-mono text-lg font-extrabold">{a.tag}</span><FieldChip s={a.status} /></span>
              <span className="block truncate text-sm text-text-2">{a.type === 'lembu' ? `${a.sharesFilled}/7 ${t('shares')}` : t('goatOneName')} · {fmtDate(a.slaughterDay)}{a.mediaCount ? <> · <Film className="inline size-3.5" /> {a.mediaCount}</> : null}</span>
            </span>
            <ChevronRight className="size-5 text-text-3" />
          </Link></li>
        ))}</ul>
      )}
      {scan && <ScanModal animals={all} onClose={() => setScan(false)} />}
    </div>
  )
}

const NEXT: Partial<Record<AnimalStatus, AnimalStatus>> = { mengisi: 'disembelih', penuh: 'disembelih', disembelih: 'diagihkan' }

export function AnimalDetailPage() {
  const { tag = '' } = useParams()
  const { t } = useT()
  const label = useStatusLabel()
  const q = useApi(['field-animal', tag], () => api.animals.getFieldAnimal(tag))
  const { items, enqueue, online } = useQueue()
  const [showNames, setShowNames] = useState(true)
  const [confirm, setConfirm] = useState<AnimalStatus | null>(null)
  const upd = useApiMutation((s: AnimalStatus) => api.animals.updateFieldAnimalStatus(tag, s), { success: (r) => `${r.tag}: ${label(r.status)}`, onSuccess: () => setConfirm(null) })
  if (q.isLoading) return <div className="space-y-3"><Skeleton className="h-32" /><Skeleton className="h-48" /></div>
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const a = q.data
  const next = NEXT[a.status]
  const queued = items.filter((i) => i.animalTag === a.tag && i.state !== 'dimuat_naik')
  const add = async (type: 'video' | 'photo') => {
    const n = a.media.filter((m) => m.type === type).length + items.filter((i) => i.animalTag === a.tag && i.mediaType === type).length + 1
    await enqueue({ kind: 'media', label: type === 'video' ? `Video sembelihan ${a.tag}` : `Foto ${a.tag} #${n}`, animalTag: a.tag, mediaType: type, sizeBytes: type === 'video' ? 148_000_000 : 3_200_000 })
    toast.ok(online ? t('queuedOnline') : t('queuedOffline'))
  }
  return (
    <div className="space-y-4 pb-20">
      <Link to="/pelaksana" className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-forest"><ChevronLeft className="size-4" />{t('back')}</Link>
      <section className="rounded-card bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2"><div><p className="font-mono text-3xl font-extrabold">{a.tag}</p><p className="text-sm text-text-2">{a.programmeTitle} · {t('slaughterDay')} {fmtDate(a.slaughterDay)}</p></div><FieldChip s={a.status} /></div>
        {a.type === 'lembu' && <div className="mt-3 flex gap-1">{Array.from({ length: 7 }, (_, i) => <span key={i} className={cx('h-2.5 flex-1 rounded-full', i < a.sharesFilled ? 'bg-gold' : 'bg-soft')} />)}</div>}
      </section>
      <section className="rounded-card bg-white shadow-sm">
        <button type="button" className="flex min-h-14 w-full items-center justify-between px-4 font-bold" aria-expanded={showNames} onClick={() => setShowNames(!showNames)}>{t('viewNames')} ({a.names.length})<ChevronDown className={cx('size-5 transition', showNames && 'rotate-180')} /></button>
        {showNames && <div className="border-t border-line px-4 py-3">
          <ol className="space-y-2">{a.names.map((n, i) => <li key={i} className="flex gap-3 text-lg"><span className="w-6 text-right font-bold text-text-3">{i + 1}.</span><span className="font-semibold">{n}</span></li>)}</ol>
          <p className="mt-3 text-xs text-text-3">{t('namesHidden')}</p>
        </div>}
      </section>
      {next && <Button size="lg" className="w-full" variant={next === 'disembelih' ? 'primary' : 'accent'} onClick={() => setConfirm(next)}>{next === 'disembelih' ? t('markSlaughtered') : t('markDistributed')}</Button>}
      <section className="rounded-card bg-white p-4 shadow-sm">
        <p className="font-bold">{t('recordedMedia')}</p>
        <p className="mt-1 text-sm text-text-2">{t('readNames')}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => add('video')} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl bg-forest font-bold text-white active:opacity-90"><Video className="size-7" />{t('recordVideo')}</button>
          <button type="button" onClick={() => add('photo')} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 border-forest font-bold text-forest active:bg-soft"><Camera className="size-7" />{t('takePhoto')}</button>
        </div>
        <ul className="mt-3 divide-y divide-line text-sm">
          {queued.map((i) => <li key={i.id} className="flex items-center justify-between gap-2 py-2"><span className="truncate">{i.label}</span><span className="shrink-0 text-xs font-bold text-warn">{i.state === 'memuat_naik' ? `${t('uploading')} ${i.progress}%` : i.state === 'gagal' ? t('failed') : t('waiting')}</span></li>)}
          {a.media.map((m) => <li key={m.id} className="flex items-center justify-between gap-2 py-2"><span className="flex min-w-0 items-center gap-2 truncate">{m.type === 'video' ? <Film className="size-4 shrink-0" /> : <Camera className="size-4 shrink-0" />}{m.label}</span><span className="shrink-0 text-xs font-bold text-ok">{m.state === 'dimuat_naik' ? t('uploaded') : t('uploading')}</span></li>)}
          {!queued.length && !a.media.length && <li className="py-2 text-text-3">{t('none')}</li>}
        </ul>
      </section>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} size="sm" title={confirm === 'disembelih' ? t('markSlaughtered') : t('markDistributed')} footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>{t('cancel')}</Button><Button loading={upd.isPending} onClick={() => confirm && upd.mutate(confirm)}>{t('confirm')}</Button></>}>
        <p className="font-mono text-2xl font-extrabold">{a.tag}</p>
        <p className="mt-2 text-sm text-text-2">{t('confirmStatus')}</p>
      </Modal>
    </div>
  )
}
