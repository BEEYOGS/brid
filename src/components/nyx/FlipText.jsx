import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { cn } from '../../lib/utils'

/**
 * Nyx UI "Flip Text" (diadaptasi ke JavaScript).
 * Kata berganti dengan putaran 3D halus; berhenti saat reduced motion aktif.
 * Sumber: https://nyxui.com/components/flip-text
 */
export function FlipText({ words, interval = 2600, className }) {
  const [index, setIndex] = useState(0)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (reduce || words.length < 2) return undefined
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length)
    }, interval)
    return () => window.clearInterval(id)
  }, [interval, reduce, words.length])

  const current = words[index] ?? words[0] ?? ''

  return (
    <span className={cn('relative inline-flex overflow-hidden align-bottom', className)}>
      <span className="sr-only">{words.join(', ')}</span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current}
          aria-hidden="true"
          initial={reduce ? false : { rotateX: -75, opacity: 0, y: '0.25em' }}
          animate={{ rotateX: 0, opacity: 1, y: 0 }}
          exit={reduce ? undefined : { rotateX: 75, opacity: 0, y: '-0.25em' }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="inline-block whitespace-nowrap [transform-style:preserve-3d]"
        >
          {current}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export default FlipText
