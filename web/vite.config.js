import { firmwareSource } from './firmware.js'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { readFileSync, readdirSync } from 'node:fs'

// firmware/bin/*.bin dosyalarını base64 olarak sunan sanal modül. Barındırma .bin dosyası sunmadığı için
// ikili dosyalar JS paketine gömülür ve indirirken yeniden .bin olarak oluşturulur.
const binDir = fileURLToPath(new URL('../firmware/bin/', import.meta.url))
function firmwareBins() {
  const id = 'virtual:firmware-bins'
  return {
    name: 'firmware-bins',
    resolveId: (source) => (source === id ? '\0' + id : undefined),
    load(resolved) {
      if (resolved !== '\0' + id) return
      const out = {}
      for (const name of readdirSync(binDir).filter((f) => f.endsWith('.bin')).sort()) {
        this.addWatchFile(binDir + name)
        out[name] = readFileSync(binDir + name).toString('base64')
      }
      return 'export default ' + JSON.stringify(out)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [firmwareBins(), firmwareSource()],
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  build: { chunkSizeWarningLimit: 900 },
})
