import { useState } from 'react'
import { Check, Minus, UserPlus } from 'lucide-react'
import { api, type User } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, type Column } from '@/components/DataTable'
import { StatusChip } from '@/components/StatusChip'
import { Button, Card, CardHeader, Modal, PageHeader, SelectField, TextField, Tabs } from '@/components/ui'
import { relTime } from '@/lib/format'

const ROLE_LABEL: Record<string, string> = { admin: 'Platform Admin', penganjur: 'Penganjur', agen: 'Agen', pelaksana: 'Pelaksana' }
const MATRIX: [string, boolean, boolean, boolean, boolean][] = [
  ['Lihat papan pemuka platform', true, false, false, false],
  ['Import senarai ahli ANGKASA', true, false, false, false],
  ['Lulus / tolak / gantung agen', true, false, false, false],
  ['Tetapan bayaran & komisen', true, false, false, false],
  ['Urus program & haiwan', false, true, false, false],
  ['Lihat tempahan & data ahli', true, true, false, false],
  ['Pulangan bayaran', true, true, false, false],
  ['Rekod bayaran komisen', false, true, false, false],
  ['Semak laporan agihan', false, true, false, false],
  ['Pautan rujukan & transaksi (tanpa data peribadi)', false, false, true, false],
  ['Lihat nama peserta untuk lafaz', false, true, false, true],
  ['Kemas kini status haiwan & muat naik media', false, true, false, true],
  ['Log audit', true, false, false, false],
]

export default function UsersPage() {
  const q = useApi(['users'], api.admin.listUsers)
  const [tab, setTab] = useState<'pengguna' | 'peranan'>('pengguna')
  const [invite, setInvite] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', role: 'penganjur' as User['role'], linkedId: '' })
  const inv = useApiMutation(() => api.admin.inviteUser({ ...form, linkedId: form.linkedId || null }), { success: (u) => `Jemputan dihantar ke ${u.email}`, onSuccess: () => { setInvite(false); setForm({ name: '', email: '', role: 'penganjur', linkedId: '' }) } })
  const act = useApiMutation((v: { id: string; active: boolean }) => api.admin.setUserActive(v.id, v.active), { success: 'Status pengguna dikemas kini' })
  const reset = useApiMutation((id: string) => api.admin.resetUserAccess(id), { success: (r) => `Pautan set semula dihantar ke ${r.sentTo}` })
  const cols: Column<User>[] = [
    { key: 'n', header: 'Nama', render: (u) => <span className="font-semibold">{u.name}<span className="block text-xs font-normal text-text-3">{u.email}</span></span> },
    { key: 'r', header: 'Peranan', render: (u) => <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-bold text-forest">{ROLE_LABEL[u.role]}</span> },
    { key: 'l', header: 'Entiti', render: (u) => <span className="font-mono text-xs">{u.linkedId ?? '-'}</span> },
    { key: 's', header: 'Status', render: (u) => <StatusChip status={u.active ? 'aktif' : 'tidak_aktif'} /> },
    { key: 'll', header: 'Log masuk terakhir', hideOnMobile: true, render: (u) => <span className="text-xs text-text-3">{u.lastLoginAt ? relTime(u.lastLoginAt) : 'Belum'}</span> },
    { key: 'a', header: '', align: 'right', render: (u) => u.role === 'admin' ? null : <span className="flex justify-end gap-1"><Button size="sm" variant="ghost" onClick={() => reset.mutate(u.id)}>Set semula akses</Button><Button size="sm" variant="ghost" className={u.active ? 'text-bad' : ''} onClick={() => act.mutate({ id: u.id, active: !u.active })}>{u.active ? 'Nyahaktif' : 'Aktifkan'}</Button></span> },
  ]
  return (
    <>
      <Seo title="Pengguna & peranan · Platform Admin" noindex />
      <PageHeader title="Pengguna & peranan" subtitle="Akaun kakitangan untuk Penganjur, Agen dan Pelaksana. Ahli tidak mempunyai kata laluan; mereka log masuk dengan OTP." actions={<Button icon={<UserPlus className="size-4" />} onClick={() => setInvite(true)}>Jemput pengguna</Button>} />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ id: 'pengguna', label: 'Pengguna', count: q.data?.length }, { id: 'peranan', label: 'Matriks kebenaran' }]} />
      {tab === 'pengguna' ? <DataTable rowKey={(u) => u.id} columns={cols} rows={q.data} loading={q.isFetching} error={q.error} onRetry={() => q.refetch()} /> : (
        <Card><CardHeader title="Matriks kebenaran" subtitle="Baca sahaja. Dikuatkuasakan oleh API." />
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-bg text-xs uppercase text-text-3"><tr><th className="px-4 py-2 text-left">Kebenaran</th>{Object.values(ROLE_LABEL).map((r) => <th key={r} className="px-4 py-2 text-center">{r}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{MATRIX.map(([l, ...v]) => <tr key={l}><td className="px-4 py-2.5">{l}</td>{v.map((x, i) => <td key={i} className="px-4 py-2.5 text-center">{x ? <Check className="mx-auto size-4 text-ok" aria-label="Ya" /> : <Minus className="mx-auto size-4 text-sand" aria-label="Tidak" />}</td>)}</tr>)}</tbody></table></div>
        </Card>
      )}
      <Modal open={invite} onClose={() => setInvite(false)} title="Jemput pengguna" footer={<><Button variant="ghost" onClick={() => setInvite(false)}>Batal</Button><Button loading={inv.isPending} disabled={!form.name || !form.email} onClick={() => inv.mutate(undefined)}>Hantar jemputan</Button></>}>
        <div className="space-y-4">
          <TextField label="Nama" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="E-mel" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <SelectField label="Peranan" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as User['role'] })}>
            <option value="penganjur">Penganjur</option><option value="agen">Agen</option><option value="pelaksana">Pelaksana</option>
          </SelectField>
          {form.role !== 'penganjur' && <TextField label={form.role === 'agen' ? 'Kod agen' : 'ID pelaksana'} value={form.linkedId} onChange={(e) => setForm({ ...form, linkedId: e.target.value })} placeholder={form.role === 'agen' ? 'KGS01' : 'imp-kh'} />}
        </div>
      </Modal>
    </>
  )
}
