/**
 * Preflight: pemeriksaan data sebelum kartu dicetak.
 * Semua pemeriksaan murni dari data mahasiswa (tanpa decode gambar).
 */
export function analyzePreflight(students = []) {
  const list = Array.isArray(students) ? students : []
  const photoGroups = new Map()
  const nimGroups = new Map()
  const nameGroups = new Map()

  for (const student of list) {
    if (student.photo?.id) {
      const rows = photoGroups.get(student.photo.id) || []
      rows.push(student.nama || student.nim || '?')
      photoGroups.set(student.photo.id, rows)
    }
    const nim = String(student.nim || '').trim()
    if (nim) nimGroups.set(nim, [...(nimGroups.get(nim) || []), student])
    const nama = String(student.nama || '').trim().toLowerCase()
    if (nama) nameGroups.set(nama, (nameGroups.get(nama) || 0) + 1)
  }

  const sharedPhotos = [...photoGroups.values()].filter((rows) => rows.length > 1)
  // NIM ganda wajar untuk baris "CETAK ULANG" - jangan ditandai.
  const duplicateNims = [...nimGroups.entries()].filter(
    ([, rows]) => rows.length > 1 && !rows.some((row) => /cetak ulang/i.test(row.group || '')),
  )
  const duplicateNames = [...nameGroups.entries()].filter(([, count]) => count > 1)

  const result = {
    sharedPhotoCards: sharedPhotos.reduce((acc, rows) => acc + rows.length, 0),
    sharedPhotoExample: sharedPhotos[0]?.slice(0, 2).join(' & ') || '',
    duplicateNims,
    duplicateNames,
    withoutPhoto: list.filter((student) => !student.photo).length,
    review: list.filter((student) => student.status === 'review').length,
  }
  result.issueCount =
    result.sharedPhotoCards +
    result.duplicateNims.length +
    result.duplicateNames.length +
    result.withoutPhoto +
    result.review
  return result
}
