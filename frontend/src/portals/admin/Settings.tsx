import { useEffect, useState } from 'react'
import { KeyRound, Palette } from 'lucide-react'
import { api, ApiError, type Branding, type Settings } from '@/api'
import { ImageField } from '@/components/editors'
import { LogoMark } from '@/components/domain'
import { brand } from '@/brand'
import { HEX_RE, INK, THEME_PRESETS, WHITE, contrast, themeProblems, themeVars } from '@/lib/color'
import { queryClient, useApi } from '@/app/query'
import { applyTheme } from '@/app/theme'
import { Seo } from '@/components/Seo'
import { OtpInput } from '@/components/inputs'
import { Alert, Button, Card, CardHeader, ErrorState, Modal, PageHeader, SkeletonPage, Tabs, TextArea, TextField, Toggle, btnClass, cx, toast } from '@/components/ui'

type Tab = 'bayaran' | 'platform' | 'jenama'

function Chip({ ok, label }: { ok: boolean; label: string }) {
  return <span className={cx('rounded-full px-2.5 py-1 text-xs font-bold', ok ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn')}>{label} {ok ? '✓' : 'perlu tindakan'}</span>
}

export default function SettingsPage() {
  const q = useApi(['settings'], api.settings.getSettings)
  const [tab, setTab] = useState<Tab>('bayaran')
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
      const saved = await api.settings.updateSettings(group, s[group], confirm)
      // Apply at once: ThemeSync's query may have been detached by a persona switch (queryClient.clear()).
      if (group === 'branding') applyTheme(saved.branding.colors)
      queryClient.invalidateQueries()
      toast.ok('Tetapan disimpan dan direkodkan dalam log audit')
      setConfirmOpen(false); setCode('')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'VALIDATION_ERROR' && e.fields) setErr(Object.values(e.fields).join(' '))
      else if (e instanceof ApiError && e.code === 'CONFIRMATION_REQUIRED') { setConfirmOpen(true); if (confirm) setErr('Kod pengesahan tidak betul.') }
      else setErr(e instanceof Error ? e.message : 'Ralat')
    } finally { setBusy(false) }
  }
  const up = <K extends keyof Settings>(g: K, patch: Partial<Settings[K]>) => setS({ ...s, [g]: { ...s[g], ...patch } })

  return (
    <>
      <Seo title="Tetapan · Platform Admin" noindex />
      <PageHeader title="Tetapan" subtitle="Semua perubahan direkodkan dalam log audit." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ id: 'bayaran', label: 'Bayaran' }, { id: 'platform', label: 'Platform' }, { id: 'jenama', label: 'Jenama' }]} />
      {err && !confirmOpen && <Alert tone="bad" className="mb-4">{err}</Alert>}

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
          <Card><CardHeader title="Butiran penganjur (dipaparkan kepada umum)" subtitle="Organisasi di sebalik platform. Nama mesti sama dengan entiti berdaftar yang menerima bayaran." />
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

      {tab === 'jenama' && <BrandingTab value={s.branding} onChange={(b) => setS({ ...s, branding: b })} busy={busy} onSave={() => save('branding')} />}

      <Modal open={confirmOpen} onClose={() => { setConfirmOpen(false); setErr(null) }} title="Sahkan perubahan tetapan bayaran" footer={<><Button variant="ghost" onClick={() => setConfirmOpen(false)}>Batal</Button><Button loading={busy} disabled={code.length !== 6} onClick={() => save('payment', code)}>Sahkan & simpan</Button></>}>
        <p className="mb-4 text-sm text-text-2">Kod pengesahan telah dihantar ke e-mel admin. Demo: <strong className="font-mono">123456</strong>.</p>
        <OtpInput value={code} onChange={setCode} error={!!err} />
        {err && <p className="field-error">{err}</p>}
      </Modal>
    </>
  )
}

function ContrastBadge({ fg, bg, label }: { fg: string; bg: string; label: string }) {
  const ok = HEX_RE.test(bg) && contrast(fg, bg) >= 4.5
  return <span className={cx('rounded-full px-2.5 py-1 text-xs font-bold', ok ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>{label} {HEX_RE.test(bg) ? `${contrast(fg, bg).toFixed(1)}:1` : '–'} {ok ? '✓' : '✗'}</span>
}

function ColorInput({ label, value, onChange, error, fg, fgLabel }: { label: string; value: string; onChange: (v: string) => void; error?: string; fg: string; fgLabel: string }) {
  return (
    <div>
      <p className="field-label">{label}</p>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label}, pemilih warna`} value={HEX_RE.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-12 w-14 shrink-0 cursor-pointer rounded-field border border-line bg-white p-1" />
        <input aria-label={`${label}, kod hex`} className={cx('field font-mono uppercase', error ? 'border-bad' : '')} value={value} maxLength={7} onChange={(e) => onChange(e.target.value.trim())} />
      </div>
      <div className="mt-2"><ContrastBadge fg={fg} bg={value} label={fgLabel} /></div>
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

/** Admin → Tetapan → Jenama: theme colours (with WCAG contrast checks and live preview) and logos. */
function BrandingTab({ value: b, onChange, busy, onSave }: { value: Branding; onChange: (b: Branding) => void; busy: boolean; onSave: () => void }) {
  const problems = themeProblems(b.colors)
  const setColor = (k: keyof Branding['colors'], v: string) => onChange({ ...b, preset: 'custom', colors: { ...b.colors, [k]: v } })
  const previewVars = Object.keys(problems).length ? {} : themeVars(b.colors)
  return (
    <div className="space-y-5">
      <Card><CardHeader title="Warna tema" subtitle="Tiga warna asas; rona gelap dan cerah dijana secara automatik. Teks mesti mencapai kontras 4.5:1 (WCAG AA)." action={<Palette className="size-5 text-forest" />} />
        <div className="grid gap-6 p-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pratetap tema">
              {THEME_PRESETS.map((p) => (
                <button key={p.id} type="button" onClick={() => onChange({ ...b, preset: p.id, colors: { ...p.colors } })} className={cx('flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-bold', b.preset === p.id ? 'border-forest bg-soft text-forest' : 'border-line bg-white text-text-2 hover:border-forest')}>
                  <span className="flex" aria-hidden>{[p.colors.primary, p.colors.accent, p.colors.secondary].map((c) => <span key={c} className="-mr-1 size-4 rounded-full border-2 border-white" style={{ background: c }} />)}</span>
                  <span className="ml-1">{p.label}</span>
                </button>
              ))}
              {b.preset === 'custom' && <span className="flex min-h-11 items-center rounded-full border border-forest bg-soft px-3 text-sm font-bold text-forest">Tersuai</span>}
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              <ColorInput label="Utama (butang, pengepala)" value={b.colors.primary} onChange={(v) => setColor('primary', v)} error={problems.primary} fg={WHITE} fgLabel="Teks putih" />
              <ColorInput label="Aksen (butang utama, ikon)" value={b.colors.accent} onChange={(v) => setColor('accent', v)} error={problems.accent} fg={INK} fgLabel="Teks gelap" />
              <ColorInput label="Sekunder (tajuk kedua, lencana)" value={b.colors.secondary} onChange={(v) => setColor('secondary', v)} error={problems.secondary} fg={WHITE} fgLabel="Teks putih" />
            </div>
          </div>
          <div style={previewVars as React.CSSProperties} className="overflow-hidden rounded-card border border-line" aria-label="Pratonton tema">
            <div className="flex items-center gap-2 bg-forest px-4 py-3 text-white"><LogoMark light className="size-7" /><span className="font-display font-bold">{brand.name}</span></div>
            <div className="space-y-3 bg-bg p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-plum">Aidiladha 1448H</p>
              <p className="font-display text-xl font-bold leading-tight text-forest">Qurban anda <span className="text-plum">sampai ke yang memerlukan</span></p>
              <div className="flex flex-wrap gap-2"><span className={btnClass('accent', 'sm')}>Sertai program</span><span className={btnClass('primary', 'sm')}>Semak status</span></div>
              <span className="inline-flex rounded-full bg-plum-soft px-2.5 py-1 text-xs font-bold text-plum">Lencana sekunder</span>
            </div>
          </div>
        </div>
      </Card>
      <Card><CardHeader title="Logo" subtitle="PNG lutsinar atau SVG, sebaiknya 1024 px. Tanpa logo, tanda terbina dalam dan nama platform dipaparkan." />
        <div className="grid gap-5 p-5 md:grid-cols-3">
          <ImageField label={`Logo platform (${brand.name})`} value={b.platformLogoUrl} onChange={(v) => onChange({ ...b, platformLogoUrl: v })} purpose="logo" aspect="aspect-[3/1]" accept="image/png,image/svg+xml,image/webp,image/jpeg" hint="Pengepala laman, portal dan sijil" />
          <ImageField label="Logo platform untuk latar gelap" value={b.platformLogoLightUrl} onChange={(v) => onChange({ ...b, platformLogoLightUrl: v })} purpose="logo" aspect="aspect-[3/1]" dark accept="image/png,image/svg+xml,image/webp" hint="Kaki laman, bar sisi portal dan poster ejen" />
          <ImageField label="Logo organisasi penganjur" value={b.orgLogoUrl} onChange={(v) => onChange({ ...b, orgLogoUrl: v })} purpose="logo" aspect="aspect-square" accept="image/png,image/svg+xml,image/webp,image/jpeg" hint="Profil organisasi, blok penganjur dan sijil. Logo semasa ialah salinan sementara daripada PDF profil; minta fail asal." />
        </div>
      </Card>
      <div className="flex justify-end"><Button loading={busy} disabled={!!Object.keys(problems).length} onClick={onSave}>Simpan jenama</Button></div>
    </div>
  )
}
