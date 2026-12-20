import { useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '../../lib/utils'

/**
 * Magic UI "Tilt" (diadaptasi ke JavaScript).
 * Kartu miring halus mengikuti kursor dengan kilau lembut;
 * nonaktif saat reduced motion aktif.
 */
export function TiltCard({ children, className, max = 4.5, glare = true }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()

  const onPointerMove = (event) => {
    const el = ref.current
    if (reduce || !el) return
    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    const rx = (0.5 - py) * max * 2
    const ry = (px - 0.5) * max * 2
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
    el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
  }

  const reset = () => {
    const el = ref.current
    if (!el) return
    el.style.transform = ''
  }

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      className={cn(
        'group/tilt relative transition-transform duration-300 ease-out will-change-transform [transform-style:preserve-3d]',
        className,
      )}
    >
      {children}
      {glare && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/tilt:opacity-100"
          style={{
            background:
              'radial-gradient(420px circle at var(--gx, 50%) var(--gy, 50%), rgba(255,255,255,0.16), transparent 60%)',
          }}
        />
      )}
    </div>
  )
}

export default TiltCard
