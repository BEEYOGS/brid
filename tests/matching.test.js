import test from 'node:test'
import assert from 'node:assert/strict'
import {
  autoMatchStudents,
  countStatuses,
  diceCoefficient,
  normalizeName,
  photoBaseName,
  scoreCandidate,
} from '../src/lib/matching.js'

const student = (id, nama) => ({ id, nama, nim: `NIM-${id}`, prodi: 'S1 Sistem Informasi' })
const photo = (name) => {
  const base = photoBaseName(name)
  return { id: `folder:${name}`, name, base, norm: normalizeName(base), source: 'folder' }
}

test('normalizeName: huruf kecil, tanpa tanda baca & aksen', () => {
  assert.equal(normalizeName('  Maria Tiara Obertá.JPG '), 'maria tiara oberta jpg')
  assert.equal(normalizeName("Audia S.B."), 'audia s b')
  assert.equal(normalizeName(''), '')
})

test('photoBaseName: melepas ekstensi ganda dan spasi berlebih', () => {
  assert.equal(photoBaseName('Maria Tiara oberta.JPG.jpeg'), 'Maria Tiara oberta')
  assert.equal(photoBaseName('Antonia Nadin Candrawinata.JPG'), 'Antonia Nadin Candrawinata')
  assert.equal(photoBaseName('  Nova   Riyanti Septina .jpg'), 'Nova Riyanti Septina')
})

test('diceCoefficient: identik = 1, mirip >= 0.75, beda jauh < 0.75', () => {
  assert.equal(diceCoefficient('kevin saputra', 'kevin saputra'), 1)
  assert.ok(diceCoefficient('kelvin saputra', 'kevin saputra') >= 0.75)
  assert.ok(diceCoefficient('kevin saputra', 'nova riyanti') < 0.4)
})

test('scoreCandidate: exact, partial (file di dalam nama), partial (nama di dalam file), fuzzy, null', () => {
  assert.deepEqual(scoreCandidate('cherin atira', 'cherin atira'), { method: 'exact', score: 1 })
  const prefix = scoreCandidate('cornelis andreas', 'cornelis')
  assert.equal(prefix.method, 'partial')
  assert.ok(prefix.score > 0.9)
  const suffix = scoreCandidate('cornelis', 'cornelis andreas')
  assert.equal(suffix.method, 'partial')
  assert.ok(suffix.score > 0.8)
  const fuzzy = scoreCandidate('kelvin saputra', 'kevin saputra')
  assert.equal(fuzzy.method, 'fuzzy')
  assert.ok(fuzzy.score >= 0.75 && fuzzy.score <= 1)
  assert.equal(scoreCandidate('nova riyanti', 'budi santoso'), null)
  assert.equal(scoreCandidate('', 'apa saja'), null)
})

test('autoMatchStudents: exact match mengunci foto lebih dulu sebelum partial/fuzzy', () => {
  const students = [
    student('a', 'Cherin Atira'),
    student('b', 'Cornelis Andreas'),
    student('c', 'Cornelis'),
  ]
  const photos = [
    photo('Cherin Atira.jpg'),
    photo('Cornelis.jpg'),
    photo('Cornelis Andreas Prasetyo.jpg'),
  ]
  const result = autoMatchStudents(students, photos, {}, [])

  assert.equal(result.get('a').status, 'exact')
  assert.equal(result.get('a').photoId, 'folder:Cherin Atira.jpg')

  // Cornelis (exact) mengunci "Cornelis.jpg" lebih dulu, meski ia juga kandidat partial
  // untuk Cornelis Andreas. Cornelis Andreas lalu memakai foto lain yang cocok sebagian.
  assert.equal(result.get('c').status, 'exact')
  assert.equal(result.get('c').photoId, 'folder:Cornelis.jpg')
  assert.equal(result.get('b').status, 'review')
  assert.equal(result.get('b').method, 'partial')
  assert.equal(result.get('b').photoId, 'folder:Cornelis Andreas Prasetyo.jpg')

  const counts = countStatuses([...result.values()])
  assert.deepEqual(
    { exact: counts.exact, review: counts.review, missing: counts.missing, manual: counts.manual },
    { exact: 2, review: 1, missing: 0, manual: 0 },
  )
})

test('autoMatchStudents: fuzzy typo menghasilkan review dengan skor', () => {
  const students = [student('a', 'Kevin Saputra'), student('b', 'Nova Riyanti Septina')]
  const photos = [photo('Kelvin Saputra.jpg'), photo('Nova Riyanti Septina.jpg')]
  const result = autoMatchStudents(students, photos, {}, [])

  assert.equal(result.get('a').status, 'review')
  assert.equal(result.get('a').method, 'fuzzy')
  assert.ok(result.get('a').score >= 0.75)
  assert.equal(result.get('b').status, 'exact')
})

test('autoMatchStudents: nama kembar → yang kedua ditandai duplikat (review)', () => {
  const students = [student('a', 'Nova Riyanti'), student('b', 'Nova Riyanti')]
  const photos = [photo('Nova Riyanti.jpg')]
  const result = autoMatchStudents(students, photos, {}, [])

  assert.equal(result.get('a').status, 'exact')
  assert.equal(result.get('b').status, 'review')
  assert.equal(result.get('b').duplicate, true)
  assert.match(result.get('b').note, /duplikat/i)
})

test('autoMatchStudents: dua file dengan nama sama → review', () => {
  const students = [student('a', 'Nova Riyanti')]
  const photos = [
    { ...photo('Nova Riyanti.jpg'), id: 'folder:Nova Riyanti.jpg' },
    { ...photo('Nova Riyanti.jpeg'), id: 'folder:Nova Riyanti.jpeg' },
  ]
  const result = autoMatchStudents(students, photos, {}, [])
  assert.equal(result.get('a').status, 'review')
  assert.equal(result.get('a').method, 'exact')
  assert.match(result.get('a').note, /2 file/i)
})

test('autoMatchStudents: kandidat fuzzy yang sudah dipakai exact → missing dengan catatan', () => {
  const students = [student('a', 'Kevin Saputra'), student('b', 'Kelvin Saputra')]
  const photos = [photo('Kelvin Saputra.jpg')]
  const result = autoMatchStudents(students, photos, {}, [])

  // Kelvin mendapat exact lebih dulu (tahap exact), sehingga Kevin tidak boleh meminjam fotonya
  assert.equal(result.get('b').status, 'exact')
  assert.equal(result.get('a').status, 'missing')
  assert.equal(result.get('a').photoId, null)
  assert.match(result.get('a').note, /sudah dipakai/i)
})

test('autoMatchStudents: assignment manual selalu menang & bisa dikembalikan ke otomatis', () => {
  const students = [student('a', 'Cherin Atira'), student('b', 'Tanpa Foto')]
  const photos = [photo('Cherin Atira.jpg'), photo('Foto Lain.jpg')]
  const manualPhoto = { ...photo('Upload Baru.jpg'), id: 'manual:1', source: 'manual' }

  const manual = autoMatchStudents(students, photos, { b: manualPhoto.id }, [manualPhoto])
  assert.equal(manual.get('b').status, 'manual')
  assert.equal(manual.get('b').photoId, 'manual:1')
  assert.equal(manual.get('a').status, 'exact')

  // Mengambil foto yang sama dengan exact milik 'a' membuat 'a' ditandai duplikat (review)
  const conflict = autoMatchStudents(students, photos, { b: 'folder:Cherin Atira.jpg' }, [])
  assert.equal(conflict.get('b').status, 'manual')
  assert.equal(conflict.get('a').status, 'review')
  assert.equal(conflict.get('a').duplicate, true)
  assert.match(conflict.get('a').note, /duplikat/i)

  // Tanpa assignment → kembali otomatis
  const reset = autoMatchStudents(students, photos, {}, [])
  assert.equal(reset.get('b').status, 'missing')
})

test('autoMatchStudents: foto bernama satu kata yang unik → otomatis cocok', () => {
  const students = [student('a', 'Agnes Sira'), student('b', 'Budi Santoso')]
  const photos = [photo('Agnes.jpg')]
  const result = autoMatchStudents(students, photos, {}, [])

  assert.equal(result.get('a').status, 'exact')
  assert.equal(result.get('a').photoId, 'folder:Agnes.jpg')
  assert.equal(result.get('a').method, 'partial')
  assert.equal(result.get('b').status, 'missing')
})

test('autoMatchStudents: foto satu kata yang dipakai beberapa mahasiswa → review, bukan tebak sembarang', () => {
  const students = [student('m1', 'Maria Satu'), student('m2', 'Maria Dua')]
  const photos = [photo('Maria.jpg')]
  const result = autoMatchStudents(students, photos, {}, [])

  assert.equal(result.get('m1').status, 'review')
  assert.match(result.get('m1').note, /beberapa mahasiswa/i)
  assert.equal(result.get('m2').status, 'missing')
  assert.match(result.get('m2').note, /sudah dipakai/i)
})

test('autoMatchStudents: nama mahasiswa satu kata & file foto lebih panjang (unik) → otomatis cocok', () => {
  const students = [student('a', 'Cornelis')]
  const photos = [photo('Cornelis Andreas.jpg')]
  const result = autoMatchStudents(students, photos, {}, [])

  assert.equal(result.get('a').status, 'exact')
  assert.equal(result.get('a').photoId, 'folder:Cornelis Andreas.jpg')
})

test('autoMatchStudents: data kosong / nama kosong aman', () => {
  const result = autoMatchStudents([{ id: 'x', nama: '' }], [], {}, [])
  assert.equal(result.get('x').status, 'missing')
  assert.match(result.get('x').note, /kosong/i)
  assert.equal(autoMatchStudents([], [], {}, []).size, 0)
})

test('autoMatchStudents: NIM di nama file mencocokkan walau nama berbeda', () => {
  const students = [
    { ...student('a', 'Agnes Sira'), nim: '2600111001' },
    { ...student('b', 'Budi Santoso'), nim: '2600111002' },
  ]
  const photos = [photo('2600111001_foto baru.jpg'), photo('Budi Santoso.jpg')]
  const result = autoMatchStudents(students, photos)
  assert.equal(result.get('a').status, 'exact')
  assert.equal(result.get('a').method, 'nim')
  assert.equal(result.get('a').photoName, '2600111001_foto baru.jpg')
  assert.equal(result.get('b').method, 'exact')
})

test('autoMatchStudents: NIM bertitik/strip tetap dikenali', () => {
  const students = [{ ...student('a', 'Agnes'), nim: '2.600.111.001' }]
  const photos = [photo('2600111001_Agnes.jpg')]
  const result = autoMatchStudents(students, photos)
  assert.equal(result.get('a').method, 'nim')
  assert.equal(result.get('a').status, 'exact')
})

test('autoMatchStudents: NIM ganda di beberapa file menjadi review', () => {
  const students = [{ ...student('a', 'Agnes'), nim: '2600111001' }]
  const photos = [photo('2600111001_a.jpg'), photo('2600111001_b.jpg')]
  const result = autoMatchStudents(students, photos)
  assert.equal(result.get('a').status, 'review')
  assert.match(result.get('a').note, /NIM yang sama/)
})

test('autoMatchStudents: NIM menang atas kandidat fuzzy nama', () => {
  const students = [{ ...student('a', 'Agnes Sira'), nim: '2600111001' }]
  const photos = [photo('Agned Sire.jpg'), photo('2600111001_kartu.jpg')]
  const result = autoMatchStudents(students, photos)
  assert.equal(result.get('a').method, 'nim')
  assert.equal(result.get('a').photoName, '2600111001_kartu.jpg')
})
