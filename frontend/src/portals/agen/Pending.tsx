import { Clock, XCircle } from 'lucide-react'
import type { Agent } from '@/api'
import { Seo } from '@/components/Seo'
import { Logo } from '@/components/domain'
import { ButtonLink, Card } from '@/components/ui'
import { fmtDateTime } from '@/lib/format'

export default function PendingPage({ agent: a }: { agent: Agent }) {
  const rejected = a.status === 'ditolak'
  return (
    <div className="grid min-h-screen place-items-center bg-bg p-4">
      <Seo title="Status permohonan ejen" noindex />
      <Card className="w-full max-w-lg p-8 text-center">
        <Logo className="justify-center" />
        <span className={`mx-auto mt-6 grid size-14 place-items-center rounded-full ${rejected ? 'bg-bad-bg text-bad' : 'bg-warn-bg text-warn'}`}>{rejected ? <XCircle className="size-7" /> : <Clock className="size-7" />}</span>
        <h1 className="mt-4 text-2xl font-extrabold">{rejected ? 'Permohonan tidak diluluskan' : 'Permohonan sedang disemak'}</h1>
        <p className="mt-2 text-text-2">{a.orgName} · kod dicadangkan <span className="font-mono font-bold">{a.code}</span></p>
        <p className="mt-4 text-sm text-text-2">{rejected ? <>Sebab: {a.rejectionReason}</> : <>Platform Admin sedang menyemak {a.orgType === 'individu' ? 'identiti' : 'no. pendaftaran'} <span className="font-mono">{a.registrationNo}</span> dan dokumen anda. Anda akan menerima e-mel apabila diluluskan. Pautan rujukan belum aktif.</>}</p>
        <p className="mt-2 text-xs text-text-3">Dihantar {fmtDateTime(a.appliedAt)}</p>
        <ButtonLink to="/" variant="outline" className="mt-6">Ke laman utama</ButtonLink>
      </Card>
    </div>
  )
}
