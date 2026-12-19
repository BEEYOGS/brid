import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Info,
  Loader2,
  Move,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Upload,
} from 'lucide-react'
import CardCanvas from '../CardCanvas'
import { ColorInput, NumInput, Toggle } from '../ui'
import { ShiningCard } from '../nyx/ShiningCard'
import { CARD, PHOTO_COLOR_PRESETS, PX_PER_PT } from '../../lib/constants'
import { clamp, cn, round } from '../../lib/utils'

const FIELD_LABELS = { nama: 'NAMA', prodi: 'PRODI', nim: 'NIM' }

function TemplateAssetCard({ side, title, description, asset, img, onFile, onReset, onRemove }) {
  const inputRef = useRef(null)
  return (
    <ShiningCard className="flex flex-col gap-3 border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
      <div className="relative aspect-[1028/650] w-full shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-black/10 sm:w-[148px]">
        {asset && img ? (
          <img src={asset.src} alt={`Template ${title}`} width={1028} height={650} className="h-full w-full object-cover" />
        ) : asset ? (
          <div className="flex h-full items-center justify-center text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-slate-400">
            <ImageIcon className="h-6 w-6" />
            <span className="text-[10px] font-medium">Belum ada</span>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {asset?.isDefault ? (
            <span className="badge bg-slate-100 text-[10px] text-slate-500">Default</span>
          ) : asset ? (
            <span className="badge bg-emerald-50 text-[10px] text-emerald-700 ring-1 ring-inset ring-emerald-600/20">Kustom</span>
          ) : (
            <span className="badge bg-amber-50 text-[10px] text-amber-700 ring-1 ring-inset ring-amber-600/20">Opsional</span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{description}</p>
        <p className="mt-1 truncate text-[11px] font-medium text-slate-700" title={asset?.name || ''}>
          {asset?.name || 'Belum ada file'}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {asset ? 'Ganti Gambar' : 'Unggah Gambar'}
          </button>
          {(!asset || !asset.isDefault) && (
            <button
              type="button"
              onClick={() => onReset(side)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Pakai default
            </button>
          )}
          {side === 'back' && asset && (
            <button
              type="button"
              onClick={() => onRemove(side)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onFile(side, file)
        }}
      />
    </ShiningCard>
  )
}

export default function TemplateStep({
  templates,
  frontImg,
  backImg,
  layout,
  onLayoutChange,
  photoCfg,
  onPhotoCfgChange,
  previewStudent,
  previewCutout,
  fontsReady,
  onTemplateFile,
  onResetTemplate,
  onRemoveTemplate,
  onSavePreset,
  onResetLayout,
  onExportPreset,
  onImportPreset,
  notify,
}) {
  const [selected, setSelected] = useState('photo')
  const [dragging, setDragging] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const containerRef = useRef(null)
  const importRef = useRef(null)
  const firstRender = useRef(true)

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return undefined
    }
    setJustSaved(true)
    const timer = setTimeout(() => setJustSaved(false), 1800)
    return () => clearTimeout(timer)
  }, [layout])

  const { photo, text, fields } = layout
  const fontPx = text.sizePt * PX_PER_PT
  const textHeightPct = ((fontPx * 1.28) / CARD.height) * 100

  const updatePhoto = (patch) => {
    onLayoutChange((prev) => {
      const next = { ...prev.photo, ...patch }
      next.w = clamp(Number(next.w) || 0, 5, 100)
      next.h = clamp(Number(next.h) || 0, 5, 100)
      next.x = clamp(Number(next.x) || 0, 0, 100 - next.w)
      next.y = clamp(Number(next.y) || 0, 0, 100 - next.h)
      next.radius = clamp(Number(next.radius) || 0, 0, 120)
      next.borderWidth = clamp(Number(next.borderWidth) || 0, 0, 24)
      return { ...prev, photo: next }
    })
  }

  const updateText = (patch) => {
    onLayoutChange((prev) => {
      const nextText = { ...prev.text, ...patch }
      nextText.sizePt = clamp(Number(nextText.sizePt) || 0, 3, 24)
      nextText.maxWidth = clamp(Number(nextText.maxWidth) || 0, 10, 90)
      return { ...prev, text: nextText }
    })
  }

  const updateField = (key, patch) => {
    onLayoutChange((prev) => ({
      ...prev,
      fields: {
        ...prev.fields,
        [key]: {
          x: clamp(Number(patch.x ?? prev.fields[key].x) || 0, 0, 96),
          y: clamp(Number(patch.y ?? prev.fields[key].y) || 0, 2, 98),
        },
      },
    }))
  }

  const startDrag = (event, key, mode = 'move') => {
    if (event.button !== undefined && event.button !== 0) return
    if (event.currentTarget?.dataset?.noDrag === 'true') return
    event.preventDefault()
    event.stopPropagation()
    setSelected(key)

    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const startX = event.clientX
    const startY = event.clientY
    const snapshot = {
      photo: { ...layout.photo },
      fields: {
        nama: { ...layout.fields.nama },
        prodi: { ...layout.fields.prodi },
        nim: { ...layout.fields.nim },
      },
    }
    setDragging(true)
    const previousUserSelect = document.body.style.userSelect
    document.body.style.userSelect = 'none'

    const handleMove = (moveEvent) => {
      if (moveEvent.cancelable) moveEvent.preventDefault()
      const dx = ((moveEvent.clientX - startX) / rect.width) * 100
      const dy = ((moveEvent.clientY - startY) / rect.height) * 100

      if (key === 'photo') {
        if (mode === 'resize') {
          const w = clamp(snapshot.photo.w + dx, 8, 100 - snapshot.photo.x)
          const h = clamp(snapshot.photo.h + dy, 10, 100 - snapshot.photo.y)
          onLayoutChange((prev) => ({
            ...prev,
            photo: { ...prev.photo, w: round(w, 2), h: round(h, 2) },
          }))
        } else {
          const x = clamp(snapshot.photo.x + dx, 0, 100 - snapshot.photo.w)
          const y = clamp(snapshot.photo.y + dy, 0, 100 - snapshot.photo.h)
          onLayoutChange((prev) => ({
            ...prev,
            photo: { ...prev.photo, x: round(x, 2), y: round(y, 2) },
          }))
        }
      } else {
        const x = clamp(snapshot.fields[key].x + dx, 0, 96)
        const y = clamp(snapshot.fields[key].y + dy, 2, 98)
        onLayoutChange((prev) => ({
          ...prev,
          fields: { ...prev.fields, [key]: { x: round(x, 2), y: round(y, 2) } },
        }))
      }
    }

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
      document.body.style.userSelect = previousUserSelect
      setDragging(false)
    }

    window.addEventListener('pointermove', handleMove, { passive: false })
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
  }

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const content = await file.text()
      const payload = JSON.parse(content)
      onImportPreset(payload)
    } catch (error) {
      notify?.(`File preset tidak valid: ${error?.message || 'JSON tidak dapat dibaca'}`, 'error')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-brand-100 bg-gradient-to-r from-brand-50/90 via-white to-white p-4 shadow-sm dark:border-brand-200 dark:from-brand-50/40 dark:via-[#111113] dark:to-[#111113]">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm ring-1 ring-brand-100">
          <Info className="h-[18px] w-[18px]" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900">
            Label <span className="font-mono">NAMA :</span> <span className="font-mono">PRODI :</span>{' '}
            <span className="font-mono">NIM :</span> sudah tercetak di template
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Aplikasi hanya mencetak <strong>nilainya</strong> — Arial Bold 7 pt, warna #333333, huruf kapital — tepat di sebelah kanan
            titik dua. Tarik elemen di kanvas untuk mengatur posisi, atau isi angka presisi di bawah.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TemplateAssetCard
          side="front"
          title="Sisi Depan"
          description="Wajib. Gunakan dpn.jpg (bersih) agar foto & teks dinamis tampil di atasnya."
          asset={templates.front}
          img={frontImg}
          onFile={onTemplateFile}
          onReset={onResetTemplate}
          onRemove={onRemoveTemplate}
        />
        <TemplateAssetCard
          side="back"
          title="Sisi Belakang"
          description="Opsional. blkng.jpg untuk cetak bolak-balik (BRIZZI)."
          asset={templates.back}
          img={backImg}
          onFile={onTemplateFile}
          onReset={onResetTemplate}
          onRemove={onRemoveTemplate}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900">Editor Tata Letak</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">Klik &amp; tarik kotak foto atau teks langsung di atas kartu.</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onSavePreset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Preset
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={onExportPreset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={onResetLayout}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </button>
            <input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />
          </div>
        </div>

        <div className="px-4 pb-4 pt-3 sm:px-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 font-medium text-slate-600">
              <Move className="h-3.5 w-3.5 text-brand-700" />
              {dragging ? 'Melepas posisi…' : 'Tarik elemen untuk memindahkan · tarik sudut kotak foto untuk mengubah ukuran'}
            </div>
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[11px] font-semibold transition',
                justSaved ? 'text-emerald-600' : 'text-slate-400',
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {justSaved ? 'Tersimpan otomatis' : 'Auto-save aktif'}
            </span>
          </div>

          <div className="mx-auto max-w-[880px]">
            <div
              ref={containerRef}
              className="relative select-none overflow-hidden rounded-xl bg-slate-200 shadow-xl ring-1 ring-black/10"
              style={{ aspectRatio: `${CARD.width} / ${CARD.height}`, touchAction: 'none' }}
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) setSelected(null)
              }}
            >
              <CardCanvas
                templateImg={frontImg}
                cutout={previewStudent?.photo ? previewCutout : null}
                student={previewStudent}
                layout={layout}
                photoCfg={photoCfg}
                fontsReady={fontsReady}
                side="front"
                className="block h-full w-full"
              />

              {/* Overlay kotak foto */}
              <div
                role="button"
                tabIndex={0}
                aria-label="Kotak foto: tarik untuk memindahkan"
                onPointerDown={(event) => startDrag(event, 'photo', 'move')}
                className={cn(
                  'absolute cursor-move rounded-[5px] outline-2 outline-offset-2 transition-[outline-color]',
                  selected === 'photo' ? 'outline outline-blue-500' : 'outline outline-transparent hover:outline-blue-400/80',
                )}
                style={{
                  left: `${photo.x}%`,
                  top: `${photo.y}%`,
                  width: `${photo.w}%`,
                  height: `${photo.h}%`,
                  touchAction: 'none',
                }}
              >
                <span
                  className={cn(
                    'pointer-events-none absolute -top-[22px] left-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none shadow-sm transition',
                    selected === 'photo' ? 'bg-blue-600 text-white' : 'bg-white/95 text-slate-600 opacity-0',
                  )}
                >
                  Kotak Foto
                </span>
                {selected === 'photo' && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Ubah ukuran kotak foto"
                    title="Tarik untuk mengubah ukuran"
                    onPointerDown={(event) => startDrag(event, 'photo', 'resize')}
                    className="absolute -bottom-1.5 -right-1.5 h-4 w-4 cursor-nwse-resize rounded-[5px] border-2 border-blue-600 bg-white shadow-md transition hover:scale-110"
                    style={{ touchAction: 'none' }}
                  />
                )}
              </div>

              {/* Overlay teks nilai */}
              {['nama', 'prodi', 'nim'].map((key) => {
                const active = selected === key
                return (
                  <div
                    key={key}
                    role="button"
                    tabIndex={0}
                    aria-label={`Teks ${FIELD_LABELS[key]}: tarik untuk memindahkan`}
                    onPointerDown={(event) => startDrag(event, key, 'move')}
                    className={cn(
                      'absolute cursor-move rounded-md border border-dashed transition-colors',
                      active
                        ? 'border-blue-500 bg-blue-500/10'
                        : 'border-transparent hover:border-blue-400/80 hover:bg-blue-400/5',
                    )}
                    style={{
                      left: `${fields[key].x}%`,
                      top: `${fields[key].y - textHeightPct / 2}%`,
                      width: `${text.maxWidth}%`,
                      height: `${textHeightPct}%`,
                      touchAction: 'none',
                    }}
                  >
                    <span
                      className={cn(
                        'pointer-events-none absolute -top-[20px] left-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none shadow-sm transition',
                        active ? 'bg-blue-600 text-white' : 'bg-white/95 text-slate-600 opacity-0',
                      )}
                    >
                      {FIELD_LABELS[key]}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
          <p className="mt-2.5 text-center text-[11px] text-slate-400">
            Pratinjau kanvas 1028 × 650 px (300 PPI) — hasil ekspor identik dengan tampilan ini.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Kotak Foto</h3>
              <p className="text-[11px] text-slate-500">Posisi, ukuran, sudut, bingkai &amp; warna latar</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <NumInput label="X" suffix="%" value={photo.x} min={0} max={100 - photo.w} onChange={(value) => updatePhoto({ x: value })} />
            <NumInput label="Y" suffix="%" value={photo.y} min={0} max={100 - photo.h} onChange={(value) => updatePhoto({ y: value })} />
            <NumInput label="Lebar" suffix="%" value={photo.w} min={5} max={100 - photo.x} onChange={(value) => updatePhoto({ w: value })} />
            <NumInput label="Tinggi" suffix="%" value={photo.h} min={5} max={100 - photo.y} onChange={(value) => updatePhoto({ h: value })} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <NumInput label="Radius sudut" suffix="px" step={1} value={photo.radius} min={0} max={120} onChange={(value) => updatePhoto({ radius: value })} />
            <NumInput label="Tebal bingkai" suffix="px" step={1} value={photo.borderWidth} min={0} max={24} onChange={(value) => updatePhoto({ borderWidth: value })} />
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <ColorInput
              label="Warna Bingkai"
              value={photo.borderColor}
              onChange={(value) => updatePhoto({ borderColor: value })}
              compact
            />
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <ColorInput
              label="Warna Latar Foto"
              value={photoCfg.bgColor}
              onChange={(value) => onPhotoCfgChange({ ...photoCfg, bgColor: value })}
              presets={PHOTO_COLOR_PRESETS}
            />
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Default maroon <span className="font-mono font-semibold text-slate-700">#9E2226</span>. Bisa juga diubah cepat di Langkah 3.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Type className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Teks Nilai</h3>
              <p className="text-[11px] text-slate-500">Arial Bold {text.sizePt} pt · {text.color} · uppercase</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <NumInput
              label="Ukuran font"
              suffix="pt"
              step={0.5}
              value={text.sizePt}
              min={3}
              max={24}
              onChange={(value) => updateText({ sizePt: value })}
            />
            <NumInput
              label="Lebar maks."
              suffix="%"
              step={1}
              value={text.maxWidth}
              min={10}
              max={90}
              onChange={(value) => updateText({ maxWidth: value })}
            />
            <ColorInput label="Warna Teks" value={text.color} onChange={(value) => updateText({ color: value })} compact />
          </div>
          <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
            <Toggle
              checked={text.autoShrink}
              onChange={(value) => updateText({ autoShrink: value })}
              label="Auto-shrink teks panjang"
              description="Font mengecil otomatis bila nama melebihi lebar maksimum."
            />
            <Toggle
              checked={text.uppercase}
              onChange={(value) => updateText({ uppercase: value })}
              label="Huruf kapital (UPPERCASE)"
              description="Tampilkan semua nilai dalam huruf besar."
            />
          </div>
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="label !mb-0">Posisi value</span>
              <span className="text-[10px] font-medium text-slate-400">X / Y (%)</span>
            </div>
            <div className="space-y-2">
              {['nama', 'prodi', 'nim'].map((key) => (
                <div key={key} className="grid grid-cols-[48px_1fr_1fr] items-center gap-2">
                  <span className="text-[11px] font-bold tracking-wide text-slate-600">{FIELD_LABELS[key]}</span>
                  <NumInput
                    value={fields[key].x}
                    min={0}
                    max={96}
                    suffix="%"
                    onChange={(value) => updateField(key, { x: value })}
                    inputClassName="py-1 text-xs"
                  />
                  <NumInput
                    value={fields[key].y}
                    min={2}
                    max={98}
                    suffix="%"
                    onChange={(value) => updateField(key, { y: value })}
                    inputClassName="py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            7 pt = <span className="font-semibold text-slate-700">{(7 * PX_PER_PT).toFixed(2)} px</span> pada kanvas 300 PPI. Teks yang
            melebihi lebar maksimum akan dipotong aman agar tidak menabrak garis diagonal.
          </p>
        </div>
      </div>
    </div>
  )
}
