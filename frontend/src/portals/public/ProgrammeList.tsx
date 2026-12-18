import { useState } from 'react'
import { api } from '@/api'
import { useApi } from '@/app/query'
import { Seo } from '@/components/Seo'
import { ErrorState, FilterChips, Skeleton, EmptyState } from '@/components/ui'
import { joinList } from '@/lib/format'
import { offeredTypes, offersCattle, offersGoat } from '@/lib/packages'
import { ProgrammeCard } from './shared'

export default function ProgrammeList() {
  const progs = useApi(['programmes'], api.programmes.listProgrammes)
  const [filter, setFilter] = useState<'semua' | 'lembu' | 'kambing'>('semua')
  const types = offeredTypes(progs.data)
  const showFilter = offersCattle(types) && offersGoat(types)
  const list = progs.data?.filter((p) => !showFilter || filter === 'semua' || p.packages.some((pk) => (filter === 'kambing' ? pk.type === 'kambing' : pk.type !== 'kambing')))
  return (
    <div className="container-page py-10">
      <Seo title="Program qurban luar negara · Aidiladha 1448H" description={`Senarai program qurban luar negara yang dibuka untuk semua${progs.data?.length ? `: ${joinList(progs.data.map((p) => p.country))}` : ''}.`} path="/program" />
      <p className="eyebrow">Aidiladha 1448H</p>
      <h1 className="mt-1 text-3xl font-extrabold">Program qurban</h1>
      <p className="mt-2 max-w-2xl text-text-2">Semua program dilaksanakan di luar negara oleh rakan pelaksana tempatan. Pilih program untuk melihat pakej, harga dan tarikh sembelihan.</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        {showFilter && <FilterChips label="Tapis jenis haiwan" value={filter} onChange={setFilter} options={[{ id: 'semua', label: 'Semua' }, { id: 'lembu', label: 'Lembu' }, { id: 'kambing', label: 'Kambing' }]} />}
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {progs.isLoading && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-96" />)}
        {progs.error && <ErrorState error={progs.error} onRetry={() => progs.refetch()} />}
        {list?.map((p) => <ProgrammeCard key={p.id} p={p} />)}
      </div>
      {list && !list.length && <EmptyState title="Tiada program untuk penapis ini" />}
    </div>
  )
}
