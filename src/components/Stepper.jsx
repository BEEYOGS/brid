import { Check, LayoutTemplate, Database, BadgeCheck, Download } from 'lucide-react'
import { STEPS } from '../lib/constants'
import { cn } from '../lib/utils'

const ICONS = {
  template: LayoutTemplate,
  data: Database,
  verify: BadgeCheck,
  export: Download,
}

export default function Stepper({ current, onSelect, hasStudents }) {
  return (
    <nav aria-label="Langkah pengerjaan" className="border-b border-slate-200/70 bg-white/60 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center gap-1 overflow-x-auto px-4 py-2 lg:gap-1.5 lg:px-6">
        {STEPS.map((step, index) => {
          const Icon = ICONS[step.key]
          const active = current === step.id
          const completed = current > step.id
          const disabled = step.id >= 3 && !hasStudents
          return (
            <div key={step.id} className={cn('flex items-center', index < STEPS.length - 1 && 'flex-1')}>
              <button
                type="button"
                onClick={() => !disabled && onSelect(step.id)}
                disabled={disabled}
                aria-current={active ? 'step' : undefined}
                title={disabled ? 'Muat data Excel terlebih dahulu' : step.description}
                className={cn(
                  'group flex shrink-0 items-center gap-2.5 rounded-full px-2 py-1.5 text-left transition sm:px-2.5',
                  disabled ? 'cursor-not-allowed opacity-45' : 'hover:bg-slate-100/80',
                  active && 'bg-brand-50',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition',
                    active &&
                      'border-transparent bg-[image:var(--gradient-brand)] text-[var(--on-accent)] shadow-[var(--shadow-brand)]',
                    completed && !active && 'border-transparent bg-emerald-500 text-white',
                    !active && !completed && 'border-slate-200 bg-white text-slate-500 group-hover:border-slate-300',
                  )}
                >
                  {completed && !active ? (
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <span className="hidden min-w-0 flex-col sm:flex">
                  <span
                    className={cn(
                      'text-[10px] font-semibold uppercase tracking-wider',
                      active ? 'text-brand-700' : completed ? 'text-emerald-600' : 'text-slate-400',
                    )}
                  >
                    Langkah {step.id}
                  </span>
                  <span
                    className={cn(
                      'whitespace-nowrap text-xs font-semibold sm:text-[13px]',
                      active ? 'text-slate-900' : 'text-slate-600',
                    )}
                  >
                    {step.short}
                  </span>
                </span>
              </button>
              {index < STEPS.length - 1 && (
                <div className="mx-1 hidden h-px min-w-3 flex-1 sm:block lg:mx-2">
                  <div
                    className={cn(
                      'h-full w-full rounded-full',
                      completed || current > step.id ? 'bg-brand-400/60' : 'bg-slate-200',
                    )}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </nav>
  )
}
