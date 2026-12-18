import { Camera, ExternalLink } from 'lucide-react'
import type { GalleryItem } from '@/api/types'
import { Placeholder, cx } from './ui'

/** An uploaded photo with its caption, or a labelled placeholder until a real photo is uploaded. */
export function Photo({ item, className, dark }: { item: Pick<GalleryItem, 'url' | 'caption' | 'linkUrl'>; className?: string; dark?: boolean }) {
  if (!item.url) return <Placeholder label={item.caption || 'Foto'} icon={<Camera className="size-5" />} className={className} dark={dark} />
  const body = (
    <figure className={cx('relative size-full overflow-hidden rounded-xl bg-sand', className)}>
      <img src={item.url} alt={item.caption} loading="lazy" className="size-full object-cover" />
      {item.caption && <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-ink/65 px-3 py-1.5 text-xs font-semibold text-white">{item.caption}{item.linkUrl && <ExternalLink className="size-3.5" aria-hidden />}</figcaption>}
    </figure>
  )
  return item.linkUrl ? <a href={item.linkUrl} target="_blank" rel="noopener noreferrer" className={cx('block', className)}>{body}</a> : body
}
