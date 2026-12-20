import { CreditCard, HelpCircle, Moon, Search, Sun } from 'lucide-react'
import { PopText } from './nyx/PopText'

export default function TopBar({ onOpenHelp, onOpenCommands, theme = 'dark', onToggleTheme }) {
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

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onOpenCommands}
            aria-label="Buka command palette (Ctrl+K)"
            title="Command palette (Ctrl+K)"
            className="comfort-target mr-1 hidden h-9 items-center gap-2 rounded-md border border-slate-200 px-2.5 font-mono text-[10px] uppercase tracking-wider text-slate-500 transition hover:border-slate-300 hover:text-slate-800 sm:inline-flex"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ctrl K</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            title={theme === 'dark' ? 'Tema terang' : 'Tema gelap'}
            className="comfort-target inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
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
            className="comfort-target inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
        </div>
      </div>
    </header>
  )
}
