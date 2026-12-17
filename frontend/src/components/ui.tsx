import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'
import { create } from 'zustand'
import { Check, CircleAlert, CircleCheck, Info, LoaderCircle, RotateCcw, TriangleAlert, X, Inbox } from 'lucide-react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------- Button ----------

type Variant = 'primary' | 'accent' | 'outline' | 'ghost' | 'danger' | 'light'
type Size = 'sm' | 'md' | 'lg'
const variants: Record<Variant, string> = {
  primary: 'bg-forest text-white hover:bg-forest-hover',
  accent: 'bg-gold text-ink hover:bg-gold-dark',
  outline: 'border border-line bg-white text-ink hover:border-forest hover:bg-soft',
  ghost: 'text-forest hover:bg-soft',
  danger: 'bg-bad text-white hover:bg-[#6E150F]',
  light: 'bg-white/10 text-white border border-white/25 hover:bg-white/20',
}
const sizes: Record<Size, string> = { sm: 'min-h-10 px-4 text-sm gap-1.5', md: 'min-h-11 px-5 text-sm gap-2', lg: 'min-h-12 px-7 text-base gap-2' }
export const btnClass = (variant: Variant = 'primary', size: Size = 'md', extra?: string) =>
  cx('inline-flex items-center justify-center rounded-btn font-bold transition-colors disabled:opacity-50 select-none', variants[variant], sizes[size], extra)

export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode }) {
  return (
    <button type="button" className={btnClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}
export function ButtonLink({ variant = 'primary', size = 'md', icon, className, children, ...rest }: LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={btnClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  )
}

// ---------- Surfaces ----------

export function Card({ className, children, as: As = 'div', ...rest }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' } & Record<string, unknown>) {
  return <As className={cx('rounded-card border border-line bg-white', className)} {...rest}>{children}</As>
}
export function CardHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div className="min-w-0">
        <h2 className="text-base font-extrabold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-text-3">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatTile({ label, value, hint, icon, tone = 'default' }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: 'default' | 'forest' | 'gold' }) {
  return (
    <div className={cx('rounded-card border p-4 sm:p-5', tone === 'forest' ? 'border-forest bg-forest text-white' : tone === 'gold' ? 'border-gold/40 bg-warn-bg' : 'border-line bg-white')}>
      <div className="flex items-start justify-between gap-2">
        <p className={cx('text-xs font-bold uppercase tracking-wide', tone === 'forest' ? 'text-white/80' : 'text-text-3')}>{label}</p>
        {icon && <span className={tone === 'forest' ? 'text-gold-light' : 'text-forest'} aria-hidden>{icon}</span>}
      </div>
      <p className="mt-2 font-display text-2xl font-bold tracking-tight">{value}</p>
      {hint && <p className={cx('mt-1 text-xs', tone === 'forest' ? 'text-white/80' : 'text-text-3')}>{hint}</p>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold text-ink sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-text-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

// ---------- Feedback ----------

export function Alert({ tone = 'info', title, children, icon, className }: { tone?: 'info' | 'ok' | 'warn' | 'bad'; title?: ReactNode; children?: ReactNode; icon?: ReactNode; className?: string }) {
  const t = {
    info: ['bg-soft border-sand text-ink', <Info key="i" className="size-5 text-forest" />],
    ok: ['bg-ok-bg border-ok/20 text-ok', <CircleCheck key="i" className="size-5" />],
    warn: ['bg-warn-bg border-gold/40 text-warn', <TriangleAlert key="i" className="size-5" />],
    bad: ['bg-bad-bg border-bad-line text-bad', <CircleAlert key="i" className="size-5" />],
  }[tone]
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-xl border p-3.5 text-sm', t[0] as string, className)}>
      <span className="mt-px shrink-0" aria-hidden>{icon ?? t[1]}</span>
      <div className="min-w-0">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cx(title ? 'mt-0.5' : '', 'leading-relaxed')}>{children}</div>}
      </div>
    </div>
  )
}

export function Spinner({ label = 'Memuatkan…', className }: { label?: string; className?: string }) {
  return (
    <div className={cx('flex items-center justify-center gap-2 py-10 text-sm text-text-3', className)} role="status">
      <LoaderCircle className="size-5 animate-spin text-forest" aria-hidden />
      {label}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-soft', className)} aria-hidden />
}
export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" role="status" aria-label="Memuatkan">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
    </div>
  )
}
export function SkeletonPage() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuatkan">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-72" />
    </div>
  )
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-soft text-forest" aria-hidden>{icon ?? <Inbox className="size-6" />}</div>
      <p className="font-bold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-text-3">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Ralat tidak dijangka.'
  return (
    <div className="p-5">
      <Alert tone="bad" title="Tidak dapat memuatkan data">
        <p>{msg}</p>
        {onRetry && <Button variant="outline" size="sm" className="mt-3" icon={<RotateCcw className="size-4" />} onClick={onRetry}>Cuba lagi</Button>}
      </Alert>
    </div>
  )
}

export function ProgressBar({ value, max, className, tone = 'forest', label }: { value: number; max: number; className?: string; tone?: 'forest' | 'gold' | 'ok'; label?: string }) {
  const pctV = max ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-soft', className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className={cx('h-full rounded-full transition-all', tone === 'gold' ? 'bg-gold' : tone === 'ok' ? 'bg-ok' : 'bg-forest')} style={{ width: `${pctV}%` }} />
    </div>
  )
}

export function Placeholder({ label, className, icon, dark }: { label: string; className?: string; icon?: ReactNode; dark?: boolean }) {
  return (
    <div className={cx('relative grid place-items-center overflow-hidden rounded-xl border text-center', dark ? 'border-white/15 bg-white/10 text-white/85' : 'border-sand bg-sand/60 text-text-2', className)}>
      <div className="flex flex-col items-center gap-2 p-3">
        {icon && <span aria-hidden className={dark ? 'text-gold-light' : 'text-forest-muted'}>{icon}</span>}
        <span className="text-xs font-semibold">{label}</span>
      </div>
    </div>
  )
}

// ---------- Form fields ----------

export function Field({ label, hint, error, children, htmlFor, required, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string; required?: boolean; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="field-label">{label}{required && <span className="text-bad" aria-hidden> *</span>}</label>
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  )
}
export function TextField({ label, hint, error, className, required, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode; error?: ReactNode }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={rest.id ?? id} required={required} className={className}>
      <input id={rest.id ?? id} className={cx('field', error ? 'border-bad' : '')} aria-invalid={!!error} required={required} {...rest} />
    </Field>
  )
}
export function TextArea({ label, hint, error, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: ReactNode; hint?: ReactNode; error?: ReactNode }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id} className={className}>
      <textarea id={id} className={cx('field min-h-24', error ? 'border-bad' : '')} {...rest} />
    </Field>
  )
}
export function SelectField({ label, hint, error, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: ReactNode; hint?: ReactNode; error?: ReactNode }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id} className={className}>
      <select id={id} className="field pr-8" {...rest}>{children}</select>
    </Field>
  )
}
export function Checkbox({ label, checked, onChange, description, id: idProp, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; description?: ReactNode; id?: string; disabled?: boolean }) {
  const gen = useId()
  const id = idProp ?? gen
  return (
    <label htmlFor={id} className={cx('flex cursor-pointer items-start gap-3 rounded-xl py-1', disabled && 'opacity-60')}>
      <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-gold', checked ? 'border-forest bg-forest text-white' : 'border-sand bg-white')} aria-hidden>
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <span className="text-sm text-ink">
        {label}
        {description && <span className="mt-0.5 block text-xs text-text-3">{description}</span>}
      </span>
    </label>
  )
}
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cx('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50', checked ? 'bg-forest' : 'bg-sand')}>
      <span className={cx('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-6' : 'translate-x-1')} />
    </button>
  )
}

export function RadioCard({ checked, onSelect, title, description, right, disabled, name }: { checked: boolean; onSelect: () => void; title: ReactNode; description?: ReactNode; right?: ReactNode; disabled?: boolean; name: string }) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors', checked ? 'border-forest bg-soft' : 'border-line bg-white hover:border-sand', disabled && 'cursor-not-allowed opacity-50')}>
      <input type="radio" name={name} className="peer sr-only" checked={checked} onChange={onSelect} disabled={disabled} />
      <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-gold', checked ? 'border-forest' : 'border-sand')} aria-hidden>
        {checked && <span className="size-2.5 rounded-full bg-forest" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-ink">{title}</span>
        {description && <span className="mt-0.5 block text-sm text-text-3">{description}</span>}
      </span>
      {right && <span className="shrink-0 text-right">{right}</span>}
    </label>
  )
}

// ---------- Tabs ----------

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cx('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" type="button" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx('-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-bold transition-colors', value === t.id ? 'border-forest text-forest' : 'border-transparent text-text-3 hover:text-ink')}>
          {t.label}
          {t.count != null && <span className={cx('rounded-full px-1.5 text-xs', value === t.id ? 'bg-forest text-white' : 'bg-soft text-text-2')}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function FilterChips<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={cx('min-h-10 rounded-full border px-4 text-sm font-bold transition-colors', value === o.id ? 'border-forest bg-forest text-white' : 'border-line bg-white text-text-2 hover:border-forest')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ---------- Overlays ----------

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [open, onClose])
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEscape(open, onClose)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) ref.current?.focus() }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
        className={cx('flex max-h-[92vh] w-full flex-col rounded-t-card bg-white shadow-xl outline-none sm:rounded-card', { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }[size])}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-soft" aria-label="Tutup"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-soft" aria-label="Tutup"><X className="size-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </aside>
    </div>
  )
}

// ---------- Toast ----------

interface ToastItem { id: number; tone: 'ok' | 'bad' | 'info'; text: string }
const useToasts = create<{ items: ToastItem[]; push: (t: Omit<ToastItem, 'id'>) => void; remove: (id: number) => void }>((set) => ({
  items: [],
  push: (t) => {
    const id = Date.now() + Math.random()
    set((s) => ({ items: [...s.items, { ...t, id }] }))
    setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), 4000)
  },
  remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}))
export const toast = {
  ok: (text: string) => useToasts.getState().push({ tone: 'ok', text }),
  bad: (text: string) => useToasts.getState().push({ tone: 'bad', text }),
  info: (text: string) => useToasts.getState().push({ tone: 'info', text }),
}
export function Toaster() {
  const { items, remove } = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-3" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={cx('pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold shadow-lg', t.tone === 'ok' ? 'bg-ok text-white' : t.tone === 'bad' ? 'bg-bad text-white' : 'bg-forest text-white')}>
          {t.tone === 'ok' ? <CircleCheck className="size-5 shrink-0" aria-hidden /> : t.tone === 'bad' ? <CircleAlert className="size-5 shrink-0" aria-hidden /> : <Info className="size-5 shrink-0" aria-hidden />}
          <span>{t.text}</span>
          <button type="button" onClick={() => remove(t.id)} className="ml-1 rounded p-1 hover:bg-white/15" aria-label="Tutup"><X className="size-4" /></button>
        </div>
      ))}
    </div>
  )
}

// ---------- Stepper & Timeline ----------

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:gap-2" aria-label="Langkah">
      {steps.map((s, i) => {
        const done = i < current, active = i === current
        return (
          <li key={s} className="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-current={active ? 'step' : undefined}>
            <span className={cx('grid size-7 place-items-center rounded-full text-xs font-extrabold', done ? 'bg-ok text-white' : active ? 'bg-forest text-white' : 'bg-soft text-text-3')}>
              {done ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span className={cx('text-xs font-bold sm:text-sm', active ? 'text-ink' : done ? 'text-ok' : 'text-text-3', !active && 'hidden md:inline')}>{s}</span>
            {i < steps.length - 1 && <span className="mx-0.5 h-px w-4 bg-sand sm:w-8" aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

export function Timeline({ items }: { items: { label: string; detail?: ReactNode; at?: ReactNode; done: boolean }[] }) {
  const firstPending = items.findIndex((i) => !i.done)
  return (
    <ol className="relative">
      {items.map((it, i) => (
        <li key={it.label} className="relative flex gap-4 pb-6 last:pb-0">
          {i < items.length - 1 && <span className={cx('absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5', it.done && items[i + 1].done ? 'bg-ok' : 'bg-sand')} aria-hidden />}
          <span className={cx('relative z-10 grid size-7 shrink-0 place-items-center rounded-full border-2', it.done ? 'border-ok bg-ok text-white' : i === firstPending ? 'border-forest bg-white' : 'border-sand bg-white')} aria-hidden>
            {it.done ? <Check className="size-4" strokeWidth={3} /> : i === firstPending ? <span className="size-2.5 animate-pulse rounded-full bg-forest" /> : null}
          </span>
          <div className="min-w-0 pt-0.5">
            <p className={cx('font-bold', it.done ? 'text-ink' : 'text-text-3')}>{it.label}<span className="sr-only">{it.done ? ' (selesai)' : ' (belum)'}</span></p>
            {it.detail && <p className="mt-0.5 text-sm text-text-2">{it.detail}</p>}
            {it.at && <p className="mt-0.5 text-xs text-text-3">{it.at}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function DefinitionList({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cx('divide-y divide-line', className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5 text-sm">
          <dt className="text-text-3">{k}</dt>
          <dd className="text-right font-semibold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (text: string, key = text) => {
    try { await navigator.clipboard.writeText(text) } catch { /* clipboard may be blocked */ }
    setCopied(key)
    toast.ok('Disalin ke papan klip')
    setTimeout(() => setCopied(null), 1800)
  }
  return { copied, copy }
}
