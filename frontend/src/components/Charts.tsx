import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money, moneyShort, num } from '@/lib/format'

const NAVY = '#0070B0', AMBER = '#F2A900', MUTED = '#2A84B8', LAV2 = '#C8DDEC'
export const chartColors = [NAVY, AMBER, MUTED, '#1E6B45', '#8A1C14', LAV2]

const tip = { contentStyle: { borderRadius: 12, border: '1px solid #DCE6EF', fontFamily: 'Plus Jakarta Sans', fontSize: 13 }, cursor: { fill: '#E8F2F9' } }

export function MoneyBarChart({ data, xKey, yKey, height = 240 }: { data: Record<string, unknown>[]; xKey: string; yKey: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#DCE6EF" />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tick={{ fill: '#566B7E', fontSize: 12 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#566B7E', fontSize: 12 }} tickFormatter={(v: number) => moneyShort(v)} width={72} />
        <Tooltip {...tip} formatter={(v) => [money(Number(v)), 'Kutipan']} />
        <Bar dataKey={yKey} fill={NAVY} radius={[6, 6, 0, 0]} maxBarSize={56} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function CountBarChart({ data, xKey, yKey, height = 240, colors, valueLabel = 'Bilangan' }: { data: Record<string, unknown>[]; xKey: string; yKey: string; height?: number; colors?: string[]; valueLabel?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#DCE6EF" />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tick={{ fill: '#566B7E', fontSize: 11 }} interval={0} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#566B7E', fontSize: 12 }} allowDecimals={false} />
        <Tooltip {...tip} formatter={(v) => [num(Number(v)), valueLabel]} />
        <Bar dataKey={yKey} radius={[6, 6, 0, 0]} maxBarSize={56}>
          {data.map((_, i) => <Cell key={i} fill={(colors ?? chartColors)[i % (colors ?? chartColors).length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Horizontal bars (plain HTML, so labels never truncate on mobile). */
export function HBars({ items, format = 'money' }: { items: { label: string; value: number; highlight?: boolean; sub?: string }[]; format?: 'money' | 'count' }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold text-ink">{it.label}{it.sub && <span className="ml-1.5 text-xs font-normal text-text-3">{it.sub}</span>}</span>
            <span className="shrink-0 font-bold tabular-nums text-ink">{format === 'money' ? money(it.value) : num(it.value)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-lav">
            <div className="h-full rounded-full" style={{ width: `${(it.value / max) * 100}%`, background: it.highlight ? AMBER : NAVY }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(1, steps[0]?.value ?? 1)
  return (
    <ol className="space-y-2">
      {steps.map((s, i) => {
        const conv = i > 0 && steps[i - 1].value ? (s.value / steps[i - 1].value) * 100 : null
        return (
          <li key={s.label}>
            <div className="flex items-center gap-3">
              <div className="relative h-12 flex-1 overflow-hidden rounded-xl bg-lav">
                <div className="flex h-full items-center rounded-xl px-4" style={{ width: `${Math.max(18, (s.value / max) * 100)}%`, background: i === steps.length - 1 ? AMBER : i === 0 ? NAVY : MUTED }}>
                  <span className={i === steps.length - 1 ? 'font-extrabold text-ink' : 'font-extrabold text-white'}>{num(s.value)}</span>
                </div>
              </div>
              <span className="w-40 shrink-0 text-sm font-semibold text-ink sm:w-48">{s.label}{conv != null && <span className="block text-xs font-normal text-text-3">{conv.toFixed(1)}% daripada langkah sebelum</span>}</span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
