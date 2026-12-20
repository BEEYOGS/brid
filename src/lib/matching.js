/** Normalisasi nama untuk pencocokan: huruf kecil, tanpa aksen/tanda baca, spasi rapi */
export function normalizeName(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Ambil nama dasar file foto tanpa ekstensi gambar (termasuk ekstensi ganda seperti .JPG.jpeg) */
export function photoBaseName(fileName) {
  let base = String(fileName ?? '').trim()
  let previous
  do {
    previous = base
    base = base.replace(/\.(jpe?g|png|webp|bmp|gif|avif|heic|heif)$/i, '')
  } while (base !== previous)
  return base.replace(/\s+/g, ' ').trim()
}

/** Koefisien Dice berbasis bigram karakter — 0..1, toleran terhadap typo kecil */
export function diceCoefficient(a, b) {
  const s1 = String(a ?? '')
  const s2 = String(b ?? '')
  if (s1 === s2) return 1
  if (s1.length < 2 || s2.length < 2) return 0
  const bigrams = new Map()
  for (let i = 0; i < s1.length - 1; i += 1) {
    const gram = s1.slice(i, i + 2)
    bigrams.set(gram, (bigrams.get(gram) || 0) + 1)
  }
  let matches = 0
  for (let i = 0; i < s2.length - 1; i += 1) {
    const gram = s2.slice(i, i + 2)
    const count = bigrams.get(gram) || 0
    if (count > 0) {
      bigrams.set(gram, count - 1)
      matches += 1
    }
  }
  return (2 * matches) / (s1.length - 1 + (s2.length - 1))
}

const containsWhole = (haystack, needle) => {
  if (!needle || !haystack) return false
  return ` ${haystack} `.includes(` ${needle} `)
}

/** Hanya angka: "26.001.11001" → "2600111001" (NIM dari Excel bisa bertitik/strip). */
export const digitsOf = (value) => String(value ?? '').replace(/\D+/g, '')

/** Deret angka panjang (NIM) pada nama file yang sudah dinormalisasi. */
export const nimTokensOf = (norm) =>
  String(norm ?? '')
    .split(' ')
    .filter((token) => /^\d{6,}$/.test(token))

const tokenSet = (norm) => new Set(String(norm ?? '').split(' ').filter(Boolean))

const isTokenSubset = (needleTokens, haystackTokens) => {
  if (!needleTokens.size) return false
  for (const token of needleTokens) if (!haystackTokens.has(token)) return false
  return true
}

/**
 * Nilai kandidat foto untuk seorang mahasiswa.
 * - Partial: nama file terkandung utuh di nama mahasiswa (contoh: "Cornelis" ⊂ "Cornelis Andreas")
 *            atau sebaliknya (lebih rendah keyakinannya).
 * - Fuzzy: kemiripan Dice ≥ 0.75.
 */
export function scoreCandidate(studentNorm, photoNorm) {
  if (!studentNorm || !photoNorm) return null
  if (studentNorm === photoNorm) return { method: 'exact', score: 1 }

  if (photoNorm.length >= 3 && containsWhole(studentNorm, photoNorm)) {
    const prefix = studentNorm.startsWith(`${photoNorm} `)
    return { method: 'partial', score: prefix ? 0.97 : 0.94 }
  }
  if (studentNorm.length >= 3 && containsWhole(photoNorm, studentNorm)) {
    return { method: 'partial', score: 0.9 }
  }
  const similarity = diceCoefficient(studentNorm, photoNorm)
  if (similarity >= 0.75) {
    return { method: 'fuzzy', score: Math.min(0.99, similarity) }
  }
  return null
}

function compareCandidates(a, b) {
  if (b.score !== a.score) return b.score - a.score
  const rank = { fileInName: 2, prefix: 1, nameInFile: 0, fuzzy: 0 }
  const ra = rank[a.relation] ?? 0
  const rb = rank[b.relation] ?? 0
  if (rb !== ra) return rb - ra
  if (a.photo.norm.length !== b.photo.norm.length) return a.photo.norm.length - b.photo.norm.length
  return a.photo.name.localeCompare(b.photo.name)
}

function missingResult(note) {
  return { photoId: null, photoName: null, status: 'missing', method: 'none', score: 0, note }
}

/**
 * Auto-match seluruh mahasiswa ke foto di folder `data mahasiswa`.
 *
 * Urutan prioritas:
 *  1. Manual (pilihan pengguna) — selalu menang.
 *  2. Exact match nama (100% sama, case-insensitive, ekstensi & tanda baca diabaikan).
 *  3. Exact match NIM di nama file (mis. "2600111001_Agnes.jpg").
 *  4. Partial match (nama file terkandung di nama mahasiswa, atau sebaliknya).
 *  5. Fuzzy match (Dice ≥ 75%).
 *
 * Foto yang sudah dipakai exact match tidak akan dipinjam mahasiswa lain.
 *
 * @param {Array} students
 * @param {Array} folderPhotos  foto dari folder (punya .id, .name, .norm)
 * @param {Object} manualAssignments  { [studentId]: photoId }
 * @param {Array} manualPhotos  foto hasil upload manual
 * @returns {Map<string, object>}
 */
export function autoMatchStudents(students = [], folderPhotos = [], manualAssignments = {}, manualPhotos = []) {
  const allPhotos = [...folderPhotos, ...manualPhotos]
  const photoById = new Map(allPhotos.map((p) => [p.id, p]))
  const studentsById = new Map(students.map((s) => [s.id, s]))
  const result = new Map()
  const owner = new Map() // photoId -> studentId
  const norms = new Map(students.map((s) => [s.id, normalizeName(s.nama)]))

  // 0. Manual assignment
  for (const student of students) {
    const photoId = manualAssignments?.[student.id]
    const photo = photoId ? photoById.get(photoId) : null
    if (photo) {
      result.set(student.id, {
        photoId: photo.id,
        photoName: photo.name,
        status: 'manual',
        method: 'manual',
        score: 1,
        note: 'Dipilih manual oleh pengguna',
      })
      if (!owner.has(photo.id)) owner.set(photo.id, student.id)
    }
  }

  // Indeks exact berdasarkan nama file yang dinormalisasi
  const exactIndex = new Map()
  for (const photo of folderPhotos) {
    if (!photo.norm) continue
    if (!exactIndex.has(photo.norm)) exactIndex.set(photo.norm, [])
    exactIndex.get(photo.norm).push(photo)
  }

  // 1. Exact match
  for (const student of students) {
    if (result.has(student.id)) continue
    const norm = norms.get(student.id)
    if (!norm) continue
    const exact = exactIndex.get(norm)
    if (!exact || !exact.length) continue

    const free = exact.find((p) => !owner.has(p.id))
    if (free) {
      result.set(student.id, {
        photoId: free.id,
        photoName: free.name,
        status: exact.length > 1 ? 'review' : 'exact',
        method: 'exact',
        score: 1,
        note: exact.length > 1 ? `Ada ${exact.length} file dengan nama yang sama` : 'Nama sama persis',
      })
      owner.set(free.id, student.id)
    } else {
      // Nama mahasiswa sama persis dengan foto milik mahasiswa lain → tandai duplikat (kuning)
      const taken = exact[0]
      const other = studentsById.get(owner.get(taken.id))
      result.set(student.id, {
        photoId: taken.id,
        photoName: taken.name,
        status: 'review',
        method: 'exact',
        score: 1,
        duplicate: true,
        note: `Nama sama dengan ${other?.nama || 'mahasiswa lain'} — periksa duplikat`,
      })
    }
  }

  // 1b. Exact match lewat NIM di nama file (mis. "2600111001_Agnes.jpg").
  // NIM lebih kuat daripada kemiripan nama, jadi dijalankan sebelum partial/fuzzy.
  const nimIndex = new Map()
  for (const photo of folderPhotos) {
    for (const nim of new Set(nimTokensOf(photo.norm))) {
      if (!nimIndex.has(nim)) nimIndex.set(nim, [])
      nimIndex.get(nim).push(photo)
    }
  }
  for (const student of students) {
    if (result.has(student.id)) continue
    const nim = digitsOf(student.nim)
    if (nim.length < 6) continue
    const matches = nimIndex.get(nim)
    if (!matches?.length) continue

    const free = matches.find((p) => !owner.has(p.id))
    if (free) {
      result.set(student.id, {
        photoId: free.id,
        photoName: free.name,
        status: matches.length > 1 ? 'review' : 'exact',
        method: 'nim',
        score: 1,
        note: matches.length > 1 ? `Ada ${matches.length} file dengan NIM yang sama` : 'NIM cocok dengan nama file foto',
      })
      owner.set(free.id, student.id)
    } else {
      const taken = matches[0]
      const other = studentsById.get(owner.get(taken.id))
      result.set(student.id, {
        photoId: taken.id,
        photoName: taken.name,
        status: 'review',
        method: 'nim',
        score: 1,
        duplicate: true,
        note: `NIM sama dengan ${other?.nama || 'mahasiswa lain'} — periksa duplikat`,
      })
    }
  }

  // 2 & 3. Partial + Fuzzy (hanya foto yang belum dimiliki exact/manual)
  // Hitung seberapa unik tiap kata nama: dipakai untuk memutuskan auto vs perlu cek.
  const studentTokenCount = new Map()
  for (const norm of norms.values()) {
    for (const token of tokenSet(norm)) studentTokenCount.set(token, (studentTokenCount.get(token) || 0) + 1)
  }
  const photoTokenCount = new Map()
  for (const photo of folderPhotos) {
    for (const token of tokenSet(photo.norm)) photoTokenCount.set(token, (photoTokenCount.get(token) || 0) + 1)
  }

  for (const student of students) {
    if (result.has(student.id)) continue
    const norm = norms.get(student.id)
    if (!norm) {
      result.set(student.id, missingResult('Nama mahasiswa kosong'))
      continue
    }

    const candidates = []
    let bestLocked = null
    for (const photo of folderPhotos) {
      const scored = scoreCandidate(norm, photo.norm)
      if (!scored) continue
      const candidate = { ...scored, photo }
      if (owner.has(photo.id)) {
        if (!bestLocked || candidate.score > bestLocked.score) bestLocked = candidate
        continue
      }
      candidates.push(candidate)
    }

    if (candidates.length) {
      candidates.sort(compareCandidates)
      const best = candidates[0]
      const closeRival = candidates[1] && best.score - candidates[1].score < 0.03
      const photoTokens = tokenSet(best.photo.norm)
      const studentTokens = tokenSet(norm)
      const onlyToken = photoTokens.size === 1 ? [...photoTokens][0] : null
      const sharedStudentToken = onlyToken ? (studentTokenCount.get(onlyToken) || 0) > 1 : false
      const sharedPhotoToken = studentTokens.size === 1 ? (photoTokenCount.get([...studentTokens][0]) || 0) > 1 : false
      const fileInName = containsWhole(norm, best.photo.norm)
      let status = 'review'
      let note
      if (best.method === 'partial') {
        if (fileInName) {
          // Nama file foto adalah bagian dari nama mahasiswa ("Agnes" ⊂ "Agnes Sira").
          const subset = isTokenSubset(photoTokens, studentTokens)
          if (subset && !sharedStudentToken && !closeRival) {
            status = 'exact'
            note = onlyToken
              ? `Nama "${best.photo.base}" hanya dimiliki satu mahasiswa`
              : 'Nama file foto cocok dengan bagian nama mahasiswa'
          } else if (sharedStudentToken) {
            note = `Nama "${onlyToken}" dipakai beberapa mahasiswa — mohon dikonfirmasi`
          } else {
            note = 'Cocok sebagian — nama file lebih pendek, mohon dikonfirmasi'
          }
        } else {
          // Nama mahasiswa adalah bagian dari nama file ("Cornelis" ⊂ "Cornelis Andreas").
          if (studentTokens.size === 1 && !sharedPhotoToken && !closeRival) {
            status = 'exact'
            note = `Nama file "${best.photo.base}" memuat satu-satunya nama mahasiswa "${[...studentTokens][0]}"`
          } else {
            note = 'Cocok sebagian — nama file lebih panjang, mohon dikonfirmasi'
          }
        }
      } else {
        note = `Kemiripan ${Math.round(best.score * 100)}% — mohon dikonfirmasi`
      }
      if (closeRival) note += ' · ada kandidat lain yang mirip'

      result.set(student.id, {
        photoId: best.photo.id,
        photoName: best.photo.name,
        status,
        method: best.method,
        score: Number(best.score.toFixed(4)),
        note,
      })
      owner.set(best.photo.id, student.id)
    } else {
      let note = 'Tidak ada file foto yang cocok'
      if (bestLocked) {
        const other = studentsById.get(owner.get(bestLocked.photo.id))
        note = `Kandidat "${bestLocked.photo.name}" sudah dipakai ${other?.nama || 'mahasiswa lain'}`
      }
      result.set(student.id, missingResult(note))
    }
  }

  return result
}

export function countStatuses(students = []) {
  let exact = 0
  let review = 0
  let missing = 0
  let manual = 0
  for (const s of students) {
    if (s.status === 'exact') exact += 1
    else if (s.status === 'review') review += 1
    else if (s.status === 'manual') manual += 1
    else missing += 1
  }
  return {
    total: students.length,
    exact,
    review,
    missing,
    manual,
    matched: exact + review + manual,
    withPhoto: exact + review + manual,
  }
}
