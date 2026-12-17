import { useState } from 'react'
import { Mail, Phone, Truck, UserPlus } from 'lucide-react'
import { api, type ImplementerView } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { Button, Card, Checkbox, ErrorState, Modal, PageHeader, SkeletonRows, TextField } from '@/components/ui'
import { relTime } from '@/lib/format'

export default function ImplementersPage() {
  const q = useApi(['implementers'], api.penganjur.listImplementers)
  const progs = useApi(['all-programmes'], api.programmes.listAllProgrammes)
  const [invite, setInvite] = useState(false)
  const [assign, setAssign] = useState<ImplementerView | null>(null)
  const [sel, setSel] = useState<string[]>([])
  const [f, setF] = useState({ name: '', country: '', contactName: '', contactEmail: '', contactPhone: '' })
  const inv = useApiMutation(() => api.penganjur.inviteImplementer({ ...f, programmeIds: sel }), { success: (i) => `Jemputan dihantar ke ${i.contactEmail}`, onSuccess: () => { setInvite(false); setSel([]) } })
  const asg = useApiMutation(() => api.penganjur.assignImplementer(assign!.id, sel), { success: 'Program ditugaskan', onSuccess: () => setAssign(null) })
  const toggle = (id: string) => setSel((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id])
  const progList = (progs.data ?? []).filter((p) => p.status !== 'selesai')
  return (
    <>
      <Seo title="Pelaksana · Penganjur" noindex />
      <PageHeader title="Pelaksana" subtitle="Rakan kongsi di negara pelaksanaan. Mereka log masuk ke aplikasi /pelaksana untuk mengemas kini status dan memuat naik video." actions={<Button icon={<UserPlus className="size-4" />} onClick={() => { setSel([]); setInvite(true) }}>Jemput pelaksana</Button>} />
      {q.isLoading ? <Card><SkeletonRows /></Card> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {q.data?.map((i) => (
            <Card key={i.id} className="p-5">
              <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-soft text-forest"><Truck className="size-5" /></span>
                <div className="min-w-0 flex-1"><h2 className="font-extrabold">{i.name}</h2><p className="text-xs text-text-3">{i.country} · aktif {relTime(i.lastActiveAt)}</p></div></div>
              <p className="mt-3 text-sm font-semibold">{i.contactName}</p>
              <p className="flex flex-wrap gap-x-3 text-xs text-text-2"><span className="inline-flex items-center gap-1"><Mail className="size-3" />{i.contactEmail}</span><span className="inline-flex items-center gap-1"><Phone className="size-3" />{i.contactPhone}</span></p>
              <div className="mt-3 flex flex-wrap gap-1.5">{i.programmeTitles.length ? i.programmeTitles.map((t) => <span key={t} className="rounded-full bg-soft px-2 py-0.5 text-xs font-bold text-forest">{t}</span>) : <span className="text-xs text-text-3">Tiada program</span>}</div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm"><span className="text-text-2">{i.slaughtered}/{i.animals} haiwan disembelih</span><Button size="sm" variant="outline" onClick={() => { setSel(i.programmeIds); setAssign(i) }}>Tugaskan program</Button></div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={invite} onClose={() => setInvite(false)} title="Jemput pelaksana" footer={<><Button variant="ghost" onClick={() => setInvite(false)}>Batal</Button><Button disabled={!f.name || !f.contactEmail} loading={inv.isPending} onClick={() => inv.mutate(undefined)}>Hantar jemputan</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Nama organisasi" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField label="Negara" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />
          <TextField label="Orang hubungan" value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} />
          <TextField label="Telefon" value={f.contactPhone} onChange={(e) => setF({ ...f, contactPhone: e.target.value })} />
          <TextField className="sm:col-span-2" label="E-mel log masuk" type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} />
          <div className="space-y-2 sm:col-span-2"><p className="field-label">Program</p>{progList.map((p) => <Checkbox key={p.id} checked={sel.includes(p.id)} onChange={() => toggle(p.id)} label={p.title} />)}</div>
        </div>
      </Modal>
      <Modal open={!!assign} onClose={() => setAssign(null)} title={`Tugaskan program: ${assign?.name}`} footer={<><Button variant="ghost" onClick={() => setAssign(null)}>Batal</Button><Button loading={asg.isPending} onClick={() => asg.mutate(undefined)}>Simpan</Button></>}>
        <div className="space-y-2">{progList.map((p) => <Checkbox key={p.id} checked={sel.includes(p.id)} onChange={() => toggle(p.id)} label={p.title} description={p.country} />)}</div>
      </Modal>
    </>
  )
}
