import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { formatNumber } from '../../lib/utils'

/**
 * Magic UI "Number Ticker" (diadaptasi ke JavaScript).
 * Angka naik halus menuju nilai baru; langsung tampil saat reduced motion aktif.
 * Sumber: https://magicui.design/docs/components/number-ticker
 */
export function NumberTicker({ value = 0, duration = 800, className }) {
  const reduce = useReducedMotion()
  const target = Number(value) || 0
  const [display, setDisplay] = useState(reduce ? target : 0)
  const displayRef = useRef(reduce ? target : 0)

  useEffect(() => {
    if (reduce) {
      displayRef.current = target
      setDisplay(target)
      return undefined
    }
    const from = displayRef.current
    if (from === target) return undefined
    let raf = 0
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = Math.round(from + (target - from) * eased)
      displayRef.current = next
      setDisplay(next)
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        displayRef.current = target
        setDisplay(target)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration, reduce])

  return <span className={className}>{formatNumber(display)}</span>
}

export default NumberTicker
