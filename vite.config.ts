import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the build also works in a sub-folder such as
  // https://<name>.github.io/<repo>/
  base: './',
  server: {
    // Wait until a file is completely written before reloading it; otherwise a
    // half-written file can be cached and leave the page blank.
    watch: { awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 } },
  },
})
