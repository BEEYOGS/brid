import { useEffect, useState } from 'react'

/** Memuat HTMLImageElement dari URL; null selama proses muat */
export function useImageElement(src) {
  const [img, setImg] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    if (!src) {
      setImg(null)
      setError(null)
      return undefined
    }
    setImg(null)
    setError(null)
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (!active) return
      setImg(image)
      setError(null)
    }
    image.onerror = () => {
      if (!active) return
      setImg(null)
      setError('Gambar gagal dimuat')
    }
    image.src = src
    return () => {
      active = false
    }
  }, [src])

  return { img, error }
}
