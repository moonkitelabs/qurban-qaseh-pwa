import { toCsv } from '@/lib/csv'
import { fmtDateTime, packageLabel } from '@/lib/format'
import { listReferredTransactions } from './agents'
import { listBookings } from './bookings'
import { listCustomers } from './customers'
import { listTransactions } from './payments'

export type ExportResource = 'transactions' | 'bookings' | 'customers' | 'agent-transactions'
const ALL = { page: 1, perPage: 1_000_000 }
const rm = (sen: number | null) => (sen == null ? '' : (sen / 100).toFixed(2))
const NO_CONSENT = '(tiada persetujuan)'

/** GET {list endpoint}?format=csv — streamed CSV in the real API. */
export async function exportCsv(resource: ExportResource, filters: Record<string, unknown> = {}): Promise<string> {
  const f = { ...filters, ...ALL }
  switch (resource) {
    case 'transactions': {
      const r = await listTransactions(f)
      return toCsv(r.data.map((t) => ({ masa: fmtDateTime(t.createdAt), rujukan: t.bookingRef, pelanggan: t.customerName, program: t.programmeTitle, kaedah: t.method, bank: t.bank ?? '', amaun_rm: rm(t.amountSen), status_bayaran: t.status, sumber: t.source, kod_agen: t.agentCode ?? '', rujukan_gerbang: t.gatewayRef })))
    }
    case 'bookings': {
      const r = await listBookings(f)
      return toCsv(r.data.map((b) => ({ tarikh: fmtDateTime(b.createdAt), rujukan: b.ref, pelanggan: b.customerName, emel: b.customerEmail, telefon: b.customerPhone, program: b.programmeTitle, pakej: packageLabel[b.packageType], kuantiti: b.quantity, amaun_rm: rm(b.amountSen), kaedah: b.paymentMethod, status: b.status, sumber: b.source, kod_agen: b.agentCode ?? '', komisen_rm: rm(b.commissionSen) })))
    }
    case 'customers': {
      const r = await listCustomers(f)
      // Contact columns only for customers who consented to updates.
      return toCsv(r.data.map((c) => ({ nama: c.name, emel: c.marketingConsent ? c.email : NO_CONSENT, telefon: c.marketingConsent ? c.phone : NO_CONSENT, tempahan: c.bookings, jumlah_dibayar_rm: rm(c.totalPaidSen), musim_terakhir: c.lastSeason ?? '', sumber: c.source === 'carian_terus' ? 'Carian / terus' : c.source, persetujuan: c.marketingConsent ? 'Ya' : 'Tidak' })))
    }
    case 'agent-transactions': {
      const r = await listReferredTransactions(f)
      return toCsv(r.data.map((t) => ({ tarikh: fmtDateTime(t.date), rujukan: t.ref, program: t.programmeTitle, pakej: packageLabel[t.packageType], amaun_rm: rm(t.amountSen), status: t.status, komisen_rm: rm(t.commissionSen) })))
    }
  }
}
