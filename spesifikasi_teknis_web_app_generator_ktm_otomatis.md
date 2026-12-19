# Product & Technical Specification: Smart KTM Generator Web App

## 1. Deskripsi Proyek

Aplikasi web lokal (*client-side web app* berbasis browser modern seperti Chrome/Edge) untuk men-generate Kartu Tanda Mahasiswa (KTM) secara massal dan otomatis. Aplikasi ini menggabungkan **template desain kartu resmi**, **data mahasiswa dari file Excel (`.xlsx`)**, dan **foto mahasiswa dari 1 folder lokal di PC bernama `data mahasiswa`**.

Sistem akan **otomatis menarik dan mencocokkan foto berdasarkan kesamaan Nama** di Excel dengan nama file foto di dalam folder `data mahasiswa`, mengubah latar belakang foto menjadi merah secara otomatis (*client-side*), dan mengekspornya dalam ukuran presisi siap cetak.

## 2. Referensi Template & Spesifikasi Ukuran Kartu

### A. Aset Template Resmi

Aplikasi harus mendukung unggahan aset template berikut (atau disematkan sebagai *default preset*):

1. **Sisi Depan Bersih (`dpn.jpg`):** Direkomendasikan sebagai background utama. Aplikasi akan menggambar **kotak berbingkai hitam + foto berlatar merah** secara dinamis di atasnya.

2. **Sisi Depan Referensi (`temp dpn.jpg`):** Memiliki kotak merah berbingkai hitam sebagai acuan posisi (*guide*).

3. **Sisi Belakang (`blkng.jpg`):** Desain statis BRIZZI (opsional untuk disertakan saat ekspor PDF bolak-balik).

> **Penting untuk AI Agent:** Pada `dpn.jpg` dan `temp dpn.jpg`, teks label statis **`NAMA :`**, **`PRODI :`**, dan **`NIM :`** **SUDAH TERCETAK DI TEMPLATE**. Oleh karena itu, aplikasi **TIDAK BOLEH** mencetak ulang kata `NAMA :`, `PRODI :`, atau `NIM :`—cukup cetak **nilainya (value)** saja tepat di sebelah kanan tanda titik dua (`:`).

### B. Ukuran & Resolusi Cetak

* **Orientasi:** Landscape

* **Ukuran Fisik:** Lebar $8,7\text{ cm} \times$ Tinggi $5,5\text{ cm}$ (rasio aspek $\approx 1,58 : 1$).

* **Resolusi Cetak (Export DPI):** Minimal $300\text{ DPI}$.

  * Dimensi kanvas cetak ($300\text{ DPI}$):
    $$
    \text{Lebar} = \frac{8,7}{2,54} \times 300 \approx 1028\text{ px}, \quad \text{Tinggi} = \frac{5,5}{2,54} \times 300 \approx 650\text{ px}
    $$

  * *Rekomendasi:* Gunakan kanvas internal beresolusi tinggi ($1028 \times 650\text{ px}$ atau kelipatan $2\times$ yaitu $2056 \times 1300\text{ px}$ untuk ketajaman teks maksimal).

### C. Tipografi & Warna Teks (Sisi Depan)

* **Font Family:** `Arial, sans-serif`

* **Font Weight:** `Bold` (`700`)

* **Font Size:** `7pt` (ukuran fisik cetak)

  * Kalkulasi ukuran font pada kanvas $300\text{ DPI}$ ($1\text{ pt} = \frac{1}{72}\text{ inch}$):
    $$
    \text{Ukuran px (300 DPI)} = \frac{7}{72} \times 300 \approx 29,17\text{ px}
    $$

  * *(Jika menggunakan kanvas skala $2\times$ yaitu $2056 \times 1300\text{ px}$, maka gunakan $\approx 58,3\text{ px}$ agar hasil cetaknya tetap tepat `7pt`).*

* **Warna Teks:** Abu-abu gelap / arang (`#333333`) agar serasi dengan warna label `NAMA :`, `PRODI :`, `NIM :` pada template.

* **Format Teks:** *UPPERCASE* (huruf kapital semua).

### D. Estimasi Koordinat Default (Berdasarkan `temp dpn.jpg`)

Gunakan satuan **persentase dari lebar ($W$) & tinggi ($H$) kanvas** sebagai nilai *default* agar presisi di resolusi mana pun (tetap bisa digeser manual via *editor*):

| Elemen | Properti | Nilai Default (Persentase) | Keterangan | 
| ----- | ----- | ----- | ----- | 
| **Kotak Foto** | `x`, `y` | `x: 5.7%`, `y: 38.2%` | Posisi sudut kiri atas bingkai foto | 
|  | `width`, `height` | `w: 18.0%`, `h: 35.8%` | Rasio pas foto portrait + rounded corner | 
|  | `borderRadius` | `~12px` (pada $1028\text{ px}$ lebar) | Sudut membulat | 
|  | `border` | `4px solid #2B2B2B` | Bingkai hitam/abu tua sesuai template | 
|  | `bgColor` | `#A31C24` / `#DB1514` | Default merah pas foto (bisa diubah via color picker) | 
| **Value NAMA** | `x`, `y` | `x: 41.2%`, `y: 43.2%` | Tepat di sebelah kanan `:` baris pertama | 
| **Value PRODI** | `x`, `y` | `x: 41.2%`, `y: 49.0%` | Tepat di sebelah kanan `:` baris kedua | 
| **Value NIM** | `x`, `y` | `x: 41.2%`, `y: 54.8%` | Tepat di sebelah kanan `:` baris ketiga | 

*(Gunakan `maxWidth: 42%` dari lebar kanvas pada teks agar jika ada nama sangat panjang tidak menabrak garis diagonal kuning/merah di sisi kanan).*

## 3. Arsitektur & Struktur Data Input (Folder `data mahasiswa`)

### A. File Excel (`DATA MAHASISWA ANGKATAN 2026.xlsx`)

* Mendukung pembacaan file `.xlsx` / `.csv` menggunakan library **`SheetJS` (`xlsx`)**.

* Otomatis mendeteksi kolom minimal (tidak *case-sensitive*):

  * `NAMA` / `NAMA LENGKAP`

  * `NIM` / `NPM`

  * `PRODI` / `PROGRAM STUDI` / `JURUSAN`

* Sediakan antarmuka **Column Mapping** sederhana jika nama header di Excel berbeda.

* Sediakan **Filter per Prodi** dan **Search Bar** di tabel data mahasiswa sebelum di-generate.

### B. 1 Folder Tunggal: `data mahasiswa`

Gunakan **`File System Access API` (`window.showDirectoryPicker()`)** dengan *fallback* `<input type="file" webkitdirectory multiple />`. Pengguna cukup memilih **1 folder bernama `data mahasiswa`** yang berisi seluruh file foto mahasiswa yang namanya sudah disesuaikan dengan Excel:

```
📁 data mahasiswa/
├── Cherin Atira.jpg
├── Cornelia Larasati.jpg
├── Cornelis.jpg
├── Gosyen Nekezya.jpg
├── Irgi.jpg
├── Marsanda.jpg
├── Meigie Gofrans Putra Sakti.jpg
├── Nopri.jpg
├── Rakmi Savitri.jpg
└── Riska.jpg
```

*(Tampilkan petunjuk jelas di UI: "Pilih folder `data mahasiswa` di PC Anda").*

### C. Algoritma Auto-Match Nama (Excel $\leftrightarrow$ File Foto di `data mahasiswa`)

Setiap baris nama di Excel akan otomatis dicari dan dicocokkan dengan nama file foto di dalam folder `data mahasiswa` (setelah menghapus ekstensi `.jpg`, `.jpeg`, `.png`, `.webp` dan menormalkan spasi ganda serta *case-insensitive* / mengabaikan huruf besar-kecil). Gunakan prioritas pencocokan berikut:

1. **Exact Match (Prioritas Utama — Sama Persis):** `Cherin Atira` $\leftrightarrow$ `Cherin Atira.jpg` (100% cocok).

2. **Contains / StartsWith Match (Cadangan — Nama Sebagian):** Contoh `Cornelis Andreas` di Excel $\leftrightarrow$ `Cornelis.jpg` di folder.

3. **Fuzzy Match (Cadangan — Toleransi Typo $\ge 75\%$):** Mengatasi salah ketik 1–2 huruf jika ada perbedaan kecil antara Excel dan nama file.

4. **Indikator & Koreksi Cepat di Tabel:**

   * 🟢 **Cocok Otomatis (Exact):** Foto dari folder `data mahasiswa` langsung terpasang + tampil *thumbnail*.

   * 🟡 **Perlu Cek (Partial/Fuzzy / Duplikat):** Menampilkan nama file yang dicocokkan agar user bisa konfirmasi cepat.

   * 🔴 **Tidak Ditemukan:** Sediakan tombol *dropdown pilih foto dari folder `data mahasiswa`* atau *upload manual* langsung di baris tersebut.

## 4. Fitur Canggih (Core Features)

### 1. Auto-Remove Background & Ganti Latar Merah (Client-Side AI)

* **Dual Mode (Cepat vs AI):**

  * **Mode Cepat (Color Key / Flood Fill):** Menghapus warna latar terang/putih polos dengan *slider* toleransi (*threshold*).

  * **Mode AI (Deep Learning Segmentation):** Menggunakan **`@mediapipe/selfie_segmentation`** atau **`@imgly/background-removal`** untuk hasil potongan rambut super rapi.

* **Custom Background Color:** Default merah maroon/pas foto sesuai template (`#9E2226` atau `#DB1514`), dilengkapi *color picker*.

* **Smart Headshot Cropping:** *Auto-crop* rasio kotak foto dengan posisi subjek di tengah atas (*object-fit: cover; object-position: top center*) agar kepala tidak pernah terpotong.

### 2. Visual Template & Layout Editor (Drag & Drop)

* Memuat template `dpn.jpg` secara default (dengan tombol ganti template jika nanti ada revisi desain).

* Kanvas interaktif untuk mengatur posisi elemen dengan *drag-and-drop* atau input angka presisi (`X`, `Y`, `Width`, `Height`):

  * Kotak Foto (bisa atur `border-radius`, warna & ketebalan `border`).

  * Blok Teks *Value* (`NAMA`, `PRODI`, `NIM`) dengan pengaturan default **`Arial Bold 7pt`**, warna `#333333`, serta opsi **Auto-Shrink Text** (font otomatis mengecil jika nama terlalu panjang).

* **Simpan Preset:** Simpan pengaturan koordinat ke `localStorage` atau *Export/Import Konfigurasi JSON*.

### 3. Batch Processing & Export Siap Cetak

* **Preview Real-time:** Klik baris mana pun di tabel Excel untuk langsung melihat pratinjau KTM jadi (depan & belakang).

* **Opsi Export:**

  1. **Download Single (PNG/JPG):** Untuk cetak satuan/revisi.

  2. **Batch Download All as `.ZIP` (`JSZip`):** Format nama file otomatis: `NIM_NAMA_PRODI.png` (misal: `2200304005_DEALMUS_TI.png`).

  3. **Export PDF Siap Cetak (`jsPDF`):** Menyusun kartu otomatis di atas kertas **A4** / **F4** dengan garis potong (*crop marks*), atau 1 halaman per kartu ukuran tepat $8,7 \times 5,5\text{ cm}$ (mendukung opsi sertakan halaman belakang `blkng.jpg` untuk printer ID Card bolak-balik).

## 5. Rekomendasi Tech Stack (Untuk AI Agent)

100% *Client-Side* (data & foto mahasiswa aman di komputer lokal):

* **Framework:** React (Vite) + Tailwind CSS (`lucide-react`).

* **Excel Parser:** `xlsx` (SheetJS).

* **Folder Reader:** Native Browser `File System Access API` + fallback `<input type="file" webkitdirectory multiple />`.

* **Background Removal:** `@mediapipe/selfie_segmentation` (atau `@imgly/background-removal`) + Custom Canvas Color Keying.

* **Canvas Rendering:** HTML5 `<canvas>` 2D API (300 DPI).

* **Export:** `jszip` + `file-saver` & `jspdf`.

## 6. Panduan Alur Kerja Pengguna (UX Flow)

1. **Step 1 — Setup Template:** Upload `dpn.jpg` (dan `blkng.jpg` jika perlu cetak bolak-balik) -> posisi kotak foto & teks *value* otomatis terpasang sesuai preset, bisa digeser tipis jika perlu.

2. **Step 2 — Load Data & Folder `data mahasiswa`:** Upload `DATA MAHASISWA ANGKATAN 2026.xlsx` dan pilih folder **`data mahasiswa`** di PC $\rightarrow$ sistem otomatis mencari & mencocokkan semua foto berdasarkan kesamaan nama.

3. **Step 3 — Verifikasi Cepat:** Cek tabel status (🟢/🟡/🔴), sesuaikan *slider* latar merah.

4. **Step 4 — Generate & Download:** Klik **Export ZIP (PNG 300 DPI)** atau **Export PDF Siap Cetak**.

## 7. Checklist Kualitas & Edge Cases untuk AI Agent

* Tunggu font termuat (`document.fonts.ready`) sebelum merender kanvas batch export.

* Tangani nama panjang dengan mekanisme **Auto-Scale Font** agar tidak melewati batas `maxWidth` (tidak menabrak garis diagonal kuning/merah).

* Gunakan **Progress Bar** dan pemrosesan *asynchronous* (`async/await` per item) saat batch export agar browser tidak *freeze*.

* Pastikan gambar di-crop proporsional (tidak gepeng / *stretched*).
## 8. Catatan Implementasi (revisi terbaru)

Revisi berikut disetujui saat pengembangan dan menggantikan detail terkait di atas:

1. **Nama prodi tanpa kode jenjang** — `S1 PGSD` ditampilkan sebagai `PGSD`, `A1 Agroekoteknologi` menjadi `Agroekoteknologi`. Berlaku di tabel, filter, pratinjau, nama file ekspor, dan teks pada kartu.
2. **Logika pas foto** untuk penempatan foto:
   - Orientasi EXIF dikoreksi otomatis sebelum digambar.
   - Subjek dideteksi dari hasil pemotongan latar (profil lebar baris → leher & lebar kepala), lalu **tinggi kepala diseragamkan** antar mahasiswa (± 58% tinggi kotak foto), wajah di tengah horizontal, dan ada ruang di atas kepala.
   - Slider "Posisi kepala" menambah ruang di atas kepala (0–25% tinggi kotak).
3. **Penghapusan latar yang lebih rapi:**
   - *Mode Cepat*: estimasi warna latar dari tepi gambar, flood fill bertahap (toleransi lokal) dengan batas jarak ke warna latar, hanya latar tersambung tepi yang dibuang, lalu matting lembut + decontaminasi warna (menghilangkan garis putih/halo).
   - *Mode AI*: ISNet `isnet_fp16` via `@imgly/background-removal`, otomatis memakai WebGPU bila tersedia (fallback CPU), plus decontaminasi tepi hasil AI.
   - Cropping foto proporsional (tidak gepeng) tetap dijamin.
4. **Folder foto & format**:
   - Folder dibaca rekursif (subfolder ikut), ID foto memakai path relatif agar nama kembar tidak bertabrakan.
   - TIFF (termasuk CMYK/YCCK) didekode dengan UTIF lalu dikonversi ke kanvas RGB; JPEG CMYK otomatis dikonversi browser ke RGB (profil ICC dihormati bila ada). HEIC/HEIF tetap dilewati.
   - Saat mode pengembangan, folder `data foto` di root proyek termuat otomatis lewat endpoint dev `/__local-photos.json`.
5. **Desain UI** mengikuti repo intorma pengguna: font Geist, palet monokrom zinc + aksen oranye, mode terang/gelap (default gelap), radius 6/12/16, serta komponen Nyx UI (PopText, ShuffleLoader, GlowCard, HaloRing) dan Magic UI (BlurFade, BorderBeam).
