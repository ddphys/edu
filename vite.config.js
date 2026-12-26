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
})
