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
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto flex w-full max-w-xl items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:w-auto">
        <button
          type="button"
          onClick={onBack}
          disabled={backDisabled}
          className="btn-ghost btn-sm rounded-full"
          aria-label="Kembali ke langkah sebelumnya"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Kembali</span>
        </button>

        <div className="flex flex-1 items-center justify-center gap-1.5 px-2">
          {STEPS.map((item) => {
            const active = item.id === step
            const disabled = item.id >= 3 && !hasStudents
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => !disabled && onSelectStep?.(item.id)}
                disabled={disabled}
                aria-label={`Ke langkah ${item.id}: ${item.short}`}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'h-6 rounded-full px-1 transition-colors disabled:cursor-not-allowed',
                  active ? 'w-7' : 'w-6 hover:bg-slate-100 dark:hover:bg-white/5',
                )}
              >
                <span
                  className={cn(
                    'mx-auto block h-1.5 rounded-full transition-all',
                    active
                      ? 'w-4 bg-[image:var(--gradient-brand)]'
                      : item.id < step
                        ? 'w-1.5 bg-slate-400'
                        : 'w-1.5 bg-slate-300 dark:bg-slate-600',
                  )}
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>

        {done ? (
          <span className="inline-flex items-center gap-1.5 px-3 font-mono text-[10px] uppercase tracking-wider text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Siap
          </span>
        ) : (
          <button
            type="button"
            onClick={onNext}
            disabled={nextDisabled}
            className="btn-primary btn-sm relative overflow-hidden rounded-full"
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
