import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { BadgeCheck, ChevronRight, LogOut, RotateCcw, Ticket, UserRound } from 'lucide-react'
import { api } from '@/api'
import { queryClient, useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { StatusChip } from '@/components/StatusChip'
import { VerifiedMemberChip, BackLink } from '@/components/domain'
import { Button, ButtonLink, Card, CardHeader, Checkbox, DefinitionList, EmptyState, ErrorState, Skeleton, Tabs, TextField } from '@/components/ui'
import { fmtDate, money, packageLabel } from '@/lib/format'
import { EMAIL_RE } from '@/lib/validators'
import { StatusView } from './StatusView'

function Profile() {
  const me = useApi(['me'], api.members.getMe)
  const [edit, setEdit] = useState(false)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const save = useApiMutation((v: { receiptEmail: string; phone: string }) => api.members.updateMe(v), { success: 'Profil dikemas kini', onSuccess: () => setEdit(false) })
  const consent = useApiMutation((v: boolean) => api.members.updateMe({ marketingConsent: v }), { success: 'Pilihan disimpan' })
  if (me.isLoading) return <Skeleton className="h-72" />
  if (me.error || !me.data) return <ErrorState error={me.error} onRetry={() => me.refetch()} />
  const m = me.data
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title="Maklumat keahlian" subtitle="Daripada rekod ANGKASA. Hubungi koperasi anda untuk sebarang pembetulan." action={<VerifiedMemberChip />} />
        <div className="px-5 pb-3"><DefinitionList items={[['Nama', m.fullName], ['No. keahlian', <span className="font-mono">{m.membershipNo}</span>], ['No. kad pengenalan', <span className="font-mono">{m.icMasked}</span>], ['Koperasi', m.koperasi ?? '-'], ['E-mel rekod', m.recordEmail], ['Telefon rekod', m.recordPhone], ['Disahkan', fmtDate(m.verifiedAt)]]} /></div>
      </Card>
      <Card>
        <CardHeader title="Hubungan untuk resit" action={!edit && <Button variant="outline" size="sm" onClick={() => { setEmail(m.receiptEmail); setPhone(m.phone); setEdit(true) }}>Ubah</Button>} />
        <div className="space-y-4 p-5">
          {edit ? (
            <>
              <TextField label="E-mel resit" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={email && !EMAIL_RE.test(email) ? 'E-mel tidak sah' : undefined} />
              <TextField label="No. telefon" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <div className="flex gap-2"><Button loading={save.isPending} disabled={!EMAIL_RE.test(email)} onClick={() => save.mutate({ receiptEmail: email, phone })}>Simpan</Button><Button variant="ghost" onClick={() => setEdit(false)}>Batal</Button></div>
            </>
          ) : <DefinitionList items={[['E-mel resit', m.receiptEmail], ['Telefon', m.phone]]} />}
          <div className="border-t border-line pt-4"><Checkbox checked={m.marketingConsent} onChange={(v) => consent.mutate(v)} label="Terima maklumat program qurban akan datang melalui e-mel" description="Anda boleh menarik balik pada bila-bila masa." /></div>
        </div>
      </Card>
    </div>
  )
}

function Bookings() {
  const q = useApi(['my-bookings'], api.members.listMyBookings)
  if (q.isLoading) return <Skeleton className="h-72" />
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (!q.data.length) return <Card><EmptyState icon={<Ticket className="size-6" />} title="Belum ada tempahan" action={<ButtonLink to="/program" variant="accent">Lihat program</ButtonLink>}>Tempahan anda akan dipaparkan di sini.</EmptyState></Card>
  const seasons = [...new Set(q.data.map((b) => b.programme.season))].sort().reverse()
  return (
    <div className="space-y-6">
      {seasons.map((s) => (
        <section key={s}>
          <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-text-3">Aidiladha {s}</h2>
          <ul className="space-y-3">
            {q.data.filter((b) => b.programme.season === s).map((b) => (
              <li key={b.ref}>
                <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <Link to={`/akaun/tempahan/${b.ref}`} className="min-w-0 flex-1 rounded-lg">
                    <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-bold text-forest">{b.ref}</span><StatusChip status={b.overall} /></p>
                    <p className="mt-1 font-extrabold">{b.programme.title}</p>
                    <p className="text-sm text-text-2">{packageLabel[b.packageType]}{b.packageType !== 'seekor_lembu' && b.quantity > 1 ? ` × ${b.quantity}` : ''} · {money(b.amountSen)} · {fmtDate(b.createdAt)}</p>
                    <p className="mt-1 truncate text-xs text-text-3">{b.participants.map((p) => p.name).join(', ')}</p>
                  </Link>
                  <div className="flex shrink-0 gap-2">
                    {b.status === 'dibayar' && <ButtonLink to={`/tempah/${b.programme.slug}?rebook=${b.ref}`} variant="outline" size="sm" icon={<RotateCcw className="size-4" />}>Tempah semula</ButtonLink>}
                    <ButtonLink to={`/akaun/tempahan/${b.ref}`} variant="primary" size="sm">Lihat<ChevronRight className="size-4" /></ButtonLink>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function BookingDetail({ ref_ }: { ref_: string }) {
  const q = useApi(['my-booking', ref_], () => api.members.getMyBooking(ref_))
  return (
    <div>
      <BackLink to="/akaun?tab=tempahan">Tempahan saya</BackLink>
      {q.isLoading ? <Skeleton className="h-96" /> : q.error || !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <StatusView v={q.data} />
          {q.data.status === 'dibayar' && <div className="mt-5"><ButtonLink to={`/tempah/${q.data.programme.slug}?rebook=${q.data.ref}`} variant="outline" icon={<RotateCcw className="size-4" />}>Tempah semula dengan nama yang sama</ButtonLink></div>}
        </>
      )}
    </div>
  )
}

export default function Account() {
  const { ref } = useParams()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const tab = (params.get('tab') as 'profil' | 'tempahan') || 'tempahan'
  const me = useApi(['me'], api.members.getMe)
  return (
    <div className="container-page max-w-5xl py-8">
      <Seo title="Akaun saya" noindex />
      {ref ? <BookingDetail ref_={ref} /> : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-forest text-xl font-extrabold text-white" aria-hidden>{me.data?.fullName[0] ?? <UserRound />}</span>
              <div>
                <h1 className="text-2xl font-extrabold">Akaun saya</h1>
                <p className="flex flex-wrap items-center gap-2 text-sm text-text-2">{me.data?.fullName} · <span className="font-mono">{me.data?.membershipNo}</span><BadgeCheck className="size-4 text-ok" aria-label="Disahkan" /></p>
              </div>
            </div>
            <div className="flex gap-2">
              <ButtonLink to="/program" variant="accent">Tempah qurban</ButtonLink>
              <Button variant="outline" icon={<LogOut className="size-4" />} onClick={async () => { await api.auth.logout(); queryClient.clear(); nav('/') }}>Log keluar</Button>
            </div>
          </div>
          <Tabs className="mb-6" value={tab} onChange={(t) => setParams({ tab: t })} tabs={[{ id: 'tempahan', label: 'Tempahan saya' }, { id: 'profil', label: 'Profil' }]} />
          {tab === 'profil' ? <Profile /> : <Bookings />}
        </>
      )}
    </div>
  )
}
