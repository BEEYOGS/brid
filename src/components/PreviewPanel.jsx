import { AlertCircle, Download, Image as ImageIcon, Lock, RefreshCw } from 'lucide-react'
import CardCanvas from './CardCanvas'
import { Spinner, StatusBadge } from './ui'
import { CardStage } from './magic/CardStage'
import { useImageElement } from '../hooks/useImageElement'
import { cn, initialsOf } from '../lib/utils'

export default function PreviewPanel({
  side,
  onSideChange,
  hasBack,
  frontImg,
  backImg,
  student,
  cutoutState,
  layout,
  photoCfg,
  fontsReady,
  onDownloadPreview,
  canDownload = false,
}) {
  const { cutout, loading, error, reload } = cutoutState
  const isFront = side === 'front'
  const noPhoto = !student?.photo
  const enableBgRemoval = Boolean(photoCfg?.enableBgRemoval)
  const photoImg = useImageElement(student?.photo?.url || null).img

  return (
    <aside className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_18px_36px_-24px_rgba(0,0,0,0.18)]">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            <h2 className="label-caps !text-slate-500">Pratinjau</h2>
          </div>
          <div className="inline-flex rounded-full bg-slate-100 p-0.5 font-mono text-[10px] uppercase tracking-wider">
            <button
              type="button"
              onClick={() => onSideChange('front')}
              aria-pressed={isFront}
              className={cn(
                'rounded-full px-2.5 py-1 transition',
                isFront ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              Depan
            </button>
            <button
              type="button"
              onClick={() => onSideChange('back')}
              disabled={!hasBack}
              aria-pressed={!isFront}
              title={!hasBack ? 'Unggah template sisi belakang di Langkah 1' : 'Lihat sisi belakang'}
              className={cn(
                'rounded-full px-2.5 py-1 transition disabled:cursor-not-allowed disabled:opacity-40',
                !isFront ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              Belakang
            </button>
          </div>
        </div>

        <div className="relative px-4 pb-4">
          <div aria-hidden="true" className="aurora pointer-events-none absolute inset-x-0 -top-14 h-56 opacity-60" />
          <CardStage className="relative rounded-xl">
            <div
              className="relative overflow-hidden rounded-xl bg-slate-100 ring-1 ring-black/5"
              style={{ aspectRatio: '1028 / 650' }}
            >
            {isFront ? (
              <>
                <CardCanvas
                  templateImg={frontImg}
                  cutout={enableBgRemoval && !noPhoto ? cutout : null}
                  photo={photoImg}
                  student={student}
                  layout={layout}
                  photoCfg={photoCfg}
                  fontsReady={fontsReady}
                  side="front"
                  className="block h-full w-full"
                />
                {loading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/65 text-xs font-medium text-slate-700 backdrop-blur-[1.5px]">
                    <Spinner className="h-5 w-5 text-brand-700" />
                    <span>{photoCfg.mode === 'ai' ? 'Memproses foto dengan AI…' : 'Memproses latar foto…'}</span>
                    <span className="text-[10px] font-normal text-slate-500">Hanya beberapa detik</span>
                  </div>
                )}
              </>
            ) : hasBack ? (
              <CardCanvas backImg={backImg} side="back" fontsReady={fontsReady} className="block h-full w-full" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                <ImageIcon className="h-6 w-6" aria-hidden="true" />
                <span className="text-xs font-medium">Sisi belakang belum diunggah</span>
              </div>
            )}

            {isFront && student?.isSample && (
              <span className="absolute left-2 top-2 rounded bg-slate-900/75 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white backdrop-blur">
                Contoh data
              </span>
            )}
            </div>
          </CardStage>

          {error && isFront && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] leading-relaxed text-rose-700">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words">{error}</span>
              </div>
              <button
                type="button"
                onClick={reload}
                className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-rose-800 hover:underline"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" /> Coba lagi
              </button>
            </div>
          )}

          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[11px] font-medium text-slate-600">
              {initialsOf(student?.nama)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-slate-900" title={student?.nama}>
                {student?.nama || '(Tanpa Nama)'}
              </p>
              <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wider text-slate-500">
                {student?.nim || '—'} · {student?.prodi || '—'}
              </p>
            </div>
            <StatusBadge status={student?.status || 'sample'} short />
          </div>

          <div className="mt-2 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
            <ImageIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
            {student?.photo ? (
              <span className="truncate normal-case" title={student.photo.name}>
                {student.photo.name}
              </span>
            ) : (
              <span className="italic">Belum ada foto — placeholder dipakai</span>
            )}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">Mode</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                {!photoCfg?.enableBgRemoval ? 'Foto Asli' : photoCfg?.mode === 'ai' ? 'AI Cutout' : 'Cutout Cepat'}
              </p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">Zoom</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-700">{Number(photoCfg?.zoom ?? 1).toFixed(2)}x</p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">Posisi Y</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-700">{Math.round((photoCfg?.cropY ?? 0.12) * 100)}%</p>
            </div>
          </div>

          {onDownloadPreview && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => onDownloadPreview('jpg')}
                disabled={!canDownload}
                className="btn-outline btn-sm"
                title="Unduh kartu yang sedang dipratinjau sebagai JPG"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh JPG
              </button>
              <button
                type="button"
                onClick={() => onDownloadPreview('png')}
                disabled={!canDownload}
                className="btn-ghost btn-sm"
                title="Unduh kartu yang sedang dipratinjau sebagai PNG"
              >
                PNG
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-slate-500">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        Semua file diproses lokal di browser ini. Tidak ada data mahasiswa yang diunggah ke server.
      </p>
    </aside>
  )
}
