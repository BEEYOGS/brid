import { cn } from '../../lib/utils'

/**
 * Magic UI "Border Beam" (diadaptasi ke JavaScript).
 * Cincin gradien berputar di tepi kartu; hemat GPU dan aman di semua browser.
 * Sumber: https://magicui.design/docs/components/border-beam
 */
export function BorderBeam({
  className,
  duration = 7,
  delay = 0,
  colorFrom = 'var(--accent-plus)',
  colorTo = 'var(--accent)',
  borderWidth = 1.5,
}) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]', className)}
    >
      <div
        className="absolute inset-0 rounded-[inherit] [animation:halo-spin_var(--beam-duration)_linear_infinite]"
        style={{
          '--beam-duration': duration + 's',
          animationDelay: delay + 's',
          padding: borderWidth + 'px',
          background:
            'conic-gradient(from 0deg, transparent 0 58%, ' +
            colorFrom +
            ' 76%, ' +
            colorTo +
            ' 86%, transparent 100%)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
    </div>
  )
}

export default BorderBeam
