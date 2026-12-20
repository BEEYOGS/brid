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
      initialFocus="#photo-search"
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="photo-search"
            type="text"
            name="photoSearch"
            autoComplete="off"
            spellCheck={false}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama file foto…"
            aria-label="Cari foto"
            className="input pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="btn-outline btn-sm"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {uploading ? 'Mengunggah…' : 'Upload Manual'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Upload foto manual" onChange={handleUpload} />
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
        <span>
          {filtered.length} / {photos.length} foto · folder &amp; manual
        </span>
        {student?.status === 'manual' && (
          <button
            type="button"
            onClick={() => {
              onSelect?.(null)
              onClose?.()
            }}
            className="inline-flex items-center gap-1.5 font-medium normal-case text-brand-700 hover:underline"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Kembalikan ke pencocokan otomatis
          </button>
        )}
      </div>

      {photos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
          Belum ada foto. Pilih folder foto mahasiswa di Langkah 2, atau upload manual di sini.
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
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
                  'group overflow-hidden rounded-lg border bg-white text-left transition hover:-translate-y-0.5 hover:shadow-sm',
                  active ? 'border-brand-500 ring-1 ring-brand-300' : 'border-slate-200 hover:border-brand-300',
                )}
                title={photo.name}
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-slate-100">
                  <PhotoPreviewImage
                    photo={photo}
                    alt={photo.name}
                    width={300}
                    height={400}
                    className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
                    fallbackClassName="h-full w-full text-slate-300"
                  />
                  {photo.source === 'manual' && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white">
                      Manual
                    </span>
                  )}
                  {active && (
                    <span className="absolute right-1.5 top-1.5 rounded bg-brand-600 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white shadow">
                      Dipakai
                    </span>
                  )}
                </div>
                <div className="px-2 py-1.5">
                  <p className="line-clamp-2 text-[11px] font-medium leading-snug text-slate-700">{photo.base}</p>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
