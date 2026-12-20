import { useEffect, useState } from 'react'
import { api, type AgentContact } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { Alert, Button, Card, CardHeader, DefinitionList, Modal, PageHeader, SkeletonPage, TextField } from '@/components/ui'
import { fmtDate, orgTypeLabel, regNoLabel } from '@/lib/format'

export default function ProfilePage() {
  const q = useApi(['agent-profile'], api.agents.getAgentProfile)
  const [c, setC] = useState<AgentContact | null>(null)
  const [bank, setBank] = useState(false)
  const [b, setB] = useState({ bankName: '', bankAccount: '' })
  useEffect(() => { if (q.data) setC(q.data.contact) }, [q.data])
  const save = useApiMutation(() => api.agents.updateAgentProfile({ contact: c! }), { success: 'Profil disimpan' })
  const req = useApiMutation(() => api.agents.updateAgentProfile({ bankChangeRequest: b }), { success: 'Permintaan dihantar kepada Platform Admin untuk kelulusan', onSuccess: () => setBank(false) })
  if (!q.data || !c) return <SkeletonPage />
  const a = q.data
  return (
    <>
      <Seo title="Profil · Ejen" noindex />
      <PageHeader title="Profil ejen" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card><CardHeader title="Organisasi" action={<StatusChip status={a.status} />} />
          <div className="px-5 pb-3"><DefinitionList items={[['Nama', a.orgName], ['Kod ejen', <span className="font-mono font-bold">{a.code}</span>], ['Jenis ejen', orgTypeLabel[a.orgType]], [regNoLabel(a.orgType), <span className="font-mono">{a.registrationNo}</span>], ['Negeri', a.state], ['Kadar komisen', a.specialRate ? `${a.specialRate}% (khas)` : 'Kadar lalai'], ['Diluluskan', a.approvedAt ? fmtDate(a.approvedAt) : '-']]} /></div>
          <p className="border-t border-line px-5 py-3 text-xs text-text-3">{a.orgType === 'individu' ? 'Nama dan MyKad' : 'Butiran organisasi'} hanya boleh diubah oleh Platform Admin.</p>
        </Card>
        <Card><CardHeader title={a.orgType === 'individu' ? 'Hubungan' : 'Orang hubungan'} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {/* An individual is their own contact: the name is the verified MyKad name. */}
            {a.orgType !== 'individu' && <TextField label="Nama" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />}
            {a.orgType !== 'individu' && <TextField label="Jawatan" value={c.position} onChange={(e) => setC({ ...c, position: e.target.value })} />}
            <TextField label="Telefon" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
            <TextField label="E-mel" type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} />
          </div>
          <div className="border-t border-line p-4"><Button loading={save.isPending} onClick={() => save.mutate(undefined)}>Simpan</Button></div>
        </Card>
        <Card><CardHeader title="Akaun bank untuk komisen" />
          <div className="px-5 pb-3"><DefinitionList items={[['Bank', a.bankName], ['No. akaun', <span className="font-mono">{a.bankAccountMasked}</span>]]} /></div>
          <div className="border-t border-line p-4"><Button variant="outline" onClick={() => setBank(true)}>Minta tukar akaun bank</Button></div>
        </Card>
      </div>
      <Modal open={bank} onClose={() => setBank(false)} title="Minta tukar akaun bank" footer={<><Button variant="ghost" onClick={() => setBank(false)}>Batal</Button><Button disabled={!b.bankName || b.bankAccount.length < 8} loading={req.isPending} onClick={() => req.mutate(undefined)}>Hantar permintaan</Button></>}>
        <Alert tone="warn" className="mb-4">Untuk keselamatan, perubahan akaun bank perlu diluluskan oleh Platform Admin dan disertakan penyata bank {a.orgType === 'individu' ? 'atas nama anda' : 'organisasi'}.</Alert>
        <div className="space-y-4">
          <TextField label="Nama bank" value={b.bankName} onChange={(e) => setB({ ...b, bankName: e.target.value })} />
          <TextField label="No. akaun" inputMode="numeric" value={b.bankAccount} onChange={(e) => setB({ ...b, bankAccount: e.target.value.replace(/\D/g, '') })} />
        </div>
      </Modal>
    </>
  )
}
