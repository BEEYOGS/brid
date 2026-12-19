import { cn } from '../../lib/utils'

/**
 * Magic UI "Animated Gradient Text" (diadaptasi ke JavaScript).
 * Gradien bergerak pelan pada teks; berhenti otomatis saat reduced motion.
 * Sumber: https://magicui.design/docs/components/animated-gradient-text
 */
export function AnimatedGradientText({ children, className, speed = 9, variant = 'brand' }) {
  const gradient =
    variant === 'cool'
      ? 'var(--gradient-cool)'
      : variant === 'warm'
        ? 'var(--gradient-warm)'
        : 'var(--gradient-brand)'

  return (
    <span
      className={cn(
        'animate-gradient-text bg-clip-text text-transparent',
        className,
      )}
      style={{
        backgroundImage: gradient,
        animationDuration: speed + 's',
      }}
    >
      {children}
    </span>
  )
}

export default AnimatedGradientText
