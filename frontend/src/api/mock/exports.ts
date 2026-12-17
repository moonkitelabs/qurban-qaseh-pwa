import { toCsv } from '@/lib/csv'
import { fmtDateTime, packageLabel } from '@/lib/format'
import { verificationResultLabel } from '@/lib/member'
import { listVerifications, searchMembers } from './admin'
import { listReferredTransactions } from './agents'
import { listBookings, listParticipatingMembers } from './bookings'
import { listTransactions } from './payments'

export type ExportResource = 'verifications' | 'transactions' | 'bookings' | 'participating-members' | 'agent-transactions' | 'members'
const ALL = { page: 1, perPage: 1_000_000 }
const rm = (sen: number | null) => (sen == null ? '' : (sen / 100).toFixed(2))

/** GET {list endpoint}?format=csv — streamed CSV in the real API. */
export async function exportCsv(resource: ExportResource, filters: Record<string, unknown> = {}): Promise<string> {
  const f = { ...filters, ...ALL }
  switch (resource) {
    case 'verifications': {
      const r = await listVerifications(f)
      return toCsv(r.data.map((a) => ({ masa: fmtDateTime(a.at), no_keahlian: a.membershipNo, keputusan: verificationResultLabel[a.result], sumber: a.source === 'carian_terus' ? 'Carian / terus' : a.source, sekatan: a.lockout ? 'Ya' : '' })))
    }
    case 'transactions': {
      const r = await listTransactions(f)
      return toCsv(r.data.map((t) => ({ masa: fmtDateTime(t.createdAt), rujukan: t.bookingRef, no_keahlian: t.membershipNo, ahli: t.memberName, program: t.programmeTitle, kaedah: t.method, bank: t.bank ?? '', amaun_rm: rm(t.amountSen), status_bayaran: t.status, sumber: t.source, kod_agen: t.agentCode ?? '', rujukan_gerbang: t.gatewayRef })))
    }
    case 'bookings': {
      const r = await listBookings(f)
      return toCsv(r.data.map((b) => ({ tarikh: fmtDateTime(b.createdAt), rujukan: b.ref, no_keahlian: b.membershipNo, ahli: b.memberName, program: b.programmeTitle, pakej: packageLabel[b.packageType], kuantiti: b.quantity, amaun_rm: rm(b.amountSen), kaedah: b.paymentMethod, status: b.status, sumber: b.source, kod_agen: b.agentCode ?? '', komisen_rm: rm(b.commissionSen) })))
    }
    case 'participating-members': {
      const r = await listParticipatingMembers(f)
      // Contact details only for members who consented to updates.
      return toCsv(r.data.map((m) => ({ no_keahlian: m.membershipNo, nama: m.fullName, koperasi: m.koperasi ?? '', tempahan: m.bookings, jumlah_rm: rm(m.totalPaidSen), emel: m.marketingConsent ? m.email : '(tiada persetujuan)' })))
    }
    case 'agent-transactions': {
      const r = await listReferredTransactions(f)
      return toCsv(r.data.map((t) => ({ tarikh: fmtDateTime(t.date), rujukan: t.ref, program: t.programmeTitle, pakej: packageLabel[t.packageType], amaun_rm: rm(t.amountSen), status: t.status, komisen_rm: rm(t.commissionSen) })))
    }
    case 'members': {
      const r = await searchMembers(f)
      return toCsv(r.data.map((m) => ({ no_keahlian: m.membershipNo, ic: m.icMasked, nama: m.fullName, koperasi: m.koperasi ?? '', status: m.status, disahkan_di_platform: m.verifiedOnPlatform ? 'Ya' : 'Tidak' })))
    }
  }
}
