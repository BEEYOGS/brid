import test from 'node:test'
import assert from 'node:assert/strict'
import { photosFromFiles, photosFromFileList } from '../src/lib/folder.js'

// URL.createObjectURL hanya ada di browser; cukup stub untuk unit test.
const originalCreate = URL.createObjectURL
URL.createObjectURL = () => 'blob:stub'

const fakeFile = (name, relativePath = '') => ({ name, webkitRelativePath: relativePath, size: 10, lastModified: 1 })

test('photosFromFiles: ID unik walau nama file sama di subfolder berbeda', () => {
  const photos = photosFromFiles([fakeFile('Agnes.jpg', 'data foto/Agnes.jpg'), fakeFile('Agnes.jpg', 'data foto/lama/Agnes.jpg'), fakeFile('Budi.jpg', 'data foto/Budi.jpg')])
  assert.equal(photos.length, 3)
  assert.equal(new Set(photos.map((p) => p.id)).size, 3)
  assert.ok(photos.every((p) => p.id.startsWith('folder:')))
})

test('photosFromFiles: hanya format yang bisa didekode browser (HEIC dilewati, TIFF diterima)', () => {
  const photos = photosFromFiles([fakeFile('A.jpg'), fakeFile('B.heic'), fakeFile('C.txt'), fakeFile('D.png'), fakeFile('E.HEIF'), fakeFile('F.tif')])
  assert.deepEqual(photos.map((p) => p.name), ['A.jpg', 'D.png', 'F.tif'])
})

test('photosFromFileList: nama folder diambil dari webkitRelativePath', () => {
  const { folderName, photos } = photosFromFileList([fakeFile('Agnes.jpg', 'data foto/Agnes.jpg'), fakeFile('Budi.jpg', 'data foto/Budi.jpg')])
  assert.equal(folderName, 'data foto')
  assert.equal(photos.length, 2)
  assert.equal(photosFromFileList([]).folderName, '')
})

test('photosFromFiles: mengembalikan array kosong untuk input kosong', () => {
  assert.deepEqual(photosFromFiles([]), [])
  assert.deepEqual(photosFromFiles(null), [])
})

test.after(() => {
  URL.createObjectURL = originalCreate
})
