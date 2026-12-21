import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  ImagePlus,
  Info,
  Loader2,
  Search,
  Settings2,
  Sparkles,
  Upload,
  Users,
  Wand2,
  XCircle,
} from 'lucide-react'
import PhotoPickerModal from '../PhotoPickerModal'
import PhotoPreviewImage from '../PhotoPreviewImage'
import { NumberTicker } from '../magic/NumberTicker'
import { EmptyHint, StatusBadge, useIndeterminateCheckbox } from '../ui'
import {
  countStatuses,
  normalizeName,
} from '../../lib/matching'
import { summarizeGroups } from '../../lib/excel'
import {
  photosFromFileList,
  readDroppedDirectory,
} from '../../lib/folder'
import {
  cn,
  formatNumber,
  isSpreadsheetFileName,
} from '../../lib/utils'

const FIELD_OPTIONS = [
  { key: 'name', label: 'NAMA', required: true, hint: 'Nama lengkap mahasiswa' },
  { key: 'nim', label: 'NIM', required: true, hint: 'Nomor induk mahasiswa' },
  { key: 'prodi', label: 'PRODI', required: true, hint: 'Program studi / jurusan' },
  { key: 'jk', label: 'JK', required: false, hint: 'Jenis kelamin (opsional)' },
]

const STATUS_CHIPS = [
  { key: 'all', label: 'Semua', dot: 'bg-slate-400' },
  { key: 'exact', label: 'Cocok', dot: 'bg-emerald-500' },
  { key: 'review', label: 'Perlu Cek', dot: 'bg-amber-500' },
  { key: 'missing', label: 'Tidak Ada', dot: 'bg-rose-500' },
]

export default function DataStep({
  excel,
  sheetIndex,
  onSheetChange,
  mapping,
  onMappingChange,
  parsedStudents,
  students,
  matchStats,
  allPhotos,
  folder,
  supportsFs,
  onExcelFile,
  onLoadSampleExcel,
  onPickFolder,
  onFolderPhotosReady,
  selectedIds,
  onSelectedIdsChange,
  previewStudentId,
  onSelectPreview,
  onAssignPhoto,
  onClearManualAssignments,
  onUploadManualPhoto,
  notify,
}) {
  const [search, setSearch] = useState('')
  const [prodiFilter, setProdiFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [mappingOpen, setMappingOpen] = useState(false)
  const [pickerStudentId, setPickerStudentId] = useState(null)
  const [excelDrag, setExcelDrag] = useState(false)
  const [folderDrag, setFolderDrag] = useState(false)
  const [folderReading, setFolderReading] = useState(false)
  // Tabel bisa berisi 150+ baris: render bertahap agar DOM tetap ringan.
  const [rowLimit, setRowLimit] = useState(80)

  const excelInputRef = useRef(null)
  const folderInputRef = useRef(null)
  const searchInputRef = useRef(null)
  const searchTimerRef = useRef(null)

  // Input pencarian dibuat "uncontrolled" + debounce: mengetik tidak
  // me-render ulang 153 baris tabel pada setiap ketikan.
  const handleSearchInput = (value) => {
    clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => setSearch(value), 180)
  }
  useEffect(() => () => clearTimeout(searchTimerRef.current), [])

  const sheet = excel?.sheets?.[sheetIndex] || null
  const mappingComplete = Boolean(mapping.name && mapping.nim && mapping.prodi)
  const groupSummary = useMemo(() => summarizeGroups(parsedStudents), [parsedStudents])

  const prodiOptions = useMemo(() => {
    const set = new Set()
    for (const s of parsedStudents) if (s.prodi) set.add(s.prodi)
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'))
  }, [parsedStudents])

  const searchFiltered = useMemo(() => {
    const q = normalizeName(search)
    const nimQuery = search.replace(/\s+/g, '').toLowerCase()
    return students.filter((s) => {
      if (prodiFilter !== 'all' && s.prodi !== prodiFilter) return false
      if (q) {
        const hitName = normalizeName(s.nama).includes(q)
        const hitProdi = normalizeName(s.prodi).includes(q)
        const hitNim = nimQuery && s.nim.toLowerCase().includes(nimQuery)
        if (!hitName && !hitProdi && !hitNim) return false
      }
      return true
    })
  }, [students, search, prodiFilter])

  const baseCounts = useMemo(() => countStatuses(searchFiltered), [searchFiltered])

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return searchFiltered
    if (statusFilter === 'exact') return searchFiltered.filter((s) => s.status === 'exact' || s.status === 'manual')
    return searchFiltered.filter((s) => s.status === statusFilter)
  }, [searchFiltered, statusFilter])

  const selectedCount = useMemo(() => students.reduce((acc, s) => acc + (selectedIds.has(s.id) ? 1 : 0), 0), [students, selectedIds])
  const filteredSelectedCount = useMemo(
    () => filtered.reduce((acc, s) => acc + (selectedIds.has(s.id) ? 1 : 0), 0),
    [filtered, selectedIds],
  )
  const allFilteredSelected = filtered.length > 0 && filteredSelectedCount === filtered.length
  const headerCheckboxRef = useIndeterminateCheckbox(allFilteredSelected, filteredSelectedCount > 0)

  const filtersActive = Boolean(search.trim()) || prodiFilter !== 'all' || statusFilter !== 'all'

  useEffect(() => {
    setRowLimit(80)
  }, [search, prodiFilter, statusFilter, students.length])

  useEffect(() => {
    if (!mappingComplete) setMappingOpen(true)
  }, [mappingComplete, sheetIndex])

  const toggleFiltered = () => {
    onSelectedIdsChange((prev) => {
      const next = new Set(prev)
      if (allFilteredSelected) filtered.forEach((s) => next.delete(s.id))
      else filtered.forEach((s) => next.add(s.id))
      return next
    })
  }

  const pickerStudent = pickerStudentId ? students.find((s) => s.id === pickerStudentId) || null : null

  const handleFolderFileInput = (event) => {
    const files = event.target.files
    if (!files || !files.length) return
    const { folderName, photos } = photosFromFileList(files)
    try {
      event.target.value = ''
    } catch {
      /* abaikan */
    }
    if (!photos.length) {
      notify?.('Tidak ada file gambar (.jpg/.jpeg/.png/.webp/.tif/.tiff) di folder tersebut.', 'warning')
      return
    }
    onFolderPhotosReady(folderName, photos)
  }

  const handlePickFolderClick = async () => {
    setFolderReading(true)
    try {
      await onPickFolder()
    } finally {
      setFolderReading(false)
    }
  }

  const handleExcelDrop = (event) => {
    event.preventDefault()
    setExcelDrag(false)
    const file = event.dataTransfer?.files?.[0]
    if (!file) return
    if (!isSpreadsheetFileName(file.name) && file.type !== 'text/csv') {
      notify?.('File harus berformat Excel (.xlsx/.xls) atau CSV.', 'warning')
      return
    }
    onExcelFile(file)
  }

  const handleFolderDrop = async (event) => {
    event.preventDefault()
    setFolderDrag(false)
    if (folderReading) return
    const dt = event.dataTransfer
    let entry = null
    try {
      const items = dt.items ? Array.from(dt.items) : []
      for (const item of items) {
        const candidate = item.webkitGetAsEntry?.()
        if (candidate) {
          entry = candidate
          break
        }
      }
    } catch {
      entry = null
    }

    if (entry && entry.isDirectory) {
      setFolderReading(true)
      try {
        const { folderName, photos } = await readDroppedDirectory(entry)
        if (!photos.length) {
          notify?.('Tidak ada file gambar (.jpg/.jpeg/.png/.webp/.tif/.tiff) di folder tersebut.', 'warning')
          return
        }
        onFolderPhotosReady(folderName, photos)
      } catch (error) {
        notify?.(`Gagal membaca folder: ${error?.message || error}`, 'error')
      } finally {
        setFolderReading(false)
      }
      return
    }

    const files = dt.files ? Array.from(dt.files) : []
    if (files.length) {
      const { photos } = photosFromFileList(files)
      if (!photos.length) {
        notify?.('Tidak ada file gambar pada item yang dijatuhkan. Jatuhkan folder foto (mis. "data foto").', 'warning')
        return
      }
      onFolderPhotosReady('Foto yang dijatuhkan', photos)
    }
  }

  const folderLoaded = folder?.photos?.length > 0

  return (
    <div className="space-y-4">
      {/* ============ UPLOAD CARDS ============ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Excel */}
        <div
          className={cn(
            'relative overflow-hidden rounded-xl border bg-white p-4 transition',
            excelDrag ? 'border-brand-400 ring-2 ring-brand-100' : excel ? 'border-slate-200' : 'border-dashed border-slate-300',
          )}
          onDragOver={(event) => {
            if (Array.from(event.dataTransfer?.types || []).includes('Files')) {
              event.preventDefault()
              setExcelDrag(true)
            }
          }}
          onDragLeave={() => setExcelDrag(false)}
          onDrop={handleExcelDrop}
        >
          <div className="flex items-start gap-3">
            <div className="icon-chip">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-slate-900">Data Mahasiswa</h2>
                {excel && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Terbaca
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                File Excel (.xlsx/.xls) atau CSV. Kolom <strong>NAMA</strong>, <strong>NIM</strong>, dan <strong>PRODI</strong>{' '}
                terdeteksi otomatis.
              </p>

              {excel ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 ring-1 ring-inset ring-slate-100">
                  <div className="flex items-start gap-2">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800" title={excel.fileName}>
                        {excel.fileName}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                        {formatNumber(parsedStudents.length)} mahasiswa · {sheet?.headers?.length || 0} kolom
                      </p>
                      {groupSummary.extra.length > 0 && (
                        <p className="mt-1 text-[11px] leading-relaxed text-amber-700">
                          {groupSummary.main} data utama +{' '}
                          {groupSummary.extra.map((g) => `${g.count} ${g.group}`).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  {excel.sheets.length > 1 && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <span className="label-caps !mb-0">Sheet</span>
                      <select
                        value={sheetIndex}
                        onChange={(event) => onSheetChange(Number(event.target.value))}
                        aria-label="Pilih sheet Excel"
                        className="input py-1 text-xs"
                      >
                        {excel.sheets.map((s, index) => (
                          <option key={`${s.name}-${index}`} value={index}>
                            {s.name} ({s.rows.length} baris)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="mt-3 flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1.5 pl-4 transition focus-within:border-brand-400">
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500" title={excel?.fileName || ''}>
                  {excel ? excel.fileName : 'Pilih file Excel atau tarik ke sini…'}
                </span>
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="btn-primary btn-sm shrink-0 rounded-full"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {excel ? 'Ganti' : 'Pilih File'}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onLoadSampleExcel}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Muat data contoh
                </button>
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">drag &amp; drop didukung</span>
              </div>
            </div>
          </div>
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) onExcelFile(file)
            }}
          />
        </div>

        {/* Folder foto */}
        <div
          className={cn(
            'relative overflow-hidden rounded-xl border bg-white p-4 transition',
            folderDrag ? 'border-brand-400 ring-2 ring-brand-100' : folderLoaded ? 'border-slate-200' : 'border-dashed border-slate-300',
          )}
          onDragOver={(event) => {
            event.preventDefault()
            setFolderDrag(true)
          }}
          onDragLeave={() => setFolderDrag(false)}
          onDrop={handleFolderDrop}
        >
          <div className="flex items-start gap-3">
            <div className="icon-chip">
              <FolderOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-slate-900">Folder Foto</h2>
                {folderLoaded && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> {folder.photos.length} foto
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                Pilih folder berisi foto mahasiswa di PC Anda (mis.{' '}
                <span className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-medium text-slate-700">data foto</span> atau{' '}
                <span className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-medium text-slate-700">data mahasiswa</span>). Semua foto
                di dalamnya dicocokkan otomatis berdasarkan nama.
              </p>

              {folderLoaded ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 ring-1 ring-inset ring-slate-100">
                  <div className="flex items-start gap-2">
                    <Folder className="mt-0.5 h-4 w-4 shrink-0 fill-amber-100 text-amber-500" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800" title={folder.name}>
                        {folder.name || 'data foto'}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                        {folder.photos.length} file gambar · JPG, PNG, WEBP, TIFF
                      </p>
                      <p className="mt-1 truncate text-[10px] text-slate-400" title={folder.photos.slice(0, 4).map((p) => p.name).join(', ')}>
                        {folder.photos.slice(0, 3).map((p) => p.name).join(' · ')}
                        {folder.photos.length > 3 ? ` · +${folder.photos.length - 3} lainnya` : ''}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="mt-3 flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1.5 pl-4 transition focus-within:border-brand-400">
                <Folder className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500" title={folderLoaded ? folder.name : ''}>
                  {folderLoaded ? folder.name : 'Pilih folder foto mahasiswa…'}
                </span>
                <button
                  type="button"
                  onClick={supportsFs ? handlePickFolderClick : () => folderInputRef.current?.click()}
                  disabled={folderReading}
                  className="btn-primary btn-sm shrink-0 rounded-full"
                >
                  {folderReading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {folderReading ? 'Membaca…' : folderLoaded ? 'Ganti' : 'Pilih Folder'}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  disabled={folderReading}
                  className="text-[11px] font-medium text-slate-500 transition hover:text-brand-700 hover:underline disabled:opacity-60"
                >
                  Input folder (fallback)
                </button>
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">drag &amp; drop didukung</span>
              </div>
              <input
                ref={(el) => {
                  folderInputRef.current = el
                  if (el) {
                    el.setAttribute('webkitdirectory', '')
                    el.setAttribute('directory', '')
                  }
                }}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                aria-label="Pilih folder foto"
                onChange={handleFolderFileInput}
              />
              {!supportsFs && (
                <p className="mt-1.5 text-[10px] leading-relaxed text-amber-600">
                  Browser ini belum mendukung File System Access API — gunakan tombol pilih folder atau Chrome/Edge terbaru.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ============ MAPPING ============ */}
      {excel && sheet && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="icon-chip h-8 w-8">
                <Settings2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">Pemetaan Kolom Excel</h3>
                  {mappingComplete ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-emerald-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Otomatis
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-rose-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" /> Lengkapi kolom wajib
                    </span>
                  )}
                </div>
                {!mappingOpen && mappingComplete && (
                  <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    NAMA ← {mapping.name} · NIM ← {mapping.nim} · PRODI ← {mapping.prodi}
                    {mapping.jk ? ` · JK ← ${mapping.jk}` : ''}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMappingOpen((v) => !v)}
              className="btn-ghost btn-sm"
              aria-expanded={mappingOpen || !mappingComplete}
            >
              {mappingOpen || !mappingComplete ? 'Tutup' : 'Ubah pemetaan'}
              <ChevronDown
                className={cn('h-3.5 w-3.5 transition-transform', (mappingOpen || !mappingComplete) && 'rotate-180')}
                aria-hidden="true"
              />
            </button>
          </div>
          {(mappingOpen || !mappingComplete) && (
            <div className="border-t border-slate-100 px-4 py-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {FIELD_OPTIONS.map((field) => (
                  <div key={field.key}>
                    <label className="label" htmlFor={`map-${field.key}`}>
                      {field.label} {field.required ? <span className="text-rose-500">*</span> : <span className="normal-case text-slate-400">(opsional)</span>}
                    </label>
                    <select
                      id={`map-${field.key}`}
                      value={mapping[field.key] || ''}
                      onChange={(event) => onMappingChange({ ...mapping, [field.key]: event.target.value })}
                      className={cn('input py-1.5 text-xs', field.required && !mapping[field.key] && 'border-rose-300 ring-2 ring-rose-100')}
                    >
                      <option value="">{field.required ? '— Pilih kolom —' : '— Tidak dipakai —'}</option>
                      {sheet.headers.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-slate-400">{field.hint}</p>
                  </div>
                ))}
              </div>
              {parsedStudents[0] && (
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-600">Contoh baris pertama:</span>
                  <span className="font-semibold text-slate-800">{parsedStudents[0].nama || '—'}</span>
                  <span>·</span>
                  <span className="font-mono">{parsedStudents[0].nim || '—'}</span>
                  <span>·</span>
                  <span>{parsedStudents[0].prodi || '—'}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============ EMPTY / GUIDE ============ */}
      {!excel && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              icon: FileSpreadsheet,
              title: '1. Unggah Excel',
              text: 'Pilih file DATA MAHASISWA (.xlsx/.csv). Kolom NAMA, NIM, dan PRODI dikenali otomatis — atau atur manual lewat pemetaan kolom.',
            },
            {
              icon: FolderOpen,
              title: '2. Pilih folder foto',
              text: 'Cukup pilih satu folder berisi foto dengan nama file sesuai nama mahasiswa. Tidak perlu upload satu per satu.',
            },
            {
              icon: Wand2,
              title: '3. Cocok otomatis & cek',
              text: 'Sistem mencocokkan nama (exact → sebagian → fuzzy), mengganti latar foto jadi merah, lalu siap diekspor 300 PPI.',
            },
          ].map((item) => (
            <div key={item.title} className="card-lift group rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div className="icon-chip">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-slate-600" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* ============ CONTENT AFTER EXCEL ============ */}
      {excel && !mappingComplete && (
        <EmptyHint icon={<AlertCircle className="h-5 w-5" />} title="Pemetaan kolom belum lengkap">
          Pilih kolom untuk <strong>NAMA</strong>, <strong>NIM</strong>, dan <strong>PRODI</strong> pada panel Pemetaan Kolom di atas agar data
          mahasiswa dapat ditampilkan.
        </EmptyHint>
      )}

      {excel && mappingComplete && students.length === 0 && (
        <EmptyHint icon={<FileSpreadsheet className="h-5 w-5" />} title="Tidak ada baris data yang terbaca">
          Periksa kembali file Excel Anda — pastikan ada baris data di bawah header dan kolom yang dipetakan berisi nilai.
        </EmptyHint>
      )}

      {excel && mappingComplete && students.length > 0 && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
            {[
              {
                label: 'Total',
                value: matchStats.total,
                note: groupSummary.extra.length
                  ? `${groupSummary.main} utama + ${groupSummary.extra.reduce((acc, g) => acc + g.count, 0)} lainnya`
                  : 'Siap diproses',
              },
              {
                label: 'Cocok',
                value: matchStats.exact + matchStats.manual,
                note: `${matchStats.exact} otomatis${matchStats.manual ? ` · ${matchStats.manual} manual` : ''}`,
                tone: 'text-emerald-600',
                dot: 'bg-emerald-500',
              },
              {
                label: 'Perlu cek',
                value: matchStats.review,
                note: 'Sebagian / fuzzy / duplikat',
                tone: 'text-amber-600',
                dot: 'bg-amber-500',
              },
              {
                label: 'Tidak ditemukan',
                value: matchStats.missing,
                note: 'Pilih foto manual di tabel',
                tone: 'text-rose-600',
                dot: 'bg-rose-500',
              },
            ].map((item) => (
              <div key={item.label} className="bg-white p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="label-caps !text-[10px]">{item.label}</span>
                  {item.dot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', item.dot)} aria-hidden="true" />}
                </div>
                <p className={cn('mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight', item.tone || 'text-slate-900')}>
                  <NumberTicker value={item.value} />
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">{item.note}</p>
              </div>
            ))}
          </div>

          {matchStats.missing > 0 && folderLoaded && (
            <div className="flex flex-wrap items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <strong>{matchStats.missing} mahasiswa belum memiliki foto.</strong> Pilih foto per baris, atau biarkan placeholder saat
                ekspor.
              </span>
              <button
                type="button"
                onClick={() => setStatusFilter('missing')}
                className="shrink-0 rounded-md border border-amber-200 bg-white/60 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-900 transition hover:bg-white"
              >
                Tampilkan
              </button>
            </div>
          )}

          {/* Table card */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="space-y-3 border-b border-slate-100 p-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    name="search"
                    autoComplete="off"
                    spellCheck={false}
                    defaultValue={search}
                    onChange={(event) => handleSearchInput(event.target.value)}
                    placeholder="Cari nama, NIM, atau prodi…"
                    aria-label="Cari mahasiswa"
                    className="input py-1.5 pl-9 text-xs"
                  />
                </div>
                <select
                  value={prodiFilter}
                  onChange={(event) => setProdiFilter(event.target.value)}
                  aria-label="Filter prodi"
                  className="input w-auto max-w-[220px] py-1.5 text-xs"
                >
                  <option value="all">Semua Prodi</option>
                  {prodiOptions.map((prodi) => (
                    <option key={prodi} value={prodi}>
                      {prodi}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap items-center gap-1">
                  {STATUS_CHIPS.map((chip) => {
                    const count =
                      chip.key === 'all'
                        ? baseCounts.total
                        : chip.key === 'exact'
                          ? baseCounts.exact + baseCounts.manual
                          : chip.key === 'review'
                            ? baseCounts.review
                            : baseCounts.missing
                    const active = statusFilter === chip.key
                    return (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setStatusFilter(chip.key)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition',
                          active
                            ? 'border-transparent bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50',
                        )}
                      >
                        <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-white/80' : chip.dot)} />
                        {chip.label}
                        <span className={cn('tabular-nums', active ? 'text-white/70' : 'text-slate-400')}>{count}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2 text-slate-500">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" />
                    {selectedCount} dari {students.length} dipilih
                  </span>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <button
                    type="button"
                    onClick={() => onSelectedIdsChange(new Set(filtered.map((s) => s.id)))}
                    disabled={!filtered.length}
                    className="font-medium text-brand-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-300 disabled:no-underline"
                    title="Hanya ekspor mahasiswa yang tampil pada filter saat ini"
                  >
                    Pilih hasil filter
                  </button>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <button
                    type="button"
                    onClick={() => onSelectedIdsChange(new Set(students.map((s) => s.id)))}
                    className="font-medium text-slate-600 hover:text-brand-700 hover:underline"
                  >
                    Pilih semua
                  </button>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <button
                    type="button"
                    onClick={() => onSelectedIdsChange(new Set(students.filter((s) => s.status === 'exact' || s.status === 'manual').map((s) => s.id)))}
                    className="font-medium text-emerald-700 hover:underline"
                    title="Pilih hanya mahasiswa yang fotonya sudah cocok"
                  >
                    Pilih yang siap
                  </button>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <button
                    type="button"
                    onClick={() => {
                      const previous = new Set(selectedIds)
                      onSelectedIdsChange(new Set())
                      notify?.('Pilihan dikosongkan.', 'info', {
                        label: 'Urungkan',
                        onClick: () => onSelectedIdsChange(previous),
                      })
                    }}
                    className="font-medium text-slate-600 hover:text-rose-700 hover:underline"
                  >
                    Kosongkan
                  </button>
                  {onClearManualAssignments && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">/</span>
                      <button
                        type="button"
                        onClick={() => onClearManualAssignments()}
                        className="font-medium text-slate-600 hover:text-rose-700 hover:underline"
                        title="Hapus semua pilihan foto manual dan pakai hasil otomatis"
                      >
                        Reset manual
                      </button>
                    </>
                  )}
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {filtered.length} / {students.length} baris
                </span>
              </div>
            </div>

            <div
              className="max-h-[600px] overflow-auto"
              onScroll={(event) => {
                const el = event.currentTarget
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) {
                  setRowLimit((limit) => Math.min(filtered.length, limit + 80))
                }
              }}
            >
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50/95 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500 backdrop-blur">
                  <tr className="border-b border-slate-200">
                    <th className="w-10 px-3 py-2.5">
                      <input
                        ref={headerCheckboxRef}
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleFiltered}
                        disabled={!filtered.length}
                        className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-brand-700"
                        aria-label="Pilih semua baris yang tampil"
                      />
                    </th>
                    <th className="px-2 py-2.5 font-medium">Mahasiswa</th>
                    <th className="w-[60px] px-2 py-2.5 text-center font-medium">Foto</th>
                    <th className="px-2 py-2.5 font-medium">Status</th>
                    <th className="w-[118px] px-3 py-2.5 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center">
                        <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-slate-400">
                          <Search className="h-6 w-6" />
                          <p className="text-xs font-medium text-slate-500">Tidak ada mahasiswa yang cocok dengan filter.</p>
                          {filtersActive && (
                            <button
                              type="button"
                              onClick={() => {
                                if (searchInputRef.current) searchInputRef.current.value = ''
                                setSearch('')
                                setProdiFilter('all')
                                setStatusFilter('all')
                              }}
                              className="text-[11px] font-semibold text-brand-700 hover:underline"
                            >
                              Reset semua filter
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <>
                    {filtered.slice(0, rowLimit).map((student) => {
                      const isPreview = student.id === previewStudentId
                      const isChecked = selectedIds.has(student.id)
                      return (
                        <tr
                          key={student.id}
                          onClick={() => onSelectPreview(student.id)}
                          className={cn(
                            'cursor-pointer transition-colors',
                            isPreview ? 'bg-brand-50/40' : 'hover:bg-slate-50/80',
                          )}
                        >
                          <td className={cn('px-3 py-2.5 align-top', isPreview ? 'border-l-2 border-brand-600' : 'border-l-2 border-transparent')}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              aria-label={`Pilih ${student.nama || student.nim || 'mahasiswa'}`}
                              onClick={(event) => event.stopPropagation()}
                              onChange={(event) => {
                                const checked = event.target.checked
                                onSelectedIdsChange((prev) => {
                                  const next = new Set(prev)
                                  if (checked) next.add(student.id)
                                  else next.delete(student.id)
                                  return next
                                })
                              }}
                              className="mt-0.5 h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-brand-700"
                            />
                          </td>
                          <td className="px-2 py-2.5 align-top">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-semibold leading-snug text-slate-900">{student.nama || '(Tanpa Nama)'}</span>
                              {student.group && (
                                <span
                                  className="inline-flex shrink-0 items-center rounded border border-amber-200 bg-amber-50 px-1 py-0 font-mono text-[9px] uppercase tracking-wide text-amber-700"
                                  title={student.group}
                                >
                                  {/cetak ulang/i.test(student.group) ? 'Cetak Ulang' : student.group}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              <span className="font-mono">{student.nim || '—'}</span>
                              <span className="mx-1 text-slate-300" aria-hidden="true">/</span>
                              {student.prodi || '—'}
                            </p>
                          </td>
                          <td className="px-2 py-2.5 align-top">
                            <div className="mx-auto h-[52px] w-[40px] overflow-hidden rounded-md bg-slate-100 ring-1 ring-slate-200">
                              {student.photo ? (
                                <PhotoPreviewImage
                                  photo={student.photo}
                                  alt=""
                                  width={40}
                                  height={52}
                                  className="h-full w-full object-cover object-top"
                                  fallbackClassName="h-full w-full text-slate-300"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-slate-300">
                                  <ImageIcon className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 align-top">
                            <StatusBadge status={student.status} />
                            <p
                              className="mt-1 flex max-w-[250px] items-center gap-1 text-[11px] text-slate-500"
                              title={student.photoName ? `${student.photoName} — ${student.note}` : student.note}
                            >
                              {student.photoName ? (
                                <>
                                  <span className="truncate font-medium text-slate-600">{student.photoName}</span>
                                  {student.method === 'fuzzy' && (
                                    <span className="shrink-0 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-800">
                                      {Math.round(student.score * 100)}%
                                    </span>
                                  )}
                                  {student.method === 'nim' && (
                                    <span className="shrink-0 rounded border border-slate-200 px-1 font-mono text-[9px] uppercase text-slate-500">
                                      NIM
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="truncate">{student.note}</span>
                              )}
                            </p>
                            {student.photoName && student.note && student.method !== 'exact' && student.method !== 'manual' && (
                              <p className="mt-0.5 max-w-[250px] truncate text-[10px] text-slate-400" title={student.note}>
                                {student.note}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right align-top">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                setPickerStudentId(student.id)
                              }}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition',
                                student.photo
                                  ? 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700'
                                  : 'border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100',
                              )}
                            >
                              {student.photo ? <Camera className="h-3 w-3" aria-hidden="true" /> : <ImagePlus className="h-3 w-3" aria-hidden="true" />}
                              {student.photo ? 'Ganti' : 'Pilih Foto'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                    {filtered.length > rowLimit && (
                      <tr>
                        <td colSpan={5} className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setRowLimit((limit) => Math.min(filtered.length, limit + 80))}
                            className="btn-outline btn-sm"
                          >
                            Muat {Math.min(80, filtered.length - rowLimit)} baris lagi ({filtered.length - rowLimit} tersisa)
                          </button>
                        </td>
                      </tr>
                    )}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Cocok otomatis
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" aria-hidden="true" /> Manual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" /> Perlu cek
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" /> Tidak ditemukan
                </span>
              </div>
              <span className="hidden normal-case tracking-normal sm:inline">Klik baris untuk pratinjau</span>
            </div>
          </div>
        </>
      )}

      <PhotoPickerModal
        open={Boolean(pickerStudent)}
        onClose={() => setPickerStudentId(null)}
        student={pickerStudent}
        photos={allPhotos}
        onSelect={(photoId) => {
          if (pickerStudentId) onAssignPhoto(pickerStudentId, photoId)
        }}
        onUpload={async (file) => {
          if (pickerStudentId) await onUploadManualPhoto(pickerStudentId, file)
        }}
      />
    </div>
  )
}
