import { useParams, useSearchParams } from 'react-router'
import { Printer } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { Logo, OrgLogo } from '@/components/domain'
import { QrCode } from '@/components/QrCode'
import { Alert, Button, ButtonLink, Spinner } from '@/components/ui'
import { siteUrl } from '@/brand'
import { fmtDateLong } from '@/lib/format'

export default function Certificate() {
  const { ref = '', n = '1' } = useParams()
  const [params] = useSearchParams()
  const q = useApi(['certificate', ref, n], () => api.status.getCertificate(ref, Number(n), params.get('t') ?? ''))
  if (q.isLoading) return <Spinner className="min-h-screen" />
  if (q.error || !q.data) return <div className="mx-auto max-w-lg p-6"><Alert tone="bad" title="Sijil tidak dapat dipaparkan">{q.error?.message}</Alert><ButtonLink to="/" variant="outline" className="mt-4">Ke laman utama</ButtonLink></div>
  const c = q.data
  return (
    <div className="min-h-screen bg-soft-2 py-6 print:bg-white print:py-0">
      <Seo title={`Sijil Qurban · ${c.name}`} noindex />
      <style>{'@media print { @page { size: A4 landscape; margin: 0; } }'}</style>
      <div className="no-print mx-auto mb-4 flex max-w-[297mm] flex-wrap items-center justify-between gap-3 px-4">
        <p className="text-sm text-text-2">Sijil {c.n} untuk tempahan <span className="font-mono font-bold">{c.ref}</span></p>
        <div className="flex gap-2"><ButtonLink to={c.statusPath} variant="outline">Halaman status</ButtonLink><Button icon={<Printer className="size-4" />} onClick={() => window.print()}>Cetak / Simpan PDF</Button></div>
      </div>
      <div className="mx-auto aspect-[297/210] w-full max-w-[297mm] overflow-hidden bg-white shadow-xl print:shadow-none">
        <div className="relative m-[3%] flex h-[94%] flex-col border-[3px] border-forest p-[4%] text-center">
          <div className="pointer-events-none absolute inset-2 border border-gold" aria-hidden />
          <div className="flex items-start justify-between">
            <Logo />
            <OrgLogo className="size-14" />
            <p className="text-right text-xs text-text-3">No. rujukan<br /><span className="font-mono text-sm font-bold text-ink">{c.ref}-{c.n}</span></p>
          </div>
          <p className="mt-[2%] font-serif text-2xl text-forest sm:text-3xl" lang="ar" dir="rtl">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</p>
          <h1 className="mt-[1.5%] text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">Sijil Qurban</h1>
          <p className="mt-[1.5%] text-sm text-text-2">Dengan ini disahkan bahawa ibadah qurban telah dilaksanakan bagi pihak</p>
          <p className="mt-[1.5%] text-2xl font-extrabold text-forest sm:text-4xl">{c.name}</p>
          <p className="mx-auto mt-[2%] max-w-2xl text-sm text-text-2">
            {c.animalTag?.includes('G-') ? 'Seekor kambing' : 'Bahagian'} <strong className="text-ink">{c.animalTag}{c.shareNo && !c.animalTag?.includes('G-') ? ` · bahagian ${c.shareNo} daripada 7` : ''}</strong> dalam program <strong className="text-ink">{c.programmeTitle}</strong>, {c.country}
            {c.slaughterDate && <>, disembelih pada <strong className="text-ink">{fmtDateLong(c.slaughterDate)}</strong></>}.
          </p>
          <p className="mt-1 text-xs text-text-3">Ditempah oleh {c.bookedByFirstName}</p>
          <div className="mt-auto flex items-end justify-between gap-6">
            <div className="w-1/3 text-left text-xs"><div className="mb-1 h-10 border-b border-ink" /><p className="font-bold">Wakil penganjur</p><p className="text-text-3">{c.organiserName}</p></div>
            <div className="flex flex-col items-center"><QrCode value={siteUrl(c.statusPath)} size={84} /><p className="mt-1 text-[10px] text-text-3">Imbas untuk status & video</p></div>
            <div className="w-1/3 text-right text-xs"><div className="mb-1 h-10 border-b border-ink" /><p className="font-bold">Pelaksana</p><p className="text-text-3">{c.implementerName}</p></div>
          </div>
        </div>
      </div>
    </div>
  )
}
