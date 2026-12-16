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
        input: { index: resolve('src/preload/index.js'), overlay: resolve('src/preload/overlay.js') },
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  renderer: {
    resolve: { alias },
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        input: { index: resolve('src/renderer/index.html'), overlay: resolve('src/renderer/overlay.html') }
      }
    }
  }
})
