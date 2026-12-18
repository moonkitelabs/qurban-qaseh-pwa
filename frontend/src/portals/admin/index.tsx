import { Route, Routes } from 'react-router'
import { Activity, LayoutDashboard, PanelsTopLeft, Percent, Receipt, ScrollText, Settings, ShieldCheck, Store, UserCog, Users } from 'lucide-react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { PortalLayout } from '@/app/layouts/PortalLayout'
import { brand } from '@/brand'
import NotFound from '@/portals/public/NotFound'
import Dashboard from './Dashboard'
import Approvals from './Approvals'
import { AgentDetailPage, AgentsPage } from './Agents'
import Commission from './Commission'
import Transactions from './Transactions'
import UsersPage from './Users'
import SettingsPage from './Settings'
import Audit from './Audit'
import AgentPages, { pendingPageReviews } from './AgentPages'

import { CustomersPage } from '@/portals/shared/Customers'

export default function AdminRoutes() {
  const apps = useApi(['applications'], api.agents.listApplications)
  const pages = useApi(['agent-page-reviews'], () => api.agentPages.listAgentPagesForReview())
  const nav = [
    { to: '/admin', end: true, label: 'Papan pemuka', icon: <LayoutDashboard className="size-5" /> },
    { to: '/admin/kelulusan', label: 'Kelulusan ejen', icon: <ShieldCheck className="size-5" />, badge: apps.data?.length },
    { to: '/admin/halaman-ejen', label: `Halaman ${brand.agentLabel.toLowerCase()}`, icon: <PanelsTopLeft className="size-5" />, badge: pendingPageReviews(pages.data) || undefined },
    { to: '/admin/agen', label: 'Ejen', icon: <Store className="size-5" /> },
    { to: '/admin/komisen', label: 'Komisen', icon: <Percent className="size-5" /> },
    { to: '/admin/transaksi', label: 'Transaksi', icon: <Receipt className="size-5" /> },
    { to: '/admin/pelanggan', label: 'Pelanggan', icon: <Users className="size-5" /> },
    { to: '/admin/pengguna', label: 'Pengguna & peranan', icon: <UserCog className="size-5" /> },
    { to: '/admin/tetapan', label: 'Tetapan', icon: <Settings className="size-5" /> },
    { to: '/admin/audit', label: 'Log audit', icon: <ScrollText className="size-5" /> },
  ]
  return (
    <Routes>
      <Route element={<PortalLayout roleLabel="Platform Admin" nav={nav} orgLine={<span className="inline-flex items-center gap-1"><Activity className="size-3" />{brand.name}</span>} />}>
        <Route index element={<Dashboard />} />
        <Route path="kelulusan" element={<Approvals />} />
        <Route path="halaman-ejen" element={<AgentPages />} />
        <Route path="agen" element={<AgentsPage />} />
        <Route path="agen/:code" element={<AgentDetailPage />} />
        <Route path="komisen" element={<Commission />} />
        <Route path="transaksi" element={<Transactions />} />
        <Route path="pelanggan" element={<CustomersPage mode="admin" />} />
        <Route path="pengguna" element={<UsersPage />} />
        <Route path="tetapan" element={<SettingsPage />} />
        <Route path="audit" element={<Audit />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
