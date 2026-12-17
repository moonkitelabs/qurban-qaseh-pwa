import { useRef } from 'react'
import { Link } from 'react-router'
import { Check, Copy, Download, ExternalLink, MessageCircle } from 'lucide-react'
import { waShare } from '@/brand'
import { QrCode, downloadQrPng } from './QrCode'
import { btnClass, useCopy } from './ui'

export function ShareLinkCard({ title, url, path, waText, stats, filename }: { title: string; url: string; path?: string; waText: string; stats?: React.ReactNode; filename: string }) {
  const { copied, copy } = useCopy()
  const holder = useRef<HTMLDivElement>(null)
  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-white p-4 sm:flex-row sm:p-5">
      <div ref={holder} className="shrink-0 self-center rounded-xl border border-line p-2"><QrCode value={url} size={132} label={`Kod QR untuk ${title}`} /></div>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold text-ink">{title}</p>
        <p className="mt-1 break-all rounded-lg bg-bg px-3 py-2 font-mono text-xs text-text-2">{url}</p>
        {stats && <div className="mt-2 text-xs text-text-3">{stats}</div>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={btnClass('outline', 'sm')} onClick={() => copy(url, url)}>{copied === url ? <Check className="size-4" /> : <Copy className="size-4" />} Salin</button>
          <a className={btnClass('accent', 'sm')} href={waShare(waText)} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" /> Kongsi di WhatsApp</a>
          <button type="button" className={btnClass('ghost', 'sm')} onClick={() => downloadQrPng(holder.current?.querySelector('svg') ?? null, filename)}><Download className="size-4" /> QR (PNG)</button>
          {path && <Link to={path} className={btnClass('ghost', 'sm')} target="_blank"><ExternalLink className="size-4" /> Buka pautan</Link>}
        </div>
      </div>
    </div>
  )
}
