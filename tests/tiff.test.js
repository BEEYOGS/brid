import test from 'node:test'
import assert from 'node:assert/strict'
import { blobIsTiff, isTiffFileName } from '../src/lib/tiff.js'

const tiffHeader = (le = true) =>
  le ? new Uint8Array([0x49, 0x49, 0x2a, 0x00, 0, 0, 0, 0]) : new Uint8Array([0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 0])

test('isTiffFileName: .tif/.tiff (case-insensitive), bukan format lain', () => {
  assert.equal(isTiffFileName('foto.tif'), true)
  assert.equal(isTiffFileName('FOTO.TIFF'), true)
  assert.equal(isTiffFileName('foto.jpg'), false)
  assert.equal(isTiffFileName(''), false)
  assert.equal(isTiffFileName(null), false)
})

test('blobIsTiff: mendeteksi magic bytes TIFF little & big endian', async () => {
  assert.equal(await blobIsTiff(new Blob([tiffHeader(true)])), true)
  assert.equal(await blobIsTiff(new Blob([tiffHeader(false)])), true)
})

test('blobIsTiff: JPEG/PNG bukan TIFF', async () => {
  assert.equal(await blobIsTiff(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])])), false)
  assert.equal(await blobIsTiff(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])])), false)
})
