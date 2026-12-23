import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const alias = { '@shared': resolve('src/shared') }

export default defineConfig({
  main: {
    resolve: { alias }
  },
  preload: {
    resolve: { alias },
    build: {
      // Sandboxed preloads cannot load other files, so each must be one standalone bundle.
      isolatedEntries: true,
      rollupOptions: {
        input: {
          index: resolve('src/preload/index.js'),
          overlay: resolve('src/preload/overlay.js'),
          recorder: resolve('src/preload/recorder.js'),
          hud: resolve('src/preload/hud.js'),
          annotate: resolve('src/preload/annotate.js'),
          camera: resolve('src/preload/camera.js'),
          toolbar: resolve('src/preload/toolbar.js'),
          notice: resolve('src/preload/notice.js')
        },
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  renderer: {
    resolve: { alias },
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          overlay: resolve('src/renderer/overlay.html'),
          recorder: resolve('src/renderer/recorder.html'),
          hud: resolve('src/renderer/hud.html'),
          annotate: resolve('src/renderer/annotate.html'),
          camera: resolve('src/renderer/camera.html'),
          toolbar: resolve('src/renderer/toolbar.html'),
          notice: resolve('src/renderer/notice.html'),
          picker: resolve('src/renderer/picker.html')
        }
      }
    }
  }
})
