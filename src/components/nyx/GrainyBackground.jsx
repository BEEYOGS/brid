import { useId } from 'react'
import { cn } from '../../lib/utils'

/**
 * Nyx UI "Grainy Background" (diadaptasi ke JavaScript).
 * Butiran halus ala kertas cetak; murni dekoratif.
 * Sumber: https://nyxui.com/components/grainy-background
 */
export function GrainyBackground({ className, opacity = 0.22 }) {
  const filterId = useId().replace(/:/g, '')
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 z-0 overflow-hidden', className)}
      style={{ opacity }}
    >
      <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <filter id={filterId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={3} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${filterId})`} />
      </svg>
    </div>
  )
}

export default GrainyBackground
