import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Images,
  Info,
  Loader2,
  Printer,
  X,
} from 'lucide-react'
import { ProgressBar, Toggle } from '../ui'
import { ShuffleLoader } from '../nyx/ShuffleLoader'
import {
  ExportCancelledError,
  exportNames,
  runBatchPngZip,
  runPdfZip,
  runSheetPdf,
  runSingleImage,
} from '../../lib/exporters'
import { cn, formatBytes, formatNumber, nextFrame } from '../../lib/utils'

const INITIAL_PROGRESS = {
  running: false,
  kind: null,
  percent: 0,
  title: '',
  detail: '',
  error: null,
  cancelling: false,
}

const PAPER_OPTIONS = [
  { value: 'A4', label: 'A4 (210 × 297 mm)' },
  { value: 'F4', label: 'F4 (215 × 330 mm)' },
]

export default function ExportStep({
  students,
  selectedIds,
  previewStudent,
  frontImg,
  backImg,
  layout,
  photoCfg,
  exportCfg,
  onExportCfgChange,
  fontsReady,
  onGoToStep,
  notify,
}) {
  const [progress, setProgress] = useState(INITIAL_PROGRESS)
  const [result, setResult] = useState(null)
  const cancelRef = useRef(false)
  const hasBack = Boolean(backImg)
  const busy = progress.running

  useEffect(() => {
    if (!hasBack && exportCfg.includeBack) onExportCfgChange({ includeBack: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasBack, exportCfg.includeBack])

  const selectedStudents = useMemo(
    () => students.filter((s) => selectedIds.has(s.id)),
    [students, selectedIds],
  )
  const withoutPhoto = useMemo(() => selectedStudents.filter((s) => !s.photo), [selectedStudents])
  const cards = useMemo(
    () => (exportCfg.skipMissing ? selectedStudents.filter((s) => s.photo) : selectedStudents),
    [selectedStudents, exportCfg.skipMissing],
  )
  const includeBack = Boolean(exportCfg.includeBack && hasBack)
  const pageCount = cards.length * (includeBack ? 2 : 1)
  const names = useMemo(() => exportNames(exportCfg, cards.length, pageCount), [exportCfg, cards.length, pageCount])

  const updateCfg = (patch) => onExportCfgChange(patch)

  const startExport = async (kind, runner) => {
    if (busy) return
    cancelRef.current = false
    setResult(null)
    setProgress({
      running: true,
      kind,
      percent: 0,
      title: 'Menyiapkan ekspor…',
      detail: 'Mohon tunggu sebentar',
      error: null,
      cancelling: false,
    })
    const onProgress = (update) => {
      setProgress((prev) => ({
        ...prev,
        percent: update.percent ?? prev.percent,
        title: update.title ?? prev.title,
        detail: update.detail ?? prev.detail,
      }))
    }
    try {
      const res = await runner(onProgress, () => cancelRef.current)
      setProgress((prev) => ({
        ...prev,
        running: false,
        percent: 100,
        title: 'Selesai',
        detail: res?.fileName || '',
        error: null,
        cancelling: false,
      }))
      setResult(res)
      notify?.(`Ekspor selesai: ${res?.fileName || 'file diunduh'}`, 'success')
    } catch (error) {
      if (error instanceof ExportCancelledError || error?.name === 'ExportCancelledError') {
        setProgress(INITIAL_PROGRESS)
        notify?.('Ekspor dibatalkan.', 'info')
      } else {
        setProgress((prev) => ({
          ...prev,
          running: false,
          error: error?.message || String(error),
          title: 'Ekspor gagal',
          cancelling: false,
        }))
        notify?.(`Ekspor gagal: ${error?.message || error}`, 'error')
      }
    }
  }

  const handleCancel = () => {
    cancelRef.current = true
    setProgress((prev) => ({ ...prev, cancelling: true, detail: 'Membatalkan… menunggu proses saat ini selesai' }))
  }

  const guardReady = () => {
    if (!cards.length) {
      notify?.('Tidak ada kartu yang siap diekspor. Pilih mahasiswa di Langkah 2 atau matikan opsi lewati tanpa foto.', 'warning')
      return false
    }
    if (!frontImg) {
      notify?.('Template sisi depan belum dimuat.', 'error')
      return false
    }
    return true
  }

  const handlePdfZip = () => {
    if (!guardReady()) return
    startExport('pdf-zip', (onProgress, shouldCancel) =>
      runPdfZip({
        students: cards,
        frontImg,
        backImg,
        layout,
        photoCfg,
        exportCfg: { ...exportCfg, includeBack },
        onProgress,
        shouldCancel,
      }),
    )
  }

  const handleBatchPng = () => {
    if (!guardReady()) return
    startExport('png-zip', (onProgress, shouldCancel) =>
      runBatchPngZip({
        students: cards,
        frontImg,
        layout,
        photoCfg,
        exportCfg,
        onProgress,
        shouldCancel,
      }),
    )
  }

  const handleSheetPdf = () => {
    if (!guardReady()) return
    startExport('sheet-pdf', (onProgress, shouldCancel) =>
      runSheetPdf({
        students: cards,
        paper: exportCfg.paper,
        frontImg,
        layout,
        photoCfg,
        exportCfg,
        onProgress,
        shouldCancel,
      }),
    )
  }

  const handleSingle = (format) => {
    if (busy) return
    if (!frontImg) {
      notify?.('Template sisi depan belum dimuat.', 'error')
      return
    }
    if (!previewStudent || previewStudent.isSample) {
      notify?.('Pilih mahasiswa di tabel terlebih dahulu.', 'warning')
      return
    }
    startExport('single', async (onProgress) => {
      onProgress({ percent: 30, title: `Merender kartu ${format.toUpperCase()} 300 PPI`, detail: previewStudent.nama || '' })
      await nextFrame()
      return runSingleImage({ student: previewStudent, format, frontImg, layout, photoCfg })
    })
  }

  const selectedMissing = withoutPhoto.length
  const noSelection = selectedStudents.length === 0
  const noCards = cards.length === 0

  return (
    <div className="space-y-4">
      {/* Progress / error / result */}
      {busy && (
        <div className="rounded-xl border border-brand-200 bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <ShuffleLoader count={4} size={7} rounded={2} blockClassName="bg-brand-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm font-bold text-slate-900">{progress.title}</p>
                <span className="shrink-0 font-mono text-sm font-extrabold tabular-nums text-brand-700">{progress.percent}%</span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{progress.detail || 'Mohon tunggu…'}</p>
              <ProgressBar value={progress.percent} className="mt-2.5 h-2.5" />
              <p className="mt-1.5 text-[10px] text-slate-400">
                Jangan tutup tab ini selama proses berlangsung. Kartu diproses satu per satu agar hemat memori.
                {photoCfg.mode === 'ai' ? ' Mode AI membutuhkan waktu lebih lama per kartu.' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCancel}
              disabled={progress.cancelling}
              className="shrink-0 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
            >
              {progress.cancelling ? 'Membatalkan…' : 'Batalkan'}
            </button>
          </div>
        </div>
      )}

      {!busy && progress.error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-rose-900">Ekspor gagal</p>
            <p className="mt-0.5 break-words text-xs leading-relaxed text-rose-700">{progress.error}</p>
          </div>
          <button
            type="button"
            onClick={() => setProgress(INITIAL_PROGRESS)}
            className="shrink-0 rounded-lg p-1 text-rose-500 transition hover:bg-rose-100"
            aria-label="Tutup pesan error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!busy && result && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-emerald-900">
              {result.kind === 'single' ? 'Gambar berhasil diunduh' : 'Ekspor berhasil — file sudah diunduh'}
            </p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-emerald-800">{result.fileName}</p>
            <p className="mt-0.5 text-[11px] text-emerald-700">
              {formatBytes(result.size)} · {formatNumber(result.pages)} halaman · {formatNumber(result.cards)} kartu
              {result.innerName ? ` · PDF di dalam ZIP: ${result.innerName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="shrink-0 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Settings summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-slate-900">Pengaturan &amp; Ringkasan Ekspor</h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Semua kartu dirender 1028 × 650 px (300 PPI) lalu dikonversi ke ukuran cetak 87 × 55 mm.
            </p>
          </div>
          <div className="hidden flex-wrap items-center gap-1.5 text-[10px] font-semibold sm:flex">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
              <CheckCircle2 className="h-3 w-3" /> Template depan
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-1 ring-1 ring-inset',
                hasBack ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/15' : 'bg-amber-50 text-amber-700 ring-amber-600/15',
              )}
            >
              {hasBack ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
              Template belakang
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-1 ring-1 ring-inset',
                fontsReady ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/15' : 'bg-slate-50 text-slate-600 ring-slate-200',
              )}
            >
              <CheckCircle2 className="h-3 w-3" /> Font siap
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <label htmlFor="batchName" className="label">
              Nama batch file
            </label>
            <div className="relative">
              <FileText className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="batchName"
                type="text"
                value={exportCfg.batchName}
                onChange={(event) => updateCfg({ batchName: event.target.value })}
                placeholder="KTM_ANGKATAN_2026"
                className="input pl-9 font-mono text-xs font-semibold uppercase"
                disabled={busy}
              />
            </div>
            <p className="mt-1.5 break-all text-[10px] leading-relaxed text-slate-400">
              ZIP: <span className="font-mono text-slate-500">{names.zipName}</span>
              <br />
              PDF: <span className="font-mono text-slate-500">{names.pdfName}</span>
            </p>
          </div>

          <div className="space-y-2.5">
            <Toggle
              checked={includeBack}
              disabled={!hasBack || busy}
              onChange={(value) => updateCfg({ includeBack: value })}
              label="Sertakan sisi belakang (cetak bolak-balik)"
              description={
                hasBack
                  ? `${cards.length} data → ${pageCount} halaman: Depan 1, Belakang 1, Depan 2, Belakang 2, dst.`
                  : 'Unggah template sisi belakang (blkng.jpg) di Langkah 1 untuk mengaktifkan opsi ini.'
              }
            />
            <Toggle
              checked={Boolean(exportCfg.skipMissing)}
              disabled={busy}
              onChange={(value) => updateCfg({ skipMissing: value })}
              label="Lewati kartu yang belum memiliki foto"
              description={
                selectedMissing > 0
                  ? `${selectedMissing} mahasiswa terpilih belum memiliki foto. Jika dimatikan, kartu tetap dibuat dengan placeholder.`
                  : 'Semua mahasiswa terpilih sudah memiliki foto.'
              }
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-100">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Dipilih</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">{formatNumber(selectedStudents.length)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-100">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Akan diekspor</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">{formatNumber(cards.length)}</p>
          </div>
          <div className={cn('rounded-xl px-3 py-2.5 ring-1 ring-inset', selectedMissing > 0 ? 'bg-amber-50 ring-amber-100' : 'bg-slate-50 ring-slate-100')}>
            <p className={cn('text-[10px] font-semibold uppercase tracking-wider', selectedMissing > 0 ? 'text-amber-600' : 'text-slate-400')}>Tanpa foto</p>
            <p className={cn('mt-0.5 text-lg font-extrabold tabular-nums', selectedMissing > 0 ? 'text-amber-700' : 'text-slate-900')}>
              {formatNumber(selectedMissing)}
            </p>
          </div>
          <div className="rounded-xl bg-brand-50/70 px-3 py-2.5 ring-1 ring-inset ring-brand-100">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-500">Halaman PDF</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-brand-800">{formatNumber(pageCount)}</p>
          </div>
        </div>

        {noSelection && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-800">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" /> Belum ada mahasiswa yang dipilih untuk diekspor.
            </span>
            <button type="button" onClick={() => onGoToStep?.(2)} className="font-semibold text-amber-900 underline underline-offset-2">
              Kembali ke Data &amp; Foto
            </button>
          </div>
        )}
        {!noSelection && noCards && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Semua mahasiswa terpilih belum memiliki foto, dan opsi <em>lewati tanpa foto</em> aktif. Matikan opsi tersebut untuk mengekspor
              dengan placeholder, atau lengkapi foto di Langkah 2.
            </span>
          </div>
        )}
      </div>

      {/* HERO PDF */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            maskImage: 'linear-gradient(to bottom, black, transparent 78%)',
          }}
        />
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <FileArchive className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">PDF Multi-Halaman 300 PPI</h2>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700 ring-1 ring-inset ring-brand-100">
                  Utama
                </span>
              </div>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
                Satu mahasiswa = satu halaman PDF berukuran <strong className="text-slate-800">87 × 55 mm</strong>, dirender dari kanvas 300 PPI.
                File PDF dikemas dalam satu <strong className="text-slate-800">.ZIP</strong> siap kirim ke percetakan.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600 ring-1 ring-inset ring-slate-200">{cards.length} kartu</span>
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600 ring-1 ring-inset ring-slate-200">{pageCount} halaman</span>
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600 ring-1 ring-inset ring-slate-200">JPEG 0.95</span>
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600 ring-1 ring-inset ring-slate-200">
                  {includeBack ? 'Depan + belakang' : 'Sisi depan'}
                </span>
              </div>
              <p className="mt-3 break-all font-mono text-[10px] leading-relaxed text-slate-400">
                {names.zipName} → {names.pdfName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 lg:items-end">
            <button
              type="button"
              onClick={handlePdfZip}
              disabled={busy || noCards}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[image:var(--gradient-brand)] px-5 py-3 text-sm font-semibold text-[var(--on-accent)] shadow-[var(--shadow-brand)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-brand-soft)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
            >
              {busy && progress.kind === 'pdf-zip' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              Download ZIP (PDF Multi-Halaman)
            </button>
            <p className="text-center text-[10px] text-slate-400 lg:text-right">
              {cards.length > 0
                ? `${selectedStudents.length} data dipilih · ${cards.length} kartu · ${pageCount} halaman`
                : 'Belum ada kartu yang siap diekspor'}
            </p>
          </div>
        </div>
      </div>

      {/* Secondary exports */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Single */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <ImageIcon className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Kartu Tunggal</h3>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Untuk cetak satuan atau revisi cepat. Hasil 1028 × 650 px dengan metadata 300 PPI.
          </p>
          <div className="mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 ring-1 ring-inset ring-slate-100">
            Kartu terpilih: <span className="font-semibold text-slate-800">{previewStudent?.nama || '—'}</span>
          </div>
          <div className="mt-3 flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleSingle('png')}
              disabled={busy || !previewStudent || previewStudent.isSample}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> PNG
            </button>
            <button
              type="button"
              onClick={() => handleSingle('jpg')}
              disabled={busy || !previewStudent || previewStudent.isSample}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> JPG
            </button>
          </div>
        </div>

        {/* Batch PNG */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Images className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Semua PNG (.ZIP)</h3>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {cards.length} file PNG 300 PPI dalam ZIP. Nama file: <span className="font-mono text-[10px] text-slate-600">NIM_NAMA_PRODI.png</span>.
          </p>
          <p className="mt-2 break-all font-mono text-[10px] text-slate-400">{names.batchPngZip}</p>
          <button
            type="button"
            onClick={handleBatchPng}
            disabled={busy || noCards}
            className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && progress.kind === 'png-zip' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download ZIP PNG
          </button>
        </div>

        {/* Sheet A4/F4 */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Printer className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Lembar Cetak A4 / F4</h3>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Susunan 2 × 4 (8 kartu per lembar) lengkap dengan garis potong. Sisi depan saja.
          </p>
          <div className="mt-2.5">
            <label htmlFor="paperSize" className="sr-only">
              Ukuran kertas
            </label>
            <select
              id="paperSize"
              value={exportCfg.paper}
              onChange={(event) => updateCfg({ paper: event.target.value })}
              disabled={busy}
              className="input py-1.5 text-xs"
            >
              {PAPER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-2 break-all font-mono text-[10px] text-slate-400">{names.sheetPdf}</p>
          <button
            type="button"
            onClick={handleSheetPdf}
            disabled={busy || noCards}
            className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && progress.kind === 'sheet-pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download Lembar PDF
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <span>
          <strong className="text-slate-700">Tips:</strong> semua file tersimpan otomatis ke folder <em>Download</em> browser Anda. Untuk
          hasil cetak terbaik, cetak PDF pada ukuran aktual (100%) tanpa <em>fit to page</em> dan gunakan kertas PVC / kertas ID card pada
          printer kartu.
        </span>
      </div>
    </div>
  )
}
