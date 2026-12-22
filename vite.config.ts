import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the build also works in a sub-folder such as
  // https://<name>.github.io/<repo>/
  base: './',
})
