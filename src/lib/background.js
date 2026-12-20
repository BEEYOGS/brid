import { clamp } from './utils.js'
import { loadImage } from './imaging.js'

const CACHE_LIMIT = 6
const cutoutCache = new Map()

export function clearCutoutCache() {
  cutoutCache.clear()
}

function cacheGet(key) {
  if (!cutoutCache.has(key)) return null
  const value = cutoutCache.get(key)
  cutoutCache.delete(key)
  cutoutCache.set(key, value)
  return value
}

function cacheSet(key, value) {
  cutoutCache.set(key, value)
  while (cutoutCache.size > CACHE_LIMIT) {
    const oldest = cutoutCache.keys().next().value
    cutoutCache.delete(oldest)
  }
}

export function canvasToBlob(canvas, type = 'image/png', quality = 0.95) {
  if (typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type, quality })
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Gagal mengubah canvas menjadi gambar'))
      },
      type,
      quality,
    )
  })
}

/** Buat kanvas di main thread (HTMLCanvasElement) atau di Web Worker (OffscreenCanvas). */
function createCanvas(width, height) {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    return canvas
  }
  return new OffscreenCanvas(width, height)
}

async function drawPhotoToCanvas(photo, maxDim) {
  const img = await loadImage(photo.url)
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) throw new Error('Ukuran foto tidak valid')
  const ratio = Math.min(1, maxDim / Math.max(iw, ih))
  const w = Math.max(1, Math.round(iw * ratio))
  const h = Math.max(1, Math.round(ih * ratio))
  const canvas = createCanvas(w, h)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}

/* ------------------------------------------------------------------ */
/* Estimasi warna latar                                                */
/* ------------------------------------------------------------------ */

function medianOf(values) {
  const arr = Array.from(values).sort((a, b) => a - b)
  return arr.length ? arr[Math.floor(arr.length / 2)] : 0
}

/** Median warna dari piksel tepi gambar (atas, kiri, kanan) → warna latar studio. */
function estimateBackground(data, w, h) {
  const rs = []
  const gs = []
  const bs = []
  const stepX = Math.max(1, Math.floor(w / 160))
  const stepY = Math.max(1, Math.floor(h / 160))
  const strip = Math.max(2, Math.round(h * 0.03))
  for (let y = 0; y < strip; y += stepY) {
    for (let x = 0; x < w; x += stepX) {
      const i = (y * w + x) * 4
      rs.push(data[i])
      gs.push(data[i + 1])
      bs.push(data[i + 2])
    }
  }
  for (let y = 0; y < h; y += stepY) {
    for (let x = 0; x < Math.min(strip, w); x += stepX) {
      for (const px of [x, w - 1 - x]) {
        const i = (y * w + px) * 4
        rs.push(data[i])
        gs.push(data[i + 1])
        bs.push(data[i + 2])
      }
    }
  }
  const r = medianOf(rs)
  const g = medianOf(gs)
  const b = medianOf(bs)
  // Kalau latar berwarna merah (pas foto lama), tetap dianggap latar.
  return { r, g, b }
}

/* ------------------------------------------------------------------ */
/* Mode CEPAT: flood lokal + model latar + matting tepi                 */
/* ------------------------------------------------------------------ */

/**
 * Mode CEPAT (offline): menghapus latar studio polos.
 * 1. Estimasi warna latar dari tepi gambar (median, tahan outlier).
 * 2. Flood fill dari semua tepi dengan toleransi lokal kecil → tahan gradasi bayangan dinding,
 *    tetapi berhenti di tepi subjek (baju/rambut).
 * 3. Hanya area terhapus yang tersambung ke tepi gambar yang dibuang.
 * 4. Matting lembut di pita tepi + decontaminasi warna (menghilangkan garis putih/halo latar).
 */
export async function makeQuickCutout(photo, tolerance, maxDim) {
  const canvas = await drawPhotoToCanvas(photo, maxDim)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const w = canvas.width
  const h = canvas.height
  const imageData = ctx.getImageData(0, 0, w, h)
  const data = imageData.data
  const n = w * h

  // Jika gambar sudah transparan (PNG cutout), biarkan apa adanya
  let transparentEdges = 0
  let edgeSamples = 0
  for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 40))) {
    for (const y of [0, h - 1]) {
      if (data[(y * w + x) * 4 + 3] < 200) transparentEdges += 1
      edgeSamples += 1
    }
  }
  if (edgeSamples && transparentEdges / edgeSamples > 0.5) return canvas

  const bg = estimateBackground(data, w, h)
  const t = clamp(tolerance, 0, 100) / 100
  const localTol = 9 + t * 13 // toleransi langkah flood (chain)
  const globalTol = 24 + t * 90 // toleransi jarak ke warna latar
  const localTol2 = localTol * localTol
  const globalTol2 = globalTol * globalTol

  const distToBg = new Float32Array(n)
  for (let i = 0; i < n; i += 1) {
    const p = i * 4
    const dr = data[p] - bg.r
    const dg = data[p + 1] - bg.g
    const db = data[p + 2] - bg.b
    distToBg[i] = Math.sqrt(dr * dr + dg * dg + db * db)
  }

  // Flood fill dari tepi: langkah hanya boleh naik-turun sedikit (gradasi dinding),
  // dan tetap dekat dengan warna latar global.
  const visited = new Uint8Array(n)
  const stack = new Int32Array(n)
  let top = 0
  const pushSeed = (idx) => {
    if (visited[idx]) return
    if (distToBg[idx] > globalTol) return
    visited[idx] = 1
    stack[top] = idx
    top += 1
  }
  for (let x = 0; x < w; x += 1) {
    pushSeed(x)
    pushSeed((h - 1) * w + x)
  }
  for (let y = 0; y < h; y += 1) {
    pushSeed(y * w)
    pushSeed(y * w + w - 1)
  }

  while (top > 0) {
    top -= 1
    const idx = stack[top]
    const p = idx * 4
    const cr = data[p]
    const cg = data[p + 1]
    const cb = data[p + 2]
    const neighbors = [idx - 1, idx + 1, idx - w, idx + w]
    const y = (idx / w) | 0
    const x = idx - y * w
    for (let k = 0; k < 4; k += 1) {
      if ((k === 0 && x === 0) || (k === 1 && x === w - 1) || (k === 2 && y === 0) || (k === 3 && y === h - 1)) continue
      const nb = neighbors[k]
      if (visited[nb]) continue
      const q = nb * 4
      const dr = data[q] - cr
      const dg = data[q + 1] - cg
      const db = data[q + 2] - cb
      if (dr * dr + dg * dg + db * db > localTol2) continue
      if (distToBg[nb] > globalTol) continue
      visited[nb] = 1
      stack[top] = nb
      top += 1
    }
  }

  // Hanya komponen yang menyentuh tepi gambar (flood dari tepi sudah menjamin ini)
  const removed = visited

  // Buang pulau foreground kecil (debu / sisa latar)
  const fg = new Uint8Array(n)
  for (let i = 0; i < n; i += 1) fg[i] = removed[i] ? 0 : 1
  const minArea = Math.max(24, Math.round(n * 0.0006))
  const seen = new Uint8Array(n)
  const islandStack = new Int32Array(n)
  for (let i = 0; i < n; i += 1) {
    if (!fg[i] || seen[i]) continue
    let size = 0
    let sp = 0
    islandStack[sp] = i
    sp += 1
    seen[i] = 1
    const members = []
    while (sp > 0) {
      sp -= 1
      const idx = islandStack[sp]
      members.push(idx)
      size += 1
      const y = (idx / w) | 0
      const x = idx - y * w
      if (x > 0 && fg[idx - 1] && !seen[idx - 1]) { seen[idx - 1] = 1; islandStack[sp] = idx - 1; sp += 1 }
      if (x < w - 1 && fg[idx + 1] && !seen[idx + 1]) { seen[idx + 1] = 1; islandStack[sp] = idx + 1; sp += 1 }
      if (y > 0 && fg[idx - w] && !seen[idx - w]) { seen[idx - w] = 1; islandStack[sp] = idx - w; sp += 1 }
      if (y < h - 1 && fg[idx + w] && !seen[idx + w]) { seen[idx + w] = 1; islandStack[sp] = idx + w; sp += 1 }
    }
    if (size < minArea) {
      for (const idx of members) fg[idx] = 0
    }
  }

  // Matting pita tepi + decontaminasi warna
  const band = 2
  const nearBg = new Uint8Array(n)
  for (let pass = 0; pass < band; pass += 1) {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const idx = y * w + x
        if (!fg[idx] || nearBg[idx]) continue
        const isNear =
          (x > 0 && !fg[idx - 1]) ||
          (x < w - 1 && !fg[idx + 1]) ||
          (y > 0 && !fg[idx - w]) ||
          (y < h - 1 && !fg[idx + w])
        if (isNear) nearBg[idx] = pass + 1
      }
    }
  }

  const lo = Math.max(10, globalTol * 0.55)
  const hi = Math.max(lo + 24, globalTol * 1.5)

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x
      const p = idx * 4
      if (removed[idx]) {
        data[p + 3] = 0
        continue
      }
      if (!nearBg[idx]) continue
      const dist = distToBg[idx]
      let alpha = clamp((dist - lo) / (hi - lo), 0, 1)
      if (nearBg[idx] > 1) alpha = Math.max(alpha, 0.55)
      alpha = Math.max(alpha, 0.25)
      data[p + 3] = Math.round(alpha * 255)
      if (alpha < 0.98) {
        // Un-mix: C = a·F + (1-a)·B  →  F = (C − (1−a)·B) / a
        const inv = 1 - alpha
        data[p] = clamp(Math.round((data[p] - inv * bg.r) / alpha), 0, 255)
        data[p + 1] = clamp(Math.round((data[p + 1] - inv * bg.g) / alpha), 0, 255)
        data[p + 2] = clamp(Math.round((data[p + 2] - inv * bg.b) / alpha), 0, 255)
      }
    }
  }

  ctx.putImageData(imageData, 0, 0)
  return canvas
}

/* ------------------------------------------------------------------ */
/* Mode AI: ISNet (@imgly/background-removal)                           */
/* ------------------------------------------------------------------ */

let imglyModulePromise = null
// Library AI me-memoize promise init berbasis JSON.stringify(config); bila init gagal
// (mis. internet putus), promise gagal itu ikut tersimpan. Penghitung ini diikutkan ke
// `fetchArgs` (tidak memengaruhi fetch) khusus setelah kegagalan, sehingga percobaan
// "Coba lagi" memakai kunci cache baru dan benar-benar mengunduh ulang model.
let aiRetryCount = 0
let gpuDisabled = false

async function loadImgly() {
  if (!imglyModulePromise) {
    imglyModulePromise = import('@imgly/background-removal').catch((error) => {
      imglyModulePromise = null
      throw new Error(
        `Gagal memuat modul AI background removal. Pastikan koneksi internet tersedia saat pertama kali memakai Mode AI. (${error?.message || error})`,
      )
    })
  }
  return imglyModulePromise
}

const canUseGpu = () => !gpuDisabled && typeof navigator !== 'undefined' && !!navigator.gpu

/** Decontaminasi tepi hasil AI: buang halo putih latar dengan un-mixing alpha. */
function decontaminateEdges(canvas, bg) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const { width: w, height: h } = canvas
  const imageData = ctx.getImageData(0, 0, w, h)
  const data = imageData.data
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4
    const a = data[p + 3] / 255
    if (a <= 0.02 || a >= 0.98) continue
    const inv = 1 - a
    data[p] = clamp(Math.round((data[p] - inv * bg.r) / a), 0, 255)
    data[p + 1] = clamp(Math.round((data[p + 1] - inv * bg.g) / a), 0, 255)
    data[p + 2] = clamp(Math.round((data[p + 2] - inv * bg.b) / a), 0, 255)
  }
  ctx.putImageData(imageData, 0, 0)
}

async function makeAiCutout(photo, maxDim, onProgress, device) {
  const inputCanvas = await drawPhotoToCanvas(photo, Math.min(maxDim, 1024))
  const inputCtx = inputCanvas.getContext('2d', { willReadFrequently: true })
  const inputData = inputCtx.getImageData(0, 0, inputCanvas.width, inputCanvas.height).data
  const bg = estimateBackground(inputData, inputCanvas.width, inputCanvas.height)
  const inputBlob = await canvasToBlob(inputCanvas, 'image/jpeg', 0.95)
  const mod = await loadImgly()
  const removeBackground = mod.removeBackground || mod.default

  const run = async (useGpu) => {
    return removeBackground(inputBlob, {
      model: 'isnet_fp16',
      output: { format: 'image/png' },
      device: useGpu ? 'gpu' : 'cpu',
      fetchArgs: aiRetryCount > 0 ? { ktmRetry: aiRetryCount } : {},
      progress: (key, current, total) => {
        if (typeof onProgress === 'function') onProgress({ stage: 'ai', key, current, total })
      },
    })
  }

  let blob
  try {
    blob = await run(canUseGpu())
  } catch (error) {
    if (canUseGpu()) {
      // WebGPU kadang tidak tersedia di lingkungan tertentu → fallback ke CPU sekali.
      gpuDisabled = true
      try {
        blob = await run(false)
      } catch (retryError) {
        aiRetryCount += 1
        throw new Error(aiErrorMessage(retryError))
      }
    } else {
      aiRetryCount += 1
      throw new Error(aiErrorMessage(error))
    }
  }

  const url = URL.createObjectURL(blob)
  try {
    const img = await loadImage(url)
    const iw = img.naturalWidth || img.width
    const ih = img.naturalHeight || img.height
    const ratio = Math.min(1, maxDim / Math.max(iw, ih))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(iw * ratio))
    canvas.height = Math.max(1, Math.round(ih * ratio))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    decontaminateEdges(canvas, bg)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

function aiErrorMessage(error) {
  return `Gagal menghapus latar dengan Mode AI. Pastikan koneksi internet aktif (model AI diunduh sekali saat pertama dipakai), lalu tekan "Coba lagi" — atau beralih ke Mode Cepat. (${error?.message || error})`
}

/* ------------------------------------------------------------------ */
/* Web Worker: Mode Cepat diproses di luar main thread agar UI mulus   */
/* ------------------------------------------------------------------ */

let cutoutWorker = null
let workerRequestId = 0
const workerRequests = new Map()

function getCutoutWorker() {
  if (cutoutWorker) return cutoutWorker
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null
  try {
    cutoutWorker = new Worker(new URL('../workers/cutout.worker.js', import.meta.url), { type: 'module' })
  } catch {
    cutoutWorker = null
    return null
  }
  cutoutWorker.onmessage = (event) => {
    const { id, ok, bitmap, error } = event.data || {}
    const request = workerRequests.get(id)
    if (!request) return
    workerRequests.delete(id)
    if (ok) request.resolve(bitmap)
    else request.reject(new Error(error || 'Gagal memproses foto'))
  }
  cutoutWorker.onerror = (event) => {
    const error = new Error(event?.message || 'Worker pemrosesan foto gagal')
    for (const request of workerRequests.values()) request.reject(error)
    workerRequests.clear()
    cutoutWorker?.terminate()
    cutoutWorker = null
  }
  return cutoutWorker
}

/** Kirim satu foto ke worker; hasilnya ImageBitmap (transferable). */
function cutoutInWorker(photo, tolerance, maxDim) {
  const worker = getCutoutWorker()
  if (!worker) return null
  const id = (workerRequestId += 1)
  return new Promise((resolve, reject) => {
    workerRequests.set(id, { resolve, reject })
    worker.postMessage({
      id,
      photo: { id: photo.id, url: photo.url, lastModified: photo.lastModified || 0 },
      tolerance,
      maxDim,
    })
  })
}

/**
 * Menghasilkan canvas cutout (latar transparan) untuk sebuah foto.
 * @param {object} photo  { id, url, file, name }
 * @param {object} settings  { mode: 'fast'|'ai', tolerance: number }
 * @param {object} options  { maxDim, cache, onProgress }
 */
export async function getCutout(photo, settings, options = {}) {
  if (!photo) return null
  const { maxDim = 1280, cache = true, onProgress } = options
  const mode = settings?.mode === 'ai' ? 'ai' : 'fast'
  const tolerance = Math.round(clamp(Number(settings?.tolerance ?? 40), 0, 100))
  const key = `${photo.id}|${photo.lastModified || 0}|${mode}|${tolerance}|${maxDim}`

  if (cache) {
    const cached = cacheGet(key)
    if (cached) return cached
  }

  let result
  if (mode === 'ai') {
    result = await makeAiCutout(photo, maxDim, onProgress)
  } else {
    const viaWorker = cutoutInWorker(photo, tolerance, maxDim)
    result = viaWorker ? await viaWorker : await makeQuickCutout(photo, tolerance, maxDim)
  }

  if (cache) cacheSet(key, result)
  return result
}
