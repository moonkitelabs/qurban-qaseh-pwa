import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeftRight, Combine, Lock, MoveRight, ScrollText, Trash2, Users } from 'lucide-react'
import { api, type AllocationChange, type AllocationSlot, type AllocationTarget } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { BackLink } from '@/components/domain'
import { Alert, Button, ButtonLink, Card, CardHeader, ErrorState, Modal, PageHeader, RadioCard, SkeletonPage, cx } from '@/components/ui'
import { fmtDate } from '@/lib/format'

const emailed = (r: AllocationChange) => `Agihan dikemas kini. ${r.emailsSent} pelanggan dimaklumkan melalui e-mel.`

type Dialog =
  | { kind: 'move'; slot: AllocationSlot }
  | { kind: 'booking'; slot: AllocationSlot }
  | { kind: 'swap'; slot: AllocationSlot }
  | { kind: 'empty' }
  | { kind: 'delete' }

/** Penganjur → Haiwan → tag: the names on a cow, and the moves the organiser can make before slaughter. */
export function AllocationPage() {
  const { tag = '' } = useParams()
  const q = useApi(['allocation', tag], () => api.animals.getAnimalAllocation(tag))
  const [dlg, setDlg] = useState<Dialog | null>(null)
  if (q.isLoading) return <SkeletonPage />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const { animal: a, slots, locked, targets, deletable } = q.data
  const cow = a.type === 'lembu'
  const editable = cow && !locked
  const rows = cow ? Array.from({ length: 7 }, (_, i) => slots.find((s) => s.shareNo === i + 1) ?? null) : slots
  const close = () => setDlg(null)

  return (
    <>
      <Seo title={`Agihan ${a.tag} · Penganjur`} noindex />
      <BackLink to="/penganjur/haiwan">Haiwan</BackLink>
      <PageHeader eyebrow={`${a.programmeTitle} · ${a.country}`} title={<span className="font-mono">{a.tag}</span>}
        subtitle={<span className="inline-flex flex-wrap items-center gap-2"><StatusChip status={a.status} />{cow ? `${slots.length}/7 bahagian` : 'Kambing'} · sembelihan {fmtDate(a.slaughterDay)}</span>}
        actions={<ButtonLink to={`/penganjur/haiwan/${a.tag}/lafaz`} variant="outline" icon={<ScrollText className="size-4" />}>Senarai lafaz</ButtonLink>} />

      {locked
        ? <Alert tone="info" title="Nama dikunci"><Lock className="mr-1 inline size-4" aria-hidden />{a.tag} telah disembelih dan lafaz telah dibaca. Nama tidak boleh dipindah lagi.</Alert>
        : <Alert tone="info">Nama diagih secara automatik semasa bayaran. Anda boleh memindah atau menukar nama sehingga haiwan disembelih. Setiap perubahan direkodkan dan pembayar dimaklumkan melalui e-mel. Pelaksana melihat senarai terkini dalam aplikasi lapangan.</Alert>}

      <Card className="mt-5">
        <CardHeader title={cow ? 'Bahagian' : 'Nama'} subtitle={cow ? 'Nombor bahagian ialah susunan lafaz.' : undefined} />
        <ol className="divide-y divide-line">
          {rows.map((s, i) => (
            <li key={s ? `${s.bookingRef}-${s.index}` : `e${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
              <span className="w-6 text-right font-bold text-text-3">{s?.shareNo ?? i + 1}.</span>
              {s ? (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-xs text-text-3">
                      <span className="font-mono">{s.bookingRef}</span>
                      {s.packageType === 'seekor_lembu' && <span className="ml-2 rounded-full bg-plum-soft px-2 py-0.5 font-bold text-plum">Seekor lembu</span>}
                      {s.otherTags.length > 0 && <span className="ml-2 font-semibold text-warn">Tempahan ini juga di {s.otherTags.join(', ')}</span>}
                    </p>
                  </div>
                  {editable && (
                    <div className="flex flex-wrap gap-2">
                      {s.packageType === 'bahagian_lembu' && <>
                        <Button size="sm" variant="outline" icon={<MoveRight className="size-4" />} onClick={() => setDlg({ kind: 'move', slot: s })}>Pindah</Button>
                        <Button size="sm" variant="outline" icon={<ArrowLeftRight className="size-4" />} onClick={() => setDlg({ kind: 'swap', slot: s })}>Tukar</Button>
                      </>}
                      {(s.otherTags.length > 0 || s.packageType === 'seekor_lembu') && <Button size="sm" variant="outline" icon={<Combine className="size-4" />} onClick={() => setDlg({ kind: 'booking', slot: s })}>{s.packageType === 'seekor_lembu' ? 'Pindah seluruh tempahan' : 'Satukan tempahan'}</Button>}
                    </div>
                  )}
                </>
              ) : <span className="flex-1 text-text-3">(kosong)</span>}
            </li>
          ))}
          {!rows.length && <li className="px-5 py-4 text-text-3">Belum ada nama.</li>}
        </ol>
      </Card>

      {editable && (
        <Card className="mt-5">
          <CardHeader title="Tindakan haiwan" subtitle="Untuk lembu yang ditolak, sakit atau tidak dapat disembelih." />
          <div className="flex flex-wrap gap-3 p-5">
            <Button variant="outline" icon={<Users className="size-4" />} disabled={!slots.length} onClick={() => setDlg({ kind: 'empty' })}>Kosongkan haiwan</Button>
            <Button variant="danger" icon={<Trash2 className="size-4" />} disabled={!deletable} onClick={() => setDlg({ kind: 'delete' })}>Padam haiwan</Button>
          </div>
          {!deletable && slots.length === 0 && <p className="px-5 pb-4 text-xs text-text-3">Haiwan yang ada media atau laporan tidak boleh dipadam.</p>}
          {slots.length > 0 && <p className="px-5 pb-4 text-xs text-text-3">Kosongkan dahulu sebelum memadam. Haiwan kosong yang tidak dipadam akan diisi semula oleh tempahan baharu.</p>}
        </Card>
      )}

      {dlg?.kind === 'move' && <MoveDialog slot={dlg.slot} targets={targets.filter((t) => t.free > 0)} onClose={close} />}
      {dlg?.kind === 'booking' && <BookingDialog slot={dlg.slot} slots={slots} targets={targets} here={{ tag: a.tag, free: 7 - slots.length, status: a.status, swappable: slots.filter((s) => s.packageType === 'bahagian_lembu' && s.bookingSize === 1 && s.bookingRef !== dlgRef(dlg)).length }} onClose={close} />}
      {dlg?.kind === 'swap' && <SwapDialog slot={dlg.slot} fromTag={a.tag} targets={targets.filter((t) => t.sharesFilled > 0)} onClose={close} />}
      {dlg?.kind === 'empty' && <EmptyDialog tag={a.tag} count={slots.length} onClose={close} />}
      {dlg?.kind === 'delete' && <DeleteDialog tag={a.tag} onClose={close} />}
    </>
  )
}

const dlgRef = (d: Dialog | null) => (d && 'slot' in d ? d.slot.bookingRef : '')

function TargetList({ targets, value, onChange, need = 1, describe, raw }: { targets: AllocationTarget[]; value: string; onChange: (t: string) => void; need?: number; describe?: (t: AllocationTarget) => string; raw?: AllocationTarget[] }) {
  if (!targets.length) return <Alert tone="warn">Tiada lembu lain dalam program ini yang boleh menerima nama. Tambah haiwan di halaman Haiwan dahulu.</Alert>
  return (
    <fieldset className="max-h-80 space-y-2 overflow-y-auto">
      <legend className="sr-only">Haiwan tujuan</legend>
      {targets.map((t) => (
        <RadioCard key={t.tag} name="target" checked={value === t.tag} onSelect={() => onChange(t.tag)} disabled={t.free < need}
          title={<span className="font-mono">{t.tag}</span>} description={describe ? describe(raw?.find((x) => x.tag === t.tag) ?? t) : `${t.sharesFilled}/7 · ${t.free} bahagian kosong`} right={<StatusChip status={t.status} />} />
      ))}
    </fieldset>
  )
}

const notice = <p className="text-sm text-text-2">Pembayar akan menerima e-mel "Agihan dikemas kini" dengan tag dan nombor bahagian baharu. Halaman status dan sijil dikemas kini serta-merta.</p>

function MoveDialog({ slot, targets, onClose }: { slot: AllocationSlot; targets: AllocationTarget[]; onClose: () => void }) {
  const [to, setTo] = useState('')
  const m = useApiMutation(() => api.animals.moveParticipant({ bookingRef: slot.bookingRef, index: slot.index, toTag: to }), { success: emailed, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={`Pindah ${slot.name}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button disabled={!to} loading={m.isPending} onClick={() => m.mutate(undefined)}>Pindah & maklumkan</Button></>}>
      <div className="space-y-4">
        <p className="text-sm">Pilih lembu yang mempunyai bahagian kosong. Nama akan mengambil nombor bahagian kosong yang paling kecil.</p>
        <TargetList targets={targets} value={to} onChange={setTo} />
        {notice}
      </div>
    </Modal>
  )
}

function BookingDialog({ slot, slots, targets, here, onClose }: { slot: AllocationSlot; slots: AllocationSlot[]; targets: AllocationTarget[]; here: { tag: string; free: number; status: AllocationTarget['status']; swappable: number }; onClose: () => void }) {
  const whole = slot.packageType === 'seekor_lembu'
  const [to, setTo] = useState('')
  const onThis = slots.filter((s) => s.bookingRef === slot.bookingRef).length
  const total = slot.bookingSize
  // Room = free shares + one-name bookings that can trade places. This cow is offered first when the rest can come here.
  // A cow already holding part of the booking is left for the server to check (its count is not known here).
  const room = (t: AllocationTarget) => t.free + t.swappable
  const options: AllocationTarget[] = [
    ...(!whole && total > onThis ? [{ tag: here.tag, status: here.status, sharesFilled: 7 - here.free, free: here.free + onThis, swappable: here.swappable }] : []),
    ...targets,
  ]
  const m = useApiMutation(() => api.animals.moveBookingToAnimal({ bookingRef: slot.bookingRef, toTag: to }), { success: emailed, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={whole ? `Pindah seluruh tempahan ${slot.bookingRef}` : `Satukan tempahan ${slot.bookingRef}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button disabled={!to} loading={m.isPending} onClick={() => m.mutate(undefined)}>Pindah & maklumkan</Button></>}>
      <div className="space-y-4">
        <p className="text-sm">{whole ? 'Tempahan seekor lembu dipindah bersama ke lembu yang masih kosong.' : `Letakkan semua ${total} nama tempahan ini pada satu lembu.`}</p>
        {!whole && <p className="text-xs text-text-3">Jika lembu dipilih sudah penuh, nama daripada tempahan satu bahagian akan bertukar tempat dengan nama tempahan ini. Pembayar mereka juga dimaklumkan.</p>}
        <TargetList targets={options.map((t) => whole ? { ...t, free: t.sharesFilled === 0 ? 7 : 0, swappable: 0 } : { ...t, free: slot.otherTags.includes(t.tag) ? total : room(t) })} value={to} onChange={setTo} need={whole ? 7 : total} describe={whole ? undefined : (t) => `${t.sharesFilled}/7 · ${t.free} kosong · ${t.swappable} boleh ditukar`} raw={options} />
        {notice}
      </div>
    </Modal>
  )
}

function SwapDialog({ slot, fromTag, targets, onClose }: { slot: AllocationSlot; fromTag: string; targets: AllocationTarget[]; onClose: () => void }) {
  const [tag, setTag] = useState('')
  const [pick, setPick] = useState<AllocationSlot | null>(null)
  const other = useApi(['allocation', tag], () => api.animals.getAnimalAllocation(tag), { enabled: !!tag })
  const m = useApiMutation(() => api.animals.swapParticipants({ a: { bookingRef: slot.bookingRef, index: slot.index }, b: { bookingRef: pick!.bookingRef, index: pick!.index } }), { success: emailed, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} size="lg" title={`Tukar ${slot.name}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button disabled={!pick} loading={m.isPending} onClick={() => m.mutate(undefined)}>Tukar & maklumkan</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-bold">1. Lembu lain</p>
          <TargetList targets={targets.map((t) => ({ ...t, free: 1 }))} value={tag} onChange={(t) => { setTag(t); setPick(null) }} />
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">2. Nama untuk ditukar</p>
          {!tag && <p className="text-sm text-text-3">Pilih lembu dahulu.</p>}
          {tag && other.isLoading && <p className="text-sm text-text-3">Memuatkan…</p>}
          {other.data && (
            <fieldset className="max-h-80 space-y-2 overflow-y-auto">
              <legend className="sr-only">Nama pada {tag}</legend>
              {other.data.slots.map((s) => (
                <RadioCard key={`${s.bookingRef}-${s.index}`} name="pick" checked={pick === s} onSelect={() => setPick(s)} disabled={s.packageType !== 'bahagian_lembu'}
                  title={`${s.shareNo}. ${s.name}`} description={s.packageType === 'bahagian_lembu' ? s.bookingRef : 'Seekor lembu: tidak boleh ditukar seorang'} />
              ))}
            </fieldset>
          )}
        </div>
      </div>
      {pick && <p className={cx('mt-4 rounded-xl bg-soft px-4 py-3 text-sm')}><strong>{slot.name}</strong> → {tag} bhg {pick.shareNo} · <strong>{pick.name}</strong> → {fromTag} bhg {slot.shareNo}</p>}
      <div className="mt-4">{notice}</div>
    </Modal>
  )
}

function EmptyDialog({ tag, count, onClose }: { tag: string; count: number; onClose: () => void }) {
  const m = useApiMutation(() => api.animals.emptyAnimal(tag), { success: emailed, onSuccess: onClose })
  return (
    <Modal open onClose={onClose} title={`Kosongkan ${tag}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="danger" loading={m.isPending} onClick={() => m.mutate(undefined)}>Kosongkan & maklumkan</Button></>}>
      <div className="space-y-3 text-sm">
        <p>{count} nama akan dipindah: bahagian ke lembu yang paling lama mengisi dalam program yang sama, dan tempahan seekor lembu ke lembu baharu. Lembu baharu dicipta jika perlu.</p>
        <p>Selepas itu, padam {tag} jika ia tidak akan digunakan.</p>
        {notice}
      </div>
    </Modal>
  )
}

function DeleteDialog({ tag, onClose }: { tag: string; onClose: () => void }) {
  const nav = useNavigate()
  const m = useApiMutation(() => api.animals.deleteAnimal(tag), { success: `${tag} dipadam.`, onSuccess: () => { onClose(); nav('/penganjur/haiwan') } })
  return (
    <Modal open onClose={onClose} title={`Padam ${tag}`} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="danger" loading={m.isPending} onClick={() => m.mutate(undefined)}>Padam</Button></>}>
      <p className="text-sm">{tag} tiada nama, media atau laporan. Tag ini tidak akan digunakan semula.</p>
    </Modal>
  )
}
