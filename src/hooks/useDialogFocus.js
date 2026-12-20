import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Perilaku dialog yang benar: fokus masuk ke dialog, Tab berputar di dalamnya,
 * Esc menutup, dan fokus kembali ke elemen pemicu saat ditutup.
 */
export function useDialogFocus(open, containerRef, onClose, options = {}) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const { initialSelector } = options

  useEffect(() => {
    if (!open) return undefined
    const container = containerRef.current
    if (!container) return undefined
    const previous = document.activeElement
    const finePointer = window.matchMedia?.('(pointer: fine)').matches ?? true

    const focusables = () =>
      Array.from(container.querySelectorAll(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )

    const initial = initialSelector ? container.querySelector(initialSelector) : null
    if (initial && finePointer) initial.focus()
    else container.focus()

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current?.()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (!items.length) {
        event.preventDefault()
        container.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [open, containerRef, initialSelector])
}
