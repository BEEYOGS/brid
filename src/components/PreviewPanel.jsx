import { AlertCircle, Image as ImageIcon, Lock, RefreshCw } from 'lucide-react'
import CardCanvas from './CardCanvas'
import { Spinner, StatusBadge } from './ui'
import { GlowCard } from './nyx/GlowCard'
import { HaloRing } from './nyx/HaloRing'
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
}) {
  const { cutout, loading, error, reload } = cutoutState
  const isFront = side === 'front'
  const noPhoto = !student?.photo

  return (
    <aside className="space-y-3">
      <GlowCard className="rounded-xl">
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-soft">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              <h2 className="label-caps !text-slate-600">Pratinjau langsung</h2>
            </div>
            <div className="inline-flex rounded-md bg-slate-100 p-0.5 font-mono text-[10px] uppercase tracking-wider">
              <button
                type="button"
                onClick={() => onSideChange('front')}
                aria-pressed={isFront}
                className={cn(
                  'rounded-sm px-2.5 py-1 transition',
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
                  'rounded-sm px-2.5 py-1 transition disabled:cursor-not-allowed disabled:opacity-40',
                  !isFront ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                )}
              >
                Belakang
              </button>
            </div>
          </div>

        <div className="p-4">
          <div
            className="relative overflow-hidden rounded-md bg-slate-100 shadow-inner ring-1 ring-black/10"
            style={{ aspectRatio: '1028 / 650' }}
          >
            {isFront ? (
              <>
                <CardCanvas
                  templateImg={frontImg}
                  cutout={noPhoto ? null : cutout}
                  student={student}
                  layout={layout}
                  photoCfg={photoCfg}
                  fontsReady={fontsReady}
                  side="front"
                  className="block h-full w-full"
                />
                {loading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/60 text-xs font-semibold text-slate-700 backdrop-blur-[1.5px]">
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
                <ImageIcon className="h-6 w-6" />
                <span className="text-xs font-medium">Sisi belakang belum diunggah</span>
              </div>
            )}

            {isFront && student?.isSample && (
              <span className="absolute left-2 top-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                Contoh data
              </span>
            )}
          </div>

          {error && isFront && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-relaxed text-rose-700">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 flex-1 break-words">{error}</span>
              </div>
              <button
                type="button"
                onClick={reload}
                className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-rose-800 hover:underline"
              >
                <RefreshCw className="h-3 w-3" /> Coba lagi
              </button>
            </div>
          )}

          <div className="mt-4 flex items-start gap-3">
            <HaloRing className="shrink-0" duration={14} thickness={1.5}>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
                {initialsOf(student?.nama)}
              </span>
            </HaloRing>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold uppercase tracking-tight text-slate-900" title={student?.nama}>
                {student?.nama || '(Tanpa Nama)'}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {student?.nim || '—'} · {student?.prodi || '—'}
              </p>
            </div>
            <StatusBadge status={student?.status || 'sample'} short />
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500">
            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            {student?.photo ? (
              <span className="truncate" title={student.photo.name}>
                {student.photo.name}
              </span>
            ) : (
              <span className="italic">Belum ada foto — placeholder dipakai</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/60 text-center">
          <div className="px-2 py-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">Ukuran</p>
            <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-700">87 × 55 mm</p>
          </div>
          <div className="px-2 py-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">Resolusi</p>
            <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-700">300 PPI</p>
          </div>
          <div className="px-2 py-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">Kanvas</p>
            <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-700">1028 × 650 px</p>
          </div>
        </div>
        </div>
      </GlowCard>

      <p className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-slate-500">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        Semua file diproses lokal di browser ini. Tidak ada data mahasiswa yang diunggah ke server.
      </p>
    </aside>
  )
}
