import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Crop,
  Image as ImageIcon,
  Info,
  Loader2,
  Palette,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react'
import { ColorInput, ProgressBar } from '../ui'
import { ShuffleLoader } from '../nyx/ShuffleLoader'
import { CARD, DEFAULT_PHOTO_CFG, PHOTO_COLOR_PRESETS, STATUS_META } from '../../lib/constants'
import { renderCard, loadImage } from '../../lib/imaging'
import { getCutout } from '../../lib/background'
import { countStatuses } from '../../lib/matching'
import { cn, formatNumber } from '../../lib/utils'

const THUMB_SCALE = 0.32
const STATUS_DOT = {
  exact: 'bg-emerald-500',
  manual: 'bg-sky-500',
  review: 'bg-amber-500',
  missing: 'bg-rose-500',
}

const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'ready', label: 'Siap' },
  { key: 'review', label: 'Perlu Cek' },
  { key: 'missing', label: 'Tanpa Foto' },
]

/** Beri kesempatan browser memproses input/paint sebelum tugas berat berikutnya. */
const yieldToUi = () =>
  globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Satu kartu pratinjau. Di-memo agar saat thumbnail baru masuk (setiap 6 kartu)
 * hanya kartu yang berubah yang di-render ulang, bukan seluruh grid 153 kartu.
 */
const VerifyCard = memo(function VerifyCard({ student, thumb, active, isAi, onSelect }) {
  const dotClass = STATUS_DOT[student.status] || 'bg-slate-400'
  const statusLabel = STATUS_META[student.status]?.label || ''
  return (
    <button
      type="button"
      onClick={() => onSelect(student.id)}
      className={cn(
        'group cv-card overflow-hidden rounded-xl border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-md',
        active ? 'border-brand-500 ring-1 ring-brand-300' : 'border-slate-200',
      )}
      title={`${student.nama || '(Tanpa Nama)'} — ${statusLabel}`}
    >
      <div className="relative aspect-[1028/650] overflow-hidden bg-slate-100">
        {thumb ? (
          <img
            src={thumb}
            alt={`Pratinjau kartu ${student.nama || ''}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
            {isAi ? (
              <>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span className="text-[10px] font-semibold">Klik untuk cek dengan AI</span>
              </>
            ) : (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span className="text-[10px] font-medium">Menunggu render…</span>
              </>
            )}
          </div>
        )}
        {active && (
          <span className="absolute right-1.5 top-1.5 rounded-md bg-brand-700 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white shadow">
            Pratinjau
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 px-2.5 py-2">
        <span className={cn('h-2 w-2 shrink-0 rounded-full', dotClass)} title={statusLabel} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-tight text-slate-800">{student.nama || '(Tanpa Nama)'}</p>
          <p className="mt-0.5 truncate text-[10px] text-slate-500">
            {student.nim || '—'} · {student.prodi || '—'}
          </p>
        </div>
      </div>
    </button>
  )
})

export default function VerifyStep({
  students,
  frontImg,
  layout,
  photoCfg,
  onPhotoCfgChange,
  fontsReady,
  previewStudentId,
  onSelectPreview,
  previewCutoutState,
  notify,
}) {
  const [thumbs, setThumbs] = useState({})
  const [renderState, setRenderState] = useState({ running: false, done: 0, total: students.length, error: null })
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [reloadNonce, setReloadNonce] = useState(0)
  // Grid berisi 153 kartu: tampilkan bertahap agar mount awal tidak membekukan UI.
  const [visibleCount, setVisibleCount] = useState(24)
  const thumbsRef = useRef({})

  const stats = useMemo(() => countStatuses(students), [students])
  const isAi = photoCfg.enableBgRemoval && photoCfg.mode === 'ai'
  const bgRemovalOn = Boolean(photoCfg.enableBgRemoval)

  useEffect(() => {
    setVisibleCount(24)
  }, [filter, students, query])

  useEffect(() => {
    let cancelled = false

    if (!frontImg || !students.length) {
      thumbsRef.current = {}
      setThumbs({})
      setRenderState({ running: false, done: 0, total: students.length, error: null })
      return undefined
    }

    if (isAi) {
      thumbsRef.current = {}
      setThumbs({})
      setRenderState({ running: false, done: 0, total: students.length, error: null })
      return undefined
    }

    const total = students.length
    let startTimer = null

    const run = async () => {
      try {
        if (document.fonts?.ready) await document.fonts.ready
      } catch {
        /* abaikan */
      }
      await new Promise((resolve) => setTimeout(resolve, 30))
      if (cancelled) return

      thumbsRef.current = {}
      setThumbs({})
      setRenderState({ running: true, done: 0, total, error: null })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(CARD.width * THUMB_SCALE)
      canvas.height = Math.round(CARD.height * THUMB_SCALE)
      let unsaved = 0

      for (let i = 0; i < total; i += 1) {
        if (cancelled) return
        const student = students[i]
        let cutout = null
        let photo = null
        if (student.photo) {
          if (photoCfg?.enableBgRemoval) {
            try {
              cutout = await getCutout(student.photo, photoCfg, { maxDim: 360, cache: false })
            } catch {
              cutout = null
            }
          } else if (student.photo.url) {
            try {
              photo = await loadImage(student.photo.url)
            } catch {
              photo = null
            }
          }
        }
        if (cancelled) return
        renderCard(canvas, {
          templateImg: frontImg,
          cutout,
          photo,
          student,
          layout,
          photoCfg,
          scale: THUMB_SCALE,
        })
        thumbsRef.current[student.id] = canvas.toDataURL('image/jpeg', 0.82)
        unsaved += 1
        if (unsaved >= 6 || i === total - 1) {
          unsaved = 0
          setThumbs({ ...thumbsRef.current })
          setRenderState({ running: true, done: i + 1, total, error: null })
        }
        await yieldToUi()
      }
      if (!cancelled) {
        setThumbs({ ...thumbsRef.current })
        setRenderState({ running: false, done: total, total, error: null })
      }
    }

    // Debounce singkat: geser slider toleransi / crop / warna tidak memicu render berulang tiap tick
    startTimer = setTimeout(() => {
      run().catch((error) => {
        if (cancelled) return
        setRenderState({ running: false, done: 0, total, error: error?.message || String(error) })
        notify?.(`Gagal merender pratinjau: ${error?.message || error}`, 'error')
      })
    }, 180)

    return () => {
      cancelled = true
      clearTimeout(startTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    students,
    frontImg,
    layout,
    photoCfg.mode,
    photoCfg.tolerance,
    photoCfg.bgColor,
    photoCfg.cropY,
    photoCfg.zoom,
    photoCfg.offsetX,
    photoCfg.offsetY,
    photoCfg.autoTrim,
    photoCfg.enableBgRemoval,
    fontsReady,
    reloadNonce,
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return students.filter((s) => {
      const byStatus =
        filter === 'all'
          ? true
          : filter === 'ready'
            ? s.status === 'exact' || s.status === 'manual'
            : filter === 'review'
              ? s.status === 'review'
              : s.status === 'missing' || !s.photo
      if (!byStatus) return false
      if (!q) return true
      const hay = `${s.nama || ''} ${s.nim || ''} ${s.prodi || ''} ${s.photoName || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [students, filter, query])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!filtered.length) return
      const el = event.target
      const typing = el instanceof HTMLElement && Boolean(el.closest('input, textarea, select, [contenteditable="true"]'))
      if (typing) return
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const currentIndex = Math.max(0, filtered.findIndex((s) => s.id === previewStudentId))
      const nextIndex = event.key === 'ArrowRight'
        ? Math.min(filtered.length - 1, currentIndex + 1)
        : Math.max(0, currentIndex - 1)
      const next = filtered[nextIndex]
      if (next && next.id !== previewStudentId) {
        event.preventDefault()
        onSelectPreview?.(next.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [filtered, previewStudentId, onSelectPreview])

  const filterCounts = {
    all: stats.total,
    ready: stats.exact + stats.manual,
    review: stats.review,
    missing: stats.missing,
  }

  const renderPercent = renderState.total ? (renderState.done / renderState.total) * 100 : 0

  const modeCard = (mode, icon, title, description, badge, opts = {}) => {
    const Icon = icon
    const active = opts.active ?? (photoCfg.enableBgRemoval && photoCfg.mode === mode)
    return (
      <button
        type="button"
        onClick={() => onPhotoCfgChange({ ...photoCfg, mode, enableBgRemoval: opts.enableBgRemoval ?? true })}
        aria-pressed={active}
        className={cn(
          'relative flex h-full flex-col rounded-lg border p-3 text-left transition',
          active
            ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-200'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-md',
              active
                ? 'bg-[image:var(--gradient-brand)] text-[var(--on-accent)] shadow-[var(--shadow-brand)]'
                : 'bg-slate-100 text-slate-500',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          {active ? (
            <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" /> Aktif
            </span>
          ) : (
            <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">{badge}</span>
          )}
        </div>
        <span className="mt-2 text-sm font-semibold text-slate-900">{title}</span>
        <span className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{description}</span>
      </button>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Mode & tolerance */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="icon-chip">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Hapus Latar &amp; Ganti Merah</h3>
              <p className="label-caps !text-[10px]">Pilih metode pemotongan latar foto</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {modeCard('fast', ImageIcon, 'Foto Asli', 'Pakai foto apa adanya (disarankan bila foto sudah berlatar merah).', 'Default', { active: !bgRemovalOn, enableBgRemoval: false })}
            {modeCard('fast', Zap, 'Hapus Latar Cepat', 'Hapus latar polos otomatis. Cocok untuk foto latar seragam.', 'Instan', { enableBgRemoval: true })}
            {modeCard('ai', Sparkles, 'Hapus Latar AI', 'Hasil terbaik untuk rambut/tepi. Model diunduh sekali (butuh internet).', '±40 MB', { enableBgRemoval: true })}
          </div>

          {!bgRemovalOn ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-3 text-[11px] leading-relaxed text-emerald-900">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                Mode <b>Foto Asli</b> aktif: foto tidak dipotong background-nya. Cocok untuk foto yang sudah berlatar merah.
                Gunakan slider posisi/zoom di bawah untuk merapikan pas foto.
              </span>
            </div>
          ) : isAi ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-brand-200/70 bg-brand-50/40 p-3 text-[11px] leading-relaxed text-brand-900">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
              <span>
                Mode AI memakai model ISNet di browser. Model diunduh sekali saat pertama dipakai (butuh internet), lalu berjalan
                cepat — WebGPU bila tersedia. Gunakan untuk hasil final.
              </span>
            </div>
          ) : (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="tolerance" className="text-xs font-medium text-slate-700">
                  Toleransi hapus latar
                </label>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-700">
                  {Math.round(photoCfg.tolerance)}%
                </span>
              </div>
              <input
                id="tolerance"
                type="range"
                min={0}
                max={100}
                step={1}
                value={photoCfg.tolerance}
                onChange={(event) => onPhotoCfgChange({ ...photoCfg, tolerance: Number(event.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-brand-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-slate-400">
                <span>Rendah</span>
                <span>Tinggi</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                Geser ke kanan bila masih ada sisa latar; ke kiri bila rambut atau baju ikut terhapus.
              </p>
            </div>
          )}

          {previewCutoutState?.error && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] leading-relaxed text-rose-700">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words">{previewCutoutState.error}</span>
              </div>
              <button
                type="button"
                onClick={() => previewCutoutState.reload?.()}
                className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-rose-800 hover:underline"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" /> Coba lagi
              </button>
            </div>
          )}
        </div>

        {/* Color & crop */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="icon-chip">
                <Palette className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Warna Latar &amp; Posisi Kepala</h3>
                <p className="label-caps !text-[10px]">Atur posisi paspor agar tidak kepotong</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onPhotoCfgChange({ ...DEFAULT_PHOTO_CFG })}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
              title="Kembalikan pengaturan foto ke default"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {PHOTO_COLOR_PRESETS.map((preset) => {
              const active = preset.value.toUpperCase() === photoCfg.bgColor.toUpperCase()
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onPhotoCfgChange({ ...photoCfg, bgColor: preset.value })}
                  aria-pressed={active}
                  className={cn(
                    'flex items-center gap-2 rounded-md border px-2 py-2 text-left text-[11px] font-medium transition',
                    active
                      ? 'border-brand-500 bg-brand-50/50 text-brand-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                  )}
                  title={`${preset.name} ${preset.value}`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full ring-1 ring-inset ring-black/15"
                    style={{ backgroundColor: preset.value }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{preset.name}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <ColorInput
              label="Warna kustom"
              value={photoCfg.bgColor}
              onChange={(value) => onPhotoCfgChange({ ...photoCfg, bgColor: value })}
              className="flex-1"
            />
            <div className="rounded-md bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 ring-1 ring-inset ring-slate-100">
              Warna latar diterapkan di belakang foto — bukan pada template.
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="cropY" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <Crop className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Posisi kepala di kotak foto
              </label>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-700">
                {Math.round(photoCfg.cropY * 100)}%
              </span>
            </div>
            <input
              id="cropY"
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(photoCfg.cropY * 100)}
              onChange={(event) => onPhotoCfgChange({ ...photoCfg, cropY: Number(event.target.value) / 100 })}
              className="h-1.5 w-full cursor-pointer accent-brand-600"
            />
            <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-slate-400">
              <span>Atas (kepala aman)</span>
              <span>Bawah</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Komposisi otomatis ala pas foto: ukuran kepala diseragamkan antar mahasiswa, wajah di tengah, dan kepala tidak terpotong.
              Geser untuk menambah ruang di atas kepala.
            </p>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 space-y-3">
            <label className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-700">Auto-Potong Margin Merah</span>
              <button
                type="button"
                role="switch"
                aria-checked={photoCfg.autoTrim !== false}
                onClick={() => onPhotoCfgChange({ ...photoCfg, autoTrim: !(photoCfg.autoTrim !== false) })}
                className={cn(
                  'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                  photoCfg.autoTrim !== false ? 'bg-brand-600' : 'bg-slate-200',
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition',
                    photoCfg.autoTrim !== false ? 'translate-x-4' : 'translate-x-0',
                  )}
                />
              </button>
            </label>
            <p className="-mt-1 text-[11px] leading-relaxed text-slate-500">
              Otomatis buang margin merah di pinggir foto agar pas foto memenuhi bingkai (disarankan ON).
            </p>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="photoZoom" className="text-xs font-medium text-slate-700">Zoom</label>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-700">
                  {(photoCfg.zoom ?? 1).toFixed(2)}x
                </span>
              </div>
              <input
                id="photoZoom"
                type="range"
                min={100}
                max={200}
                step={2}
                value={Math.round((photoCfg.zoom ?? 1) * 100)}
                onChange={(event) => onPhotoCfgChange({ ...photoCfg, zoom: Number(event.target.value) / 100 })}
                className="h-1.5 w-full cursor-pointer accent-brand-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-slate-400">
                <span>1.00x</span>
                <span>2.00x</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="photoOffsetY" className="text-xs font-medium text-slate-700">Geser Vertikal (Offset Y)</label>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-700">
                  {photoCfg.offsetY ?? 0}px
                </span>
              </div>
              <input
                id="photoOffsetY"
                type="range"
                min={-100}
                max={100}
                step={1}
                value={photoCfg.offsetY ?? 0}
                onChange={(event) => onPhotoCfgChange({ ...photoCfg, offsetY: Number(event.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-brand-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-slate-400">
                <span>Naik</span>
                <span>Turun</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="photoOffsetX" className="text-xs font-medium text-slate-700">Geser Horizontal (Offset X)</label>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-700">
                  {photoCfg.offsetX ?? 0}px
                </span>
              </div>
              <input
                id="photoOffsetX"
                type="range"
                min={-100}
                max={100}
                step={1}
                value={photoCfg.offsetX ?? 0}
                onChange={(event) => onPhotoCfgChange({ ...photoCfg, offsetX: Number(event.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-brand-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-slate-400">
                <span>Kiri</span>
                <span>Kanan</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Verification grid */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-slate-900">Lembar Verifikasi Kartu</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Klik kartu mana pun untuk melihat versi besar di panel pratinjau (kanan).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAi ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-600">
                  <Sparkles className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  Mode AI · per kartu
                </span>
              ) : renderState.running ? (
                <span className="inline-flex items-center gap-2 rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-brand-700">
                  <ShuffleLoader count={4} size={7} rounded={2} blockClassName="bg-brand-600" />
                  Merender {renderState.done} / {renderState.total}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatNumber(renderState.done || students.length)} dirender
                </span>
              )}
              {!isAi && (
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="btn-outline btn-sm"
                  title="Render ulang semua pratinjau"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', renderState.running && 'animate-spin')} aria-hidden="true" />
                  Render Ulang
                </button>
              )}
            </div>
          </div>

          {!isAi && renderState.running && (
            <div className="mt-3">
              <ProgressBar value={renderPercent} className="h-1" />
            </div>
          )}

          {isAi && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                Thumbnail semua kartu dinonaktifkan pada Mode AI agar tidak memperlambat browser. Klik kartu untuk memeriksa hasil AI satu
                per satu di pratinjau. Saat ekspor batch, setiap kartu tetap diproses dengan AI secara otomatis.
              </span>
            </div>
          )}

          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {FILTERS.map((item) => {
                  const active = filter === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setFilter(item.key)}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition',
                        active
                          ? 'border-transparent bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50',
                      )}
                    >
                      {item.label}
                      <span className={cn('tabular-nums', active ? 'text-white/70' : 'text-slate-400')}>{filterCounts[item.key]}</span>
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const missing = students.filter((s) => s.status === 'missing' || !s.photo)
                  if (!missing.length) {
                    notify?.('Semua mahasiswa sudah punya foto.', 'success')
                    return
                  }
                  const text = missing.map((s, i) => `${i + 1}. ${s.nama}${s.nim ? ` (${s.nim})` : ''}`).join('\n')
                  try {
                    await navigator.clipboard.writeText(text)
                    notify?.(`${missing.length} nama tanpa foto disalin.`, 'success')
                  } catch {
                    window.prompt('Salin daftar nama tanpa foto:', text)
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                title="Salin daftar mahasiswa yang belum punya foto"
              >
                Salin nama tanpa foto
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama / NIM / prodi..."
                className="input h-9 max-w-xs"
                aria-label="Cari mahasiswa di verifikasi"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} className="btn-ghost btn-sm">
                  Bersihkan
                </button>
              )}
              <span className="text-[11px] text-slate-500">{filtered.length} tampil</span>
            </div>
          </div>
        </div>

        <div
          className="max-h-[880px] overflow-auto bg-slate-50/50 p-4"
          onScroll={(event) => {
            const el = event.currentTarget
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 400) {
              setVisibleCount((count) => Math.min(filtered.length, count + 24))
            }
          }}
        >
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-xs text-slate-500">
              Tidak ada kartu pada filter ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.slice(0, visibleCount).map((student) => (
                <VerifyCard
                  key={student.id}
                  student={student}
                  thumb={thumbs[student.id]}
                  active={student.id === previewStudentId}
                  isAi={isAi}
                  onSelect={onSelectPreview}
                />
              ))}
            </div>
          )}
          {visibleCount < filtered.length && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((count) => Math.min(filtered.length, count + 24))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
              >
                Muat lebih banyak ({filtered.length - visibleCount} lagi)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
