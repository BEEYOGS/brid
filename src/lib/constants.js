export const CARD = {
  width: 1028,
  height: 650,
  mmWidth: 87,
  mmHeight: 55,
  dpi: 300,
}

/** 1 pt = 1/72 inch → pada 300 PPI = 300 / 72 px */
export const PX_PER_PT = CARD.dpi / 72

export const FONT_FAMILY = 'Arial, "Helvetica Neue", Helvetica, sans-serif'

export const DEFAULT_LAYOUT = {
  photo: {
    x: 5.7,
    y: 38.2,
    w: 18.0,
    h: 35.8,
    radius: 12,
    borderWidth: 4,
    borderColor: '#2B2B2B',
  },
  text: {
    sizePt: 7,
    color: '#333333',
    maxWidth: 42,
    autoShrink: true,
    uppercase: true,
  },
  fields: {
    nama: { x: 41.2, y: 43.2 },
    prodi: { x: 41.2, y: 49.0 },
    nim: { x: 41.2, y: 54.8 },
  },
}

export const DEFAULT_PHOTO_CFG = {
  enableBgRemoval: false,
  autoTrim: true,
  mode: 'fast',
  tolerance: 40,
  bgColor: '#9E2226',
  cropY: 0.12,
  zoom: 1.0,
  offsetX: 0,
  offsetY: 0,
  alignY: 0.12,
}

export const DEFAULT_EXPORT_CFG = {
  batchName: 'KTM_ANGKATAN_2026',
  includeBack: false,
  skipMissing: false,
  paper: 'A4',
}

export const PHOTO_COLOR_PRESETS = [
  { name: 'Maroon', value: '#9E2226' },
  { name: 'Merah', value: '#DB1514' },
  { name: 'Merah Tua', value: '#A31C24' },
  { name: 'Merah Cerah', value: '#D32F2F' },
  { name: 'Biru', value: '#1D4ED8' },
  { name: 'Putih', value: '#FFFFFF' },
]

export const SAMPLE_STUDENT = {
  id: 'sample',
  nama: 'Cherin Atira',
  nim: '2600206001',
  prodi: 'Sistem Informasi',
  jk: 'P',
  group: '',
  isSample: true,
  status: 'sample',
  photo: null,
}

export const STEPS = [
  {
    id: 1,
    key: 'template',
    title: 'Template & Tata Letak',
    short: 'Template',
    description: 'Atur posisi foto & teks',
  },
  {
    id: 2,
    key: 'data',
    title: 'Data & Folder Foto',
    short: 'Data & Foto',
    description: 'Excel + folder foto mahasiswa',
  },
  {
    id: 3,
    key: 'verify',
    title: 'Verifikasi & Latar Foto',
    short: 'Verifikasi',
    description: 'Cek hasil potongan & warna',
  },
  {
    id: 4,
    key: 'export',
    title: 'Generate & Download',
    short: 'Ekspor',
    description: 'PDF 300 PPI siap cetak',
  },
]

export const STATUS_META = {
  exact: {
    label: 'Cocok Otomatis',
    short: 'Cocok',
    color: 'emerald',
  },
  manual: {
    label: 'Dipilih Manual',
    short: 'Manual',
    color: 'sky',
  },
  review: {
    label: 'Perlu Cek',
    short: 'Perlu Cek',
    color: 'amber',
  },
  missing: {
    label: 'Tidak Ditemukan',
    short: 'Tidak Ada',
    color: 'rose',
  },
}
