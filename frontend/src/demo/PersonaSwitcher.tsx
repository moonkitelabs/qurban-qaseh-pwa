import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BookOpen, ChevronDown, FlaskConical, RotateCcw, X } from 'lucide-react'
import { api, useSession, API_MODE } from '@/api'
import type { PersonaId } from '@/api/mock/demo'
import { queryClient } from '@/app/query'
import { clearReferral, setReferralNotice } from '@/lib/referral'
import { clearQueue } from '@/portals/pelaksana/queue'
import { cx, toast } from '@/components/ui'

export const PERSONAS: { id: PersonaId; label: string; sub: string; home: string }[] = [
  { id: 'pelanggan-tetamu', label: 'Pelanggan (tetamu)', sub: 'Tempah tanpa akaun', home: '/' },
  { id: 'pelanggan-siti', label: 'Pelanggan (berulang)', sub: 'Siti Aminah · Tempahan saya', home: '/tempahan-saya' },
  { id: 'admin', label: 'Platform Admin', sub: 'Farah Nadia', home: '/admin' },
  { id: 'penganjur', label: 'Penganjur', sub: 'Hafiz bin Rahman', home: '/penganjur' },
  { id: 'agen-kgs01', label: 'Agen KGS01', sub: 'Koperasi Guru Selangor Berhad', home: '/agen' },
  { id: 'agen-maf03', label: 'Agen MAF03', sub: 'Qariah Masjid Al-Falah Shah Alam', home: '/agen' },
  { id: 'pelaksana-kh', label: 'Pelaksana', sub: 'Kemboja partner', home: '/pelaksana' },
]

export function currentPersona(s: { role: string | null; subjectId: string | null }): PersonaId {
  if (!s.role) return 'pelanggan-tetamu'
  if (s.role === 'pelanggan') return 'pelanggan-siti'
  if (s.role === 'agen') return s.subjectId === 'MAF03' ? 'agen-maf03' : 'agen-kgs01'
  if (s.role === 'pelaksana') return 'pelaksana-kh'
  return s.role as PersonaId
}

export async function switchPersona(id: PersonaId) {
  await api.demo.demoLogin(id)
  queryClient.clear()
}

export async function resetDemoData() {
  await api.demo.resetDemo()
  await api.demo.demoLogin('pelanggan-tetamu')
  clearReferral()
  setReferralNotice(null)
  await clearQueue()
  localStorage.removeItem('kk-pelaksana-online')
  queryClient.clear()
}

export function PersonaSwitcher() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const s = useSession()
  const nav = useNavigate()
  const loc = useLocation()
  const cur = currentPersona(s)
  const phone = loc.pathname.startsWith('/pelaksana')
  const label = PERSONAS.find((p) => p.id === cur)?.label ?? 'Pelanggan (tetamu)'
  if (loc.pathname.startsWith('/sijil') || loc.pathname.includes('/cetak')) return null
  return (
    <div className={cx('no-print fixed z-[55]', phone ? 'bottom-20 right-3 flex flex-col items-end' : cx('left-3', loc.pathname.startsWith('/p/') ? 'bottom-24 lg:bottom-3' : 'bottom-3'))}>
      {open && (
        <div className="mb-2 w-72 overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-ink px-4 py-3 text-white">
            <div><p className="text-sm font-extrabold">Mod demo</p><p className="text-xs text-white/70">Tukar persona · data sampel {API_MODE === 'http' ? '(API)' : '(pelayar)'}</p></div>
            <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full hover:bg-white/10" aria-label="Tutup mod demo"><X className="size-4" /></button>
          </div>
          <ul className="max-h-[50vh] overflow-y-auto p-1.5">
            {PERSONAS.map((p) => (
              <li key={p.id}>
                <button type="button" disabled={busy} onClick={async () => { setBusy(true); await switchPersona(p.id); setBusy(false); setOpen(false); nav(p.home); toast.info(`Persona: ${p.label}`) }}
                  className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-soft', cur === p.id && 'bg-soft')}>
                  <span className={cx('size-2.5 shrink-0 rounded-full', cur === p.id ? 'bg-ok' : 'bg-sand')} aria-hidden />
                  <span className="min-w-0"><span className="block text-sm font-bold text-ink">{p.label}</span><span className="block truncate text-xs text-text-3">{p.sub}</span></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-1.5 border-t border-line p-2">
            <Link to="/demo" onClick={() => setOpen(false)} className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-bold text-forest hover:bg-soft"><BookOpen className="size-4" /> Panduan demo</Link>
            <button type="button" disabled={busy} onClick={async () => { if (!confirm('Pulihkan semua data demo kepada asal? Semua perubahan akan hilang.')) return; setBusy(true); await resetDemoData(); setBusy(false); setOpen(false); nav('/'); toast.ok('Data demo dipulihkan') }}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-bold text-bad hover:bg-bad-bg"><RotateCcw className="size-4" /> Reset data demo</button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Mod demo · ${label}`}
        className={cx('flex min-h-11 items-center gap-2 rounded-full border-2 border-dashed border-forest-muted bg-white/95 text-sm font-bold text-ink shadow-lg backdrop-blur hover:border-forest', phone ? 'size-11 justify-center' : 'max-sm:size-11 max-sm:justify-center sm:px-3.5')}>
        <FlaskConical className="size-4 shrink-0 text-forest" aria-hidden />
        <span className={cx('items-center gap-2', phone ? 'hidden' : 'hidden sm:flex')}>Mod demo · <span className="max-w-28 truncate text-forest">{label}</span>
          <ChevronDown className={cx('size-4 transition-transform', open && 'rotate-180')} aria-hidden /></span>
      </button>
    </div>
  )
}
