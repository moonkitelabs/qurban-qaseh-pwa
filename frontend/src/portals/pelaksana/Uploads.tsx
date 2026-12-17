import { Camera, CloudOff, Film, RotateCcw } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { ProgressBar, cx } from '@/components/ui'
import { relTime } from '@/lib/format'
import { useQueue } from './QueueProvider'
import { useT } from './i18n'

export default function UploadsPage() {
  const { t } = useT()
  const { items, online, setOnline } = useQueue()
  const done = useApi(['my-uploads'], api.media.listMyUploads)
  const active = items.filter((i) => i.state !== 'dimuat_naik')
  return (
    <div className="space-y-4 pb-20">
      <section className="rounded-card bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between"><h1 className="text-lg font-extrabold">{t('uploadQueue')}</h1><span className="rounded-full bg-soft px-2.5 py-0.5 text-sm font-bold text-forest">{active.length}</span></div>
        {!online && active.length > 0 && <p className="mt-2 flex items-center gap-2 rounded-xl bg-warn-bg p-3 text-sm text-warn"><CloudOff className="size-4 shrink-0" />{t('offlineBanner')}</p>}
        {!active.length ? <p className="mt-3 text-sm text-text-3">{t('queueEmpty')}</p> : (
          <ul className="mt-3 space-y-3">{active.map((i) => (
            <li key={i.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-2">{i.kind === 'report' ? <span className="text-xs font-bold text-forest">{t('report')}</span> : i.mediaType === 'video' ? <Film className="size-4" /> : <Camera className="size-4" />}<span className="min-w-0 flex-1 truncate text-sm font-semibold">{i.label}</span>
                <span className={cx('shrink-0 text-xs font-bold', i.state === 'gagal' ? 'text-bad' : i.state === 'memuat_naik' ? 'text-forest' : 'text-warn')}>{i.state === 'memuat_naik' ? `${t('uploading')} ${i.progress}%` : i.state === 'gagal' ? t('failed') : t('waiting')}</span></div>
              {i.state === 'memuat_naik' && <ProgressBar className="mt-2" value={i.progress} max={100} />}
              {i.sizeBytes && <p className="mt-1 text-xs text-text-3">{(i.sizeBytes / 1_000_000).toFixed(0)} MB · {relTime(i.createdAt)}</p>}
              {i.state === 'gagal' && <p className="mt-1 text-xs text-bad">{i.error}</p>}
            </li>
          ))}</ul>
        )}
        {active.some((i) => i.state === 'gagal') && <button type="button" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-forest" onClick={() => setOnline(true)}><RotateCcw className="size-4" />{t('retry')}</button>}
      </section>
      <section className="rounded-card bg-white p-4 shadow-sm">
        <h2 className="font-extrabold">{t('uploadedHistory')}</h2>
        <ul className="mt-2 divide-y divide-line text-sm">{(done.data ?? []).filter((m) => m.state === 'dimuat_naik').slice(0, 30).map((m) => (
          <li key={m.id} className="flex items-center gap-2 py-2.5">{m.type === 'video' ? <Film className="size-4 shrink-0 text-forest" /> : <Camera className="size-4 shrink-0 text-forest" />}<span className="min-w-0 flex-1 truncate">{m.label}</span><span className="shrink-0 text-xs text-text-3">{relTime(m.createdAt)}</span></li>
        ))}</ul>
      </section>
    </div>
  )
}
