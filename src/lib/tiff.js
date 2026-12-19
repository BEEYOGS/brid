import UTIF from 'utif'

/**
 * Dukungan TIFF (termasuk CMYK dari Photoshop/percetakan).
 *
 * Browser tidak bisa mendekode TIFF lewat <img>/createImageBitmap, jadi file
 * .tif/.tiff didekode dengan UTIF (pure JS) lalu digambar ke kanvas RGB.
 * UTIF juga menangani TIFF CMYK/YCCK, sehingga foto yang disimpan dalam mode
 * CMYK tetap bisa dipakai dan otomatis menjadi RGB.
 */
export const isTiffFileName = (name) => /\.tiff?$/i.test(String(name ?? ''))

const TIFF_MAGIC_LE = [0x49, 0x49, 0x2a, 0x00]
const TIFF_MAGIC_BE = [0x4d, 0x4d, 0x00, 0x2a]

export async function blobIsTiff(blob) {
  try {
    const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer())
    const match = (magic) => magic.every((byte, i) => head[i] === byte)
    return match(TIFF_MAGIC_LE) || match(TIFF_MAGIC_BE)
  } catch {
    return false
  }
}

/**
 * Dekode TIFF menjadi piksel RGBA (tanpa orientasi).
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {{ width: number, height: number, data: Uint8Array, orientation: number }}
 */
export function decodeTiffBuffer(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  const ifds = UTIF.decode(arrayBuffer)
  if (!ifds?.length) throw new Error('File TIFF tidak berisi gambar')
  const ifd = ifds[0]
  UTIF.decodeImage(arrayBuffer, ifd)
  const data = UTIF.toRGBA8(ifd)
  if (!data?.length) throw new Error('Piksel TIFF tidak dapat dibaca')
  const orientation = Number(Array.isArray(ifd.t274) ? ifd.t274[0] : ifd.t274) || 1
  return { width: ifd.width, height: ifd.height, data, orientation }
}

/** Gambar piksel RGBA ke kanvas, sekaligus menerapkan tag orientasi TIFF. */
export function tiffPixelsToCanvas({ width, height, data, orientation = 1 }) {
  const source = document.createElement('canvas')
  source.width = width
  source.height = height
  source
    .getContext('2d', { willReadFrequently: true })
    .putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)

  const rotated = orientation >= 5 && orientation <= 8
  const out = document.createElement('canvas')
  out.width = rotated ? height : width
  out.height = rotated ? width : height
  const ctx = out.getContext('2d')
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0)
      break
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height)
      break
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height)
      break
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0)
      break
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0)
      break
    case 7:
      ctx.transform(0, -1, -1, 0, height, width)
      break
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width)
      break
    default:
      break
  }
  ctx.drawImage(source, 0, 0)
  return out
}

/** TIFF Blob → kanvas RGB (dipakai pipeline kartu & pratinjau). */
export async function tiffBlobToCanvas(blob) {
  const buffer = await blob.arrayBuffer()
  return tiffPixelsToCanvas(decodeTiffBuffer(buffer))
}

/** TIFF File → object URL PNG untuk thumbnail <img>. */
export async function tiffFileToPreviewUrl(file) {
  const canvas = await tiffBlobToCanvas(file)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Gagal membuat pratinjau TIFF')
  return URL.createObjectURL(blob)
}
