import { CARD } from './constants.js'
import { renderCard, renderBack, loadImage } from './imaging.js'
import { getCutout, canvasToBlob } from './background.js'
import { setPngDpi, setJpegDpi } from './dpi.js'
import { buildBatchName, buildCardFileName, downloadBlob, nextFrame } from './utils.js'

export class ExportCancelledError extends Error {
  constructor() {
    super('Ekspor dibatalkan oleh pengguna')
    this.name = 'ExportCancelledError'
  }
}

const checkCancel = (shouldCancel) => {
  if (typeof shouldCancel === 'function' && shouldCancel()) throw new ExportCancelledError()
}

const report = (onProgress, percent, title, detail = '') => {
  if (typeof onProgress === 'function') {
    onProgress({ percent: Math.max(0, Math.min(100, Math.round(percent))), title, detail })
  }
}

async function loadJsPdf() {
  const mod = await import('jspdf')
  return mod.jsPDF || mod.default?.jsPDF || mod.default
}

async function loadJsZip() {
  const mod = await import('jszip')
  return mod.default || mod
}

async function waitFonts() {
  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) await document.fonts.ready
  } catch {
    /* abaikan */
  }
}

export function exportNames(exportCfg, cardCount, pageCount) {
  const batch = buildBatchName(exportCfg?.batchName)
  const pdfName = `${batch}_300PPI.pdf`
  const pageTotal = pageCount ?? cardCount
  return {
    batch,
    pdfName,
    zipName: `${batch}_${pageTotal}_Halaman_300PPI.zip`,
    batchPngZip: `${batch}_${cardCount}_PNG_300PPI.zip`,
    sheetPdf: `${batch}_Lembar_${exportCfg?.paper || 'A4'}_300PPI.pdf`,
  }
}

async function renderStudentCanvas(canvas, params) {
  const { student, templateImg, layout, photoCfg } = params
  let cutout = null
  let photo = null
  if (student.photo) {
    if (photoCfg?.enableBgRemoval) {
      cutout = await getCutout(student.photo, photoCfg, { maxDim: 1280, cache: true })
    } else if (student.photo.url) {
      photo = await loadImage(student.photo.url)
    }
  }
  renderCard(canvas, {
    templateImg,
    cutout,
    photo,
    student,
    layout,
    photoCfg,
    scale: 1,
  })
  return canvas
}

/**
 * UTAMA: PDF multi-halaman (87 × 55 mm, 300 PPI) dikemas dalam satu file ZIP.
 * 1 mahasiswa = 1 halaman (atau 2 halaman bila sisi belakang disertakan).
 */
export async function runPdfZip({ students, frontImg, backImg, layout, photoCfg, exportCfg, onProgress, shouldCancel }) {
  if (!frontImg) throw new Error('Template sisi depan belum dimuat.')
  if (!students?.length) throw new Error('Tidak ada data mahasiswa yang dipilih untuk diekspor.')
  const includeBack = Boolean(exportCfg?.includeBack)
  if (includeBack && !backImg) throw new Error('Template sisi belakang belum dimuat. Unggah di Langkah 1 atau matikan opsi bolak-balik.')

  await waitFonts()
  const jsPDF = await loadJsPdf()
  const JSZip = await loadJsZip()

  const totalCards = students.length
  const pageCount = totalCards * (includeBack ? 2 : 1)
  const names = exportNames(exportCfg, totalCards, pageCount)

  report(onProgress, 1, 'Menyiapkan dokumen PDF', `${pageCount} halaman · 87 × 55 mm · 300 PPI`)
  await nextFrame()

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [CARD.mmWidth, CARD.mmHeight],
    compress: true,
  })

  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height

  let backDataUrl = null
  if (includeBack) {
    const backCanvas = document.createElement('canvas')
    renderBack(backCanvas, backImg, 1)
    backDataUrl = backCanvas.toDataURL('image/jpeg', 0.95)
  }

  for (let i = 0; i < totalCards; i += 1) {
    checkCancel(shouldCancel)
    const student = students[i]
    const percent = 4 + (i / totalCards) * 80
    const modeLabel = photoCfg?.mode === 'ai' ? ' · AI' : ''
    report(onProgress, percent, `Memproses kartu ${i + 1} / ${totalCards}`, `${student.nama || 'Tanpa Nama'} · ${student.prodi || '-'}${modeLabel}`)
    await nextFrame()

    await renderStudentCanvas(canvas, { student, templateImg: frontImg, layout, photoCfg })
    const jpeg = canvas.toDataURL('image/jpeg', 0.95)

    if (i > 0) pdf.addPage([CARD.mmWidth, CARD.mmHeight], 'landscape')
    pdf.addImage(jpeg, 'JPEG', 0, 0, CARD.mmWidth, CARD.mmHeight, undefined, 'FAST')

    if (includeBack) {
      pdf.addPage([CARD.mmWidth, CARD.mmHeight], 'landscape')
      pdf.addImage(backDataUrl, 'JPEG', 0, 0, CARD.mmWidth, CARD.mmHeight, undefined, 'FAST')
    }
    if (i % 3 === 2) await nextFrame()
  }

  checkCancel(shouldCancel)
  report(onProgress, 88, 'Menyusun file PDF', `${pageCount} halaman siap dikemas`)
  await nextFrame()
  const pdfBlob = pdf.output('blob')

  checkCancel(shouldCancel)
  report(onProgress, 92, 'Mengemas file ZIP', names.pdfName)
  await nextFrame()

  const zip = new JSZip()
  zip.file(names.pdfName, pdfBlob)
  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' }, (meta) => {
    report(onProgress, 92 + (meta.percent / 100) * 8, 'Mengemas file ZIP', `${names.pdfName} · ${Math.round(meta.percent)}%`)
  })

  checkCancel(shouldCancel)
  downloadBlob(zipBlob, names.zipName)
  report(onProgress, 100, 'Selesai', names.zipName)

  return {
    kind: 'pdf-zip',
    fileName: names.zipName,
    innerName: names.pdfName,
    size: zipBlob.size,
    pdfSize: pdfBlob.size,
    pages: pageCount,
    cards: totalCards,
  }
}

/** Batch semua kartu sebagai PNG 300 PPI dalam ZIP, nama file NIM_NAMA_PRODI.png */
export async function runBatchPngZip({ students, frontImg, layout, photoCfg, exportCfg, onProgress, shouldCancel }) {
  if (!frontImg) throw new Error('Template sisi depan belum dimuat.')
  if (!students?.length) throw new Error('Tidak ada data mahasiswa yang dipilih untuk diekspor.')

  await waitFonts()
  const JSZip = await loadJsZip()
  const totalCards = students.length
  const names = exportNames(exportCfg, totalCards)
  const zip = new JSZip()
  const usedNames = new Map()
  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height

  report(onProgress, 1, 'Menyiapkan ekspor PNG', `${totalCards} kartu · 1028 × 650 px · 300 PPI`)
  await nextFrame()

  for (let i = 0; i < totalCards; i += 1) {
    checkCancel(shouldCancel)
    const student = students[i]
    report(onProgress, 3 + (i / totalCards) * 84, `Merender kartu ${i + 1} / ${totalCards}`, `${student.nama || 'Tanpa Nama'} · ${student.prodi || '-'}`)
    await nextFrame()

    await renderStudentCanvas(canvas, { student, templateImg: frontImg, layout, photoCfg })
    const rawBlob = await canvasToBlob(canvas, 'image/png')
    const pngBlob = await setPngDpi(rawBlob, CARD.dpi)

    let fileName = buildCardFileName(student, 'png')
    const seen = usedNames.get(fileName) || 0
    usedNames.set(fileName, seen + 1)
    if (seen > 0) fileName = fileName.replace(/\.png$/i, `_${seen + 1}.png`)
    zip.file(fileName, pngBlob)
  }

  checkCancel(shouldCancel)
  report(onProgress, 90, 'Mengemas file ZIP', `${totalCards} gambar PNG`)
  await nextFrame()
  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' }, (meta) => {
    report(onProgress, 90 + (meta.percent / 100) * 10, 'Mengemas file ZIP', `${names.batchPngZip} · ${Math.round(meta.percent)}%`)
  })

  checkCancel(shouldCancel)
  downloadBlob(zipBlob, names.batchPngZip)
  report(onProgress, 100, 'Selesai', names.batchPngZip)
  return {
    kind: 'png-zip',
    fileName: names.batchPngZip,
    size: zipBlob.size,
    pages: totalCards,
    cards: totalCards,
  }
}

/** Satu kartu PNG / JPG 300 PPI */
export async function runSingleImage({ student, format = 'png', frontImg, layout, photoCfg }) {
  if (!frontImg) throw new Error('Template sisi depan belum dimuat.')
  if (!student) throw new Error('Pilih mahasiswa terlebih dahulu.')
  await waitFonts()

  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height
  await renderStudentCanvas(canvas, { student, templateImg: frontImg, layout, photoCfg })

  const isJpg = format === 'jpg' || format === 'jpeg'
  let blob
  let fileName
  if (isJpg) {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.96)
    blob = await setJpegDpi(blob, CARD.dpi)
    fileName = buildCardFileName(student, 'jpg')
  } else {
    blob = await canvasToBlob(canvas, 'image/png')
    blob = await setPngDpi(blob, CARD.dpi)
    fileName = buildCardFileName(student, 'png')
  }
  downloadBlob(blob, fileName)
  return { kind: 'single', fileName, size: blob.size, pages: 1, cards: 1 }
}

/**
 * Lembar cetak A4 / F4: 2 kolom × 4 baris (8 kartu per lembar) + crop marks.
 * Hanya sisi depan.
 */
export async function runSheetPdf({ students, paper = 'A4', frontImg, layout, photoCfg, exportCfg, onProgress, shouldCancel }) {
  if (!frontImg) throw new Error('Template sisi depan belum dimuat.')
  if (!students?.length) throw new Error('Tidak ada data mahasiswa yang dipilih untuk diekspor.')

  await waitFonts()
  const jsPDF = await loadJsPdf()
  const pageSizes = { A4: { w: 210, h: 297 }, F4: { w: 215, h: 330 } }
  const page = pageSizes[paper] || pageSizes.A4
  const cols = 2
  const rows = 4
  const perPage = cols * rows
  const gapX = 6
  const gapY = 5
  const cardW = CARD.mmWidth
  const cardH = CARD.mmHeight
  const gridW = cols * cardW + (cols - 1) * gapX
  const gridH = rows * cardH + (rows - 1) * gapY
  const startX = (page.w - gridW) / 2
  const startY = (page.h - gridH) / 2
  const totalCards = students.length
  const totalPages = Math.ceil(totalCards / perPage)
  const names = exportNames({ ...exportCfg, paper }, totalCards, totalCards)

  report(onProgress, 1, 'Menyiapkan lembar cetak', `${paper} · ${perPage} kartu/lembar · ${totalPages} halaman`)
  await nextFrame()

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [page.w, page.h], compress: true })
  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height

  const drawCropMarks = (x, y) => {
    const offset = 1.2
    const len = 4
    pdf.setDrawColor(40, 40, 40)
    pdf.setLineWidth(0.15)
    const corners = [
      [x, y, -1, -1],
      [x + cardW, y, 1, -1],
      [x, y + cardH, -1, 1],
      [x + cardW, y + cardH, 1, 1],
    ]
    for (const [cx, cy, sx, sy] of corners) {
      pdf.line(cx + sx * offset, cy, cx + sx * (offset + len), cy)
      pdf.line(cx, cy + sy * offset, cx, cy + sy * (offset + len))
    }
  }

  for (let i = 0; i < totalCards; i += 1) {
    checkCancel(shouldCancel)
    const student = students[i]
    const pageIndex = Math.floor(i / perPage)
    const within = i % perPage
    const col = within % cols
    const row = Math.floor(within / cols)
    if (pageIndex > 0 && within === 0) pdf.addPage([page.w, page.h], 'portrait')

    report(onProgress, 3 + (i / totalCards) * 84, `Merender kartu ${i + 1} / ${totalCards}`, `${student.nama || 'Tanpa Nama'} · Lembar ${pageIndex + 1}/${totalPages}`)
    await nextFrame()

    await renderStudentCanvas(canvas, { student, templateImg: frontImg, layout, photoCfg })
    const jpeg = canvas.toDataURL('image/jpeg', 0.95)
    const x = startX + col * (cardW + gapX)
    const y = startY + row * (cardH + gapY)
    pdf.addImage(jpeg, 'JPEG', x, y, cardW, cardH, undefined, 'FAST')
    drawCropMarks(x, y)
  }

  checkCancel(shouldCancel)
  report(onProgress, 90, 'Menyusun file PDF', `${totalPages} lembar ${paper}`)
  await nextFrame()
  const blob = pdf.output('blob')
  checkCancel(shouldCancel)
  downloadBlob(blob, names.sheetPdf)
  report(onProgress, 100, 'Selesai', names.sheetPdf)
  return {
    kind: 'sheet-pdf',
    fileName: names.sheetPdf,
    size: blob.size,
    pages: totalPages,
    cards: totalCards,
  }
}
