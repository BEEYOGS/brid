const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes, start = 0, end = bytes.length) {
  let crc = 0xffffffff
  for (let i = start; i < end; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/**
 * Menyisipkan chunk pHYs (resolusi fisik) ke dalam PNG agar terbaca 300 PPI
 * oleh aplikasi cetak / viewer yang menghormati metadata DPI.
 */
export async function setPngDpi(blob, dpi = 300) {
  try {
    const buffer = await blob.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    if (bytes.length < 33) return blob
    for (let i = 0; i < 8; i += 1) {
      if (bytes[i] !== PNG_SIGNATURE[i]) return blob
    }

    const view = new DataView(buffer)
    const ppm = Math.round(dpi / 0.0254)
    const phys = new Uint8Array(21)
    const pv = new DataView(phys.buffer)
    pv.setUint32(0, 9)
    phys.set([0x70, 0x48, 0x59, 0x73], 4) // "pHYs"
    pv.setUint32(8, ppm)
    pv.setUint32(12, ppm)
    phys[16] = 1 // satuan: meter
    pv.setUint32(17, crc32(phys, 4, 17))

    const parts = [bytes.subarray(0, 8)]
    let offset = 8
    let inserted = false
    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset)
      const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
      const total = 12 + length
      if (type !== 'pHYs') {
        parts.push(bytes.subarray(offset, offset + total))
      }
      if (type === 'IHDR' && !inserted) {
        parts.push(phys)
        inserted = true
      }
      if (type === 'IEND') break
      offset += total
    }
    if (!inserted) return blob
    return new Blob(parts, { type: 'image/png' })
  } catch {
    return blob
  }
}

/** Menyisipkan / memperbarui densitas JFIF pada JPEG agar terbaca 300 DPI */
export async function setJpegDpi(blob, dpi = 300) {
  try {
    const buffer = await blob.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return blob

    // Cari segmen APP0 JFIF di awal file
    if (bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[6] === 0x4a && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46 && bytes[10] === 0x00) {
      const copy = new Uint8Array(bytes)
      copy[13] = 1 // units = dots per inch
      copy[14] = (dpi >> 8) & 0xff
      copy[15] = dpi & 0xff
      copy[16] = (dpi >> 8) & 0xff
      copy[17] = dpi & 0xff
      return new Blob([copy], { type: 'image/jpeg' })
    }

    // Tidak ada APP0 JFIF → buat segmen JFIF baru setelah SOI
    const app0 = new Uint8Array([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, (dpi >> 8) & 0xff, dpi & 0xff, (dpi >> 8) & 0xff, dpi & 0xff, 0x00, 0x00])
    return new Blob([bytes.subarray(0, 2), app0, bytes.subarray(2)], { type: 'image/jpeg' })
  } catch {
    return blob
  }
}
