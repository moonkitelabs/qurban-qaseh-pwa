import { ArrowRight } from 'lucide-react'
import type { ImportPreview } from '@/api/types'
import { num } from '@/lib/format'
import { cx } from './ui'

const TARGET_LABEL: Record<string, string> = { membershipNo: 'No. keahlian', ic: 'No. IC', fullName: 'Nama', koperasi: 'Koperasi', email: 'E-mel', phone: 'Telefon', status: 'Status' }
const ACTION: Record<string, [string, string]> = { tambah: ['Tambah', 'bg-ok-bg text-ok'], kemas_kini: ['Kemas kini', 'bg-soft text-forest'], ralat: ['Ralat', 'bg-bad-bg text-bad'], tiada_perubahan: ['Tiada perubahan', 'bg-[#EFEFF4] text-text-2'] }

/** Column mapping, first 10 rows and the validation summary of a member list import. */
export function ImportPreviewTable({ p }: { p: ImportPreview }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">Pemetaan lajur</p>
        <div className="flex flex-wrap gap-2">
          {p.columns.map((c) => (
            <span key={c.source} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs"><span className="font-mono">{c.source}</span><ArrowRight className="size-3 text-text-3" aria-hidden /><span className="font-bold text-forest">{TARGET_LABEL[c.target]}</span></span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[['Baris', p.totalRows, ''], ['Ditambah', p.added, 'text-ok'], ['Dikemas kini', p.updated, 'text-forest'], ['Dinyahaktif', p.deactivated, 'text-warn'], ['Ralat', p.errors.length, 'text-bad']].map(([l, v, c]) => (
          <div key={l as string} className="rounded-xl border border-line p-3"><p className="text-xs text-text-3">{l}</p><p className={cx('text-xl font-extrabold', c as string)}>{num(v as number)}</p></div>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">Pratonton {Math.min(10, p.totalRows)} baris pertama</p>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-bg uppercase text-text-3"><tr>{['Baris', 'No. keahlian', 'IC', 'Nama', 'Koperasi', 'Status', 'Tindakan'].map((h) => <th key={h} className="px-3 py-2 font-bold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {p.rows.map((r) => (
                <tr key={r.row} className={r.action === 'ralat' ? 'bg-bad-bg/40' : ''}>
                  <td className="px-3 py-2 text-text-3">{r.row}</td><td className="px-3 py-2 font-mono">{r.membershipNo}</td><td className="px-3 py-2 font-mono">{r.ic.length === 14 ? `${r.ic.slice(0, 7)}**-**${r.ic.slice(12)}` : r.ic}</td>
                  <td className="px-3 py-2">{r.fullName}</td><td className="px-3 py-2">{r.koperasi}</td><td className="px-3 py-2">{r.status}</td>
                  <td className="px-3 py-2"><span className={cx('rounded-full px-2 py-0.5 font-bold', ACTION[r.action][1])}>{ACTION[r.action][0]}</span>{r.error && <span className="ml-1.5 text-bad">{r.error}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {!!p.errors.length && (
        <div className="rounded-xl border border-bad-line bg-bad-bg p-3 text-sm text-bad">
          <p className="font-bold">{p.errors.length} baris ralat akan dilangkau</p>
          <ul className="mt-1 list-disc pl-5 text-xs">{p.errors.slice(0, 8).map((e) => <li key={e.row}>Baris {e.row}: {e.message}</li>)}</ul>
        </div>
      )}
    </div>
  )
}
