import { CARD, FONT_FAMILY, PX_PER_PT } from './constants.js'
import { normalizeHexColor } from './utils.js'
import { blobIsTiff, tiffBlobToCanvas } from './tiff.js'

/**
 * Memuat gambar dengan orientasi EXIF yang benar (foto kamera sering "landscape"
 * di piksel, tetapi harus tampil portrait). `drawImage` pada <img> mengabaikan EXIF,
 * sehingga kita decode lewat createImageBitmap(imageOrientation: 'from-image').
 *
 * TIFF (termasuk CMYK dari Photoshop) tidak didukung browser, jadi didekode
 * sendiri lewat UTIF dan dikembalikan sebagai kanvas RGB.
 */
export async function loadImage(src) {
  if (typeof fetch === 'function') {
    try {
      const response = await fetch(src)
      const blob = await response.blob()
      if (await blobIsTiff(blob)) return await tiffBlobToCanvas(blob)
      if (typeof createImageBitmap === 'function') {
        return await createImageBitmap(blob, { imageOrientation: 'from-image' })
      }
    } catch {
      /* jatuh ke metode klasik */
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gambar gagal dimuat'))
    img.src = src
  })
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function imageSize(img) {
  return {
    w: img?.naturalWidth || img?.videoWidth || img?.width || 0,
    h: img?.naturalHeight || img?.videoHeight || img?.height || 0,
  }
}

/**
 * Menggambar foto ke dalam kotak rounded rectangle dengan rapi (tidak gepeng & tidak potong kepala)
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 * @param {number} boxX, boxY, boxW, boxH - Koordinat kotak foto
 * @param {number} radius - Border radius
 * @param {object} options - { zoom: 1.0, offsetX: 0, offsetY: 0, alignY: 0.12 }
 */
export function drawFittedPhoto(ctx, img, boxX, boxY, boxW, boxH, radius, options = {}) {
  const { zoom = 1.0, offsetX = 0, offsetY = 0, alignY = 0.12 } = options

  const { w: iw, h: ih } = imageSize(img)
  if (!iw || !ih || boxW <= 0 || boxH <= 0) return

  ctx.save()

  // 1. Clipping mask rounded rectangle
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, radius)
  ctx.clip()

  // 2. Hitung rasio aspect-fill (cover) agar tidak gepeng
  const imgRatio = iw / ih
  const boxRatio = boxW / boxH

  let drawW, drawH
  if (imgRatio > boxRatio) {
    // Foto lebih lebar dari kotak -> sesuaikan tinggi, crop kiri-kanan
    drawH = boxH * zoom
    drawW = drawH * imgRatio
  } else {
    // Foto lebih tinggi dari kotak -> sesuaikan lebar, crop atas-bawah
    drawW = boxW * zoom
    drawH = drawW / imgRatio
  }

  // 3. Posisi X di tengah, posisi Y bias ke atas (alignY = 0.12) agar kepala punya headroom
  const dx = boxX + (boxW - drawW) / 2 + offsetX
  const dy = boxY + (boxH - drawH) * alignY + offsetY

  ctx.drawImage(img, dx, dy, drawW, drawH)
  ctx.restore()

  // 4. Gambar border kotak di atas foto
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, radius)
  ctx.lineWidth = 4
  ctx.strokeStyle = '#2B2B2B'
  ctx.stroke()
  ctx.restore()
}

/**
 * Menggambar pas foto ke dalam bingkai KTM dengan jaminan:
 * 1. FULL BLEED (100% penuh, tidak ada celah merah/putih di pinggir atau bawah)
 * 2. BOTTOM-ANCHOR (Bagian bawah jas selalu menempel rapat ke garis bingkai bawah)
 * 3. ANTI-GEPENG (Rasio asli foto selalu dijaga)
 */
export function detectSubjectBounds(img) {
  const w = img?.naturalWidth || img?.width || 0
  const h = img?.naturalHeight || img?.height || 0
  const fullBounds = { sx: 0, sy: 0, sw: w, sh: h }
  if (!w || !h) return fullBounds

  try {
    const scanScale = Math.min(1, 300 / Math.max(w, h))
    const sw = Math.max(1, Math.round(w * scanScale))
    const sh = Math.max(1, Math.round(h * scanScale))

    const canvas = document.createElement('canvas')
    canvas.width = sw
    canvas.height = sh
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return fullBounds
    ctx.drawImage(img, 0, 0, sw, sh)

    const data = ctx.getImageData(0, 0, sw, sh).data

    const getPixel = (x, y) => {
      const cx = Math.max(0, Math.min(sw - 1, x))
      const cy = Math.max(0, Math.min(sh - 1, y))
      const i = (cy * sw + cx) * 4
      return [data[i], data[i + 1], data[i + 2]]
    }

    const bgLeft = getPixel(2, sh - 3)
    const bgRight = getPixel(sw - 3, sh - 3)
    const bgR = (bgLeft[0] + bgRight[0]) / 2
    const bgG = (bgLeft[1] + bgRight[1]) / 2
    const bgB = (bgLeft[2] + bgRight[2]) / 2

    const isBg = (x, y) => {
      const [r, g, b] = getPixel(x, y)
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB)
      return dist < 42
    }

    let bottom = sh - 1
    for (let y = sh - 1; y > sh * 0.4; y--) {
      let nonBgCount = 0
      for (let x = 0; x < sw; x += 2) {
        if (!isBg(x, y)) nonBgCount++
      }
      if (nonBgCount > sw * 0.08) {
        bottom = y
        break
      }
    }

    let left = 0
    for (let x = 0; x < sw * 0.35; x++) {
      let nonBgCount = 0
      for (let y = Math.floor(sh * 0.35); y <= bottom; y += 2) {
        if (!isBg(x, y)) nonBgCount++
      }
      if (nonBgCount > 3) {
        left = x
        break
      }
    }

    let right = sw - 1
    for (let x = sw - 1; x > sw * 0.65; x--) {
      let nonBgCount = 0
      for (let y = Math.floor(sh * 0.35); y <= bottom; y += 2) {
        if (!isBg(x, y)) nonBgCount++
      }
      if (nonBgCount > 3) {
        right = x
        break
      }
    }

    const padX = Math.round(sw * 0.02)
    left = Math.max(0, left - padX)
    right = Math.min(sw - 1, right + padX)

    const cropW = right - left
    const cropH = bottom
    if (cropW < sw * 0.35 || cropH < sh * 0.35) {
      return fullBounds
    }

    const inv = 1 / scanScale
    return {
      sx: Math.floor(left * inv),
      sy: 0,
      sw: Math.ceil(cropW * inv),
      sh: Math.ceil(cropH * inv),
    }
  } catch (err) {
    console.warn('Auto-trim dilewati (fallback ke foto penuh):', err)
    return fullBounds
  }
}

export const autoCropRedMargin = detectSubjectBounds
export const autoTrimRedMargin = detectSubjectBounds

function drawPassportComposition(ctx, img, boxX, boxY, boxW, boxH, radius, metrics, options = {}) {
  const zoom = Math.max(0.8, Number(options.zoom) || 1.0)
  const offsetX = Number(options.offsetX) || 0
  const offsetY = Number(options.offsetY) || 0
  const cropY = Math.min(1, Math.max(0, Number.isFinite(Number(options.cropY)) ? Number(options.cropY) : 0.12))

  const iw = img?.naturalWidth || img?.width || 0
  const ih = img?.naturalHeight || img?.height || 0
  if (!iw || !ih) return false

  // Komposisi pas foto: tinggi kepala konsisten, wajah di tengah, ruang atas kepala.
  // Lebih konservatif agar kepala tidak kepotong.
  const headFraction = 0.50
  const headroom = 0.08 + cropY * 0.18
  let scale = ((headFraction * boxH) / metrics.headH) * zoom

  // Pastikan gambar tetap menutupi kotak (no gaps) tapi jangan over-zoom
  const minScale = Math.max(boxW / iw, boxH / ih)
  if (scale < minScale) scale = minScale
  const maxScale = minScale * 1.8
  if (scale > maxScale) scale = maxScale

  const drawW = iw * scale
  const drawH = ih * scale

  let dx = boxX + boxW / 2 - metrics.cx * scale + offsetX
  let dy = boxY + headroom * boxH - metrics.top * scale + offsetY

  // Clamp agar tidak ada celah kosong
  const minDx = boxX + boxW - drawW
  const maxDx = boxX
  dx = Math.min(maxDx, Math.max(minDx, dx))

  const minDy = boxY + boxH - drawH
  const maxDy = boxY
  dy = Math.min(maxDy, Math.max(minDy, dy))

  // Safety: pastikan bagian atas kepala tidak terpotong kotak
  const headTop = dy + metrics.top * scale
  if (headTop < boxY - 2) {
    dy = boxY + 2 - metrics.top * scale
    // re-clamp bawah
    if (dy > maxDy) dy = maxDy
  }

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, radius)
  ctx.clip()
  ctx.drawImage(img, dx, dy, drawW, drawH)
  ctx.restore()

  // border
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, radius)
  ctx.lineWidth = 4
  ctx.strokeStyle = '#2B2B2B'
  ctx.stroke()
  ctx.restore()
  return true
}

export function drawPerfectPassportPhoto(ctx, img, boxX, boxY, boxW, boxH, radius, options = {}) {
  if (!img || !(img.naturalWidth || img.width) || !(img.naturalHeight || img.height)) {
    return
  }

  const zoom = Math.max(1.0, Number(options.zoom) || 1.0)
  const offsetX = Number(options.offsetX) || 0
  const offsetY = Number(options.offsetY) || 0
  const cropY = Math.min(1, Math.max(0, Number.isFinite(Number(options.cropY)) ? Number(options.cropY) : 0.12))
  const autoTrim = options.autoTrim !== false

  // 1) Coba komposisi pas foto cerdas (deteksi subjek berdasarkan warna background merah)
  if (autoTrim) {
    const metrics = measureSubjectByColor(img)
    if (metrics) {
      drawPassportComposition(ctx, img, boxX, boxY, boxW, boxH, radius, metrics, { zoom, offsetX, offsetY, cropY })
      return
    }
  }

  // 2) Fallback: strict cover + bottom anchor (tanpa deteksi)
  const bleed = 2
  let crop = autoTrim
    ? detectSubjectBounds(img)
    : { sx: 0, sy: 0, sw: img.naturalWidth || img.width, sh: img.naturalHeight || img.height }
  if (!crop || crop.sw <= 0 || crop.sh <= 0) {
    crop = { sx: 0, sy: 0, sw: img.naturalWidth || img.width, sh: img.naturalHeight || img.height }
  }

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, radius)
  ctx.clip()

  const scaleX = (boxW + bleed * 2) / crop.sw
  const scaleY = (boxH + bleed * 2) / crop.sh
  const finalScale = Math.max(scaleX, scaleY) * zoom

  const drawW = crop.sw * finalScale
  const drawH = crop.sh * finalScale

  let dx = boxX + (boxW - drawW) / 2 + offsetX
  const bottomAnchoredY = (boxY + boxH + bleed) - drawH
  const headroomShift = cropY * boxH * 0.28
  let dy = bottomAnchoredY + headroomShift + offsetY

  const minDx = boxX + boxW - drawW + bleed
  const maxDx = boxX - bleed
  dx = Math.min(maxDx, Math.max(minDx, dx))

  const minDy = boxY + boxH - drawH + bleed
  const maxDy = boxY - bleed
  dy = Math.min(maxDy, Math.max(minDy, dy))

  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, dx, dy, drawW, drawH)
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, radius)
  ctx.lineWidth = 4
  ctx.strokeStyle = '#2B2B2B'
  ctx.stroke()
  ctx.restore()
}

/** Menggambar gambar dengan mode object-fit: cover, dipotong dari tengah */
export function drawCoverImage(ctx, img, x, y, w, h) {
  const { w: iw, h: ih } = imageSize(img)
  if (!iw || !ih) return
  const scale = Math.max(w / iw, h / ih)
  const sw = w / scale
  const sh = h / scale
  const sx = (iw - sw) / 2
  const sy = (ih - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

/**
 * Mengukur subjek dari alpha cutout untuk komposisi "pas foto":
 * - top/bottom: batas subjek
 * - neck: perkiraan batas dagu/leher (untuk tinggi kepala)
 * - headW: lebar kepala maksimum
 * - cx: pusat kepala (median tengah baris)
 */
const subjectMetricsCache = new WeakMap()

export function measureSubject(img) {
  if (img && typeof img === 'object' && subjectMetricsCache.has(img)) return subjectMetricsCache.get(img)
  const metrics = measureSubjectUncached(img)
  if (img && typeof img === 'object') subjectMetricsCache.set(img, metrics)
  return metrics
}

function measureSubjectUncached(img) {
  const iw = img?.naturalWidth || img?.width || 0
  const ih = img?.naturalHeight || img?.height || 0
  if (!iw || !ih) return null
  const canvas = document.createElement('canvas')
  canvas.width = iw
  canvas.height = ih
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  const data = ctx.getImageData(0, 0, iw, ih).data

  const rowW = new Float32Array(ih)
  const rowMin = new Int32Array(ih).fill(-1)
  const rowMax = new Int32Array(ih).fill(-1)
  for (let y = 0; y < ih; y += 1) {
    let count = 0
    let minX = -1
    let maxX = -1
    const rowOffset = y * iw * 4
    for (let x = 0; x < iw; x += 1) {
      if (data[rowOffset + x * 4 + 3] > 128) {
        count += 1
        if (minX < 0) minX = x
        maxX = x
      }
    }
    rowW[y] = count
    rowMin[y] = minX
    rowMax[y] = maxX
  }

  // haluskan profil lebar baris
  const k = Math.max(3, (ih / 40) | 1)
  const smooth = new Float32Array(ih)
  const half = k >> 1
  for (let y = 0; y < ih; y += 1) {
    let sum = 0
    let cnt = 0
    for (let d = -half; d <= half; d += 1) {
      const yy = y + d
      if (yy < 0 || yy >= ih) continue
      sum += rowW[yy]
      cnt += 1
    }
    smooth[y] = sum / cnt
  }

  let top = -1
  let bottom = -1
  for (let y = 0; y < ih; y += 1) {
    if (smooth[y] > 2) {
      if (top < 0) top = y
      bottom = y
    }
  }
  if (top < 0 || bottom - top < 8) return null

  const bodyH = bottom - top
  let headMax = 0
  for (let y = top; y <= bottom; y += 1) headMax = Math.max(headMax, smooth[y])
  if (headMax < 3) return null
  // Tidak ada latar yang terhapus (subjek = seluruh gambar) → jangan pakai logika pas foto
  if (headMax > iw * 0.92 && bottom - top > ih * 0.9) return null

  // Leher = minimum lokal pertama (di bawah 12% dan di atas 55% tinggi subjek)
  const lo = top + Math.round(bodyH * 0.12)
  const hi = top + Math.round(bodyH * 0.55)
  let neck = -1
  for (let y = lo + 2; y < hi - 2; y += 1) {
    if (smooth[y] < headMax * 0.8 && smooth[y] <= smooth[y - 2] && smooth[y] <= smooth[y + 2]) {
      neck = y
      break
    }
  }
  if (neck < 0) neck = top + Math.round(bodyH * 0.38)

  let headW = 0
  const centers = []
  for (let y = top; y < neck; y += 1) {
    headW = Math.max(headW, smooth[y])
    if (rowMin[y] >= 0) centers.push((rowMin[y] + rowMax[y]) / 2)
  }
  centers.sort((a, b) => a - b)
  const cx = centers.length ? centers[Math.floor(centers.length / 2)] : iw / 2
  const headH = Math.max(neck - top, headW * 1.3)

  return { top, bottom, neck, headW, headH, cx, width: iw, height: ih }
}

/**
 * Menggambar cutout ke kotak foto dengan komposisi pas foto:
 * tinggi kepala seragam antar foto, kepala di tengah, ada ruang di atas kepala.
 * `cropY` (0..1) menggeser posisi vertikal (0 = kepala paling atas).
 */
const subjectColorMetricsCache = new WeakMap()

export function measureSubjectByColor(img) {
  if (img && typeof img === 'object' && subjectColorMetricsCache.has(img)) return subjectColorMetricsCache.get(img)
  const metrics = measureSubjectByColorUncached(img)
  if (img && typeof img === 'object') subjectColorMetricsCache.set(img, metrics)
  return metrics
}

function measureSubjectByColorUncached(img) {
  const iw = img?.naturalWidth || img?.width || 0
  const ih = img?.naturalHeight || img?.height || 0
  if (!iw || !ih) return null

  const maxDim = 320
  const scaleDown = Math.min(1, maxDim / Math.max(iw, ih))
  const sw = Math.max(1, Math.round(iw * scaleDown))
  const sh = Math.max(1, Math.round(ih * scaleDown))

  const canvas = document.createElement('canvas')
  canvas.width = sw
  canvas.height = sh
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, sw, sh)

  let data
  try {
    data = ctx.getImageData(0, 0, sw, sh).data
  } catch {
    return null
  }

  const getPixel = (x, y) => {
    const cx = Math.max(0, Math.min(sw - 1, x))
    const cy = Math.max(0, Math.min(sh - 1, y))
    const i = (cy * sw + cx) * 4
    return [data[i], data[i + 1], data[i + 2]]
  }

  const samples = [
    getPixel(2, 2), getPixel(sw - 3, 2),
    getPixel(2, sh - 3), getPixel(sw - 3, sh - 3),
    getPixel(Math.floor(sw / 2), 2), getPixel(Math.floor(sw / 2), sh - 3),
  ]
  const bgR = samples.reduce((a, p) => a + p[0], 0) / samples.length
  const bgG = samples.reduce((a, p) => a + p[1], 0) / samples.length
  const bgB = samples.reduce((a, p) => a + p[2], 0) / samples.length

  const isBg = (x, y) => {
    const [r, g, b] = getPixel(x, y)
    return Math.hypot(r - bgR, g - bgG, b - bgB) < 45
  }

  const rowW = new Float32Array(sh)
  const rowMin = new Int32Array(sh).fill(-1)
  const rowMax = new Int32Array(sh).fill(-1)
  for (let y = 0; y < sh; y += 1) {
    let count = 0
    let minX = -1
    let maxX = -1
    for (let x = 0; x < sw; x += 1) {
      if (!isBg(x, y)) {
        count += 1
        if (minX < 0) minX = x
        maxX = x
      }
    }
    rowW[y] = count
    rowMin[y] = minX
    rowMax[y] = maxX
  }

  const k = Math.max(3, (sh / 40) | 1)
  const smooth = new Float32Array(sh)
  const half = k >> 1
  for (let y = 0; y < sh; y += 1) {
    let sum = 0
    let cnt = 0
    for (let d = -half; d <= half; d += 1) {
      const yy = y + d
      if (yy < 0 || yy >= sh) continue
      sum += rowW[yy]
      cnt += 1
    }
    smooth[y] = sum / cnt
  }

  let top = -1
  let bottom = -1
  for (let y = 0; y < sh; y += 1) {
    if (smooth[y] > 2) {
      if (top < 0) top = y
      bottom = y
    }
  }
  if (top < 0 || bottom - top < 8) return null

  const bodyH = bottom - top
  let headMax = 0
  for (let y = top; y <= bottom; y += 1) headMax = Math.max(headMax, smooth[y])
  if (headMax < 3) return null
  if (headMax > sw * 0.92 && bodyH > sh * 0.9) return null

  const lo = top + Math.round(bodyH * 0.12)
  const hi = top + Math.round(bodyH * 0.55)
  let neck = -1
  for (let y = lo + 2; y < hi - 2; y += 1) {
    if (smooth[y] < headMax * 0.8 && smooth[y] <= smooth[y - 2] && smooth[y] <= smooth[y + 2]) {
      neck = y
      break
    }
  }
  if (neck < 0) neck = top + Math.round(bodyH * 0.38)

  let headW = 0
  const centers = []
  for (let y = top; y < neck; y += 1) {
    headW = Math.max(headW, smooth[y])
    if (rowMin[y] >= 0) centers.push((rowMin[y] + rowMax[y]) / 2)
  }
  centers.sort((a, b) => a - b)
  const cx = centers.length ? centers[Math.floor(centers.length / 2)] : sw / 2
  const headH = Math.max(neck - top, headW * 1.3)

  const inv = 1 / scaleDown
  return {
    top: top * inv,
    bottom: bottom * inv,
    neck: neck * inv,
    headW: headW * inv,
    headH: headH * inv,
    cx: cx * inv,
    width: iw,
    height: ih,
  }
}

export function drawCutoutCover(ctx, img, x, y, w, h, cropY = 0) {
  const { w: iw, h: ih } = imageSize(img)
  if (!iw || !ih) return
  const metrics = measureSubject(img)
  if (!metrics) {
    // fallback: cover tengah
    const scale = Math.max(w / iw, h / ih)
    const sw = w / scale
    const sh = h / scale
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h)
    return
  }

  const headFraction = 0.58 // tinggi kepala ± 58% tinggi kotak foto
  const headroom = 0.05 + Math.min(1, Math.max(0, cropY)) * 0.25
  const scale = (headFraction * h) / metrics.headH
  const ox = x + w / 2 - metrics.cx * scale
  const oy = y + headroom * h - metrics.top * scale
  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

function drawPhotoPlaceholder(ctx, px, py, pw, ph) {
  const gradient = ctx.createLinearGradient(px, py, px, py + ph)
  gradient.addColorStop(0, '#EFF1F4')
  gradient.addColorStop(1, '#D7DCE3')
  ctx.fillStyle = gradient
  ctx.fillRect(px, py, pw, ph)

  ctx.fillStyle = '#A6AEBB'
  const cx = px + pw / 2
  const headR = pw * 0.21
  ctx.beginPath()
  ctx.arc(cx, py + ph * 0.38, headR, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.ellipse(cx, py + ph * 1.01, pw * 0.43, ph * 0.34, 0, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fill()
}

function drawPhotoBox(ctx, layout, cutout, photoCfg, W, H, scale, photoImg) {
  const { photo } = layout
  const px = (photo.x / 100) * W
  const py = (photo.y / 100) * H
  const pw = (photo.w / 100) * W
  const ph = (photo.h / 100) * H
  if (pw <= 0 || ph <= 0) return

  const radius = Math.max(0, photo.radius * scale)
  ctx.save()
  roundRectPath(ctx, px, py, pw, ph, radius)
  ctx.clip()

  ctx.fillStyle = normalizeHexColor(photoCfg?.bgColor, '#9E2226')
  ctx.fillRect(px, py, pw, ph)

  if (cutout) {
    drawCutoutCover(ctx, cutout, px, py, pw, ph, photoCfg?.cropY ?? 0)
  } else if (photoImg && photoCfg?.enableBgRemoval === false) {
    drawPerfectPassportPhoto(ctx, photoImg, px, py, pw, ph, radius, {
      zoom: photoCfg?.zoom ?? 1.0,
      offsetX: photoCfg?.offsetX ?? 0,
      offsetY: photoCfg?.offsetY ?? 0,
    })
    ctx.restore()
    return
  } else if (photoImg) {
    drawPerfectPassportPhoto(ctx, photoImg, px, py, pw, ph, radius, {
      zoom: photoCfg?.zoom ?? 1.0,
      offsetX: photoCfg?.offsetX ?? 0,
      offsetY: photoCfg?.offsetY ?? 0,
    })
    ctx.restore()
    return
  } else {
    drawPhotoPlaceholder(ctx, px, py, pw, ph)
  }

  // Bingkai digambar di dalam kotak foto agar tidak menutupi area sekitar
  const bw = Math.max(0, photo.borderWidth * scale)
  if (bw > 0) {
    const insetPath = Math.max(0, radius - bw / 2)
    ctx.lineWidth = bw
    ctx.strokeStyle = normalizeHexColor(photo.borderColor, '#2B2B2B')
    ctx.lineJoin = 'round'
    roundRectPath(ctx, px + bw / 2, py + bw / 2, Math.max(0, pw - bw), Math.max(0, ph - bw), insetPath)
    ctx.stroke()
  }
  ctx.restore()
}

function drawTextFields(ctx, layout, student, W, H, scale) {  const { text, fields } = layout
  const baseSize = Math.max(1, text.sizePt * PX_PER_PT * scale)
  const maxWidthPx = Math.max(10, (text.maxWidth / 100) * W)
  const color = normalizeHexColor(text.color, '#333333')

  const entries = [
    ['nama', student?.nama],
    ['prodi', student?.prodi],
    ['nim', student?.nim],
  ]

  for (const [key, rawValue] of entries) {
    let value = String(rawValue ?? '').trim()
    if (!value) continue
    if (text.uppercase) value = value.toUpperCase()

    let size = baseSize
    ctx.font = `700 ${size}px ${FONT_FAMILY}`
    let width = ctx.measureText(value).width

    if (text.autoShrink) {
      const minSize = baseSize * 0.45
      while (width > maxWidthPx && size > minSize) {
        size = Math.max(minSize, size - Math.max(0.35 * scale, baseSize * 0.02))
        ctx.font = `700 ${size}px ${FONT_FAMILY}`
        width = ctx.measureText(value).width
      }
    }

    const x = (fields[key].x / 100) * W
    const y = (fields[key].y / 100) * H

    ctx.save()
    ctx.fillStyle = color
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${size}px ${FONT_FAMILY}`
    if (width > maxWidthPx + 0.5) {
      // Klip agar teks tidak pernah menabrak garis diagonal di sisi kanan template
      ctx.beginPath()
      ctx.rect(x, y - size * 0.8, maxWidthPx, size * 1.6)
      ctx.clip()
    }
    ctx.fillText(value, x, y)
    ctx.restore()
  }
}

/**
 * Render kartu sisi depan ke canvas (default 1028 × 650 px = 300 PPI).
 */
export function renderCard(canvas, { templateImg, cutout, photo, student, layout, photoCfg, scale = 1 }) {
  const W = Math.round(CARD.width * scale)
  const H = Math.round(CARD.height * scale)
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  if (templateImg) {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)
    drawCoverImage(ctx, templateImg, 0, 0, W, H)
  } else {
    ctx.fillStyle = '#E2E8F0'
    ctx.fillRect(0, 0, W, H)
  }

  drawPhotoBox(ctx, layout, cutout, photoCfg, W, H, scale, photo)
  drawTextFields(ctx, layout, student, W, H, scale)
}

/** Render sisi belakang (desain statis blkng.jpg) */
export function renderBack(canvas, backImg, scale = 1) {
  const W = Math.round(CARD.width * scale)
  const H = Math.round(CARD.height * scale)
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (backImg) {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)
    drawCoverImage(ctx, backImg, 0, 0, W, H)
  } else {
    ctx.fillStyle = '#0F172A'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#94A3B8'
    ctx.font = `600 ${18 * scale}px ${FONT_FAMILY}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Sisi belakang belum dimuat', W / 2, H / 2)
  }
}

/** Render kartu ke canvas baru pada skala tertentu */
export function renderToNewCanvas(options, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(CARD.width * scale)
  canvas.height = Math.round(CARD.height * scale)
  renderCard(canvas, { ...options, scale })
  return canvas
}
