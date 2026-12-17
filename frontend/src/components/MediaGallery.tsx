import { useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Play, Video, X } from 'lucide-react'
import type { MediaItem } from '@/api/types'
import { fmtDateTime } from '@/lib/format'
import { Placeholder, cx } from './ui'

export function MediaGallery({ items, emptyLabel = 'Belum dimuat naik', tag }: { items: MediaItem[]; emptyLabel?: string; tag?: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!items.length) {
    return (
      <div className="grid grid-cols-3 gap-2">
        <Placeholder label={`Video sembelihan ${tag ?? ''}`.trim()} icon={<Video className="size-5" />} className="col-span-3 aspect-video sm:col-span-2" />
        <div className="col-span-3 grid grid-cols-2 gap-2 sm:col-span-1 sm:grid-cols-1">
          <Placeholder label={emptyLabel} icon={<Camera className="size-5" />} className="aspect-video" />
          <Placeholder label={emptyLabel} icon={<Camera className="size-5" />} className="aspect-video" />
        </div>
      </div>
    )
  }
  const cur = open != null ? items[open] : null
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((m, i) => (
          <li key={m.id} className={cx(m.type === 'video' && i === 0 && 'col-span-2 sm:row-span-2')}>
            <button type="button" onClick={() => setOpen(i)} className="group relative block h-full w-full text-left" aria-label={`Buka ${m.label}`}>
              <Placeholder label={m.label} icon={m.type === 'video' ? <Video className="size-5" /> : <Camera className="size-5" />} className={cx('h-full w-full', m.type === 'video' && i === 0 ? 'aspect-video sm:aspect-auto sm:min-h-full' : 'aspect-video')} />
              {m.type === 'video' && <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-forest/90 text-white shadow-lg transition-transform group-hover:scale-110" aria-hidden><Play className="size-5 translate-x-px" /></span>}
            </button>
          </li>
        ))}
      </ul>
      {cur && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-ink/95 p-4 text-white" role="dialog" aria-modal="true" aria-label={cur.label}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0"><p className="truncate font-bold">{cur.label}</p><p className="text-xs text-white/70">Dimuat naik oleh {cur.uploadedBy} · {fmtDateTime(cur.createdAt)}</p></div>
            <button type="button" onClick={() => setOpen(null)} className="grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label="Tutup"><X className="size-6" /></button>
          </div>
          <div className="flex flex-1 items-center justify-center gap-2 py-4">
            <button type="button" onClick={() => setOpen((open! - 1 + items.length) % items.length)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Sebelum"><ChevronLeft className="size-6" /></button>
            <div className="relative aspect-video w-full max-w-4xl">
              <Placeholder dark label={cur.label} icon={cur.type === 'video' ? <Video className="size-8" /> : <Camera className="size-8" />} className="h-full w-full" />
              {cur.type === 'video' && <span className="absolute bottom-4 left-4 rounded-full bg-white/15 px-3 py-1 text-xs">Main semula video (pratonton demo)</span>}
            </div>
            <button type="button" onClick={() => setOpen((open! + 1) % items.length)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Seterusnya"><ChevronRight className="size-6" /></button>
          </div>
          <p className="text-center text-xs text-white/60">{open! + 1} / {items.length}</p>
        </div>
      )}
    </>
  )
}
