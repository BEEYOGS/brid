import { cn } from '../../lib/utils'

/**
 * Magic UI "Shimmer Button" (diadaptasi ke JavaScript).
 * CTA beraksen dengan kilau yang menyapu dari kiri ke kanan.
 * Sumber: https://magicui.design/docs/components/shimmer-button
 */
export function ShimmerLayer({ duration = 3.2, color = 'rgba(255,255,255,0.55)' }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 [animation:sheen_var(--shimmer-duration)_linear_infinite]"
      style={{
        '--shimmer-duration': duration + 's',
        backgroundImage: 'linear-gradient(90deg, transparent, ' + color + ', transparent)',
      }}
    />
  )
}

export function ShimmerButton({
  children,
  className,
  shimmerColor = 'rgba(255,255,255,0.55)',
  shimmerDuration = 3.2,
  ...props
}) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'group relative inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-lg px-5 py-3',
        'text-sm font-semibold text-[var(--on-accent)]',
        'bg-[image:var(--gradient-brand)] shadow-[var(--shadow-brand)]',
        'transition-transform duration-200 hover:-translate-y-0.5',
        'hover:shadow-[var(--shadow-brand-soft)] active:translate-y-0',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
    >
      <ShimmerLayer color={shimmerColor} duration={shimmerDuration} />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  )
}

export default ShimmerButton
