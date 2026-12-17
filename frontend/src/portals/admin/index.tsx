import { Route, Routes } from 'react-router'
import { Activity, BadgeCheck, LayoutDashboard, Percent, Receipt, ScrollText, Settings, ShieldCheck, Store, UserCog, Users } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { PortalLayout } from '@/app/layouts/PortalLayout'
import NotFound from '@/portals/public/NotFound'
import Dashboard from './Dashboard'
import Members from './Members'
import Verifications from './Verifications'
import Approvals from './Approvals'
import { AgentDetailPage, AgentsPage } from './Agents'
import Commission from './Commission'
import Transactions from './Transactions'
import UsersPage from './Users'
import SettingsPage from './Settings'
import Audit from './Audit'

export default function AdminRoutes() {
  const apps = useApi(['applications'], api.agents.listApplications)
  const nav = [
    { to: '/admin', end: true, label: 'Papan pemuka', icon: <LayoutDashboard className="size-5" /> },
    { to: '/admin/ahli', label: 'Ahli ANGKASA', icon: <Users className="size-5" /> },
    { to: '/admin/pengesahan', label: 'Log pengesahan', icon: <BadgeCheck className="size-5" /> },
    { to: '/admin/kelulusan', label: 'Kelulusan agen', icon: <ShieldCheck className="size-5" />, badge: apps.data?.length },
    { to: '/admin/agen', label: 'Agen', icon: <Store className="size-5" /> },
    { to: '/admin/komisen', label: 'Komisen', icon: <Percent className="size-5" /> },
    { to: '/admin/transaksi', label: 'Transaksi', icon: <Receipt className="size-5" /> },
    { to: '/admin/pengguna', label: 'Pengguna & peranan', icon: <UserCog className="size-5" /> },
    { to: '/admin/tetapan', label: 'Tetapan', icon: <Settings className="size-5" /> },
    { to: '/admin/audit', label: 'Log audit', icon: <ScrollText className="size-5" /> },
  ]
  return (
    <Routes>
      <Route element={<PortalLayout roleLabel="Platform Admin" nav={nav} orgLine={<span className="inline-flex items-center gap-1"><Activity className="size-3" />Korban Kasih</span>} />}>
        <Route index element={<Dashboard />} />
        <Route path="ahli" element={<Members />} />
        <Route path="pengesahan" element={<Verifications />} />
        <Route path="kelulusan" element={<Approvals />} />
        <Route path="agen" element={<AgentsPage />} />
        <Route path="agen/:code" element={<AgentDetailPage />} />
        <Route path="komisen" element={<Commission />} />
        <Route path="transaksi" element={<Transactions />} />
        <Route path="pengguna" element={<UsersPage />} />
        <Route path="tetapan" element={<SettingsPage />} />
        <Route path="audit" element={<Audit />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
