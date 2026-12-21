import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import { STEPS } from '../lib/constants'
import { cn } from '../lib/utils'
import { ShimmerLayer } from './magic/ShimmerButton'

/**
 * Dock aksi mengambang di bawah: navigasi utama aplikasi.
 * Titik langkah bisa diklik untuk melompat (dengan penjagaan data).
 */
export default function ActionDock({
  step,
  onSelectStep,
  onBack,
  onNext,
  backDisabled,
  nextDisabled,
  nextLabel,
  hasStudents,
  done,
}) {
  const current = STEPS.find((item) => item.id === step)

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/92 p-1.5 shadow-[0_12px_40px_-16px_rgba(15,23,42,0.35)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/88 sm:w-auto">
        <button
          type="button"
          onClick={onBack}
          disabled={backDisabled}
          className="btn-ghost btn-sm !rounded-xl !px-3"
          aria-label="Kembali ke langkah sebelumnya"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Kembali</span>
        </button>

        <div className="hidden h-8 w-px bg-slate-200 dark:bg-white/10 sm:block" aria-hidden="true" />

        <div className="flex min-w-0 flex-1 items-center justify-center gap-3 px-1 sm:px-3">
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 font-mono text-[10px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {step}
            </span>
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              {current?.short || 'Langkah'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {STEPS.map((item) => {
              const active = item.id === step
              const completed = item.id < step
              const disabled = item.id >= 3 && !hasStudents
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => !disabled && onSelectStep?.(item.id)}
                  disabled={disabled}
                  aria-label={`Ke langkah ${item.id}: ${item.short}`}
                  aria-current={active ? 'step' : undefined}
                  title={item.short}
                  className={cn(
                    'group relative flex h-8 items-center justify-center rounded-full transition-all disabled:cursor-not-allowed disabled:opacity-40',
                    active ? 'w-9' : 'w-7 hover:bg-slate-100 dark:hover:bg-white/5',
                  )}
                >
                  <span
                    className={cn(
                      'block h-2 rounded-full transition-all duration-300',
                      active
                        ? 'w-7 bg-slate-900 dark:bg-white'
                        : completed
                          ? 'w-2 bg-emerald-500'
                          : 'w-2 bg-slate-300 dark:bg-slate-600',
                    )}
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>
        </div>

        <div className="hidden h-8 w-px bg-slate-200 dark:bg-white/10 sm:block" aria-hidden="true" />

        {done ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Selesai
          </span>
        ) : (
          <button
            type="button"
            onClick={onNext}
            disabled={nextDisabled}
            className="btn-primary btn-sm relative overflow-hidden !rounded-xl !px-4"
          >
            <ShimmerLayer duration={3.6} color="rgba(255,255,255,0.35)" />
            <span className="relative z-10 inline-flex items-center gap-2">
              {nextLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
    </div>
  )
}
