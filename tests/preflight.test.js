import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzePreflight } from '../src/lib/preflight.js'

const student = (overrides = {}) => ({
  id: overrides.id || 'row-1',
  nama: 'Agnes Sira',
  nim: '2600111001',
  group: '',
  status: 'exact',
  photo: { id: 'photo-1' },
  ...overrides,
})

test('preflight: data bersih tidak menghasilkan masalah', () => {
  const result = analyzePreflight([
    student({ id: 'a', nama: 'Agnes Sira', nim: '1', photo: { id: 'p1' } }),
    student({ id: 'b', nama: 'Budi', nim: '2', photo: { id: 'p2' } }),
  ])
  assert.equal(result.issueCount, 0)
  assert.equal(result.sharedPhotoCards, 0)
  assert.deepEqual(result.duplicateNims, [])
})

test('preflight: foto yang sama dipakai lebih dari satu mahasiswa terdeteksi', () => {
  const result = analyzePreflight([
    student({ id: 'a', nama: 'Agnes Sira', nim: '1', photo: { id: 'sama' } }),
    student({ id: 'b', nama: 'Budi', nim: '2', photo: { id: 'sama' } }),
    student({ id: 'c', nama: 'Cinta', nim: '3', photo: { id: 'lain' } }),
  ])
  assert.equal(result.sharedPhotoCards, 2)
  assert.match(result.sharedPhotoExample, /Agnes Sira & Budi/)
  assert.equal(result.issueCount, 2)
})

test('preflight: NIM ganda ditandai, kecuali baris CETAK ULANG', () => {
  const normal = analyzePreflight([
    student({ id: 'a', nim: '123', photo: { id: 'p1' } }),
    student({ id: 'b', nim: '123', photo: { id: 'p2' } }),
  ])
  assert.equal(normal.duplicateNims.length, 1)
  assert.equal(normal.duplicateNims[0][0], '123')

  const reprint = analyzePreflight([
    student({ id: 'a', nim: '123', photo: { id: 'p1' } }),
    student({ id: 'b', nim: '123', group: 'CETAK ULANG KTM (KARNA HILANG)', photo: { id: 'p2' } }),
  ])
  assert.deepEqual(reprint.duplicateNims, [])
})

test('preflight: tanpa foto dan status perlu cek dihitung', () => {
  const result = analyzePreflight([
    student({ id: 'a', nama: 'A', nim: '1', photo: null }),
    student({ id: 'b', nama: 'B', nim: '2', status: 'review', photo: { id: 'p2' } }),
    student({ id: 'c', nama: 'C', nim: '3', photo: { id: 'p3' } }),
  ])
  assert.equal(result.withoutPhoto, 1)
  assert.equal(result.review, 1)
  assert.equal(result.issueCount, 2)
})

test('preflight: nama kembar dihitung sebagai info', () => {
  const result = analyzePreflight([
    student({ id: 'a', nama: 'Sama Nama', nim: '1', photo: { id: 'p1' } }),
    student({ id: 'b', nama: 'sama nama', nim: '2', photo: { id: 'p2' } }),
  ])
  assert.equal(result.duplicateNames.length, 1)
  assert.equal(result.duplicateNames[0][1], 2)
})

test('preflight: input kosong/null aman', () => {
  assert.equal(analyzePreflight([]).issueCount, 0)
  assert.equal(analyzePreflight(null).issueCount, 0)
})
