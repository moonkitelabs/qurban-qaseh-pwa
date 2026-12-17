import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Spinner } from '@/components/ui'
import { PersonaSwitcher } from '@/demo/PersonaSwitcher'
import { PublicLayout } from './layouts/PublicLayout'
import { RequireMember, RequireRole } from './guards'

import Home from '@/portals/public/Home'
import ProgrammeList from '@/portals/public/ProgrammeList'
import ProgrammePage from '@/portals/public/ProgrammePage'
import Verify from '@/portals/public/Verify'
import NotFound from '@/portals/public/NotFound'

const Booking = lazy(() => import('@/portals/public/Booking'))
const Gateway = lazy(() => import('@/portals/public/Gateway'))
const PaymentResult = lazy(() => import('@/portals/public/PaymentResult'))
const StatusPage = lazy(() => import('@/portals/public/StatusPage'))
const Account = lazy(() => import('@/portals/public/Account'))
const StatusLookup = lazy(() => import('@/portals/public/StatusLookup'))
const Certificate = lazy(() => import('@/portals/public/Certificate'))
const AgentApply = lazy(() => import('@/portals/public/AgentApply'))
const Faq = lazy(() => import('@/portals/public/StaticPages').then((m) => ({ default: m.FaqPage })))
const Policy = lazy(() => import('@/portals/public/StaticPages').then((m) => ({ default: m.PolicyPage })))
const About = lazy(() => import('@/portals/public/StaticPages').then((m) => ({ default: m.AboutPage })))
const DemoGuide = lazy(() => import('@/demo/DemoGuide'))
const EmailPreview = lazy(() => import('@/demo/EmailPreview'))

const AdminRoutes = lazy(() => import('@/portals/admin'))
const PenganjurRoutes = lazy(() => import('@/portals/penganjur'))
const AgenRoutes = lazy(() => import('@/portals/agen'))
const PelaksanaRoutes = lazy(() => import('@/portals/pelaksana'))

const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<Spinner className="min-h-[50vh]" />}>{children}</Suspense>

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="program" element={<ProgrammeList />} />
          <Route path="p/:slug" element={<ProgrammePage />} />
          <Route path="sahkan-ahli" element={<Verify />} />
          <Route path="tempah/:slug" element={<RequireMember><S><Booking /></S></RequireMember>} />
          <Route path="bayar/:ref/keputusan" element={<S><PaymentResult /></S>} />
          <Route path="s/:refToken" element={<S><StatusPage /></S>} />
          <Route path="akaun" element={<RequireMember><S><Account /></S></RequireMember>} />
          <Route path="akaun/tempahan/:ref" element={<RequireMember><S><Account /></S></RequireMember>} />
          <Route path="semak-status" element={<S><StatusLookup /></S>} />
          <Route path="agen/daftar" element={<S><AgentApply /></S>} />
          <Route path="agen/daftar/diterima" element={<S><AgentApply /></S>} />
          <Route path="soalan-lazim" element={<S><Faq /></S>} />
          <Route path="polisi/:doc" element={<S><Policy /></S>} />
          <Route path="polisi" element={<Navigate to="/polisi/privasi" replace />} />
          <Route path="tentang-kami" element={<S><About /></S>} />
          <Route path="demo" element={<S><DemoGuide /></S>} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="bayar/:ref/*" element={<S><Gateway /></S>} />
        <Route path="sijil/:ref/:n" element={<S><Certificate /></S>} />
        <Route path="demo/emel/:type" element={<S><EmailPreview /></S>} />
        <Route path="admin/*" element={<RequireRole role="admin"><S><AdminRoutes /></S></RequireRole>} />
        <Route path="penganjur/*" element={<RequireRole role="penganjur"><S><PenganjurRoutes /></S></RequireRole>} />
        <Route path="agen/*" element={<RequireRole role="agen"><S><AgenRoutes /></S></RequireRole>} />
        <Route path="pelaksana/*" element={<S><PelaksanaRoutes /></S>} />
      </Routes>
      <PersonaSwitcher />
    </BrowserRouter>
  )
}
