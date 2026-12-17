import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Camera, Check, Info, X } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Alert, Button, Placeholder, TextField, cx, toast } from '@/components/ui'
import { useQueue } from './QueueProvider'
import { useT } from './i18n'

const PHOTO_LABELS = ['Distribution at village hall', 'Queue of recipients, from a distance', 'Meat packs ready', 'Volunteers packing meat', 'Village imam with partner']
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export default function ReportPage() {
  const { t } = useT()
  const nav = useNavigate()
  const { enqueue, online } = useQueue()
  const q = useApi(['field-animals'], api.animals.listFieldAnimals)
  const programmes = useMemo(() => [...new Map((q.data ?? []).map((a) => [a.programmeId, a.programmeTitle])).entries()], [q.data])
  const [programmeId, setProgrammeId] = useState('')
  const pid = programmeId || programmes[0]?.[0] || ''
  const eligible = (q.data ?? []).filter((a) => a.programmeId === pid && a.status === 'disembelih')
  const [location, setLocation] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [families, setFamilies] = useState('')
  const [packs, setPacks] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [photos, setPhotos] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const toggle = (tag: string) => setTags((x) => x.includes(tag) ? x.filter((y) => y !== tag) : [...x, tag])
  const submit = async () => {
    if (!location.trim() || !families || !packs || !tags.length) return setErr(t('required'))
    if (photos.length < 3) return setErr(t('photosHint'))
    setErr(null)
    await enqueue({ kind: 'report', label: `${t('report')}: ${location}`, report: { clientUuid: uuid(), programmeId: pid, location, date, estFamilies: Number(families), meatPacks: Number(packs), animalTags: tags, photos, queuedOffline: !online } })
    toast.ok(t('reportSaved'))
    nav('/pelaksana/muat-naik')
  }
  return (
    <div className="space-y-4 pb-24">
      <h1 className="text-xl font-extrabold">{t('report')}</h1>
      {programmes.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">{programmes.map(([id, title]) => <button key={id} type="button" aria-pressed={pid === id} onClick={() => { setProgrammeId(id); setTags([]) }} className={cx('min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold', pid === id ? 'border-forest bg-forest text-white' : 'border-line bg-white')}>{title}</button>)}</div>
      )}
      <section className="space-y-4 rounded-card bg-white p-4 shadow-sm">
        <TextField label={t('location')} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Kampung Svay Khleang, Kampong Cham" className="min-h-12 text-base" />
        <TextField label={t('date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-12 text-base" />
        <div className="grid grid-cols-2 gap-3">
          <TextField label={t('families')} inputMode="numeric" value={families} onChange={(e) => setFamilies(e.target.value.replace(/\D/g, ''))} className="min-h-12 text-base" />
          <TextField label={t('packs')} inputMode="numeric" value={packs} onChange={(e) => setPacks(e.target.value.replace(/\D/g, ''))} className="min-h-12 text-base" />
        </div>
      </section>
      <section className="rounded-card bg-white p-4 shadow-sm">
        <p className="font-bold">{t('involved')}</p>
        <p className="text-xs text-text-3">{t('selectAnimals')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {eligible.length ? eligible.map((a) => <button key={a.tag} type="button" aria-pressed={tags.includes(a.tag)} onClick={() => toggle(a.tag)} className={cx('inline-flex min-h-11 items-center gap-1.5 rounded-xl border-2 px-3 font-mono font-bold', tags.includes(a.tag) ? 'border-forest bg-forest text-white' : 'border-line')}>{tags.includes(a.tag) && <Check className="size-4" />}{a.tag}</button>) : <p className="text-sm text-text-3">{t('none')} ({t('slaughtered')})</p>}
        </div>
      </section>
      <section className="rounded-card bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between"><p className="font-bold">{t('photos')} <span className="font-normal text-text-3">{photos.length}/5</span></p></div>
        <p className="mt-1 flex gap-2 rounded-xl bg-soft p-3 text-xs text-forest"><Info className="size-4 shrink-0" />{t('photoGuide')}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {photos.map((p, i) => <div key={i} className="relative"><Placeholder label={p} className="aspect-square text-[10px]" /><button type="button" aria-label="Remove" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-ink/70 text-white"><X className="size-4" /></button></div>)}
          {photos.length < 5 && <button type="button" onClick={() => setPhotos([...photos, PHOTO_LABELS[photos.length]])} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-sand text-sm font-bold text-forest"><Camera className="size-6" />{t('addPhoto')}</button>}
        </div>
        <p className="mt-2 text-xs text-text-3">{t('photosHint')}</p>
      </section>
      {err && <Alert tone="bad">{err}</Alert>}
      <Button size="lg" className="w-full" onClick={submit}>{t('submit')}</Button>
    </div>
  )
}
