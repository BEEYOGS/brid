import { Command, CreditCard, HelpCircle, Moon, Shield, Sun } from 'lucide-react'

export default function TopBar({ onOpenHelp, onOpenCommands, theme = 'light', onToggleTheme }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[var(--bg)]/88 backdrop-blur-xl">
      <div className="shell flex h-[60px] items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-[0_8px_20px_-10px_rgba(15,23,42,0.65)] ring-1 ring-white/10">
            <CreditCard className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg)] bg-emerald-500" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                KTM Studio
              </h1>
              <span className="hidden rounded-md border border-slate-200 bg-white/70 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500 sm:inline-flex dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                v1
              </span>
            </div>
            <p className="truncate font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
              Institut Shanti Bhuana <span className="mx-1 text-slate-300 dark:text-slate-600">/</span> Generator KTM
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-2.5 py-1.5 text-[10px] font-medium text-emerald-800 md:inline-flex dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Shield className="h-3 w-3" aria-hidden="true" />
            <span>Lokal &amp; privat</span>
          </div>

          <button
            type="button"
            onClick={onOpenCommands}
            aria-label="Buka command palette (Ctrl+K)"
            title="Command palette (Ctrl+K)"
            className="group inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white/70 px-2.5 text-slate-500 transition hover:border-slate-300 hover:bg-white hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Command className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden text-[11px] font-medium sm:inline">Perintah</span>
            <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono text-[9px] text-slate-400 sm:inline dark:border-white/10 dark:bg-white/5 dark:text-slate-500">Ctrl K</kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            title={theme === 'dark' ? 'Tema terang' : 'Tema gelap'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white/70 text-slate-500 transition hover:border-slate-300 hover:bg-white hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="Buka panduan"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white/70 px-2.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
        </div>
      </div>
    </header>
  )
}
