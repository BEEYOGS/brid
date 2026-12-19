import { cn } from '../../lib/utils'

/**
 * Nyx UI "Halo Ring" (diadaptasi ke JavaScript).
 * Cincin gradien berputar sebagai aksen dekoratif di sekitar konten.
 * Sumber: https://nyxui.com/components/halo-ring
 */
export function HaloRing({
  children,
  className,
  ringClassName,
  duration = 12,
  thickness = 1.5,
}) {
  return (
    <span className={cn('relative inline-flex items-center justify-center', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-full [animation:halo-spin_var(--halo-duration)_linear_infinite]',
          ringClassName,
        )}
        style={{
          '--halo-duration': duration + 's',
          padding: thickness + 'px',
          background:
            'conic-gradient(from 0deg, transparent 0 30%, var(--accent-plus) 48%, var(--accent) 62%, var(--accent-hover) 76%, transparent 92%)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      {children}
    </span>
  )
}

export default HaloRing
