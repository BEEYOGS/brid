import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, RefreshCw, Search, Upload } from 'lucide-react'
import { Modal } from './ui'
import PhotoPreviewImage from './PhotoPreviewImage'
import { cn } from '../lib/utils'
import { normalizeName } from '../lib/matching'

export default function PhotoPickerModal({ open, onClose, student, photos, onSelect, onUpload }) {
  const [search, setSearch] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    if (open) setSearch('')
  }, [open, student?.id])

  const query = normalizeName(search)
  const filtered = query ? photos.filter((p) => p.norm.includes(query) || normalizeName(p.name).includes(query)) : photos
  const currentId = student?.photo?.id || null

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !onUpload) return
    setUploading(true)
    try {
      await onUpload(file)
      onClose?.()
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pilih Foto Mahasiswa"
      subtitle={student ? `${student.nama || '(Tanpa Nama)'} · ${student.nim || '—'}` : ''}
      icon={<ImageIcon className="h-5 w-5" />}
      maxWidth="max-w-3xl"
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama file foto…"
            aria-label="Cari foto"
            className="input pl-9"
            autoFocus
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Mengunggah…' : 'Upload Manual'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          {filtered.length} dari {photos.length} foto di folder &amp; upload manual
        </span>
        {student?.status === 'manual' && (
          <button
            type="button"
            onClick={() => {
              onSelect?.(null)
              onClose?.()
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
          >
            <RefreshCw className="h-3 w-3" />
            Kembalikan ke pencocokan otomatis
          </button>
        )}
      </div>

      {photos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
          Belum ada foto. Pilih folder foto mahasiswa di Langkah 2, atau upload manual di sini.
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
          Tidak ada file foto yang cocok dengan &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((photo) => {
            const active = photo.id === currentId
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => {
                  onSelect?.(photo.id)
                  onClose?.()
                }}
                className={cn(
                  'group overflow-hidden rounded-xl border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md',
                  active ? 'border-brand-600 ring-2 ring-brand-200' : 'border-slate-200 hover:border-slate-300',
                )}
                title={photo.name}
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-slate-100">
                  <PhotoPreviewImage
                    photo={photo}
                    alt={photo.name}
                    className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
                    fallbackClassName="h-full w-full text-slate-300"
                  />
                  {photo.source === 'manual' && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-sky-600/90 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                      Manual
                    </span>
                  )}
                  {active && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-brand-700 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
                      Dipakai
                    </span>
                  )}
                </div>
                <div className="px-2 py-1.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-slate-700">{photo.base}</p>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
