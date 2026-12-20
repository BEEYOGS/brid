import {
  BadgeCheck,
  CheckCircle2,
  Database,
  Download,
  LayoutTemplate,
  Lock,
  Sparkles,
} from 'lucide-react'
import { Modal } from './ui'

const STEPS = [
  {
    icon: LayoutTemplate,
    title: '1. Template & Tata Letak',
    text: 'Template dpn.jpg (dan blkng.jpg) sudah tersedia. Tarik kotak foto atau teks NAMA/PRODI/NIM di kanvas, atau isi angka presisi. Preset tersimpan otomatis di browser dan bisa diekspor sebagai JSON.',
  },
  {
    icon: Database,
    title: '2. Data & Folder Foto',
    text: 'Unggah file Excel (atau muat data contoh), lalu pilih folder berisi foto mahasiswa di PC Anda. Sistem mencocokkan nama otomatis: exact (hijau), sebagian/fuzzy/duplikat (kuning), atau tidak ditemukan (merah).',
  },
  {
    icon: BadgeCheck,
    title: '3. Verifikasi & Latar Foto',
    text: 'Pilih Mode Cepat (latar studio polos, instan) atau Mode AI (tepi rambut paling rapi, disarankan untuk hasil cetak), atur toleransi, warna latar merah, dan posisi kepala. Komposisi foto otomatis ala pas foto: kepala seragam, wajah di tengah.',
  },
  {
    icon: Download,
    title: '4. Generate & Download',
    text: 'Klik Download ZIP (PDF Multi-Halaman 300 PPI). 152 mahasiswa = 152 halaman PDF (atau 304 bila sisi belakang disertakan). Tersedia juga PNG tunggal, batch PNG dalam ZIP, dan lembar cetak A4/F4.',
  },
]

export default function HelpModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Panduan Singkat KTM Studio"
      subtitle="Alur kerja 4 langkah — semua proses berjalan lokal di browser."
      icon={<Sparkles className="h-5 w-5" />}
      maxWidth="max-w-xl"
      footer={
        <button type="button" onClick={onClose} className="btn-primary">
          <CheckCircle2 className="h-4 w-4" />
          Mengerti
        </button>
      }
    >
      <div className="space-y-4">
        <ol className="space-y-4">
          {STEPS.map((item, index) => (
            <li key={item.title} className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white font-mono text-[10px] tabular-nums text-slate-500">
                0{index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900">{item.title.replace(/^\d+\.\s*/, '')}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="rounded-lg border border-slate-200 bg-white p-3.5">
          <p className="label-caps">Pintasan keyboard</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
            {[
              ['Ctrl/⌘ K', 'Command palette'],
              ['Alt ← / →', 'Langkah sebelumnya / berikutnya'],
              ['?', 'Buka / tutup panduan'],
              ['Esc', 'Tutup dialog'],
            ].map(([key, description]) => (
              <div key={key} className="contents">
                <dt>
                  <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                    {key}
                  </kbd>
                </dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-lg border border-amber-200/70 bg-amber-50/50 p-3.5 text-[11px] leading-relaxed text-amber-900">
          <p className="font-semibold">Catatan penting</p>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>
              Label <span className="font-mono">NAMA :</span>, <span className="font-mono">PRODI :</span>, dan{' '}
              <span className="font-mono">NIM :</span> sudah tercetak di template — aplikasi hanya menggambar nilainya.
            </li>
            <li>Spesifikasi cetak: 87 × 55 mm (landscape), kanvas 1028 × 650 px = 300 PPI, Arial Bold 7 pt, warna #333333.</li>
            <li>
              Foto <strong>CMYK</strong> (JPEG/TIFF hasil simpan Photoshop) otomatis dikonversi ke RGB saat dimuat. Format foto yang didukung:
              JPG, PNG, WEBP, BMP, GIF, AVIF, dan TIFF. HEIC/HEIF dari iPhone belum didukung.
            </li>
            <li>
              Mode AI mengunduh model segmentasi sekali saat pertama dipakai (butuh internet), lalu berjalan cepat dengan WebGPU bila
              tersedia. Gunakan Mode AI untuk ekspor final, Mode Cepat untuk pratinjau instan.
            </li>
            <li>Kartu tanpa foto tetap dapat diekspor dengan placeholder, atau dilewati lewat opsi di Langkah 4.</li>
          </ul>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-100">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>
            <strong className="text-slate-800">Privasi terjamin.</strong> Data Excel, foto mahasiswa, dan hasil kartu tidak pernah dikirim ke
            server mana pun. Semua pemrosesan dilakukan di browser ini.
          </span>
        </div>
      </div>
    </Modal>
  )
}
