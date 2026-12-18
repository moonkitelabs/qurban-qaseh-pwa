import { Route, Routes } from 'react-router'
import { Beef, BookOpenCheck, Building2, ClipboardList, FileCheck2, Globe2, HandCoins, LayoutDashboard, Store, Truck, Users } from 'lucide-react'
import { api } from '@/api'
import { useApi, usePublicSettings } from '@/app/query'
import { brand } from '@/brand'
import { PortalLayout } from '@/app/layouts/PortalLayout'
import { PayoutStatementPage } from '@/components/PayoutStatementView'
import NotFound from '@/portals/public/NotFound'
import Dashboard from './Dashboard'
import { ProgrammeForm, ProgrammesPage } from './Programmes'
import { AnimalsPage, LafazPage } from './Animals'
import { AllocationPage } from './Allocation'
import BookingsPage from './Bookings'
import AgentPerformancePage from './AgentPerformance'
import PayoutsPage from './Payouts'
import ImplementersPage from './Implementers'
import ReportsPage from './Reports'
import { CustomersPage } from '@/portals/shared/Customers'
import OrganisationProfilePage from './Profile'
import ClosingKitEditorPage from './ClosingKitEditor'

export default function PenganjurRoutes() {
  const reports = useApi(['reports'], api.reports.listReports)
  const pending = reports.data?.filter((r) => !r.reviewed).length
  const settings = usePublicSettings()
  const nav = [
    { to: '/penganjur', end: true, label: 'Papan pemuka', icon: <LayoutDashboard className="size-5" /> },
    { to: '/penganjur/program', label: 'Program', icon: <Globe2 className="size-5" /> },
    { to: '/penganjur/haiwan', label: 'Haiwan', icon: <Beef className="size-5" /> },
    { to: '/penganjur/tempahan', label: 'Tempahan', icon: <ClipboardList className="size-5" /> },
    { to: '/penganjur/pelanggan', label: 'Pelanggan', icon: <Users className="size-5" /> },
    { to: '/penganjur/agen', label: `Prestasi ${brand.agentLabel.toLowerCase()}`, icon: <Store className="size-5" /> },
    { to: '/penganjur/kit-ejen', label: `Kit ${brand.agentLabel.toLowerCase()}`, icon: <BookOpenCheck className="size-5" /> },
    { to: '/penganjur/bayaran', label: 'Bayaran komisen', icon: <HandCoins className="size-5" /> },
    { to: '/penganjur/pelaksana', label: 'Pelaksana', icon: <Truck className="size-5" /> },
    { to: '/penganjur/laporan', label: 'Laporan agihan', icon: <FileCheck2 className="size-5" />, badge: pending || undefined },
    { to: '/penganjur/profil', label: 'Profil organisasi', icon: <Building2 className="size-5" /> },
  ]
  return (
    <Routes>
      <Route element={<PortalLayout roleLabel="Penganjur" nav={nav} orgLine={settings.data?.organiser.name ?? brand.organiser.name} />}>
        <Route index element={<Dashboard />} />
        <Route path="program" element={<ProgrammesPage />} />
        <Route path="program/baru" element={<ProgrammeForm />} />
        <Route path="program/:id" element={<ProgrammeForm />} />
        <Route path="haiwan" element={<AnimalsPage />} />
        <Route path="haiwan/:tag" element={<AllocationPage />} />
        <Route path="haiwan/:tag/lafaz" element={<LafazPage />} />
        <Route path="tempahan" element={<BookingsPage />} />
        <Route path="pelanggan" element={<CustomersPage mode="penganjur" />} />
        <Route path="agen" element={<AgentPerformancePage />} />
        <Route path="bayaran" element={<PayoutsPage />} />
        <Route path="bayaran/:id" element={<PayoutStatementPage back="/penganjur/bayaran" />} />
        <Route path="pelaksana" element={<ImplementersPage />} />
        <Route path="laporan" element={<ReportsPage />} />
        <Route path="profil" element={<OrganisationProfilePage />} />
        <Route path="kit-ejen" element={<ClosingKitEditorPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
