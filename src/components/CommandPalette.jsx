import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Search } from 'lucide-react'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { cn } from '../lib/utils'

/**
 * Command palette (Ctrl/⌘ K): navigasi cepat antar langkah, tema, panduan.
 * Mendukung keyboard penuh: ↑↓ pilih, ↵ jalankan, Esc tutup.
 */
export default function CommandPalette({ open, onClose, commands }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const panelRef = useRef(null)
  useDialogFocus(open, panelRef, onClose, { initialSelector: 'input[role="combobox"]' })

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = (commands || []).filter((cmd) => cmd.enabled !== false)
    if (!q) return items
    return items.filter((cmd) => `${cmd.label} ${cmd.keywords || ''}`.toLowerCase().includes(q))
  }, [commands, query])

  useEffect(() => {
    setActive((index) => Math.min(index, Math.max(0, filtered.length - 1)))
  }, [filtered.length])

  if (!open) return null

  const run = (command) => {
    if (!command) return
    onClose?.()
    command.run?.()
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, filtered.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(filtered[active])
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onClose?.()
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-pop outline-none"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-3.5">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            value={query}
            name="commandSearch"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Cari perintah…"
            aria-label="Cari perintah"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-list"
            aria-activedescendant={filtered[active] ? `cmd-${filtered[active].id}` : undefined}
            className="h-12 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:block">
            ESC
          </kbd>
        </div>
        <ul id="command-list" role="listbox" aria-label="Perintah" className="max-h-[340px] overflow-auto p-1.5">
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center text-xs text-slate-400">Tidak ada perintah yang cocok.</li>
          ) : (
            filtered.map((command, index) => {
              const Icon = command.icon
              const isActive = index === active
              return (
                <li key={command.id} id={`cmd-${command.id}`} role="option" aria-selected={isActive}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(index)}
                    onClick={() => run(command)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[13px] transition',
                      isActive ? 'bg-brand-50 text-slate-900' : 'text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {Icon && (
                      <Icon
                        className={cn('h-4 w-4 shrink-0', isActive ? 'text-brand-600' : 'text-slate-400')}
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 flex-1 truncate">{command.label}</span>
                    {command.hint && (
                      <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {command.hint}
                      </span>
                    )}
                    {isActive && <CornerDownLeft className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
                  </button>
                </li>
              )
            })
          )}
        </ul>
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">
          <span>↑ ↓ pilih · ↵ jalankan</span>
          <span>KTM Studio</span>
        </div>
      </div>
    </div>
  )
}
