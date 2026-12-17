import { useEffect, useState } from 'react'
import { KeyRound, Save } from 'lucide-react'
import { api, ApiError, type Settings } from '@/api'
import { queryClient, useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { OtpInput } from '@/components/inputs'
import { Alert, Button, Card, CardHeader, Checkbox, ErrorState, Modal, PageHeader, SelectField, SkeletonPage, Tabs, TextArea, TextField, Toggle, cx, toast } from '@/components/ui'

type Tab = 'keahlian' | 'bayaran' | 'platform'

function Chip({ ok, label }: { ok: boolean; label: string }) {
  return <span className={cx('rounded-full px-2.5 py-1 text-xs font-bold', ok ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn')}>{label} {ok ? '✓' : 'perlu tindakan'}</span>
}

export default function SettingsPage() {
  const q = useApi(['settings'], api.settings.getSettings)
  const [tab, setTab] = useState<Tab>('keahlian')
  const [s, setS] = useState<Settings | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (q.data) setS(structuredClone(q.data)) }, [q.data])
  if (q.isLoading || !s) return q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <SkeletonPage />

  const save = async <K extends keyof Settings>(group: K, confirm?: string) => {
    setBusy(true); setErr(null)
    try {
      await api.settings.updateSettings(group, s[group], confirm)
      queryClient.invalidateQueries()
      toast.ok('Tetapan disimpan dan direkodkan dalam log audit')
      setConfirmOpen(false); setCode('')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONFIRMATION_REQUIRED') { setConfirmOpen(true); if (confirm) setErr('Kod pengesahan tidak betul.') }
      else setErr(e instanceof Error ? e.message : 'Ralat')
    } finally { setBusy(false) }
  }
  const up = <K extends keyof Settings>(g: K, patch: Partial<Settings[K]>) => setS({ ...s, [g]: { ...s[g], ...patch } })

  return (
    <>
      <Seo title="Tetapan · Platform Admin" noindex />
      <PageHeader title="Tetapan" subtitle="Semua perubahan direkodkan dalam log audit." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ id: 'keahlian', label: 'Keahlian' }, { id: 'bayaran', label: 'Bayaran' }, { id: 'platform', label: 'Platform' }]} />
      {err && !confirmOpen && <Alert tone="bad" className="mb-4">{err}</Alert>}

      {tab === 'keahlian' && (
        <Card><CardHeader title="Pengesahan keahlian" />
          <div className="grid gap-5 p-5 md:grid-cols-2">
            <TextField label="Format nombor keahlian (regex)" className="font-mono" value={s.membership.numberRegex} onChange={(e) => up('membership', { numberRegex: e.target.value })} hint="Format sementara sehingga ANGKASA mengesahkan format sebenar" />
            <SelectField label="Saluran OTP" value={s.membership.otpChannel} onChange={(e) => up('membership', { otpChannel: e.target.value as 'email' })}><option value="email">E-mel</option><option value="sms" disabled>SMS (akan datang)</option></SelectField>
            <TextField label="Maksimum cubaan gagal" type="number" min={3} max={10} value={s.membership.maxFailedAttempts} onChange={(e) => up('membership', { maxFailedAttempts: Number(e.target.value) })} />
            <TextField label="Tempoh sekatan (minit)" type="number" min={5} value={s.membership.lockoutMinutes} onChange={(e) => up('membership', { lockoutMinutes: Number(e.target.value) })} />
            <Checkbox checked={s.membership.icRequired} onChange={(v) => up('membership', { icRequired: v })} label="No. kad pengenalan juga diperlukan" description="Disyorkan. Nombor keahlian sahaja mudah diteka." />
            <div><p className="field-label">Mod pengesahan</p><p className="text-sm">Senarai diimport <span className="ml-1 rounded-full bg-soft px-2 py-0.5 text-xs font-bold text-forest">API ANGKASA akan datang</span></p></div>
          </div>
          <div className="border-t border-line p-4"><Button icon={<Save className="size-4" />} loading={busy} onClick={() => save('membership')}>Simpan</Button></div>
        </Card>
      )}

      {tab === 'bayaran' && (
        <Card><CardHeader title="Bayaran" subtitle="Tetapan sensitif: perlu kod pengesahan untuk menyimpan." action={<KeyRound className="size-5 text-forest" />} />
          <div className="grid gap-5 p-5 md:grid-cols-2">
            <TextField label="Nama penerima bayaran" value={s.payment.recipientName} onChange={(e) => up('payment', { recipientName: e.target.value })} hint="Dipaparkan di halaman bayaran dan resit" />
            <TextField label="Gerbang bayaran" value={s.payment.gateway} onChange={(e) => up('payment', { gateway: e.target.value })} hint="Pemegang tempat: ToyyibPay atau Billplz, belum dipilih" />
            <div className="flex items-center justify-between rounded-xl border border-line p-4"><span><span className="font-bold">FPX</span><span className="block text-xs text-text-3">Perbankan dalam talian</span></span><Toggle label="FPX" checked={s.payment.fpxEnabled} onChange={(v) => up('payment', { fpxEnabled: v })} /></div>
            <div className="flex items-center justify-between rounded-xl border border-line p-4"><span><span className="font-bold">DuitNow QR</span><span className="block text-xs text-text-3">Aplikasi bank & e-dompet</span></span><Toggle label="DuitNow QR" checked={s.payment.duitnowEnabled} onChange={(v) => up('payment', { duitnowEnabled: v })} /></div>
            <TextField label="Tempoh sah pautan bayaran (jam)" type="number" value={s.payment.linkValidityHours} onChange={(e) => up('payment', { linkValidityHours: Number(e.target.value) })} />
            <div className="flex items-center justify-between rounded-xl border border-line p-4"><span><span className="font-bold">Mod {s.payment.gatewayMode === 'sandbox' ? 'sandbox' : 'live'}</span><span className="block text-xs text-text-3">Simulasi; tiada gerbang sebenar disambungkan</span></span><Toggle label="Mod live" checked={s.payment.gatewayMode === 'live'} onChange={(v) => up('payment', { gatewayMode: v ? 'live' : 'sandbox' })} /></div>
            <Alert className="md:col-span-2">Bayaran penuh sahaja. Tiada pilihan ansuran.</Alert>
          </div>
          <div className="border-t border-line p-4"><Button icon={<KeyRound className="size-4" />} loading={busy} onClick={() => { setErr(null); setConfirmOpen(true) }}>Simpan dengan pengesahan</Button></div>
        </Card>
      )}

      {tab === 'platform' && (
        <div className="space-y-5">
          <Card><CardHeader title="Butiran penganjur (dipaparkan kepada umum)" />
            <div className="grid gap-5 p-5 md:grid-cols-2">
              <TextField label="Nama penganjur" value={s.organiser.name} onChange={(e) => up('organiser', { name: e.target.value })} />
              <TextField label="No. pendaftaran" value={s.organiser.registrationNo} onChange={(e) => up('organiser', { registrationNo: e.target.value })} />
              <TextField label="No. lesen kutipan" value={s.organiser.licenceNo} onChange={(e) => up('organiser', { licenceNo: e.target.value })} />
              <TextField label="Alamat" value={s.organiser.address} onChange={(e) => up('organiser', { address: e.target.value })} />
              <TextField label="E-mel" value={s.organiser.email} onChange={(e) => up('organiser', { email: e.target.value })} />
              <TextField label="Telefon" value={s.organiser.phone} onChange={(e) => up('organiser', { phone: e.target.value })} />
            </div>
            <div className="border-t border-line p-4"><Button loading={busy} onClick={() => save('organiser')}>Simpan butiran penganjur</Button></div>
          </Card>
          <Card><CardHeader title="Hubungan & notis" />
            <div className="space-y-5 p-5">
              <TextField label="Nombor WhatsApp" value={s.contact.whatsappNumber} onChange={(e) => up('contact', { whatsappNumber: e.target.value })} hint="Format antarabangsa tanpa +, cth. 60123456789" />
              <TextArea label="Teks anti-penipuan" value={s.contact.antiScamText} onChange={(e) => up('contact', { antiScamText: e.target.value })} />
            </div>
            <div className="border-t border-line p-4"><Button loading={busy} onClick={() => save('contact')}>Simpan</Button></div>
          </Card>
          <Card><CardHeader title="Musim & e-mel" />
            <div className="grid gap-5 p-5 md:grid-cols-3">
              <TextField label="Label musim" value={s.platform.seasonLabel} onChange={(e) => up('platform', { seasonLabel: e.target.value })} />
              <TextField label="Musim bermula" type="date" value={s.platform.seasonStart} onChange={(e) => up('platform', { seasonStart: e.target.value })} />
              <TextField label="Musim tamat" type="date" value={s.platform.seasonEnd} onChange={(e) => up('platform', { seasonEnd: e.target.value })} />
              <div className="md:col-span-3"><p className="field-label">Status pengirim e-mel (korbankasih.com)</p><div className="flex flex-wrap gap-2"><Chip ok={s.platform.emailSender.spf} label="SPF" /><Chip ok={s.platform.emailSender.dkim} label="DKIM" /><Chip ok={s.platform.emailSender.dmarc} label="DMARC" /></div></div>
            </div>
            <div className="border-t border-line p-4"><Button loading={busy} onClick={() => save('platform')}>Simpan</Button></div>
          </Card>
        </div>
      )}

      <Modal open={confirmOpen} onClose={() => { setConfirmOpen(false); setErr(null) }} title="Sahkan perubahan tetapan bayaran" footer={<><Button variant="ghost" onClick={() => setConfirmOpen(false)}>Batal</Button><Button loading={busy} disabled={code.length !== 6} onClick={() => save('payment', code)}>Sahkan & simpan</Button></>}>
        <p className="mb-4 text-sm text-text-2">Kod pengesahan telah dihantar ke e-mel admin. Demo: <strong className="font-mono">123456</strong>.</p>
        <OtpInput value={code} onChange={setCode} error={!!err} />
        {err && <p className="field-error">{err}</p>}
      </Modal>
    </>
  )
}
