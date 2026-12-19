export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export const cn = (...args) => args.filter(Boolean).join(' ')

export function round(value, digits = 2) {
  const f = 10 ** digits
  return Math.round((Number(value) + Number.EPSILON) * f) / f
}

export const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value)

export function toNumber(value, fallback = 0) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
  const parsed = Number.parseFloat(String(value ?? '').replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : fallback
}

export function deepClone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value))
}

export function sanitizeFileName(name) {
  return String(name ?? '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Beri waktu cukup bagi browser (dan dialog "simpan sebagai") untuk membaca blob
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export const nextFrame = () =>
  new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(resolve, 0))
    } else {
      setTimeout(resolve, 0)
    }
  })

export const formatNumber = (n) => new Intl.NumberFormat('id-ID').format(n)

export const pct = (v, digits = 1) => `${(v * 100).toFixed(digits)}%`

export function pad2(n) {
  return String(n).padStart(2, '0')
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 ** 2) return `${(value / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
  return `${(value / 1024 ** 3).toLocaleString('id-ID', { maximumFractionDigits: 2 })} GB`
}

export function normalizeHexColor(input, fallback = '#000000') {
  const raw = String(input ?? '').trim()
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase()
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return (
      '#' +
      raw
        .slice(1)
        .split('')
        .map((c) => c + c)
        .join('')
    ).toUpperCase()
  }
  const bare = raw.replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(bare)) return `#${bare.toUpperCase()}`
  if (/^[0-9a-fA-F]{3}$/.test(bare)) {
    return (
      '#' +
      bare
        .split('')
        .map((c) => c + c)
        .join('')
    ).toUpperCase()
  }
  return fallback
}

export function hexToRgb(hex) {
  const color = normalizeHexColor(hex, '#000000')
  return {
    r: parseInt(color.slice(1, 3), 16),
    g: parseInt(color.slice(3, 5), 16),
    b: parseInt(color.slice(5, 7), 16),
  }
}

export function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  )
}

/** Ubah warna hex menjadi rgba() dengan alpha tertentu */
export function hexToRgba(hex, alpha = 1) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function initialsOf(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error || new Error('Gagal membaca file'))
    reader.readAsDataURL(file)
  })
}

export function isImageFileName(name) {
  return /\.(jpe?g|png|webp|bmp|gif|avif|tiff?|heic|heif)$/i.test(String(name ?? ''))
}

export function isSpreadsheetFileName(name) {
  return /\.(xlsx|xls|csv)$/i.test(String(name ?? ''))
}

/** Nama file kartu: NIM_NAMA_PRODI.ext (huruf kapital, underscore) */
export function buildCardFileName(student, ext = 'png') {
  const clean = (value) =>
    String(value ?? '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
  const parts = [clean(student?.nim) || 'TANPA_NIM', clean(student?.nama) || 'TANPA_NAMA', clean(student?.prodi) || 'TANPA_PRODI']
  return `${parts.join('_')}.${String(ext).replace(/^\./, '').toLowerCase()}`
}

export function buildBatchName(input) {
  const cleaned = String(input ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return cleaned || 'KTM_BATCH'
}

export function displayText(value) {
  return String(value ?? '').trim()
}
