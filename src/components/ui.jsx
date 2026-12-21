import { useEffect, useId, useRef, useState } from 'react'
import {
  Check,
  Sparkles,
  X,
} from 'lucide-react'
import { STATUS_META } from '../lib/constants'
import { clamp, cn, normalizeHexColor, round } from '../lib/utils'
import { useDialogFocus } from '../hooks/useDialogFocus'

export function NumInput({
  label,
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 0.1,
  suffix,
  precision = 2,
  className,
  inputClassName,
  title,
}) {
  const format = (v) => String(Number(round(Number(v) || 0, precision)))
  const [text, setText] = useState(() => format(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setText(format(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused, precision])

  const handleChange = (event) => {
    const raw = event.target.value
    setText(raw)
    const parsed = Number.parseFloat(String(raw).replace(',', '.'))
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
      onChange?.(round(parsed, 2))
    }
  }

  const commit = () => {
    setFocused(false)
    const parsed = Number.parseFloat(String(text).replace(',', '.'))
    let next = Number.isFinite(parsed) ? clamp(parsed, min, max) : Number(value) || 0
    next = round(next, 2)
    if (next !== value) onChange?.(next)
    setText(format(next))
  }

  return (
    <div className={className}>
      {label && <span className="label">{label}</span>}
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          value={text}
          min={Number.isFinite(min) ? min : undefined}
          max={Number.isFinite(max) ? max : undefined}
          step={step}
          title={title}
          aria-label={label || title || 'Nilai angka'}
          onFocus={() => setFocused(true)}
          onChange={handleChange}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className={cn(
            'input px-2.5 py-1.5 text-sm tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
            suffix && 'pr-8',
            inputClassName,
          )}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}

export function ColorInput({ label, value, onChange, presets, className, compact = false }) {
  const safe = normalizeHexColor(value, '#000000')
  const [text, setText] = useState(safe)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setText(safe)
  }, [safe, focused])

  const handleText = (raw) => {
    setText(raw)
    if (/^#?[0-9a-fA-F]{6}$/.test(raw.trim())) {
      onChange?.(normalizeHexColor(raw, safe))
    } else if (/^#?[0-9a-fA-F]{3}$/.test(raw.trim())) {
      onChange?.(normalizeHexColor(raw, safe))
    }
  }

  const commit = () => {
    setFocused(false)
    const normalized = normalizeHexColor(text, safe)
    setText(normalized)
    if (normalized !== safe) onChange?.(normalized)
  }

  const isLight = (hex) => {
    const h = normalizeHexColor(hex, '#000000').slice(1)
    const r = parseInt(h.slice(0, 2), 16)
    const g = parseInt(h.slice(2, 4), 16)
    const b = parseInt(h.slice(4, 6), 16)
    return (r * 299 + g * 587 + b * 114) / 1000 > 160
  }

  return (
    <div className={className}>
      {label && <span className="label">{label}</span>}
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={safe}
          onChange={(event) => onChange?.(event.target.value.toUpperCase())}
          className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white shadow-sm ring-1 ring-inset ring-black/5 transition hover:scale-[1.03]"
          aria-label={label ? `${label}: pilih warna` : 'Pilih warna'}
          title="Pilih warna"
        />
        <input
          type="text"
          name="hexColor"
          autoComplete="off"
          value={text}
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onChange={(event) => handleText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className={cn('input px-2.5 py-1.5 font-mono text-xs uppercase', compact ? 'w-[96px]' : 'w-28')}
          aria-label={label ? `${label} (hex)` : 'Kode warna hex'}
        />
      </div>
      {presets?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Pilihan warna cepat">
          {presets.map((preset) => {
            const active = normalizeHexColor(preset.value) === safe
            return (
              <button
                key={preset.value}
                type="button"
                title={preset.name}
                aria-label={preset.name || preset.value}
                aria-pressed={active}
                onClick={() => onChange?.(normalizeHexColor(preset.value))}
                className={cn(
                  'inline-flex h-7 w-7 items-center justify-center rounded-md border shadow-sm transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white',
                  active ? 'border-transparent ring-2 ring-brand-500 ring-offset-2 ring-offset-white' : 'border-slate-200',
                )}
                style={{ backgroundColor: preset.value }}
              >
                {active && (
                  <Check
                    className="h-3.5 w-3.5"
                    style={{ color: isLight(preset.value) ? '#18181b' : '#ffffff' }}
                    aria-hidden="true"
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function Toggle({ checked, onChange, label, description, disabled = false, className }) {
  const id = useId()
  const toggle = () => {
    if (!disabled) onChange?.(!checked)
  }
  return (
    <div className={cn('flex items-start gap-3', disabled ? 'cursor-not-allowed opacity-55' : '', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={!label && !description ? 'Aktifkan opsi' : undefined}
        disabled={disabled}
        onClick={toggle}
        className={cn(
          'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-[6px] border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2',
          checked ? 'border-slate-900 bg-slate-900' : 'border-slate-300 bg-slate-100',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-[4px] bg-white shadow-sm transition-transform',
            checked ? 'translate-x-[22px]' : 'translate-x-1',
          )}
        />
      </button>
      {(label || description) && (
        <label htmlFor={id} className={cn('min-w-0 select-none', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
          {label && <span className="block text-sm font-medium text-slate-800">{label}</span>}
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{description}</span>}
        </label>
      )}
    </div>
  )
}

export function ProgressBar({ value = 0, className, barClassName }) {
  const percent = clamp(Number(value) || 0, 0, 100)
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-200', className)}
    >
      <div
        className={cn('h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-500 transition-[width] duration-300 ease-out', barClassName)}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

export function StatusBadge({ status, size = 'sm', short = false }) {
  const meta = STATUS_META[status]
  if (!meta) {
    if (status === 'sample') {
      return (
        <span className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-slate-600">
          <Sparkles className="h-3 w-3" />
          Contoh
        </span>
      )
    }
    return null
  }
  const tone = {
    emerald: { box: 'border-emerald-300 bg-emerald-50 text-emerald-800', dot: 'bg-emerald-500' },
    amber: { box: 'border-amber-300 bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
    rose: { box: 'border-rose-300 bg-rose-50 text-rose-800', dot: 'bg-rose-500' },
    sky: { box: 'border-sky-300 bg-sky-50 text-sky-800', dot: 'bg-sky-500' },
  }[meta.color]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap border px-2 py-0.5 font-mono uppercase tracking-[0.08em]',
        tone?.box,
        size === 'xs' ? 'text-[9px]' : 'text-[10px]',
      )}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0', tone?.dot)} aria-hidden="true" />
      {short ? meta.short : meta.label}
    </span>
  )
}

export function Modal({ open, onClose, title, subtitle, icon, children, footer, maxWidth = 'max-w-2xl', initialFocus }) {
  const dialogRef = useRef(null)
  const titleId = useId()
  useDialogFocus(open, dialogRef, onClose, { initialSelector: initialFocus })

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-xl bg-white shadow-pop outline-none ring-1 ring-black/5 sm:rounded-xl',
          maxWidth,
        )}
      >
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          {icon && <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">{icon}</div>}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="comfort-target rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export function Spinner({ className }) {
  return (
    <span
      className={cn('inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)}
      aria-hidden="true"
    />
  )
}

export function EmptyHint({ icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">{icon}</div>}
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {children && <div className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">{children}</div>}
    </div>
  )
}

export function useIndeterminateCheckbox(checked, indeterminate) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate) && !checked
  }, [checked, indeterminate])
  return ref
}

export { X }
