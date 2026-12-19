import { CreditCard, HelpCircle, Moon, Printer, ShieldCheck, Sun } from 'lucide-react'
import { PopText } from './nyx/PopText'

export default function TopBar({ onOpenHelp, theme = 'dark', onToggleTheme }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[image:var(--gradient-brand)] text-[var(--on-accent)] shadow-[var(--shadow-brand)]">
            <CreditCard className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PopText
                as="h1"
                text="KTM Studio"
                hoverColor="#fb923c"
                className="text-[15px] font-semibold tracking-tight text-slate-900"
              />
              <span className="hidden rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-700 ring-1 ring-inset ring-brand-100 sm:inline">
                Smart Generator
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500">
              Kartu Tanda Mahasiswa · Institut Shanti Bhuana
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            100% Client-side
          </span>
          <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 lg:inline-flex">
            <Printer className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            300 PPI · 87 × 55 mm
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            title={theme === 'dark' ? 'Tema terang' : 'Tema gelap'}
            className="comfort-target inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"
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
            className="comfort-target inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
        </div>
      </div>
    </header>
  )
}
