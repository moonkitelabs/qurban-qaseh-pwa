import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Lock } from 'lucide-react'
import { api, useSession, type Role } from '@/api'
import { Button, ButtonLink } from '@/components/ui'
import { Logo } from '@/components/domain'
import type { PersonaId } from '@/api/mock/demo'
import { queryClient } from './query'

const roleInfo: Record<Exclude<Role, 'pelanggan'>, { label: string; personas: { id: PersonaId; label: string }[] }> = {
  admin: { label: 'Platform Admin', personas: [{ id: 'admin', label: 'Masuk sebagai Platform Admin' }] },
  penganjur: { label: 'Penganjur', personas: [{ id: 'penganjur', label: 'Masuk sebagai Penganjur' }] },
  agen: { label: 'Agen (organisasi)', personas: [{ id: 'agen-kgs01', label: 'Masuk sebagai Agen KGS01' }, { id: 'agen-maf03', label: 'Masuk sebagai Agen MAF03' }] },
  pelaksana: { label: 'Pelaksana', personas: [{ id: 'pelaksana-kh', label: 'Sign in as Kemboja partner' }] },
}

export function RequireRole({ role, children }: { role: Exclude<Role, 'pelanggan'>; children: ReactNode }) {
  const s = useSession()
  const nav = useNavigate()
  const loc = useLocation()
  if (s.role === role) return <>{children}</>
  if (role === 'pelaksana') return <Navigate to="/pelaksana/log-masuk" replace />
  const info = roleInfo[role]
  return (
    <div className="grid min-h-screen place-items-center bg-bg p-4">
      <div className="w-full max-w-md rounded-card border border-line bg-white p-6 text-center sm:p-8">
        <Logo className="justify-center" />
        <div className="mx-auto mt-6 grid size-12 place-items-center rounded-2xl bg-soft text-forest"><Lock className="size-6" aria-hidden /></div>
        <h1 className="mt-4 text-xl font-extrabold">Portal {info.label}</h1>
        <p className="mt-2 text-sm text-text-2">Bahagian ini hanya untuk pengguna berperanan <strong>{info.label}</strong>. Dalam sistem sebenar, pengguna log masuk dengan e-mel dan kata laluan{role === 'admin' ? ' serta pengesahan dua langkah' : ''}.</p>
        <div className="mt-6 space-y-2">
          {info.personas.map((p) => (
            <Button key={p.id} className="w-full" onClick={async () => { await api.demo.demoLogin(p.id); queryClient.clear(); nav(loc.pathname, { replace: true }) }}>{p.label} (demo)</Button>
          ))}
          <ButtonLink to="/" variant="ghost" className="w-full">Kembali ke laman utama</ButtonLink>
        </div>
      </div>
    </div>
  )
}
