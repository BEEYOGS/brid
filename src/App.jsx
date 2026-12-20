import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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
import CommandPalette from './components/CommandPalette'
import { PopText } from './components/nyx/PopText'
import { GrainyBackground } from './components/nyx/GrainyBackground'
import { BlurFade } from './components/magic/BlurFade'
import Stepper from './components/Stepper'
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
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#09090b' : '#fafafa')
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

  const notify = useCallback((message, type = 'info') => {
    if (!message) return
    toastIdRef.current += 1
    const id = toastIdRef.current
    setToasts((prev) => [...prev.slice(-3), { id, type, message }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4800)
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
  const cutoutState = useCutout(previewStudent?.photo || null, photoCfg)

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
    },
    [hasStudents, notify],
  )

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
      setTemplates((prev) => ({ ...prev, back: null }))
      setExportCfg((prev) => ({ ...prev, includeBack: false }))
      setPreviewSide('front')
      notify('Template sisi belakang dihapus. Cetak bolak-balik dinonaktifkan.', 'info')
    },
    [notify],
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

  // ============ Command palette ============
  const commands = useMemo(
    () => [
      { id: 'step-1', label: 'Ke Langkah 1 · Template & Tata Letak', hint: '01', keywords: 'template layout tata letak', icon: LayoutTemplate, run: () => goToStep(1) },
      { id: 'step-2', label: 'Ke Langkah 2 · Data & Folder Foto', hint: '02', keywords: 'excel data foto folder', icon: Database, run: () => goToStep(2) },
      { id: 'step-3', label: 'Ke Langkah 3 · Verifikasi & Latar Foto', hint: '03', keywords: 'verifikasi latar background', icon: BadgeCheck, enabled: hasStudents, run: () => goToStep(3) },
      { id: 'step-4', label: 'Ke Langkah 4 · Generate & Download', hint: '04', keywords: 'ekspor export pdf png download', icon: Download, enabled: hasStudents, run: () => goToStep(4) },
      { id: 'sample', label: 'Muat data contoh (Excel)', keywords: 'contoh sample excel', icon: Sparkles, run: () => handleLoadSampleExcel() },
      { id: 'theme', label: theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap', hint: 'T', keywords: 'tema theme gelap terang dark light', icon: theme === 'dark' ? Sun : Moon, run: toggleTheme },
      { id: 'help', label: 'Buka panduan', hint: '?', keywords: 'help bantuan panduan', icon: HelpCircle, run: () => setHelpOpen(true) },
    ],
    [goToStep, handleLoadSampleExcel, hasStudents, theme, toggleTheme],
  )

  // ============ Render ============
  const stepMeta = STEPS.find((s) => s.id === step) || STEPS[0]
  const backDisabled = step === 1
  const nextDisabled = step === 2 && !hasStudents

  return (
    <div className="relative min-h-screen">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-50 dark:opacity-90"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 70% 48% at 50% 0%, black 8%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 48% at 50% 0%, black 8%, transparent 70%)',
        }}
      />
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
        <Stepper current={step} onSelect={goToStep} hasStudents={hasStudents} />

      <main id="konten" className="shell scroll-mt-24 py-5 lg:py-6">
        <div className="flex items-start gap-6">
          <Stepper variant="rail" current={step} onSelect={goToStep} hasStudents={hasStudents} />
          <div className="min-w-0 flex-1">
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className="min-w-0 space-y-4">
            <div className="border-b border-slate-200/80 pb-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex min-w-0 items-start gap-4">
                  <span
                    key={stepMeta.id}
                    aria-hidden="true"
                    className="numeral-outline animate-rise mt-1 hidden select-none font-mono text-[56px] font-light leading-none tracking-tighter sm:block lg:text-[64px]"
                  >
                    {String(stepMeta.id).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="label-caps flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      <span className="text-brand-600">Langkah {stepMeta.id}</span>
                      <span className="text-slate-300">/</span>
                      <span>{STEPS.length} tahap</span>
                    </p>
                    <div className="relative mt-1.5 inline-block">
                      <PopText
                        key={stepMeta.id}
                        as="h2"
                        text={stepMeta.title}
                        hoverColor="var(--accent)"
                        className="animate-rise text-[clamp(1.6rem,1.05rem+2vw,2.6rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-slate-900"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1.5 left-0 h-[3px] w-12 rounded-full bg-[image:var(--gradient-brand)]"
                      />
                    </div>
                    <p className="mt-2.5 max-w-2xl text-[13px] leading-relaxed text-slate-500">{stepMeta.description}</p>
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

            {/* Navigasi bawah */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                disabled={backDisabled}
                className={cn('btn-ghost btn', backDisabled && 'invisible')}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali
              </button>

              <p className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 md:block">
                {step === 2 && !hasStudents
                  ? 'Muat file Excel terlebih dahulu untuk melanjutkan'
                  : 'Tata letak & pengaturan foto tersimpan otomatis'}
              </p>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => goToStep(step + 1)}
                  disabled={nextDisabled}
                  title={nextDisabled ? 'Muat data Excel terlebih dahulu' : undefined}
                  className="btn-primary btn"
                >
                  {STEP_NEXT_LABEL[step]}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Siap diekspor 300 PPI
                </span>
              )}
            </div>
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
            />
          </div>
        </div>
        </div>
        </div>
      </main>

      <footer className="shell pb-8 pt-2">
        <div className="flex flex-col items-center justify-between gap-2 border-t border-slate-200/70 pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 sm:flex-row">
          <p>Smart KTM Generator · 87 × 55 mm · 300 PPI</p>
          <p className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Seluruh proses berjalan lokal di browser
          </p>
        </div>
      </footer>

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />

      {/* Toast stack */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:items-end sm:px-0"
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
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.icon)} />
              <span className="min-w-0 flex-1 break-words text-xs font-medium leading-relaxed text-slate-700">
                {toast.message}
              </span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="-mr-1 shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
      </div>
    </div>
  )
}
