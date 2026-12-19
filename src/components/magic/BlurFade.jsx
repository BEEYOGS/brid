import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { cn } from '../../lib/utils'

/**
 * Magic UI "Blur Fade" (diadaptasi ke JavaScript).
 * Muncul halus saat masuk viewport; nonaktif bila reduced motion aktif.
 * Sumber: https://magicui.design/docs/components/blur-fade
 */
export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.45,
  yOffset = 10,
  blur = '6px',
  once = true,
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once, margin: '-40px' })
  const reduce = useReducedMotion()
  const observable = typeof IntersectionObserver !== 'undefined'

  return (
    <motion.div
      ref={ref}
      className={cn(className)}
      initial={reduce ? false : { y: yOffset, opacity: 0, filter: 'blur(' + blur + ')' }}
      animate={reduce || inView || !observable ? { y: 0, opacity: 1, filter: 'blur(0px)' } : undefined}
      transition={{ duration, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

export default BlurFade
