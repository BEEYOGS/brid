# KTM Studio — Smart KTM Generator

Aplikasi web **100% client-side** untuk membuat Kartu Tanda Mahasiswa (KTM) siap cetak **300 PPI (87 × 55 mm)** secara massal: menggabungkan template kartu, data mahasiswa dari Excel, dan folder foto lokal (`data foto`) — lengkap dengan pencocokan foto otomatis, penggantian latar belakang foto, pratinjau, dan ekspor PDF/PNG/JPG.

> Tidak ada data yang diunggah ke server. Semua proses berjalan di browser Anda.

## Fitur

1. **Template & Tata Letak**
   - Template default KTM Institut Shanti Bhuana (sisi depan + sisi belakang opsional) atau unggah gambar sendiri.
   - Hanya mencetak **nilai** (`NAMA`, `PRODI`, `NIM`) — label sudah tercetak di template. Huruf kapital, Arial Bold 7 pt, `#333333`, dengan *auto-shrink* agar tidak melebihi lebar kolom.
   - Editor visual: tarik/geser foto & teks di kanvas, atau isi angka presisi (X/Y/W/H), radius, ketebalan & warna bingkai foto.
   - Simpan preset ke `localStorage`, serta **Export/Import JSON**.

2. **Data & Foto**
   - Baca `.xlsx`, `.xls`, dan `.csv` (SheetJS) dengan deteksi kolom otomatis (`NAMA`, `NIM`, `PRODI`) + pemetaan manual bila perlu.
   - Nama prodi ditampilkan tanpa kode jenjang: `S1 PGSD` → `PGSD`, `A1 Agroekoteknologi` → `Agroekoteknologi`.
   - Filter program studi dan pencarian nama/NIM.
   - Pilih folder foto lewat tombol **Pilih Folder** (`window.showDirectoryPicker`), fallback input folder, atau seret-lepas (drag & drop). Subfolder ikut dibaca dan format TIFF (termasuk CMYK) didukung.
   - Saat `npm run dev`, folder foto yang ada di root proyek (`data foto`) termuat otomatis.
   - Pencocokan otomatis: **cocok** → **perlu cek** (mirip, Dice ≥ 75%) → **tidak ditemukan**. NIM di nama file juga dipakai sebagai pencocokan pasti (didahulukan sebelum kemiripan nama). Foto bisa diganti manual per baris (pilih dari folder atau unggah).

3. **Verifikasi & Latar Foto**
   - Mode **Cepat** (flood fill cerdas + matting tepi, atur toleransi) — bekerja offline dan instan.
   - Mode **AI** (`@imgly/background-removal`, model `isnet_fp16`, untuk tepi rambut paling rapi). Model (± 40 MB) diunduh sekali saat pertama dipakai; setelah itu otomatis memakai WebGPU bila tersedia (jauh lebih cepat).
   - Warna latar dapat diatur (preset Maroon, Merah, Merah Tua, Merah Cerah, Biru, Putih) dan posisi kepala.
   - Komposisi foto otomatis ala **pas foto**: subjek dideteksi dari hasil potongan, ukuran kepala diseragamkan antar mahasiswa, wajah di tengah, dan kepala tidak terpotong. Orientasi foto (EXIF) juga dikoreksi otomatis.
   - Semua kartu dirender berurutan dengan pratinjau thumbnail dan filter status.

4. **Ekspor**
   - **ZIP PDF multi-halaman** (utama): 1 halaman per data, 87 × 55 mm landscape, 300 PPI, JPEG 0.95, opsi sisi belakang bergantian (`blkng.jpg`).
   - **ZIP PNG masal** dengan nama `NIM_NAMA_PRODI.png`.
   - **PNG / JPG tunggal** untuk mahasiswa terpilih.
   - **Lembar PDF A4 / F4** berisi banyak kartu + tanda potong (opsional).
   - Progres berjalan, bisa dibatalkan, dan ada opsi melewati kartu yang belum memiliki foto.

## Menjalankan

Prasyarat: **Node.js 18+** dan browser modern (Chrome/Edge disarankan).

```bash
npm install
npm run dev        # jalankan server pengembangan (default http://localhost:5173)
npm run build      # build produksi ke folder dist/
npm run preview    # pratinjau hasil build produksi
npm test           # jalankan unit test (node --test)
```

## Alur Pemakaian

1. **Template** — periksa tata letak default, atau unggah template sendiri lalu sesuaikan posisi foto/teks. Simpan preset bila ingin dipakai lagi.
2. **Data & Foto** — muat file Excel, lalu klik **Pilih Folder** dan arahkan ke folder `data foto` di PC Anda (berisi foto mahasiswa). Periksa ringkasan cocok / perlu cek / tidak ditemukan; perbaiki foto yang perlu secara manual.
3. **Verifikasi** — pilih Mode Cepat atau Mode AI, atur warna latar & posisi crop, lalu periksa hasil pada grid thumbnail.
4. **Ekspor** — pilih data yang akan dicetak, klik **Download ZIP (PDF Multi-Halaman)**, lalu cetak PDF pada ukuran 87 × 55 mm tanpa penskalaan (*actual size* / 100%).

Folder contoh berisi `public/sample/data-mahasiswa.xlsx` dan foto contoh dapat dimuat lewat tombol **Muat data contoh** di Langkah 2.

## Struktur Singkat

```
public/
  templates/        template default (dpn.jpg, blkng.jpg, temp-dpn.jpg)
  sample/           data contoh (Excel + foto)
src/
  App.jsx           state utama, navigasi langkah, autosave preset
  components/       UI, stepper, pratinjau, modal pemilih foto, langkah 1–4
    nyx/            komponen Nyx UI (PopText, ShuffleLoader, GlowCard, HaloRing, …)
    magic/          komponen Magic UI (BlurFade, BorderBeam, ShimmerButton, …)
  hooks/            useCutout, useImageElement
  lib/              excel, matching, folder, background, imaging, exporters, dpi, preset, utils
tests/              unit test (node --test)
```

## Privasi & Keamanan Data

Seluruh pembacaan Excel, pencocokan foto, penghapusan latar, dan pembuatan PDF/PNG dilakukan di dalam browser. Satu-satunya permintaan jaringan opsional adalah unduhan model AI dari CDN `staticimgly.com` saat Mode AI pertama kali digunakan; data mahasiswa tidak pernah dikirim ke luar.

## Catatan Teknis

- **Desain UI**: mengikuti bahasa desain repo intorma milik pengguna — Geist, netral monokrom (zinc) dengan satu aksen oranye, token CSS terang/gelap, radius 6/12/16, tipografi editorial (label mono kapital, judul rapat), dan komponen Nyx UI (`PopText`, `ShuffleLoader`, `GlowCard`, `HaloRing`, `GrainyBackground`) + Magic UI (`BlurFade`, `BorderBeam`). Prinsipnya anti-slop: tanpa gradien dekoratif berlebihan, tanpa warna pastel acak, satu aksen untuk aksi/status aktif.
- **Mode lokal otomatis**: saat `npm run dev`, server membaca folder foto di root proyek (`data foto` / `data mahasiswa`, bila ada) lewat endpoint dev `/__local-photos.json`, jadi foto langsung termuat tanpa memilih folder. Di build produksi tetap pilih folder manual.
- **Tema**: terang/gelap dengan tombol di kanan atas (default gelap, tersimpan di `localStorage`), `color-scheme` mengikuti tema.
- **Font**: Geist & Geist Mono dibundel lokal lewat `@fontsource-variable` (tidak butuh koneksi internet).
- **Performa**: pencarian tabel memakai input *uncontrolled* + debounce 180 ms (mengetik tidak me-render ulang 153 baris), grid verifikasi di-render bertahap 24 kartu dengan `React.memo`, dan library `xlsx` dimuat dinamis saat file Excel dibaca sehingga bundle awal lebih ringan (~536 kB vs ~870 kB).
- **Komponen Nyx UI**: `PopText` (judul) dan `ShuffleLoader` (indikator proses) di `src/components/nyx/`, diadaptasi dari registry [nyxui.com](https://nyxui.com) ke JavaScript + dukungan `prefers-reduced-motion`.
- **Folder foto**: dibaca rekursif (termasuk subfolder), ID foto memakai path relatif agar nama kembar tidak bertabrakan, dan format yang tidak bisa didekode browser (HEIC/HEIF) dilewati.
- **CMYK & TIFF**: JPEG CMYK otomatis dikonversi browser ke RGB saat dimuat (profil ICC tetap dihormati). TIFF — termasuk CMYK/YCCK dari Photoshop — didekode dengan UTIF lalu digambar ke kanvas RGB, jadi tetap bisa dipakai untuk kartu maupun thumbnail.
- **Header isolasi (COOP/COEP)** diatur di `vite.config.js` (dev & preview) agar `SharedArrayBuffer` aktif dan ONNX Runtime bisa memakai banyak thread. Saat hosting statis sendiri, tambahkan header yang sama bila ingin Mode AI lebih cepat.
- Mode AI otomatis memakai **WebGPU** bila browser mendukung, dan jatuh kembali ke CPU (WASM) bila tidak.
- Orientasi foto EXIF dikoreksi saat menggambar ke kanvas, sehingga foto kamera landscape (metadata rotasi) tetap tampil portrait.
- Algoritma Mode Cepat: estimasi warna latar dari tepi gambar → flood fill bertahap dengan toleransi lokal → hanya latar tersambung tepi yang dibuang → matting lembut + decontaminasi warna di tepi (tanpa garis putih/halo).
