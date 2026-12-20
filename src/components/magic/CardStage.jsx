import { useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '../../lib/utils'

/**
 * Panggung 3D untuk kartu KTM: kartu miring halus mengikuti kursor dengan
 * kilau lembut di permukaannya. Nonaktif saat reduced motion aktif.
 */
export function CardStage({ children, className, max = 5 }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()

  const onPointerMove = (event) => {
    const el = ref.current
    if (reduce || !el) return
    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    el.style.setProperty('--rx', ((0.5 - py) * max).toFixed(2) + 'deg')
    el.style.setProperty('--ry', ((px - 0.5) * max).toFixed(2) + 'deg')
    el.style.setProperty('--mx', (px * 100).toFixed(1) + '%')
    el.style.setProperty('--my', (py * 100).toFixed(1) + '%')
  }

  const reset = () => {
    const el = ref.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <div
      className={cn('group/stage [perspective:1200px]', className)}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
    >
      <div
        ref={ref}
        className="relative transition-transform duration-300 ease-out [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] [transform-style:preserve-3d]"
      >
        {children}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/stage:opacity-100"
          style={{
            background:
              'radial-gradient(360px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.16), transparent 60%)',
          }}
        />
      </div>
    </div>
  )
}

export default CardStage
