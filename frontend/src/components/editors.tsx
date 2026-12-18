/** Building blocks for the admin / penganjur content editors: uploads, icon picker and repeatable lists. */
import { createContext, useContext, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, FileText, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react'
import { api, type ContentCard, type ContentIconName, type GalleryItem, type UploadPurpose, type UploadResult } from '@/api'
import { CONTENT_ICONS, ContentIcon } from './ContentIcon'
import { Button, Field, TextArea, TextField, cx } from './ui'

/** Which upload endpoint the fields below use: signed-in staff and ejen by default; the ejen application form swaps in the applicant endpoint. */
export const UploaderContext = createContext<(file: File, purpose: UploadPurpose) => Promise<UploadResult>>((f, p) => api.uploads.uploadFile(f, p))

function useUpload(purpose: UploadPurpose, onDone: (url: string, name: string) => void) {
  const upload = useContext(UploaderContext)
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const pick = () => { setErr(null); ref.current?.click() }
  const onFile = async (f: File | undefined) => {
    if (!f) return
    setBusy(true); setErr(null)
    try { const r = await upload(f, purpose); onDone(r.url, r.name) } catch (e) { setErr(e instanceof Error ? e.message : 'Muat naik gagal') } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return { ref, busy, err, pick, onFile }
}

/** Image upload with preview. `value` null shows an empty drop area. */
export function ImageField({ label, value, onChange, purpose, hint, aspect = 'aspect-video', dark, accept = 'image/jpeg,image/png,image/webp' }: {
  label: ReactNode; value: string | null; onChange: (url: string | null) => void; purpose: UploadPurpose; hint?: ReactNode; aspect?: string; dark?: boolean; accept?: string
}) {
  const id = useId()
  const u = useUpload(purpose, (url) => onChange(url))
  return (
    <Field label={label} hint={hint} error={u.err} htmlFor={id}>
      <div className={cx('relative overflow-hidden rounded-xl border border-dashed', dark ? 'border-white/30 bg-forest-dark' : 'border-sand bg-soft', aspect)}>
        {value ? <img src={value} alt="" className="size-full object-contain" /> : (
          <button type="button" onClick={u.pick} className="grid size-full place-items-center text-sm font-semibold text-text-2 hover:text-forest">
            <span className="flex flex-col items-center gap-1.5"><ImagePlus className="size-6" aria-hidden />Muat naik imej</span>
          </button>
        )}
        {u.busy && <div className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-bold text-forest">Memuat naik…</div>}
      </div>
      <input id={id} ref={u.ref} type="file" accept={accept} className="sr-only" onChange={(e) => u.onFile(e.target.files?.[0])} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" icon={<Upload className="size-4" />} loading={u.busy} onClick={u.pick}>{value ? 'Tukar' : 'Muat naik'}</Button>
        {value && <Button size="sm" variant="ghost" icon={<X className="size-4" />} onClick={() => onChange(null)}>Buang</Button>}
      </div>
    </Field>
  )
}

/** Document upload (PDF or image) without a preview. */
export function FileField({ label, value, onChange, hint }: { label: ReactNode; value: string | null; onChange: (url: string | null) => void; hint?: ReactNode }) {
  const id = useId()
  const [name, setName] = useState<string | null>(null)
  const u = useUpload('document', (url, n) => { setName(n); onChange(url) })
  return (
    <Field label={label} hint={hint} error={u.err} htmlFor={id}>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3">
        <FileText className="size-5 text-forest" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm">{value ? (name ?? 'Fail dimuat naik') : <span className="text-text-3">Tiada fail</span>}</span>
        {value && <a href={value} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-forest hover:underline">Buka</a>}
        <Button size="sm" variant="outline" loading={u.busy} onClick={u.pick}>{value ? 'Tukar' : 'Muat naik'}</Button>
        {value && <Button size="sm" variant="ghost" onClick={() => { setName(null); onChange(null) }} aria-label="Buang fail"><X className="size-4" /></Button>}
      </div>
      <input id={id} ref={u.ref} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => u.onFile(e.target.files?.[0])} />
    </Field>
  )
}

export function IconPicker({ value, onChange, label = 'Ikon' }: { value: ContentIconName; onChange: (v: ContentIconName) => void; label?: string }) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex items-center gap-2">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-forest text-gold"><ContentIcon name={value} /></span>
        <select id={id} className="field pr-8" value={value} onChange={(e) => onChange(e.target.value as ContentIconName)}>
          {Object.entries(CONTENT_ICONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>
    </Field>
  )
}

/** Repeatable list: each item in a card with move up/down and remove. */
export function ListEditor<T>({ items, onChange, newItem, render, title, addLabel = 'Tambah', max, empty = 'Tiada item.' }: {
  items: T[]; onChange: (items: T[]) => void; newItem: () => T; render: (item: T, set: (patch: Partial<T>) => void, i: number) => ReactNode
  title: (item: T, i: number) => ReactNode; addLabel?: string; max?: number; empty?: string
}) {
  const move = (i: number, d: number) => { const a = [...items]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); onChange(a) }
  return (
    <div className="space-y-3">
      {!items.length && <p className="rounded-xl border border-dashed border-sand p-4 text-center text-sm text-text-3">{empty}</p>}
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-line bg-white">
          <div className="flex items-center gap-2 border-b border-line px-4 py-2">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-plum text-xs font-bold text-white">{i + 1}</span>
            <p className="min-w-0 flex-1 truncate text-sm font-bold">{title(it, i)}</p>
            <button type="button" className="grid size-9 place-items-center rounded-full text-text-2 hover:bg-soft disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Naik"><ArrowUp className="size-4" /></button>
            <button type="button" className="grid size-9 place-items-center rounded-full text-text-2 hover:bg-soft disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Turun"><ArrowDown className="size-4" /></button>
            <button type="button" className="grid size-9 place-items-center rounded-full text-bad hover:bg-bad-bg" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Buang"><Trash2 className="size-4" /></button>
          </div>
          <div className="p-4">{render(it, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))), i)}</div>
        </div>
      ))}
      {(max == null || items.length < max) && <Button variant="outline" size="sm" icon={<Plus className="size-4" />} onClick={() => onChange([...items, newItem()])}>{addLabel}</Button>}
    </div>
  )
}

/** List of plain strings, one text box each. */
export function StringListEditor({ items, onChange, addLabel = 'Tambah', multiline, label }: { items: string[]; onChange: (v: string[]) => void; addLabel?: string; multiline?: boolean; label: (i: number) => string }) {
  return (
    <ListEditor items={items} onChange={onChange} newItem={() => ''} addLabel={addLabel} title={(s, i) => s || label(i)}
      render={(s, _set, i) => {
        const upd = (v: string) => onChange(items.map((x, j) => (j === i ? v : x)))
        return multiline ? <TextArea label={label(i)} value={s} rows={2} onChange={(e) => upd(e.target.value)} /> : <TextField label={label(i)} value={s} onChange={(e) => upd(e.target.value)} />
      }} />
  )
}

/** Icon + title + text cards (focus areas, core values, reasons, steps). */
export function CardListEditor({ items, onChange, addLabel = 'Tambah kad', max }: { items: ContentCard[]; onChange: (v: ContentCard[]) => void; addLabel?: string; max?: number }) {
  return (
    <ListEditor items={items} onChange={onChange} max={max} addLabel={addLabel} newItem={(): ContentCard => ({ icon: 'hati', title: '', text: '' })} title={(c) => c.title || 'Kad baharu'}
      render={(c, set) => (
        <div className="grid gap-3 md:grid-cols-[220px_1fr]">
          <IconPicker value={c.icon} onChange={(icon) => set({ icon })} />
          <TextField label="Tajuk" value={c.title} onChange={(e) => set({ title: e.target.value })} />
          <TextArea className="md:col-span-2" label="Teks" rows={2} value={c.text} onChange={(e) => set({ text: e.target.value })} />
        </div>
      )} />
  )
}

let gid = 0
const newGalleryId = () => `img-${Date.now().toString(36)}-${(gid++).toString(36)}`

/** Photo gallery: upload, caption and optional link per photo. Empty slots show a labelled placeholder publicly. */
export function GalleryEditor({ items, onChange, purpose, max = 12, links = true }: { items: GalleryItem[]; onChange: (v: GalleryItem[]) => void; purpose: UploadPurpose; max?: number; links?: boolean }) {
  return (
    <ListEditor items={items} onChange={onChange} max={max} addLabel="Tambah foto" newItem={() => ({ id: newGalleryId(), url: null, caption: '' })}
      title={(g) => <>{g.caption || 'Foto'}{!g.url && <span className="ml-2 rounded-full bg-warn-bg px-2 py-0.5 text-xs font-bold text-warn">belum dimuat naik</span>}</>}
      render={(g, set) => (
        <div className="grid gap-3 md:grid-cols-[260px_1fr]">
          <ImageField label="Foto" value={g.url} onChange={(url) => set({ url })} purpose={purpose} />
          <div className="space-y-3">
            <TextField label="Kapsyen" value={g.caption} onChange={(e) => set({ caption: e.target.value })} />
            {links && <TextField label="Pautan (pilihan)" value={g.linkUrl ?? ''} onChange={(e) => set({ linkUrl: e.target.value || undefined })} hint="cth. video di YouTube atau laporan penuh" />}
          </div>
        </div>
      )} />
  )
}
