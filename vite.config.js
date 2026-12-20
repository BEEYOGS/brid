import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Header ini mengaktifkan SharedArrayBuffer sehingga ONNX Runtime (Mode AI)
// dapat memakai multi-thread WASM → pemrosesan AI jauh lebih cepat.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'cross-origin',
}

const LOCAL_PHOTO_DIRS = ['data foto', 'data mahasiswa']
const PHOTO_EXT = /\.(jpe?g|png|webp|bmp|gif|avif|tiff?)$/i

/**
 * Dev-only: beri tahu aplikasi folder foto lokal yang sudah ada di proyek
 * (mis. "data foto") agar tidak perlu memilih folder manual saat `npm run dev`.
 * Vite memang menyajikan file dari root proyek, jadi fotonya bisa dimuat langsung.
 */
function localPhotoFolderPlugin() {
  return {
    name: 'ktm-local-photo-folder',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__local-photos.json', (req, res) => {
        let payload = null
        for (const dirName of LOCAL_PHOTO_DIRS) {
          const dir = path.join(server.config.root, dirName)
          if (!fs.existsSync(dir)) continue
          const files = fs
            .readdirSync(dir)
            .filter((f) => PHOTO_EXT.test(f))
            .sort((a, b) => a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' }))
          if (files.length) {
            payload = { folder: dirName, files }
            break
          }
        }
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify(payload))
      })
    },
  }
}

const buildStamp = new Date().toLocaleString('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

export default defineConfig({
  plugins: [react(), localPhotoFolderPlugin()],
  define: { __BUILD_STAMP__: JSON.stringify(buildStamp) },
  server: { port: 5173, headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  build: { chunkSizeWarningLimit: 4000 },
})
