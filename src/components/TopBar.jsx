import { ArrowRight, CreditCard, HelpCircle, Moon, Search, Sun } from 'lucide-react'
import { STEPS } from '../lib/constants'
import { cn } from '../lib/utils'
import { PopText } from './nyx/PopText'

export default function TopBar({
  onOpenHelp,
  onOpenCommands,
  theme = 'dark',
  onToggleTheme,
  currentStep = 1,
  onSelectStep,
  hasStudents = false,
  onNextStep,
  nextDisabled = false,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[var(--bg)]/90 backdrop-blur-xl">
      <div aria-hidden="true" className="h-px w-full bg-[image:var(--gradient-brand)] opacity-80" />
      <div className="shell flex h-16 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <PopText
              as="h1"
              text="KTM Studio"
              hoverColor="var(--accent)"
              className="text-[17px] font-semibold tracking-tight text-slate-900"
            />
            <p className="truncate font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">
              Institut Shanti Bhuana
            </p>
          </div>
        </div>

        <nav aria-label="Navigasi langkah" className="hidden items-center gap-0.5 lg:flex">
          {STEPS.map((step) => {
            const active = currentStep === step.id
            const disabled = step.id >= 3 && !hasStudents
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => !disabled && onSelectStep?.(step.id)}
                disabled={disabled}
                aria-current={active ? 'step' : undefined}
                title={disabled ? 'Muat data Excel terlebih dahulu' : step.description}
                className={cn(
                  'relative inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors',
                  active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900',
                  disabled && 'cursor-not-allowed opacity-40',
                )}
              >
                <span className="font-mono text-[10px] tabular-nums opacity-70">0{step.id}</span>
                {step.short}
              </button>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onOpenCommands}
            aria-label="Buka command palette (Ctrl+K)"
            title="Command palette (Ctrl+K)"
            className="comfort-target inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            title={theme === 'dark' ? 'Tema terang' : 'Tema gelap'}
            className="comfort-target inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="Buka panduan"
            className="comfort-target inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
          {onNextStep && (
            <button
              type="button"
              onClick={onNextStep}
              disabled={nextDisabled}
              className="btn-primary btn-sm ml-1 hidden h-9 px-4 sm:inline-flex"
            >
              Lanjut
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
