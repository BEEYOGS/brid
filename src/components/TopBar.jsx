import { CreditCard, HelpCircle, Moon, Printer, Search, Sun } from 'lucide-react'
import { PopText } from './nyx/PopText'

export default function TopBar({ onOpenHelp, onOpenCommands, theme = 'dark', onToggleTheme }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[var(--bg)]/85 backdrop-blur-xl">
      <div aria-hidden="true" className="h-0.5 w-full bg-[image:var(--gradient-brand)] opacity-90" />
      <div className="shell flex h-14 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PopText
                as="h1"
                text="KTM Studio"
                hoverColor="var(--accent)"
                className="text-[15px] font-semibold tracking-tight text-slate-900"
              />
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400 sm:inline">
                Smart Generator
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500">
              Institut Shanti Bhuana · Kartu Tanda Mahasiswa
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <span className="hidden items-center gap-1.5 pr-2 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500 md:inline-flex">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            100% lokal
          </span>
          <span className="hidden items-center gap-1.5 pr-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500 lg:inline-flex">
            <Printer className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            300 PPI · 87×55 mm
          </span>
          <button
            type="button"
            onClick={onOpenCommands}
            aria-label="Buka command palette (Ctrl+K)"
            title="Command palette (Ctrl+K)"
            className="comfort-target mr-0.5 hidden h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 font-mono text-[10px] uppercase tracking-wider text-slate-500 transition hover:border-slate-300 hover:text-slate-800 sm:inline-flex"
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
