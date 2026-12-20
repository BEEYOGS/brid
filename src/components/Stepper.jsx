import { Check } from 'lucide-react'
import { STEPS } from '../lib/constants'
import { cn } from '../lib/utils'

export default function Stepper({ current, onSelect, hasStudents }) {
  const progress = ((current - 1) / (STEPS.length - 1)) * 100
  return (
    <nav aria-label="Langkah pengerjaan" className="border-b border-slate-200/80 bg-[var(--bg)]/60 backdrop-blur">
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
                {active && (
                  <span aria-hidden="true" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />
                )}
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
