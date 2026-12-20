import { makeQuickCutout } from '../lib/background.js'

/**
 * Worker pemrosesan foto (Mode Cepat).
 * Algoritma flood-fill + matting berjalan di sini sehingga main thread
 * tetap mulus (tidak ada UI yang terkunci saat 153 kartu diproses).
 */
self.onmessage = async (event) => {
  const { id, photo, tolerance, maxDim } = event.data || {}
  try {
    const canvas = await makeQuickCutout(photo, tolerance, maxDim)
    const bitmap = canvas.transferToImageBitmap
      ? canvas.transferToImageBitmap()
      : await createImageBitmap(canvas)
    self.postMessage({ id, ok: true, bitmap }, [bitmap])
  } catch (error) {
    self.postMessage({ id, ok: false, error: error?.message || String(error) })
  }
}
