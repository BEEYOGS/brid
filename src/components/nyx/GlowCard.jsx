import { cn } from '../../lib/utils'

/**
 * Nyx UI "Glow Card" (diadaptasi ke JavaScript).
 * Cahaya lembut muncul di belakang kartu saat di-hover.
 * Sumber: https://nyxui.com/components/glow-card
 */
export function GlowCard({
  children,
  className,
  glowColor = 'var(--accent)',
  intensity = 0.35,
  as: Tag = 'div',
  ...props
}) {
  return (
    <Tag {...props} className={cn('group/glow relative rounded-xl', className)}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 -z-10 rounded-[calc(var(--radius-lg)+8px)] opacity-0 blur-2xl transition-opacity duration-500 group-hover/glow:opacity-100"
        style={{
          background:
            'radial-gradient(60% 60% at 50% 100%, color-mix(in oklab, ' +
            glowColor +
            ' ' +
            Math.round(intensity * 100) +
            '%, transparent), transparent 70%)',
        }}
      />
      {children}
    </Tag>
  )
}

export default GlowCard
