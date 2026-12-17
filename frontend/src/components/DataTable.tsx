import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { cx, EmptyState, ErrorState, SkeletonRows } from './ui'
import { num } from '@/lib/format'

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  sortKey?: string
  align?: 'left' | 'right' | 'center'
  className?: string
  hideOnMobile?: boolean
}

export function useTableState(init: { perPage?: number; sort?: string; filters?: Record<string, string> } = {}) {
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState(init.sort)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>(init.filters ?? {})
  useEffect(() => { const t = setTimeout(() => { setSearch(searchInput); setPage(1) }, 300); return () => clearTimeout(t) }, [searchInput])
  return {
    page, setPage, sort, setSort: (s: string) => { setSort(s); setPage(1) }, searchInput, setSearchInput, search, filters,
    setFilter: (k: string, v: string) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1) },
    params: { page, perPage: init.perPage ?? 20, sort, search: search || undefined, ...filters },
  }
}

export function SearchInput({ value, onChange, placeholder = 'Cari…', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-3" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="field pl-9" />
    </div>
  )
}

export function FilterSelect({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: { value: string; label: string }[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="field w-auto min-w-36 pr-8 text-sm">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

export function DataTable<T>({ columns, rows, total, page, perPage, onPage, sort, onSort, onRowClick, loading, error, onRetry, toolbar, empty, rowKey, footer }: {
  columns: Column<T>[]; rows: T[] | undefined; total?: number; page?: number; perPage?: number; onPage?: (p: number) => void
  sort?: string; onSort?: (s: string) => void; onRowClick?: (row: T) => void; loading?: boolean; error?: unknown; onRetry?: () => void
  toolbar?: ReactNode; empty?: ReactNode; rowKey: (row: T) => string; footer?: ReactNode
}) {
  const pages = total && perPage ? Math.max(1, Math.ceil(total / perPage)) : 1
  return (
    <div className="overflow-hidden rounded-card border border-line bg-white">
      {toolbar && <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">{toolbar}</div>}
      {error ? <ErrorState error={error} onRetry={onRetry} /> : loading && !rows ? <SkeletonRows /> : !rows?.length ? (empty ?? <EmptyState title="Tiada rekod" >Cuba ubah carian atau penapis.</EmptyState>) : (
        <div className={cx('overflow-x-auto', loading && 'opacity-60 transition-opacity')}>
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-bg text-xs uppercase tracking-wide text-text-3">
              <tr>
                {columns.map((c) => {
                  const active = sort && c.sortKey && sort.replace('-', '') === c.sortKey
                  return (
                    <th key={c.key} scope="col" className={cx('px-4 py-3 font-bold', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.hideOnMobile && 'hidden md:table-cell', c.className)}
                      aria-sort={active ? (sort!.startsWith('-') ? 'descending' : 'ascending') : undefined}>
                      {c.sortKey && onSort ? (
                        <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-ink" onClick={() => onSort(active && !sort!.startsWith('-') ? `-${c.sortKey}` : c.sortKey!)}>
                          {c.header}{active ? (sort!.startsWith('-') ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />) : null}
                        </button>
                      ) : c.header}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(r) } : undefined}
                  className={cx(onRowClick && 'cursor-pointer hover:bg-soft/60 focus:bg-soft/60 focus:outline-none')}>
                  {columns.map((c) => (
                    <td key={c.key} className={cx('px-4 py-3 align-middle', c.align === 'right' && 'text-right tabular-nums', c.align === 'center' && 'text-center', c.hideOnMobile && 'hidden md:table-cell', c.className)}>{c.render(r)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer}
      {total != null && page != null && onPage && total > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-sm text-text-3">
          <span>{num((page - 1) * (perPage ?? 0) + 1)}–{num(Math.min(total, page * (perPage ?? total)))} daripada {num(total)}</span>
          <div className="flex items-center gap-1">
            <button type="button" className="grid size-10 place-items-center rounded-lg hover:bg-soft disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Halaman sebelum"><ChevronLeft className="size-4" /></button>
            <span className="px-2 font-semibold text-ink">{page} / {pages}</span>
            <button type="button" className="grid size-10 place-items-center rounded-lg hover:bg-soft disabled:opacity-40" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Halaman seterusnya"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      )}
    </div>
  )
}
