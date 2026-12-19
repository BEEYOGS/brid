import { useCallback, useEffect, useState } from 'react'
import { getCutout } from '../lib/background'

/**
 * Menghasilkan cutout (latar transparan) untuk foto terpilih.
 * Cache LRU ada di lib/background.js sehingga perpindahan mahasiswa terasa instan.
 */
export function useCutout(photo, photoCfg) {
  const [state, setState] = useState({ cutout: null, loading: false, error: null, progress: null })
  const [nonce, setNonce] = useState(0)
  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    let cancelled = false
    if (!photo) {
      setState({ cutout: null, loading: false, error: null, progress: null })
      return undefined
    }
    setState({ cutout: null, loading: true, error: null, progress: null })
    // Debounce: geser slider toleransi / crop tidak memicu pemrosesan tiap tick.
    const timer = setTimeout(() => {
      getCutout(photo, photoCfg, {
        maxDim: 768,
        cache: true,
        onProgress: (progress) => {
          if (!cancelled) setState((prev) => ({ ...prev, progress }))
        },
      })
        .then((cutout) => {
          if (!cancelled) setState({ cutout, loading: false, error: null, progress: null })
        })
        .catch((error) => {
          if (!cancelled) {
            setState({ cutout: null, loading: false, error: error?.message || String(error), progress: null })
          }
        })
    }, 120)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [photo?.id, photo?.url, photo?.lastModified, photoCfg.mode, photoCfg.tolerance, nonce])

  return { ...state, reload }
}
