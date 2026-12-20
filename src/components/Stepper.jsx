import { Check } from 'lucide-react'
import { STEPS } from '../lib/constants'
import { cn } from '../lib/utils'

/**
 * Navigasi langkah.
 * - `variant="bar"` (default): bilah horizontal, dipakai di layar kecil.
 * - `variant="rail"`: rel vertikal di desktop, seperti checklist produksi.
 */
export default function Stepper({ current, onSelect, hasStudents, variant = 'bar' }) {
  const progress = ((current - 1) / (STEPS.length - 1)) * 100

  if (variant === 'rail') {
    return (
      <nav aria-label="Langkah pengerjaan" className="w-[196px] shrink-0">
        <div className="sticky top-[84px]">
          <p className="label-caps px-3 pb-3">Alur kerja</p>
          <div className="relative space-y-0.5">
            <span aria-hidden="true" className="absolute left-[26px] top-4 bottom-8 w-px bg-slate-200" />
            <span
              aria-hidden="true"
              className="absolute left-[26px] top-4 w-px bg-brand-600/60 transition-[height] duration-500"
              style={{ height: `calc(${progress}% - 16px)` }}
            />
            {STEPS.map((step) => {
              const active = current === step.id
              const completed = current > step.id
              const disabled = step.id >= 3 && !hasStudents
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => !disabled && onSelect(step.id)}
                  disabled={disabled}
                  aria-current={active ? 'step' : undefined}
                  title={disabled ? 'Muat data Excel terlebih dahulu' : step.description}
                  className={cn(
                    'group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition',
                    disabled ? 'cursor-not-allowed opacity-40' : 'hover:bg-slate-100/70',
                    active && 'bg-gradient-to-r from-brand-500/15 via-brand-500/5 to-transparent',
                  )}
                >
                  <span
                    className={cn(
                      'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] tabular-nums transition',
                      active
                        ? 'border-transparent bg-[image:var(--gradient-brand)] text-[var(--on-accent)] shadow-[0_0_18px_-2px_var(--accent)]'
                        : completed
                          ? 'border-transparent bg-emerald-500 text-white'
                          : 'border-slate-300 bg-[var(--bg)] text-slate-400',
                    )}
                  >
                    {completed && !active ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /> : `0${step.id}`}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        'block truncate text-[13px] font-medium',
                        active ? 'text-slate-900' : 'text-slate-600 group-hover:text-slate-800',
                      )}
                    >
                      {step.short}
                    </span>
                    <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">
                      {active ? 'Aktif' : completed ? 'Selesai' : disabled ? 'Belum' : 'Menunggu'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 border-t border-slate-200/80 px-3 pt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-slate-400">
            <p>
              Langkah <span className="text-slate-600">{current}</span> / {STEPS.length}
            </p>
            <p className="mt-0.5">± 5 menit untuk 150 kartu</p>
          </div>
        </div>
      </nav>
    )
  }

  return (
    <nav aria-label="Langkah pengerjaan" className="border-b border-slate-200/80 bg-[var(--bg)]/60 backdrop-blur lg:hidden">
      <div className="shell">
        <div className="flex items-stretch overflow-x-auto">
          {STEPS.map((step) => {
            const active = current === step.id
            const completed = current > step.id
            const disabled = step.id >= 3 && !hasStudents
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => !disabled && onSelect(step.id)}
                disabled={disabled}
                aria-current={active ? 'step' : undefined}
                title={disabled ? 'Muat data Excel terlebih dahulu' : step.description}
                className={cn(
                  'group relative flex shrink-0 items-center gap-2 px-3 py-3 text-left transition sm:px-4',
                  disabled ? 'cursor-not-allowed opacity-40' : 'hover:bg-slate-100/60',
                )}
              >
                <span
                  className={cn(
                    'inline-flex w-4 justify-center font-mono text-[11px] tabular-nums tracking-wider',
                    active ? 'text-brand-600' : completed ? 'text-emerald-600' : 'text-slate-400',
                  )}
                >
                  {completed ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : `0${step.id}`}
                </span>
                <span
                  className={cn(
                    'whitespace-nowrap text-xs font-medium sm:text-[13px]',
                    active ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-800',
                  )}
                >
                  {step.short}
                </span>
                {active && <span aria-hidden="true" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />}
              </button>
            )
          })}
          <div className="ml-auto hidden items-center pl-3 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400 sm:flex">
            {current} / {STEPS.length}
          </div>
        </div>
        <div className="h-px w-full bg-slate-200/70">
          <div className="h-px bg-brand-600/70 transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </nav>
  )
}
