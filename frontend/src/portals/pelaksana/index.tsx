import { brand } from '@/brand'
import { Navigate, Route, Routes } from 'react-router'
import { useSession } from '@/api'
import { PhoneAppLayout } from '@/app/layouts/PhoneAppLayout'
import { Seo } from '@/components/Seo'
import LoginPage from './Login'
import { AnimalDetailPage, AnimalsPage } from './Animals'
import UploadsPage from './Uploads'
import ReportPage from './Report'
import ProfilePage from './Profile'

function Guard({ children }: { children: React.ReactNode }) {
  const role = useSession((s) => s.role)
  if (role !== 'pelaksana') return <Navigate to="/pelaksana/log-masuk" replace />
  return <>{children}</>
}

export default function PelaksanaRoutes() {
  return (
    <>
      <Seo title={`${brand.name} Field app`} noindex />
      <Routes>
        <Route path="log-masuk" element={<LoginPage />} />
        <Route element={<Guard><PhoneAppLayout /></Guard>}>
          <Route index element={<AnimalsPage />} />
          <Route path="haiwan/:tag" element={<AnimalDetailPage />} />
          <Route path="muat-naik" element={<UploadsPage />} />
          <Route path="laporan" element={<ReportPage />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/pelaksana" replace />} />
        </Route>
      </Routes>
    </>
  )
}
