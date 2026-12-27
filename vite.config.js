import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { assertContentOk } from './scripts/content-fs.js'

// Block builds on errors in public/content.
// In development, log errors so edits can continue.
function contentCheck() {
  let isBuild = false
  return {
    name: 'edu-content-check',
    configResolved(config) {
      isBuild = config.command === 'build'
    },
    buildStart() {
      try {
        assertContentOk()
      } catch (e) {
        if (isBuild) this.error(e.message)
        else console.error(`\n${e.message}\n`)
      }
    },
  }
}

// Resolve assets locally and under /edu/ on GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [contentCheck(), react()],
  // Include the build ID in content requests to avoid stale browser caches.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  // VITE_BACKEND=server npm run dev: requests go to the local server (server/README.md).
  server: process.env.VITE_BACKEND === 'server' ? { proxy: { '/api': 'http://127.0.0.1:3000', '/account': 'http://127.0.0.1:3000' } } : {},
})
