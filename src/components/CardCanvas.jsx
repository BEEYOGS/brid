import { useEffect, useRef } from 'react'
import { CARD } from '../lib/constants'
import { renderBack, renderCard } from '../lib/imaging'

export default function CardCanvas({
  templateImg,
  backImg,
  cutout,
  photo,
  student,
  layout,
  photoCfg,
  side = 'front',
  fontsReady = false,
  className = '',
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (side === 'back') {
      renderBack(canvas, backImg, 1)
      return
    }
    if (!templateImg) {
      canvas.width = CARD.width
      canvas.height = CARD.height
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#E2E8F0'
        ctx.fillRect(0, 0, CARD.width, CARD.height)
      }
      return
    }
    renderCard(canvas, {
      photo,
      templateImg,
      cutout,
      student,
      layout,
      photoCfg,
      scale: 1,
    })
  }, [templateImg, backImg, cutout, student, layout, photoCfg, photo, side, fontsReady])

  return (
    <canvas
      ref={canvasRef}
      width={CARD.width}
      height={CARD.height}
      className={className}
      aria-label={side === 'back' ? 'Pratinjau sisi belakang kartu' : 'Pratinjau sisi depan kartu'}
    />
  )
}
