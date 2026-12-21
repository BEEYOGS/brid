import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Database,
  Download,
  HelpCircle,
  Info,
  LayoutTemplate,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import TopBar from './components/TopBar'
import ActionDock from './components/ActionDock'
import CommandPalette from './components/CommandPalette'
import { GrainyBackground } from './components/nyx/GrainyBackground'
import { BlurFade } from './components/magic/BlurFade'
import PreviewPanel from './components/PreviewPanel'
import HelpModal from './components/HelpModal'
import TemplateStep from './components/steps/TemplateStep'
import DataStep from './components/steps/DataStep'
import VerifyStep from './components/steps/VerifyStep'
import ExportStep from './components/steps/ExportStep'
import { useImageElement } from './hooks/useImageElement'
import { useCutout } from './hooks/useCutout'
import {
  DEFAULT_EXPORT_CFG,
  DEFAULT_LAYOUT,
  DEFAULT_PHOTO_CFG,
  SAMPLE_STUDENT,
  STEPS,
} from './lib/constants'
import { buildStudents, detectMapping, parseWorkbook } from './lib/excel'
import { autoMatchStudents, countStatuses } from './lib/matching'
import {
  photoFromFile,
  photosFromDirectoryHandle,
  photosFromLocalManifest,
  pickDirectoryHandle,
} from './lib/folder'
import {
  buildPresetPayload,
  loadSavedPreset,
  normalizePhotoCfg,
  parsePresetPayload,
  savePresetToStorage,
} from './lib/preset'
import {
  cn,
  deepClone,
  downloadBlob,
  formatNumber,
  isImageFileName,
  isSpreadsheetFileName,
  readFileAsDataURL,
} from './lib/utils'

const BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
const assetUrl = (path) => `${BASE}${String(path).replace(/^\//, '')}`

const makeDefaultTemplates = () => ({
  front: { src: assetUrl('templates/dpn.jpg'), name: 'dpn.jpg', isDefault: true },
  back: { src: assetUrl('templates/blkng.jpg'), name: 'blkng.jpg', isDefault: true },
})

const SAMPLE_PHOTO = {
  id: 'sample:contoh',
  name: 'Cherin Atira.jpg',
  base: 'Cherin Atira',
  norm: 'cherin atira',
  url: assetUrl('sample/contoh.jpg'),
  source: 'sample',
  lastModified: 0,
}

const SAMPLE_PREVIEW_STUDENT = {
  ...SAMPLE_STUDENT,
  photo: SAMPLE_PHOTO,
  photoName: SAMPLE_PHOTO.name,
}

const EMPTY_MAPPING = { name: '', nim: '', prodi: '', jk: '' }
const isMappingComplete = (m) => Boolean(m?.name && m?.nim && m?.prodi)

function revokePhotos(photos) {
  for (const photo of photos || []) {
    if (photo?.url && String(photo.url).startsWith('blob:')) {
      try {
        URL.revokeObjectURL(photo.url)
      } catch {
        /* abaikan */
      }
    }
  }
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gambar tidak dapat dibaca'))
    img.src = src
  })
}

const TOAST_STYLES = {
  success: { box: 'border-emerald-200', icon: 'text-emerald-600', Icon: CheckCircle2 },
  error: { box: 'border-rose-200', icon: 'text-rose-600', Icon: AlertCircle },
  warning: { box: 'border-amber-200', icon: 'text-amber-600', Icon: AlertTriangle },
  info: { box: 'border-slate-200', icon: 'text-sky-600', Icon: Info },
}

const STEP_NEXT_LABEL = {
  1: 'Lanjut ke Data & Foto',
  2: 'Lanjut ke Verifikasi',
  3: 'Lanjut ke Ekspor',
}

export default function App() {
  const [initialPreset] = useState(() => loadSavedPreset())

  const [step, setStep] = useState(1)
  const [templates, setTemplates] = useState(makeDefaultTemplates)
  const [layout, setLayout] = useState(() => initialPreset?.layout || deepClone(DEFAULT_LAYOUT))
  const [photoCfg, setPhotoCfg] = useState(() => initialPreset?.photoCfg || { ...DEFAULT_PHOTO_CFG })
  const [exportCfg, setExportCfg] = useState({ ...DEFAULT_EXPORT_CFG })

  const [excel, setExcel] = useState(null)
  const [sheetIndex, setSheetIndex] = useState(0)
  const [mapping, setMapping] = useState(EMPTY_MAPPING)
  const [folder, setFolder] = useState({ name: '', photos: [] })
  const [manualPhotos, setManualPhotos] = useState([])
  const [manualAssignments, setManualAssignments] = useState({})

  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [previewId, setPreviewId] = useState(null)
  const [previewSide, setPreviewSide] = useState('front')

  const [helpOpen, setHelpOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)
  const [toasts, setToasts] = useState([])

  const folderRef = useRef(folder)
  const manualPhotosRef = useRef(manualPhotos)
  const toastIdRef = useRef(0)

  useEffect(() => {
    folderRef.current = folder
  }, [folder])

  useEffect(() => {
    manualPhotosRef.current = manualPhotos
  }, [manualPhotos])

  // Bersihkan object URL foto saat aplikasi ditutup
  useEffect(
    () => () => {
      revokePhotos(folderRef.current.photos)
      revokePhotos(manualPhotosRef.current)
    },
    [],
  )

  // Font siap → render ulang kanvas
  useEffect(() => {
    let active = true
    const ready = () => {
      if (active) setFontsReady(true)
    }
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(ready).catch(ready)
    } else {
      ready()
    }
    return () => {
      active = false
    }
  }, [])

  // Tema terang/gelap (kelas `dark` di <html>, disimpan di localStorage)
  const [theme, setTheme] = useState(() => {
    if (typeof document === 'undefined') return 'dark'
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  })
  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#08080a' : '#f7f6f3')
    try {
      localStorage.setItem('ktm-theme', theme)
    } catch {
      /* abaikan */
    }
  }, [theme])

  // Command palette: Ctrl/⌘ K
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Toast
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback((message, type = 'info', action = null) => {
    if (!message) return
    toastIdRef.current += 1
    const id = toastIdRef.current
    setToasts((prev) => [...prev.slice(-3), { id, type, message, action }])
    window.setTimeout(
      () => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      },
      action ? 7000 : 4800,
    )
  }, [])

  // Gambar template (default atau unggahan)
  const front = useImageElement(templates.front?.src || null)
  const back = useImageElement(templates.back?.src || null)
  const frontImg = front.img
  const backImg = back.img

  // ============ Data turunan ============
  const sheet = excel?.sheets?.[sheetIndex] || null
  const mappingComplete = isMappingComplete(mapping)

  const parsedStudents = useMemo(() => {
    if (!sheet || !mappingComplete) return []
    return buildStudents(sheet, mapping)
  }, [sheet, mapping, mappingComplete])

  const allPhotos = useMemo(() => [...folder.photos, ...manualPhotos], [folder.photos, manualPhotos])

  const matchMap = useMemo(
    () => autoMatchStudents(parsedStudents, folder.photos, manualAssignments, manualPhotos),
    [parsedStudents, folder.photos, manualAssignments, manualPhotos],
  )

  const photoById = useMemo(() => new Map(allPhotos.map((p) => [p.id, p])), [allPhotos])

  const students = useMemo(
    () =>
      parsedStudents.map((student) => {
        const match = matchMap.get(student.id)
        const photo = match?.photoId ? photoById.get(match.photoId) || null : null
        return {
          ...student,
          photo,
          photoId: photo?.id || match?.photoId || null,
          photoName: photo?.name || match?.photoName || null,
          status: match?.status || 'missing',
          method: match?.method || 'none',
          score: match?.score ?? 0,
          note: match?.note || '',
          duplicate: Boolean(match?.duplicate),
        }
      }),
    [parsedStudents, matchMap, photoById],
  )

  const matchStats = useMemo(() => countStatuses(students), [students])
  const hasStudents = students.length > 0

  const previewStudent = useMemo(() => {
    if (students.length) return students.find((s) => s.id === previewId) || students[0]
    return SAMPLE_PREVIEW_STUDENT
  }, [students, previewId])

  const previewStudentId = students.length ? previewStudent.id : null
  const cutoutState = useCutout(photoCfg?.enableBgRemoval ? (previewStudent?.photo || null) : null, photoCfg)
  const previewPhotoImg = useImageElement(previewStudent?.photo?.url || null).img

  // ============ Efek samping ============
  // Simpan preset otomatis (debounce)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      savePresetToStorage(layout, photoCfg)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [layout, photoCfg])

  // Lindungi langkah 3 & 4 bila data belum/tidak lagi tersedia
  useEffect(() => {
    if (step >= 3 && !hasStudents) setStep(2)
  }, [step, hasStudents])

  // Kembali ke depan bila sisi belakang dihapus
  useEffect(() => {
    if (previewSide === 'back' && !backImg) setPreviewSide('front')
  }, [previewSide, backImg])

  // Gulir ke atas saat pindah langkah
  const firstStepRender = useRef(true)
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false
      return
    }
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    } catch {
      window.scrollTo(0, 0)
    }
  }, [step])

  // ============ Navigasi ============
  const goToStep = useCallback(
    (target) => {
      const next = Math.min(4, Math.max(1, Number(target) || 1))
      if (next >= 3 && !hasStudents) {
        notify('Muat data Excel terlebih dahulu di Langkah 2.', 'warning')
        return
      }
      setStep(next)
      if (typeof window !== 'undefined') {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
      }
    },
    [hasStudents, notify],
  )

  // Pintasan lain: ? panduan, Alt ←/→ pindah langkah
  useEffect(() => {
    const onKeyDown = (event) => {
      const el = event.target
      const typing =
        el instanceof HTMLElement && Boolean(el.closest('input, textarea, select, [contenteditable="true"]'))
      if (typing) return
      if (event.key === '?') {
        event.preventDefault()
        setHelpOpen((open) => !open)
      } else if (event.altKey && event.key === 'ArrowRight') {
        event.preventDefault()
        goToStep(step + 1)
      } else if (event.altKey && event.key === 'ArrowLeft') {
        event.preventDefault()
        goToStep(step - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goToStep, step])

  // ============ Handler tata letak & preset ============
  const handleLayoutChange = useCallback((next) => {
    setLayout((prev) => (typeof next === 'function' ? next(prev) : next))
  }, [])

  const handlePhotoCfgChange = useCallback((next) => {
    setPhotoCfg((prev) => normalizePhotoCfg(typeof next === 'function' ? next(prev) : next || prev))
  }, [])

  const handleResetLayout = useCallback(() => {
    setLayout(deepClone(DEFAULT_LAYOUT))
    notify('Tata letak dikembalikan ke nilai default (posisi & tipografi).', 'info')
  }, [notify])

  const handleSavePreset = useCallback(() => {
    const ok = savePresetToStorage(layout, photoCfg)
    if (ok) notify('Preset tata letak & latar foto tersimpan di browser ini.', 'success')
    else notify('Gagal menyimpan preset: penyimpanan browser tidak tersedia.', 'error')
  }, [layout, photoCfg, notify])

  const handleExportPreset = useCallback(() => {
    const payload = buildPresetPayload(layout, photoCfg)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const stamp = new Date().toISOString().slice(0, 10)
    downloadBlob(blob, `preset-ktm-${stamp}.json`)
    notify('File preset JSON berhasil diunduh.', 'success')
  }, [layout, photoCfg, notify])

  const handleImportPreset = useCallback(
    (payload) => {
      try {
        const parsed = parsePresetPayload(payload)
        setLayout(parsed.layout)
        if (parsed.photoCfg) setPhotoCfg(parsed.photoCfg)
        savePresetToStorage(parsed.layout, parsed.photoCfg || photoCfg)
        notify('Preset berhasil diimpor dan diterapkan.', 'success')
      } catch (error) {
        notify(`File preset tidak valid: ${error?.message || 'format tidak dikenali'}`, 'error')
      }
    },
    [notify, photoCfg],
  )

  // ============ Handler template ============
  const handleTemplateFile = useCallback(
    async (side, file) => {
      if (!file) return
      if (!/^image\//.test(file.type || '') && !isImageFileName(file.name)) {
        notify('File template harus berupa gambar JPG, PNG, atau WEBP.', 'warning')
        return
      }
      try {
        const src = await readFileAsDataURL(file)
        await loadImageElement(src)
        setTemplates((prev) => ({ ...prev, [side]: { src, name: file.name, isDefault: false } }))
        notify(`Template ${side === 'front' ? 'depan' : 'belakang'} diperbarui: ${file.name}`, 'success')
      } catch (error) {
        notify(`Gagal memuat template: ${error?.message || error}`, 'error')
      }
    },
    [notify],
  )

  const handleResetTemplate = useCallback(
    (side) => {
      const defaults = makeDefaultTemplates()
      const asset = defaults[side]
      if (!asset) return
      setTemplates((prev) => ({ ...prev, [side]: asset }))
      if (side === 'back') setPreviewSide('front')
      notify(`Template ${side === 'front' ? 'depan' : 'belakang'} memakai gambar default (${asset.name}).`, 'info')
    },
    [notify],
  )

  const handleRemoveTemplate = useCallback(
    (side) => {
      if (side !== 'back') return
      const removed = templates.back
      setTemplates((prev) => ({ ...prev, back: null }))
      setExportCfg((prev) => ({ ...prev, includeBack: false }))
      setPreviewSide('front')
      notify('Template sisi belakang dihapus. Cetak bolak-balik dinonaktifkan.', 'info', {
        label: 'Urungkan',
        onClick: () => setTemplates((prev) => (prev.back ? prev : { ...prev, back: removed })),
      })
    },
    [templates.back, notify],
  )

  // ============ Handler Excel ============
  const applyWorkbook = useCallback((parsed, preferredIndex = null) => {
    let index = preferredIndex
    if (index == null || !parsed.sheets?.[index]) {
      const found = parsed.sheets.findIndex((s) => s.rows?.length > 0)
      index = found >= 0 ? found : 0
    }
    const targetSheet = parsed.sheets?.[index] || null
    const nextMapping = detectMapping(targetSheet?.headers || [])
    const nextStudents =
      targetSheet && isMappingComplete(nextMapping) ? buildStudents(targetSheet, nextMapping) : []

    // Bersihkan foto manual dari workbook sebelumnya
    revokePhotos(manualPhotosRef.current)
    manualPhotosRef.current = []
    setManualPhotos([])
    setManualAssignments({})

    setExcel(parsed)
    setSheetIndex(index)
    setMapping(nextMapping)
    setSelectedIds(new Set(nextStudents.map((s) => s.id)))
    setPreviewId(nextStudents[0]?.id || null)

    return { count: nextStudents.length, mapping: nextMapping, sheet: targetSheet, index }
  }, [])

  const handleExcelFile = useCallback(
    async (file) => {
      if (!file) return
      if (!isSpreadsheetFileName(file.name) && file.type !== 'text/csv') {
        notify('File harus berformat Excel (.xlsx/.xls) atau CSV.', 'warning')
        return
      }
      try {
        const buffer = await file.arrayBuffer()
        const parsed = await parseWorkbook(buffer, file.name)
        const result = applyWorkbook(parsed)
        if (!isMappingComplete(result.mapping)) {
          notify(
            `File "${file.name}" terbaca, tetapi kolom NAMA/NIM/PRODI belum terdeteksi lengkap. Atur pemetaan kolom secara manual.`,
            'warning',
          )
        } else if (!result.count) {
          notify(`File "${file.name}" terbaca, tetapi tidak ada baris data mahasiswa di dalamnya.`, 'warning')
        } else {
          notify(`${formatNumber(result.count)} mahasiswa dimuat dari ${file.name}.`, 'success')
        }
      } catch (error) {
        notify(`Gagal membaca file Excel: ${error?.message || error}`, 'error')
      }
    },
    [applyWorkbook, notify],
  )

  const handleLoadSampleExcel = useCallback(async () => {
    try {
      const response = await fetch(assetUrl('sample/data-mahasiswa.xlsx'))
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const buffer = await response.arrayBuffer()
      const parsed = await parseWorkbook(buffer, 'data-mahasiswa.xlsx (contoh)')
      const result = applyWorkbook(parsed)
      notify(`${formatNumber(result.count)} mahasiswa dimuat dari data contoh.`, 'success')
    } catch (error) {
      notify(`Gagal memuat data contoh: ${error?.message || error}`, 'error')
    }
  }, [applyWorkbook, notify])

  const handleSheetChange = useCallback(
    (index) => {
      if (!excel || !excel.sheets?.[index]) return
      const result = applyWorkbook(excel, index)
      notify(
        `Sheet "${excel.sheets[index].name}" dimuat: ${formatNumber(result.count)} mahasiswa.`,
        'info',
      )
    },
    [excel, applyWorkbook, notify],
  )

  const handleMappingChange = useCallback((next) => {
    const safe = { name: '', nim: '', prodi: '', jk: '', ...(next || {}) }
    setMapping(safe)
  }, [])

  // ============ Handler folder foto ============
  const handleFolderPhotosReady = useCallback(
    (folderName, photos) => {
      const list = photos || []
      if (!list.length) {
        revokePhotos(list)
        notify('Tidak ada file gambar (.jpg/.jpeg/.png/.webp/.tif/.tiff) di folder tersebut.', 'warning')
        return
      }
      revokePhotos(folderRef.current.photos)
      const nextFolder = { name: folderName || 'data foto', photos: list }
      folderRef.current = nextFolder
      setFolder(nextFolder)
      setManualAssignments({})
      notify(
        `${formatNumber(list.length)} foto dimuat dari "${nextFolder.name}". Pencocokan otomatis diperbarui.`,
        'success',
      )
    },
    [notify],
  )

  const supportsFs = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'

  const handlePickFolder = useCallback(async () => {
    try {
      const handle = await pickDirectoryHandle()
      const { folderName, photos } = await photosFromDirectoryHandle(handle)
      if (!photos.length) {
        notify('Folder tersebut tidak berisi foto (.jpg/.jpeg/.png/.webp).', 'warning')
        return
      }
      handleFolderPhotosReady(folderName, photos)
    } catch (error) {
      if (error?.name === 'AbortError') return
      if (error?.code === 'UNSUPPORTED') {
        notify('Browser ini belum mendukung pemilihan folder langsung. Gunakan tombol "Input folder (fallback)".', 'warning')
        return
      }
      notify(`Gagal membaca folder: ${error?.message || error}`, 'error')
    }
  }, [handleFolderPhotosReady, notify])

  // Dev lokal: folder foto yang sudah ada di proyek (mis. "data foto") dimuat otomatis.
  // Di build produksi tidak ada manifest, jadi pengguna tetap memilih folder sendiri.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    let cancelled = false
    fetch('/__local-photos.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((manifest) => {
        if (cancelled || !manifest || folderRef.current.photos.length) return
        const { folderName, photos } = photosFromLocalManifest(manifest)
        if (photos.length) handleFolderPhotosReady(folderName, photos)
      })
      .catch(() => {
        /* tidak ada folder lokal → abaikan */
      })
    return () => {
      cancelled = true
    }
  }, [handleFolderPhotosReady])

  const handleAssignPhoto = useCallback(
    (studentId, photoId) => {
      if (!studentId) return
      setManualAssignments((prev) => {
        const next = { ...prev }
        if (photoId) next[studentId] = photoId
        else delete next[studentId]
        return next
      })
      if (photoId) {
        const photo = [...folderRef.current.photos, ...manualPhotosRef.current].find((p) => p.id === photoId)
        notify(photo ? `Foto "${photo.name}" dipilih manual.` : 'Foto dipilih manual.', 'success')
      } else {
        notify('Pilihan manual dihapus — kembali ke pencocokan otomatis.', 'info')
      }
    },
    [notify],
  )

  const handleClearManualAssignments = useCallback(() => {
    setManualAssignments((prev) => {
      if (!Object.keys(prev).length) {
        notify('Tidak ada penugasan manual untuk dihapus.', 'info')
        return prev
      }
      notify('Semua penugasan manual dihapus. Pencocokan otomatis dipakai kembali.', 'success')
      return {}
    })
  }, [notify])

  const handleUploadManualPhoto = useCallback(
    (studentId, file) => {
      if (!file || !studentId) return
      if (!/^image\//.test(file.type || '') && !isImageFileName(file.name)) {
        notify('File harus berupa gambar JPG, PNG, atau WEBP.', 'warning')
        return
      }
      try {
        const photo = photoFromFile(file, 'manual')
        const nextManual = [...manualPhotosRef.current, photo]
        manualPhotosRef.current = nextManual
        setManualPhotos(nextManual)
        setManualAssignments((prev) => ({ ...prev, [studentId]: photo.id }))
        notify(`Foto manual "${photo.name}" diunggah dan dipasang.`, 'success')
      } catch (error) {
        notify(`Gagal mengunggah foto: ${error?.message || error}`, 'error')
      }
    },
    [notify],
  )

  // ============ Handler lain ============
  const handleSelectedIdsChange = useCallback((nextOrUpdater) => {
    setSelectedIds((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater
      if (next instanceof Set) return next
      return new Set(next || [])
    })
  }, [])

  const handleExportCfgChange = useCallback((patch) => {
    if (!patch || typeof patch !== 'object') return
    setExportCfg((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleSelectPreview = useCallback((id) => setPreviewId(id), [])

  const handleDownloadPreview = useCallback(async (format = 'jpg') => {
    if (!previewStudent || previewStudent.isSample) {
      notify('Pilih mahasiswa dulu (bukan data contoh) untuk mengunduh kartu.', 'warning')
      return
    }
    if (!frontImg) {
      notify('Template depan belum siap.', 'warning')
      return
    }
    try {
      const { runSingleImage } = await import('./lib/exporters')
      await runSingleImage({ student: previewStudent, format, frontImg, layout, photoCfg })
      notify(`Kartu ${previewStudent.nama || 'mahasiswa'} diunduh (${format.toUpperCase()}).`, 'success')
    } catch (error) {
      notify(error?.message || 'Gagal mengunduh kartu.', 'error')
    }
  }, [previewStudent, frontImg, layout, photoCfg, notify])

  // ============ Command palette ============
  const commands = useMemo(
    () => [
      { id: 'step-1', label: 'Ke Langkah 1 · Template & Tata Letak', hint: '01', keywords: 'template layout tata letak', icon: LayoutTemplate, run: () => goToStep(1) },
      { id: 'step-2', label: 'Ke Langkah 2 · Data & Folder Foto', hint: '02', keywords: 'excel data foto folder', icon: Database, run: () => goToStep(2) },
      { id: 'step-3', label: 'Ke Langkah 3 · Verifikasi & Latar Foto', hint: '03', keywords: 'verifikasi latar background', icon: BadgeCheck, enabled: hasStudents, run: () => goToStep(3) },
      { id: 'step-4', label: 'Ke Langkah 4 · Generate & Download', hint: '04', keywords: 'ekspor export pdf png download', icon: Download, enabled: hasStudents, run: () => goToStep(4) },
      { id: 'download-preview', label: 'Unduh kartu pratinjau (JPG)', keywords: 'download unduh kartu preview jpg', icon: Download, enabled: hasStudents && Boolean(frontImg), run: () => handleDownloadPreview('jpg') },
      { id: 'sample', label: 'Muat data contoh (Excel)', keywords: 'contoh sample excel', icon: Sparkles, run: () => handleLoadSampleExcel() },
      { id: 'theme', label: theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap', hint: 'T', keywords: 'tema theme gelap terang dark light', icon: theme === 'dark' ? Sun : Moon, run: toggleTheme },
      { id: 'help', label: 'Buka panduan', hint: '?', keywords: 'help bantuan panduan', icon: HelpCircle, run: () => setHelpOpen(true) },
    ],
    [goToStep, handleLoadSampleExcel, handleDownloadPreview, hasStudents, frontImg, theme, toggleTheme],
  )

  // ============ Render ============
  const stepMeta = STEPS.find((s) => s.id === step) || STEPS[0]
  const backDisabled = step === 1
  const nextDisabled = step === 2 && !hasStudents
  const selectedCount = useMemo(() => {
    let n = 0
    for (const s of students) if (selectedIds.has(s.id)) n++
    return n
  }, [students, selectedIds])
  const readyCount = (matchStats?.auto || 0) + (matchStats?.manual || 0)
  const missingCount = matchStats?.missing || 0
  const completionPct = hasStudents ? Math.round((readyCount / students.length) * 100) : 0

  return (
    <div className="relative min-h-screen">
      <GrainyBackground className="fixed" opacity={0.08} />
      <div className="relative z-10">
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-900 focus:shadow-pop"
        >
          Lewati ke konten utama
        </a>
        <TopBar
          onOpenHelp={() => setHelpOpen(true)}
          onOpenCommands={() => setPaletteOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

      <main id="konten" className="shell scroll-mt-24 pb-32 pt-8 lg:pt-10">
        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className="min-w-0 space-y-6">
            <div className="pb-2">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="label-caps flex items-center gap-2">
                    <span className="h-1.5 w-1.5 bg-slate-900" aria-hidden="true" />
                    <span>
                      Langkah {stepMeta.id} / {STEPS.length}
                    </span>
                  </p>
                  <div className="mt-3">
                    <h2
                      key={stepMeta.id}
                      className="max-w-[14ch] text-[clamp(2rem,1.1rem+3.6vw,4.25rem)] font-semibold leading-[0.96] tracking-[-0.05em] text-slate-900"
                    >
                      {stepMeta.title}
                    </h2>
                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600">{stepMeta.description}</p>
                  </div>
                </div>
                {excel && (
                  <div className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    <span className="max-w-[220px] truncate normal-case" title={excel.fileName}>
                      {excel.fileName}
                    </span>
                    <span className="text-slate-300">/</span>
                    <span className="tabular-nums">{formatNumber(students.length)} mhs</span>
                  </div>
                )}
              </div>

              {/* Alur pohon kerja */}
              <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white/70 p-4 backdrop-blur dark:bg-white/[0.03]">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Alur Kerja</p>
                  <p className="text-[11px] text-slate-500">Sumber data &rarr; verifikasi &rarr; hasil</p>
                </div>
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)_24px_minmax(0,1fr)] lg:items-center">
                  {/* Sumber */}
                  <div className="space-y-2">
                    {[
                      { id: 1, label: 'Template', detail: templates.front?.name || 'Pilih template depan', ok: Boolean(templates.front) },
                      { id: 2, label: 'Data Excel', detail: excel?.fileName ? `${excel.fileName} · ${formatNumber(students.length)} baris` : 'Belum ada file', ok: Boolean(excel) },
                      { id: 2, label: 'Folder Foto', detail: folder.name ? `${folder.name} · ${formatNumber(allPhotos.length)} foto` : 'Belum ada folder', ok: allPhotos.length > 0, stepTarget: 2 },
                    ].map((node, idx) => {
                      const activeNode = step === node.id || (node.stepTarget && step === node.stepTarget)
                      return (
                        <button
                          key={`${node.label}-${idx}`}
                          type="button"
                          onClick={() => goToStep(node.stepTarget || node.id)}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                            activeNode
                              ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                              : node.ok
                                ? 'border-emerald-200/70 bg-emerald-50/40 dark:border-emerald-500/20 dark:bg-emerald-500/5'
                                : 'border-slate-200 bg-slate-50/70 hover:bg-white dark:bg-white/[0.02]',
                          )}
                        >
                          <span className={cn(
                            'mt-0.5 h-2 w-2 shrink-0 rounded-full',
                            node.ok ? 'bg-emerald-500' : activeNode ? 'bg-brand-500' : 'bg-slate-300',
                          )} aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="block text-[12px] font-semibold text-slate-800 dark:text-slate-100">{node.label}</span>
                            <span className="block truncate text-[10px] text-slate-500">{node.detail}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="hidden justify-center lg:flex" aria-hidden="true">
                    <div className="flex flex-col items-center text-slate-300">
                      <div className="h-px w-6 bg-slate-300" />
                      <div className="my-1 h-16 w-px bg-slate-300" />
                      <div className="h-px w-6 bg-slate-300" />
                    </div>
                  </div>

                  {/* Proses */}
                  <button
                    type="button"
                    onClick={() => hasStudents && goToStep(3)}
                    disabled={!hasStudents}
                    className={cn(
                      'rounded-xl border px-4 py-4 text-left transition',
                      step === 3
                        ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                        : hasStudents
                          ? 'border-slate-200 bg-white hover:border-slate-300 dark:bg-white/[0.02]'
                          : 'cursor-not-allowed border-slate-200/70 bg-slate-50/70 opacity-60',
                    )}
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Langkah 3</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">Cocokkan &amp; Verifikasi</p>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                      {hasStudents ? `${formatNumber(readyCount)} siap · ${formatNumber(missingCount)} perlu cek` : 'Muncul setelah data dimuat'}
                    </p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-sm bg-slate-200 dark:bg-white/10">
                      <div className="h-full rounded-sm bg-emerald-600 transition-all" style={{ width: `${completionPct}%` }} />
                    </div>
                  </button>

                  <div className="hidden justify-center lg:flex" aria-hidden="true">
                    <div className="h-px w-6 bg-slate-300" />
                  </div>

                  {/* Hasil */}
                  <button
                    type="button"
                    onClick={() => hasStudents && goToStep(4)}
                    disabled={!hasStudents}
                    className={cn(
                      'rounded-xl border px-4 py-4 text-left transition',
                      step === 4
                        ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                        : hasStudents
                          ? 'border-slate-200 bg-white hover:border-slate-300 dark:bg-white/[0.02]'
                          : 'cursor-not-allowed border-slate-200/70 bg-slate-50/70 opacity-60',
                    )}
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Langkah 4</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">Ekspor</p>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-500">PDF cetak, JPG, atau ZIP per mahasiswa.</p>
                    <p className="mt-3 text-[11px] font-medium text-slate-700">{formatNumber(selectedCount)} kartu dipilih</p>
                  </button>
                </div>
              </div>

              {/* Ringkasan status */}
              <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 backdrop-blur dark:bg-white/[0.03]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Mahasiswa</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{formatNumber(students.length)}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{excel ? excel.fileName : 'Belum ada data'}</p>
                </div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 backdrop-blur dark:bg-white/[0.03]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Siap Cetak</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-600">{formatNumber(readyCount)}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-sm bg-slate-200 dark:bg-white/10">
                    <div className="h-full rounded-sm bg-slate-900 transition-all dark:bg-white" style={{ width: `${completionPct}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{completionPct}% foto cocok</p>
                </div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 backdrop-blur dark:bg-white/[0.03]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Perlu Cek</p>
                  <p className={cn('mt-1 text-2xl font-semibold tracking-tight', missingCount ? 'text-amber-600' : 'text-slate-900')}>{formatNumber(missingCount)}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Belum ada foto / duplikat</p>
                </div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 backdrop-blur dark:bg-white/[0.03]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Foto / Dipilih</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                    {formatNumber(allPhotos.length)}
                    <span className="ml-1 text-base font-medium text-slate-400">/ {formatNumber(selectedCount)}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">{folder.name ? `Folder: ${folder.name}` : 'Folder belum dipilih'}</p>
                </div>
              </div>
            </div>

            <BlurFade key={step}>
            {step === 1 && (
              <TemplateStep
                templates={templates}
                frontImg={frontImg}
                backImg={backImg}
                layout={layout}
                onLayoutChange={handleLayoutChange}
                photoCfg={photoCfg}
                onPhotoCfgChange={handlePhotoCfgChange}
                previewStudent={previewStudent}
                previewCutout={cutoutState.cutout}
                previewPhotoImg={previewPhotoImg}
                fontsReady={fontsReady}
                onTemplateFile={handleTemplateFile}
                onResetTemplate={handleResetTemplate}
                onRemoveTemplate={handleRemoveTemplate}
                onSavePreset={handleSavePreset}
                onResetLayout={handleResetLayout}
                onExportPreset={handleExportPreset}
                onImportPreset={handleImportPreset}
                notify={notify}
              />
            )}

            {step === 2 && (
              <DataStep
                excel={excel}
                sheetIndex={sheetIndex}
                onSheetChange={handleSheetChange}
                mapping={mapping}
                onMappingChange={handleMappingChange}
                parsedStudents={parsedStudents}
                students={students}
                matchStats={matchStats}
                allPhotos={allPhotos}
                folder={folder}
                supportsFs={supportsFs}
                onExcelFile={handleExcelFile}
                onLoadSampleExcel={handleLoadSampleExcel}
                onPickFolder={handlePickFolder}
                onFolderPhotosReady={handleFolderPhotosReady}
                selectedIds={selectedIds}
                onSelectedIdsChange={handleSelectedIdsChange}
                previewStudentId={previewStudentId}
                onSelectPreview={handleSelectPreview}
                onAssignPhoto={handleAssignPhoto}
                onClearManualAssignments={handleClearManualAssignments}
                onUploadManualPhoto={handleUploadManualPhoto}
                notify={notify}
              />
            )}

            {step === 3 && hasStudents && (
              <VerifyStep
                students={students}
                frontImg={frontImg}
                layout={layout}
                photoCfg={photoCfg}
                onPhotoCfgChange={handlePhotoCfgChange}
                fontsReady={fontsReady}
                previewStudentId={previewStudentId}
                onSelectPreview={handleSelectPreview}
                previewCutoutState={cutoutState}
                notify={notify}
              />
            )}

            {step === 4 && hasStudents && (
              <ExportStep
                students={students}
                selectedIds={selectedIds}
                onSelectedIdsChange={handleSelectedIdsChange}
                previewStudent={previewStudent}
                frontImg={frontImg}
                backImg={backImg}
                layout={layout}
                photoCfg={photoCfg}
                exportCfg={exportCfg}
                onExportCfgChange={handleExportCfgChange}
                fontsReady={fontsReady}
                onGoToStep={goToStep}
                notify={notify}
              />
            )}
            </BlurFade>
          </section>

          <div className="xl:sticky xl:top-[112px]">
            <PreviewPanel
              side={previewSide}
              onSideChange={setPreviewSide}
              hasBack={Boolean(backImg)}
              frontImg={frontImg}
              backImg={backImg}
              student={previewStudent}
              cutoutState={cutoutState}
              layout={layout}
              photoCfg={photoCfg}
              fontsReady={fontsReady}
              onDownloadPreview={handleDownloadPreview}
              canDownload={hasStudents && Boolean(frontImg) && !previewStudent?.isSample}
            />
          </div>
        </div>
      </main>

      <footer className="shell pb-8 pt-2">
        <div className="flex flex-col items-center justify-between gap-2 border-t border-slate-200/70 pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 sm:flex-row">
          <p>Smart KTM Generator · 87 × 55 mm · 300 PPI</p>
          <p className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Seluruh proses berjalan lokal di browser
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="normal-case">build {typeof __BUILD_STAMP__ === 'string' ? __BUILD_STAMP__ : 'dev'}</span>
          </p>
        </div>
      </footer>

      <ActionDock
        step={step}
        onSelectStep={goToStep}
        onBack={() => goToStep(step - 1)}
        onNext={() => goToStep(step + 1)}
        backDisabled={backDisabled}
        nextDisabled={nextDisabled}
        nextLabel={step === 1 ? 'Data & Foto' : step === 2 ? 'Verifikasi' : 'Ekspor'}
        hasStudents={hasStudents}
        done={step === 4}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />

      {/* Toast stack */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:items-end sm:px-0"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info
          const Icon = style.Icon
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border bg-white/95 px-3.5 py-3 shadow-xl shadow-slate-900/10 backdrop-blur',
                style.box,
              )}
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.icon)} aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words text-xs font-medium leading-relaxed text-slate-700">
                {toast.message}
              </span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action.onClick?.()
                    dismissToast(toast.id)
                  }}
                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-brand-700 transition hover:bg-brand-50"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="-mr-1 shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
      </div>
    </div>
  )
}
