import { Route, Routes } from 'react-router'
import { BookOpenCheck, HandCoins, PanelsTopLeft, LayoutDashboard, Link as LinkIcon, Megaphone, Receipt, UserRound } from 'lucide-react'
import { brand } from '@/brand'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { PortalLayout } from '@/app/layouts/PortalLayout'
import { PayoutStatementPage } from '@/components/PayoutStatementView'
import { Alert, ErrorState, SkeletonPage } from '@/components/ui'
import NotFound from '@/portals/public/NotFound'
import Dashboard from './Dashboard'
import LinksPage from './Links'
import PromoPage from './Promo'
import TransactionsPage from './Transactions'
import PayoutsPage from './Payouts'
import ProfilePage from './Profile'
import PendingPage from './Pending'
import KitPage from './Kit'
import MyPage from './MyPage'

const NAV = [
  { to: '/agen', end: true, label: 'Papan pemuka', icon: <LayoutDashboard className="size-5" /> },
  { to: '/agen/halaman', label: 'Halaman saya', icon: <PanelsTopLeft className="size-5" /> },
  { to: '/agen/pautan', label: 'Pautan & QR', icon: <LinkIcon className="size-5" /> },
  { to: '/agen/promosi', label: 'Bahan promosi', icon: <Megaphone className="size-5" /> },
  { to: '/agen/kit', label: 'Kit closing', icon: <BookOpenCheck className="size-5" /> },
  { to: '/agen/transaksi', label: 'Transaksi', icon: <Receipt className="size-5" /> },
  { to: '/agen/bayaran', label: 'Bayaran komisen', icon: <HandCoins className="size-5" /> },
  { to: '/agen/profil', label: 'Profil', icon: <UserRound className="size-5" /> },
]

export default function AgenRoutes() {
  const q = useApi(['agent-profile'], api.agents.getAgentProfile)
  if (q.isLoading) return <div className="container-page py-10"><SkeletonPage /></div>
  if (q.error || !q.data) return <div className="container-page py-10"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>
  const a = q.data
  if (a.status === 'menunggu' || a.status === 'ditolak') return <PendingPage agent={a} />
  return (
    <Routes>
      <Route element={<PortalLayout roleLabel={`${brand.agentLabel} · ${a.code}`} nav={NAV} orgLine={a.orgName} />}>
        <Route index element={<Suspended status={a.status}><Dashboard /></Suspended>} />
        <Route path="halaman" element={<Suspended status={a.status}><MyPage /></Suspended>} />
        <Route path="pautan" element={<Suspended status={a.status}><LinksPage /></Suspended>} />
        <Route path="promosi" element={<Suspended status={a.status}><PromoPage /></Suspended>} />
        <Route path="kit" element={<Suspended status={a.status}><KitPage /></Suspended>} />
        <Route path="transaksi" element={<Suspended status={a.status}><TransactionsPage /></Suspended>} />
        <Route path="bayaran" element={<Suspended status={a.status}><PayoutsPage /></Suspended>} />
        <Route path="bayaran/:id" element={<PayoutStatementPage back="/agen/bayaran" />} />
        <Route path="profil" element={<Suspended status={a.status}><ProfilePage /></Suspended>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function Suspended({ status, children }: { status: string; children: React.ReactNode }) {
  return <>
    {status === 'digantung' && <Alert tone="bad" className="mb-5" title="Akaun ejen digantung">Pautan dan kod rujukan anda tidak lagi dikreditkan. Komisen yang telah terkumpul sebelum penggantungan akan dibayar seperti biasa. Hubungi Platform Admin untuk maklumat lanjut.</Alert>}
    {children}
  </>
}
