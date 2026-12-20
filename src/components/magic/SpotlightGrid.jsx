import { useEffect, useRef } from 'react'

/**
 * Latar grid dengan sorotan mengikuti kursor (efek ala Vue Bits "Dot Grid",
 * diadaptasi ke React). Hanya memakai transform/opacity lewat mask, tanpa
 * animasi otomatis sehingga aman untuk prefers-reduced-motion.
 */
export function SpotlightGrid({ cell = 48, radius = 320 }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let raf = 0
    let lastEvent = null
    const apply = () => {
      raf = 0
      if (!lastEvent) return
      el.style.setProperty('--sx', `${lastEvent.clientX}px`)
      el.style.setProperty('--sy', `${lastEvent.clientY}px`)
    }
    const onMove = (event) => {
      lastEvent = event
      if (!raf) raf = requestAnimationFrame(apply)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const gridImage =
    'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)'
  const spotlightImage =
    'linear-gradient(to right, var(--border-strong) 1px, transparent 1px), linear-gradient(to bottom, var(--border-strong) 1px, transparent 1px)'

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <div
        className="absolute inset-0 opacity-50 dark:opacity-90"
        style={{
          backgroundImage: gridImage,
          backgroundSize: `${cell}px ${cell}px`,
          maskImage: 'radial-gradient(ellipse 70% 48% at 50% 0%, black 8%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 48% at 50% 0%, black 8%, transparent 70%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-500 [@media(pointer:fine)]:opacity-70"
        style={{
          backgroundImage: spotlightImage,
          backgroundSize: `${cell}px ${cell}px`,
          maskImage: `radial-gradient(${radius}px circle at var(--sx, 50%) var(--sy, 20%), black 0%, transparent 65%)`,
          WebkitMaskImage: `radial-gradient(${radius}px circle at var(--sx, 50%) var(--sy, 20%), black 0%, transparent 65%)`,
        }}
      />
    </div>
  )
}

export default SpotlightGrid
