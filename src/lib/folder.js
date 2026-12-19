import { isImageFileName } from './utils.js'
import { normalizeName, photoBaseName } from './matching.js'

/**
 * Format gambar yang bisa didekode aplikasi.
 * - Browser modern: JPG/PNG/WEBP/BMP/GIF/AVIF (HEIC/HEIF dari iPhone tidak bisa).
 * - TIFF (termasuk CMYK) didekode sendiri lewat UTIF di `tiff.js`.
 */
const DECODABLE_IMAGE = /\.(jpe?g|png|webp|bmp|gif|avif|tiff?)$/i

export const isDecodableImage = (name) => DECODABLE_IMAGE.test(String(name ?? ''))

function relativePathOf(file) {
  const rel = file?.webkitRelativePath || file?.name || 'foto.jpg'
  return String(rel).replace(/\\/g, '/')
}

function makePhoto(file, name, source, id) {
  const base = photoBaseName(name)
  return {
    id,
    name,
    base,
    norm: normalizeName(base),
    file,
    url: URL.createObjectURL(file),
    source,
    size: file.size,
    lastModified: file.lastModified || 0,
  }
}

export function photoFromFile(file, source = 'folder', id = null) {
  const name = file.name || 'foto.jpg'
  const rel = relativePathOf(file)
  const photoId =
    id ||
    (source === 'manual'
      ? `manual:${Date.now()}:${Math.random().toString(36).slice(2, 8)}:${name}`
      : `folder:${rel}`)
  return makePhoto(file, name, source, photoId)
}

/**
 * Ubah daftar file menjadi objek foto.
 * ID memakai path relatif (bukan hanya nama file) supaya dua foto bernama sama
 * di subfolder berbeda tidak saling menimpa.
 */
export function photosFromFiles(fileList) {
  const files = Array.from(fileList || [])
  return files
    .filter((f) => isImageFileName(f.name) && isDecodableImage(f.name))
    .map((f) => photoFromFile(f, 'folder'))
    .sort((a, b) => a.name.localeCompare(b.name, 'id-ID', { numeric: true, sensitivity: 'base' }))
}

export function photosFromFileList(fileList) {
  const list = Array.from(fileList || [])
  if (!list.length) return { folderName: '', photos: [] }
  const relative = list[0].webkitRelativePath || ''
  const folderName = relative ? relative.split('/')[0] : 'Folder terpilih'
  return { folderName, photos: photosFromFiles(list) }
}

/**
 * Foto dari folder lokal yang disajikan server dev (mis. "data foto" di root proyek).
 * Tidak perlu membaca file: URL-nya sudah bisa dimuat langsung oleh browser.
 */
export function photosFromLocalManifest(manifest) {
  const folder = manifest?.folder || 'data foto'
  const photos = (manifest?.files || []).map((name) => {
    const base = photoBaseName(name)
    return {
      id: `folder:${folder}/${name}`,
      name,
      base,
      norm: normalizeName(base),
      file: null,
      url: `/${encodeURIComponent(folder)}/${encodeURIComponent(name)}`,
      source: 'folder',
      size: 0,
      lastModified: 0,
    }
  })
  return { folderName: folder, photos }
}

/** Baca folder (termasuk subfolder) dari File System Access API secara rekursif. */
async function* walkDirectory(dirHandle, prefix = '') {
  const entries = []
  for await (const [name, handle] of dirHandle.entries()) {
    entries.push([name, handle])
  }
  entries.sort(([a], [b]) => a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' }))
  for (const [name, handle] of entries) {
    const rel = prefix ? `${prefix}/${name}` : name
    if (handle.kind === 'directory') {
      yield* walkDirectory(handle, rel)
    } else if (handle.kind === 'file' && isImageFileName(name) && isDecodableImage(name)) {
      yield { name, rel, handle }
    }
  }
}

export async function photosFromDirectoryHandle(dirHandle) {
  const photos = []
  for await (const { name, rel, handle } of walkDirectory(dirHandle)) {
    const file = await handle.getFile()
    photos.push(photoFromFile(file, 'folder', `folder:${rel}`))
  }
  photos.sort((a, b) => a.name.localeCompare(b.name, 'id-ID', { numeric: true, sensitivity: 'base' }))
  return { folderName: dirHandle.name || 'data foto', photos }
}

/** Membaca folder yang di-drop (webkitGetAsEntry) secara rekursif */
export async function readDroppedDirectory(dirEntry) {
  const files = []
  async function walk(entry, path) {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject))
      if (path) {
        try {
          Object.defineProperty(file, 'webkitRelativePath', { value: path, configurable: true })
        } catch {
          /* abaikan */
        }
      }
      files.push(file)
      return
    }
    if (entry.isDirectory) {
      const reader = entry.createReader()
      let batch
      do {
        batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject))
        for (const child of batch) {
          await walk(child, path ? `${path}/${child.name}` : `${entry.name}/${child.name}`)
        }
      } while (batch.length > 0)
    }
  }
  await walk(dirEntry, dirEntry.name || 'data foto')
  const photos = photosFromFiles(files)
  return { folderName: dirEntry.name || 'data foto', photos }
}

export async function pickDirectoryHandle() {
  if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') {
    const error = new Error('Browser tidak mendukung File System Access API')
    error.code = 'UNSUPPORTED'
    throw error
  }
  return window.showDirectoryPicker({ id: 'ktm-data-mahasiswa', mode: 'read' })
}
