import { cn } from '../../lib/utils'

/**
 * Efek "Star Border" ala Vue Bits (diadaptasi ke React).
 * Cincin gradien berputar di tepi kartu, tanpa mask sehingga tampil
 * konsisten di semua browser. Nonaktif otomatis saat reduced motion.
 */
export function StarBorder({
  children,
  className,
  innerClassName,
  duration = 9,
  colorFrom = 'var(--accent)',
  colorTo = 'transparent',
  radius = '12px',
}) {
  return (
    <div className={cn('relative overflow-hidden', className)} style={{ borderRadius: radius }}>
      <span
        aria-hidden="true"
        className="absolute inset-[-100%] [animation:halo-spin_var(--star-duration)_linear_infinite]"
        style={{
          '--star-duration': `${duration}s`,
          background: `conic-gradient(from 90deg at 50% 50%, transparent 18%, ${colorFrom} 48%, ${colorTo} 78%, transparent 82%)`,
        }}
      />
      <div
        className={cn('relative m-px bg-[var(--surface)]', innerClassName)}
        style={{ borderRadius: `calc(${radius} - 1px)` }}
      >
        {children}
      </div>
    </div>
  )
}

export default StarBorder
