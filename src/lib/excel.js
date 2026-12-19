const cleanCell = (value) =>
  String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\r\n]+/g, ' ')
    .trim()

const normalizeHeader = (value) =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

const HEADER_ALIASES = {
  name: ['nama', 'namalengkap', 'namamahasiswa', 'namamhs', 'fullname', 'name', 'mahasiswa'],
  nim: ['nim', 'npm', 'nomorindukmahasiswa', 'nomorinduk', 'stambuk', 'nrp', 'nimnpm'],
  prodi: ['prodi', 'programstudi', 'jurusan', 'program', 'studiprogram', 'department', 'major'],
  jk: ['jk', 'jeniskelamin', 'gender', 'lp', 'kelamin'],
}

/**
 * Menebak kolom Excel secara otomatis (tidak case-sensitive).
 * Mengembalikan nama header asli atau string kosong bila tidak ditemukan.
 */
export function detectMapping(headers = []) {
  const result = { name: '', nim: '', prodi: '', jk: '' }
  const normalized = headers.map((h) => ({ header: h, norm: normalizeHeader(h) }))

  for (const field of Object.keys(HEADER_ALIASES)) {
    const aliases = HEADER_ALIASES[field]
    for (const alias of aliases) {
      const exact = normalized.find((h) => h.norm === alias)
      if (exact) {
        result[field] = exact.header
        break
      }
    }
    if (result[field]) continue
    for (const alias of aliases) {
      const partial = normalized.find((h) => h.norm && h.norm.includes(alias) && h.norm.length <= alias.length + 8)
      if (partial) {
        result[field] = partial.header
        break
      }
    }
  }
  return result
}

function parseSheet(XLSX, ws, name) {
  const matrix = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: true,
  })

  let headerIdx = -1
  for (let i = 0; i < matrix.length; i += 1) {
    const nonEmpty = (matrix[i] || []).filter((c) => cleanCell(c) !== '')
    if (nonEmpty.length >= 2) {
      headerIdx = i
      break
    }
  }
  if (headerIdx < 0) {
    return { name, headers: [], rows: [], groups: [], headerRow: 0 }
  }

  const rawHeader = matrix[headerIdx] || []
  const width = Math.max(
    rawHeader.length,
    ...matrix.slice(headerIdx + 1).map((r) => (Array.isArray(r) ? r.length : 0)),
  )
  const used = new Map()
  const headers = []
  for (let c = 0; c < width; c += 1) {
    let label = cleanCell(rawHeader[c])
    if (!label) label = `Kolom ${c + 1}`
    const count = used.get(label) || 0
    used.set(label, count + 1)
    headers.push(count > 0 ? `${label} (${count + 1})` : label)
  }

  const headerSignature = headers.map(normalizeHeader)
  const rows = []
  const groups = []
  let currentGroup = ''

  for (let r = headerIdx + 1; r < matrix.length; r += 1) {
    const raw = Array.isArray(matrix[r]) ? matrix[r] : []
    const cells = headers.map((_, c) => cleanCell(raw[c]))
    const filled = []
    cells.forEach((v, idx) => {
      if (v !== '') filled.push(idx)
    })
    if (!filled.length) continue

    // Baris dengan hanya 1 sel (di kolom pertama) & bukan angka → judul bagian, mis. "CETAK ULANG KTM"
    if (filled.length === 1 && filled[0] === 0 && !/^-?\d+([.,]\d+)?$/.test(cells[0])) {
      currentGroup = cells[0]
      if (!groups.includes(currentGroup)) groups.push(currentGroup)
      continue
    }

    // Lewati baris header berulang
    const signature = cells.map(normalizeHeader)
    if (headerSignature.length && signature.every((v, idx) => v === headerSignature[idx])) continue

    const obj = { __row: r + 1, __group: currentGroup }
    headers.forEach((h, c) => {
      obj[h] = cells[c]
    })
    rows.push(obj)
  }

  return { name, headers, rows, groups, headerRow: headerIdx + 1 }
}

/**
 * Membaca file Excel/CSV (ArrayBuffer) menjadi kumpulan sheet yang sudah dinormalisasi.
 * Library xlsx dimuat dinamis agar bundle awal tetap ringan.
 */
export async function parseWorkbook(buffer, fallbackName = 'Data') {
  const XLSX = await import('xlsx')
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false, dense: false })
  const sheetNames = workbook.SheetNames || []
  const sheets = sheetNames.map((name) => parseSheet(XLSX, workbook.Sheets[name], name))
  if (!sheets.length) {
    return { fileName: fallbackName, sheetNames: ['Sheet1'], sheets: [parseSheet(XLSX, {}, 'Sheet1')] }
  }
  return { fileName: fallbackName, sheetNames, sheets }
}

/** Hapus kode jenjang di depan nama prodi: "S1 PGSD" → "PGSD", "A1 Agroekoteknologi" → "Agroekoteknologi". */
export function normalizeProdi(value) {
  const clean = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return ''
  const stripped = clean.replace(/^(S1|S2|S3|D3|D4|A1|A2|A3|A4)\s+/i, '').trim()
  return stripped || clean
}

/**
 * Mengubah baris mentah + mapping kolom menjadi daftar mahasiswa yang siap diproses.
 */
export function buildStudents(sheet, mapping) {
  if (!sheet || !Array.isArray(sheet.rows) || !mapping?.name) return []
  const read = (row, key) => (key ? cleanCell(row[key]) : '')

  const students = []
  for (const row of sheet.rows) {
    const nama = read(row, mapping.name).replace(/\s+/g, ' ')
    const nim = read(row, mapping.nim).replace(/[\s']/g, '')
    const prodi = normalizeProdi(read(row, mapping.prodi))
    const jk = read(row, mapping.jk).toUpperCase()
    if (!nama && !nim && !prodi) continue
    students.push({
      id: `row-${row.__row}`,
      rowNo: row.__row,
      index: students.length + 1,
      nama,
      nim,
      prodi,
      jk,
      group: row.__group || '',
    })
  }
  return students
}

/** Ringkasan jumlah baris per grup (mis. grup cetak ulang) */
export function summarizeGroups(students = []) {
  const map = new Map()
  for (const s of students) {
    const key = s.group || ''
    map.set(key, (map.get(key) || 0) + 1)
  }
  const main = map.get('') || 0
  const extra = []
  for (const [group, count] of map.entries()) {
    if (group) extra.push({ group, count })
  }
  return { total: students.length, main, extra }
}
