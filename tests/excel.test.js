import test from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import { buildStudents, detectMapping, normalizeProdi, parseWorkbook, summarizeGroups } from '../src/lib/excel.js'

function workbookBuffer(rows, sheetName = 'Data') {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(rows)
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}

test('detectMapping: mengenali alias kolom umum (case & spasi bebas)', () => {
  assert.deepEqual(detectMapping(['NO', 'NAMA LENGKAP', 'NIM', 'PROGRAM STUDI', 'JK']), {
    name: 'NAMA LENGKAP',
    nim: 'NIM',
    prodi: 'PROGRAM STUDI',
    jk: 'JK',
  })
  assert.deepEqual(detectMapping(['No', 'Nama Mahasiswa', 'NPM', 'Jurusan']), {
    name: 'Nama Mahasiswa',
    nim: 'NPM',
    prodi: 'Jurusan',
    jk: '',
  })
  assert.deepEqual(detectMapping(['Nama', 'Stambuk', 'Prodi', 'L/P']), {
    name: 'Nama',
    nim: 'Stambuk',
    prodi: 'Prodi',
    jk: 'L/P',
  })
  assert.deepEqual(detectMapping(['A', 'B', 'C']), { name: '', nim: '', prodi: '', jk: '' })
  assert.deepEqual(detectMapping([]), { name: '', nim: '', prodi: '', jk: '' })
})

test('parseWorkbook + buildStudents: header, baris kosong, dan baris header berulang', async () => {
  const buffer = workbookBuffer([
    ['DATA MAHASISWA ANGKATAN 2026'],
    [],
    ['NO', 'NAMA', 'JK', 'NIM', 'PRODI'],
    [1, 'Cherin Atira', 'P', '2600206001', 'S1 Sistem Informasi'],
    [2, '  Ahmad   Delvin ', 'L', '2600206002', 'S1 Teknik Informatika'],
    [],
    ['NO', 'NAMA', 'JK', 'NIM', 'PRODI'],
    ['3', 'Budi Santoso', '', ' 2600206003 ', 'S1 Sistem Informasi'],
  ])

  const parsed = await parseWorkbook(buffer, 'data.xlsx')
  assert.equal(parsed.fileName, 'data.xlsx')
  assert.equal(parsed.sheets.length, 1)
  const sheet = parsed.sheets[0]
  assert.equal(sheet.name, 'Data')
  assert.equal(sheet.headerRow, 3)
  assert.deepEqual(sheet.headers, ['NO', 'NAMA', 'JK', 'NIM', 'PRODI'])
  assert.equal(sheet.rows.length, 3)

  const mapping = detectMapping(sheet.headers)
  assert.deepEqual(mapping, { name: 'NAMA', nim: 'NIM', prodi: 'PRODI', jk: 'JK' })

  const students = buildStudents(sheet, mapping)
  assert.equal(students.length, 3)
  assert.deepEqual(
    students.map((s) => [s.nama, s.nim, s.prodi, s.jk, s.group]),
    [
      ['Cherin Atira', '2600206001', 'Sistem Informasi', 'P', ''],
      ['Ahmad Delvin', '2600206002', 'Teknik Informatika', 'L', ''],
      ['Budi Santoso', '2600206003', 'Sistem Informasi', '', ''],
    ],
  )
  // id stabil berbasis nomor baris Excel
  assert.ok(students.every((s) => /^row-\d+$/.test(s.id)))
})

test('parseWorkbook: judul bagian "CETAK ULANG" menjadi grup untuk baris berikutnya', async () => {
  const buffer = workbookBuffer([
    ['NO', 'NAMA', 'NIM', 'PRODI'],
    [1, 'Cherin Atira', '2600206001', 'S1 Sistem Informasi'],
    ['CETAK ULANG KTM (KARNA HILANG)'],
    [2, 'Cherin Atira', '2600206001', 'S1 Sistem Informasi'],
    [3, 'Budi Santoso', '2600206003', 'S1 Sistem Informasi'],
  ])

  const parsed = await parseWorkbook(buffer, 'data.xlsx')
  const sheet = parsed.sheets[0]
  assert.deepEqual(sheet.groups, ['CETAK ULANG KTM (KARNA HILANG)'])
  const mapping = detectMapping(sheet.headers)
  const students = buildStudents(sheet, mapping)

  assert.equal(students.length, 3)
  assert.equal(students[0].group, '')
  assert.equal(students[1].group, 'CETAK ULANG KTM (KARNA HILANG)')
  assert.equal(students[2].group, 'CETAK ULANG KTM (KARNA HILANG)')

  const summary = summarizeGroups(students)
  assert.deepEqual(summary, {
    total: 3,
    main: 1,
    extra: [{ group: 'CETAK ULANG KTM (KARNA HILANG)', count: 2 }],
  })
})

test('buildStudents: pemetaan manual menentukan sumber kolom', async () => {
  const buffer = workbookBuffer([
    ['No', 'Peserta', 'Kode', 'Konsentrasi'],
    [1, 'Cherin Atira', 2600206001, 'Sistem Informasi'],
  ])
  const parsed = await parseWorkbook(buffer, 'manual.xlsx')
  const sheet = parsed.sheets[0]
  assert.deepEqual(detectMapping(sheet.headers), { name: '', nim: '', prodi: '', jk: '' })

  const students = buildStudents(sheet, {
    name: 'Peserta',
    nim: 'Kode',
    prodi: 'Konsentrasi',
    jk: '',
  })
  assert.equal(students.length, 1)
  assert.equal(students[0].nama, 'Cherin Atira')
  assert.equal(students[0].nim, '2600206001')
  assert.equal(students[0].prodi, 'Sistem Informasi')
  assert.equal(students[0].jk, '')
  assert.equal(buildStudents(sheet, { name: '', nim: 'Kode', prodi: 'Konsentrasi' }).length, 0)

  // Kolom "Mahasiswa" & "Nomor Induk" tetap terdeteksi otomatis lewat alias
  const auto = await parseWorkbook(
    workbookBuffer([
      ['No', 'Mahasiswa', 'Nomor Induk', 'Konsentrasi'],
      [1, 'A', '1', 'S1 SI'],
    ]),
    'auto.xlsx',
  )
  assert.deepEqual(detectMapping(auto.sheets[0].headers), {
    name: 'Mahasiswa',
    nim: 'Nomor Induk',
    prodi: '',
    jk: '',
  })
})

test('normalizeProdi: kode jenjang dihapus, nama prodi dipertahankan', () => {
  assert.equal(normalizeProdi('S1 PGSD'), 'PGSD')
  assert.equal(normalizeProdi('S1 Teknologi Informasi'), 'Teknologi Informasi')
  assert.equal(normalizeProdi('A1 Agroekoteknologi'), 'Agroekoteknologi')
  assert.equal(normalizeProdi('  s1   Sistem   Informasi '), 'Sistem Informasi')
  assert.equal(normalizeProdi('PGSD'), 'PGSD')
  assert.equal(normalizeProdi('S1'), 'S1')
  assert.equal(normalizeProdi(''), '')
  assert.equal(normalizeProdi(null), '')
})

test('parseWorkbook: beberapa sheet dipertahankan', async () => {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['NAMA', 'NIM', 'PRODI'], ['A', '1', 'P']]), 'S1')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['NAMA', 'NIM', 'PRODI'], ['B', '2', 'Q']]), 'S2')
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  const parsed = await parseWorkbook(buffer, 'dua.xlsx')
  assert.deepEqual(parsed.sheetNames, ['S1', 'S2'])
  assert.equal(parsed.sheets[1].rows[0].NAMA, 'B')
})

test('parseWorkbook: sheet kosong tidak melempar error', async () => {
  const buffer = workbookBuffer([[], []])
  const parsed = await parseWorkbook(buffer, 'kosong.xlsx')
  assert.equal(parsed.sheets[0].rows.length, 0)
  assert.equal(parsed.sheets[0].headers.length, 0)
  assert.equal(buildStudents(parsed.sheets[0], { name: 'NAMA' }).length, 0)
})
