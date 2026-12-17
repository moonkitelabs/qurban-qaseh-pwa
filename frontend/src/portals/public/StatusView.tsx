import { Link } from 'react-router'
import { Award, Camera, Download, Lock, MapPin, MessageCircle, Package, Users } from 'lucide-react'
import type { BookingStatusView } from '@/api/types'
import { siteUrl, waShare } from '@/brand'
import { fmtDate, fmtDateTime, money, num, packageLabel } from '@/lib/format'
import { parseRefToken } from '@/lib/ids'
import { StatusChip } from '@/components/StatusChip'
import { MediaGallery } from '@/components/MediaGallery'
import { Card, CardHeader, Placeholder, Timeline, btnClass } from '@/components/ui'
import { WhatsAppButton } from '@/components/domain'

export function StatusView({ v }: { v: BookingStatusView }) {
  const token = parseRefToken(v.statusPath.replace('/s/', ''))?.token ?? ''
  const url = siteUrl(v.statusPath)
  const anyMedia = v.animals.some((a) => a.media.length)
  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-sm font-bold text-forest">{v.ref}</p>
            <h1 className="mt-1 text-2xl font-extrabold">{v.programme.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-2"><span className="flex items-center gap-1"><MapPin className="size-4 text-forest" aria-hidden />{v.programme.country}</span><span>Aidiladha {v.programme.season}</span><span className="flex items-center gap-1"><Package className="size-4 text-forest" aria-hidden />{packageLabel[v.packageType]}{v.packageType !== 'seekor_lembu' && v.quantity > 1 ? ` × ${v.quantity}` : ''}</span></p>
          </div>
          <StatusChip status={v.overall} className="text-sm" />
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-text-3"><Lock className="size-3.5" aria-hidden />Ditempah oleh ahli ANGKASA {v.membershipNoMasked} · {money(v.amountSen)} · {fmtDate(v.createdAt)}</p>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.3fr]">
        <Card>
          <CardHeader title="Perjalanan qurban" />
          <div className="p-5">
            {v.status === 'dibayar' ? (
              <Timeline items={v.timeline.map((t) => ({ label: t.label, detail: t.detail, at: t.at ? fmtDateTime(t.at) : undefined, done: t.done }))} />
            ) : (
              <p className="text-sm text-text-2">Status tempahan: <StatusChip status={v.status} />. {v.status === 'menunggu_bayaran' ? 'Bayaran belum diterima.' : v.status === 'dipulangkan' ? 'Bayaran telah dipulangkan.' : 'Tempahan ini tidak aktif.'}</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Nama peserta" subtitle={`${v.participants.length} nama`} />
          <ol className="divide-y divide-line">
            {v.participants.map((pt, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span><span className="text-text-3">{i + 1}.</span> <span className="font-semibold">{pt.name}</span></span>
                <span className="shrink-0 rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-forest">{pt.animalTag ? `${pt.animalTag}${v.packageType !== 'kambing' ? ` · bhg ${pt.shareNo}` : ''}` : 'Belum diagih'}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card>
        <CardHeader title="Video & foto sembelihan" subtitle="Untuk haiwan anda sahaja. Nama peserta dibacakan semasa lafaz." />
        <div className="space-y-5 p-5">
          {v.animals.length === 0 && <p className="text-sm text-text-3">Media akan tersedia selepas bayaran diterima dan haiwan disembelih.</p>}
          {v.animals.map((a) => (
            <div key={a.tag}>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold">{a.type === 'lembu' ? 'Lembu' : 'Kambing'} {a.tag}<StatusChip status={a.status} />{a.type === 'lembu' && <span className="text-xs font-normal text-text-3">{a.sharesFilled}/7 bahagian</span>}</p>
              <MediaGallery items={a.media} tag={a.tag} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Laporan agihan" />
        <div className="p-5">
          {v.reports.length ? v.reports.map((r) => (
            <div key={r.id} className="space-y-3 border-b border-line pb-5 last:border-0 last:pb-0 [&+&]:pt-5">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2"><p className="text-xs text-text-3">Lokasi</p><p className="font-bold">{r.location}</p></div>
                <div><p className="text-xs text-text-3">Tarikh</p><p className="font-bold">{fmtDate(r.date)}</p></div>
                <div><p className="text-xs text-text-3">Anggaran keluarga</p><p className="flex items-center gap-1 font-bold"><Users className="size-4 text-forest" aria-hidden />{num(r.estFamilies)}</p></div>
              </div>
              <p className="text-sm text-text-2">{num(r.meatPacks)} pek daging diagihkan daripada {r.animalTags.length} haiwan.</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{r.photos.map((ph) => <Placeholder key={ph} label={ph} icon={<Camera className="size-4" />} className="aspect-[4/3]" />)}</div>
            </div>
          )) : <p className="text-sm text-text-3">{v.overall === 'diagihkan' ? 'Laporan agihan sedang disemak oleh penganjur dan akan dipaparkan di sini.' : 'Laporan agihan akan dipaparkan selepas daging diagihkan dan laporan disemak oleh penganjur.'}</p>}
        </div>
      </Card>

      <Card>
        <CardHeader title="Sijil qurban" subtitle="Satu sijil bagi setiap nama peserta." />
        <ul className="divide-y divide-line">
          {v.certificates.map((c) => (
            <li key={c.n} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <span className="flex items-center gap-3 text-sm"><Award className="size-5 shrink-0 text-gold" aria-hidden /><span><span className="font-semibold">{c.name}</span><span className="block text-xs text-text-3">{c.animalTag ? `${c.animalTag}${c.shareNo && v.packageType !== 'kambing' ? ` · bahagian ${c.shareNo}` : ''}` : 'Belum diagih'}</span></span></span>
              {c.available ? (
                <Link to={`/sijil/${v.ref}/${c.n}?t=${token}`} target="_blank" className={btnClass('outline', 'sm')}><Download className="size-4" />Muat turun</Link>
              ) : <span className="text-xs font-semibold text-text-3">Tersedia selepas sembelihan</span>}
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <a href={waShare(`Alhamdulillah, qurban ${v.programme.title} (${v.ref}) ${anyMedia ? 'telah disembelih. Lihat video dan sijil' : 'sedang diproses. Lihat status'}: ${url}`)} target="_blank" rel="noopener noreferrer" className={btnClass('accent', 'lg', 'flex-1')}><MessageCircle className="size-5" />Kongsi sijil & video ke WhatsApp</a>
        <WhatsAppButton label="Hubungi kami" text={`Pertanyaan tempahan ${v.ref}`} className="min-h-12 flex-1" />
      </div>
    </div>
  )
}
