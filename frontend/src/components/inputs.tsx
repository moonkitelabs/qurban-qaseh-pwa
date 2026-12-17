import { useEffect, useId, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { FileCheck, FileUp, X } from 'lucide-react'
import { cx } from './ui'

export function OtpInput({ value, onChange, disabled, error, autoFocus = true }: { value: string; onChange: (v: string) => void; disabled?: boolean; error?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  useEffect(() => { if (autoFocus) refs.current[0]?.focus() }, [autoFocus])
  const set = (i: number, ch: string) => {
    const arr = value.padEnd(6, ' ').split('')
    arr[i] = ch || ' '
    onChange(arr.join('').replace(/\s+$/, ''))
  }
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus()
  }
  const onPaste = (e: ClipboardEvent) => {
    const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (d) { e.preventDefault(); onChange(d); refs.current[Math.min(5, d.length)]?.focus() }
  }
  return (
    <div className="flex gap-2 sm:gap-3" onPaste={onPaste} role="group" aria-label="Kod OTP 6 digit">
      {Array.from({ length: 6 }, (_, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el }} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1} disabled={disabled}
          aria-label={`Digit ${i + 1}`} value={value[i]?.trim() ?? ''}
          onChange={(e) => { const ch = e.target.value.replace(/\D/g, '').slice(-1); set(i, ch); if (ch && i < 5) refs.current[i + 1]?.focus() }}
          onKeyDown={(e) => onKey(i, e)}
          className={cx('size-12 rounded-field border-2 bg-white text-center text-xl font-extrabold text-ink focus:border-forest focus:outline-none sm:size-14', error ? 'border-bad' : 'border-line')} />
      ))}
    </div>
  )
}

/** Mock file picker: records the file name only; nothing is uploaded. */
export function FileUploadMock({ label, hint, value, onChange, accept = '.pdf,.jpg,.png', required }: { label: string; hint?: string; value: string | null; onChange: (name: string | null) => void; accept?: string; required?: boolean }) {
  const id = useId()
  return (
    <div className={cx('rounded-xl border-2 border-dashed p-4', value ? 'border-ok/40 bg-ok-bg' : 'border-sand bg-white')}>
      <div className="flex items-center gap-3">
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', value ? 'bg-ok text-white' : 'bg-soft text-forest')} aria-hidden>{value ? <FileCheck className="size-5" /> : <FileUp className="size-5" />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">{label}{required && <span className="text-bad"> *</span>}</p>
          <p className="truncate text-xs text-text-3">{value ?? hint ?? 'PDF, JPG atau PNG, maksimum 10 MB'}</p>
        </div>
        {value ? (
          <button type="button" onClick={() => onChange(null)} className="grid size-10 place-items-center rounded-full hover:bg-white" aria-label={`Buang ${label}`}><X className="size-4" /></button>
        ) : (
          <label htmlFor={id} className="inline-flex min-h-10 cursor-pointer items-center rounded-btn border border-line bg-white px-3 text-sm font-bold text-forest hover:border-forest">
            Pilih fail
            <input id={id} type="file" accept={accept} className="sr-only" onChange={(e) => onChange(e.target.files?.[0]?.name ?? null)} />
          </label>
        )}
      </div>
    </div>
  )
}
