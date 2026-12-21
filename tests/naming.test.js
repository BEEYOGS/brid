import test from 'node:test'
import assert from 'node:assert/strict'
import { exportNames } from '../src/lib/exporters.js'
import {
  buildBatchName,
  buildCardFileName,
  clamp,
  hexToRgb,
  hexToRgba,
  initialsOf,
  normalizeHexColor,
  round,
  toNumber,
} from '../src/lib/utils.js'
import {
  buildPresetPayload,
  normalizeLayout,
  normalizePhotoCfg,
  parsePresetPayload,
} from '../src/lib/preset.js'
import { DEFAULT_LAYOUT } from '../src/lib/constants.js'

test('exportNames: penamaan file konsisten untuk tiap mode ekspor', () => {
  const names = exportNames({ batchName: 'ktm angkatan 2026', paper: 'F4' }, 152, 304)
  assert.equal(names.batch, 'KTM_ANGKATAN_2026')
  assert.equal(names.pdfName, 'KTM_ANGKATAN_2026_300PPI.pdf')
  assert.equal(names.zipName, 'KTM_ANGKATAN_2026_304_Halaman_300PPI.zip')
  assert.equal(names.batchPngZip, 'KTM_ANGKATAN_2026_152_PNG_300PPI.zip')
  assert.equal(names.sheetPdf, 'KTM_ANGKATAN_2026_Lembar_F4_300PPI.pdf')

  const fallback = exportNames({ batchName: '   ', paper: 'A4' }, 1)
  assert.equal(fallback.batch, 'KTM_BATCH')
  assert.equal(fallback.zipName, 'KTM_BATCH_1_Halaman_300PPI.zip')
})

test('buildCardFileName: format NIM_NAMA_PRODI + sanitasi karakter', () => {
  const student = { nim: '2600206001', nama: 'Audia S.B.', prodi: 'S1 Sistem Informasi' }
  assert.equal(buildCardFileName(student, 'png'), '2600206001_AUDIA_S_B_S1_SISTEM_INFORMASI.png')
  assert.equal(buildCardFileName(student, 'jpg'), '2600206001_AUDIA_S_B_S1_SISTEM_INFORMASI.jpg')
  assert.equal(buildCardFileName({ nama: 'Álvaro Núñez' }, 'png'), 'TANPA_NIM_ALVARO_NUNEZ_TANPA_PRODI.png')
})

test('normalizeHexColor & utilitas angka', () => {
  assert.equal(normalizeHexColor('9e2226'), '#9E2226')
  assert.equal(normalizeHexColor('#abc'), '#AABBCC')
  assert.equal(normalizeHexColor('tidak valid', '#123456'), '#123456')
  assert.equal(buildBatchName('Laporan/2026: KTM'), 'LAPORAN_2026_KTM')
  assert.equal(clamp(120, 0, 100), 100)
  assert.equal(round(1.005, 2), 1.01)
  assert.equal(toNumber('12,5'), 12.5)
  assert.equal(initialsOf('Cherin Atira'), 'CA')
  assert.equal(initialsOf(''), '?')
  assert.deepEqual(hexToRgb('#9E2226'), { r: 158, g: 34, b: 38 })
  assert.equal(hexToRgba('#000000', 0.5), 'rgba(0, 0, 0, 0.5)')
})

test('normalizeLayout: nilai default sesuai spesifikasi & clamp input ekstrem', () => {
  const layout = normalizeLayout(null)
  assert.deepEqual(layout.photo, {
    x: 5.7,
    y: 38.2,
    w: 18,
    h: 35.8,
    radius: 12,
    borderWidth: 4,
    borderColor: '#2B2B2B',
  })
  assert.equal(layout.text.sizePt, 7)
  assert.equal(layout.text.color, '#000000')
  assert.equal(layout.text.maxWidth, 42)
  assert.equal(layout.text.autoShrink, true)
  assert.deepEqual(layout.fields.nama, { x: 41.2, y: 43.2 })

  const wild = normalizeLayout({
    photo: { x: 99, y: -20, w: 40, h: 400, radius: -5, borderWidth: 999, borderColor: 'zzz' },
    text: { sizePt: 500, maxWidth: 1, color: 'red', autoShrink: 'ya' },
    fields: { nama: { x: 500, y: -5 } },
  })
  assert.equal(wild.photo.x, 60) // x + w tidak melebihi 100%
  assert.equal(wild.photo.y, 0)
  assert.equal(wild.photo.h, 100)
  assert.equal(wild.photo.radius, 0)
  assert.equal(wild.photo.borderWidth, 24)
  assert.equal(wild.photo.borderColor, '#2B2B2B')
  assert.equal(wild.text.sizePt, 24)
  assert.equal(wild.text.maxWidth, 10)
  assert.equal(wild.text.color, '#000000')
  assert.equal(wild.text.autoShrink, true)
  assert.deepEqual(wild.fields.nama, { x: 96, y: 2 })
})

test('normalizePhotoCfg: default maroon & clamp toleransi/crop', () => {
  assert.deepEqual(normalizePhotoCfg(null), {
    enableBgRemoval: false,
    autoTrim: true,
    mode: 'fast',
    tolerance: 40,
    bgColor: '#9E2226',
    cropY: 0.12,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    alignY: 0.12,
  })
  assert.deepEqual(normalizePhotoCfg({ mode: 'ai', tolerance: 999, bgColor: 'db1514', cropY: -1 }), {
    enableBgRemoval: false,
    autoTrim: true,
    mode: 'ai',
    tolerance: 100,
    bgColor: '#DB1514',
    cropY: 0,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    alignY: 0.12,
  })
  assert.equal(normalizePhotoCfg({ mode: 'lain' }).mode, 'fast')
})

test('preset JSON: build → parse menghasilkan tata letak yang sama', () => {
  const payload = buildPresetPayload(DEFAULT_LAYOUT, { mode: 'fast', tolerance: 55, bgColor: '#DB1514', cropY: 0.3 })
  const roundTrip = JSON.parse(JSON.stringify(payload))
  const parsed = parsePresetPayload(roundTrip)
  assert.deepEqual(parsed.layout, normalizeLayout(DEFAULT_LAYOUT))
  assert.equal(parsed.photoCfg.tolerance, 55)
  assert.equal(parsed.photoCfg.bgColor, '#DB1514')

  assert.throws(() => parsePresetPayload(null), /tidak dikenali/i)
  assert.throws(() => parsePresetPayload({ foo: 'bar' }), /tidak memiliki data tata letak/i)
})
