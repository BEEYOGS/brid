import { useEffect, useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { isTiffFileName, tiffFileToPreviewUrl } from '../lib/tiff'
import { cn } from '../lib/utils'

/**
 * Thumbnail foto yang aman untuk TIFF/CMYK.
 * Browser tidak bisa menampilkan TIFF di <img>, jadi file TIFF dikonversi
 * sekali ke PNG (object URL) lalu di-cache selama sesi.
 */
const previewCache = new Map()
const pending = new Map()

function loadTiffPreview(photo) {
  if (!photo?.file && !photo?.url) return Promise.resolve(null)
  if (previewCache.has(photo.id)) return Promise.resolve(previewCache.get(photo.id))
  if (!pending.has(photo.id)) {
    const task = (async () => {
      const blob = photo.file || (await (await fetch(photo.url)).blob())
      return tiffFileToPreviewUrl(blob)
    })()
      .then((url) => {
        previewCache.set(photo.id, url)
        return url
      })
      .catch(() => null)
      .finally(() => pending.delete(photo.id))
    pending.set(photo.id, task)
  }
  return pending.get(photo.id)
}

export default function PhotoPreviewImage({ photo, className, alt = '', fallbackClassName, ...props }) {
  const tiff = isTiffFileName(photo?.name)
  const [src, setSrc] = useState(() =>
    tiff ? previewCache.get(photo?.id) || null : photo?.url || null,
  )

  useEffect(() => {
    let alive = true
    if (!tiff) {
      setSrc(photo?.url || null)
      return undefined
    }
    const cached = previewCache.get(photo?.id)
    if (cached) {
      setSrc(cached)
      return undefined
    }
    setSrc(null)
    loadTiffPreview(photo).then((url) => {
      if (alive && url) setSrc(url)
    })
    return () => {
      alive = false
    }
  }, [photo, tiff])

  if (!src) {
    return (
      <div className={cn('flex items-center justify-center', fallbackClassName ?? className)}>
        <ImageIcon className="h-4 w-4" aria-hidden="true" />
      </div>
    )
  }

  return <img src={src} alt={alt} loading="lazy" decoding="async" className={className} {...props} />
}
