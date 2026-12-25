import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const workspace = new URL('.', import.meta.url).pathname.endsWith('/examples/react/') ? '../..' : '..'

export default defineConfig({
  // Resolve scripts, fonts and images relative to the example's GitHub Pages directory.
  base: './',
  plugins: [react()],
  build: {
    outDir: `${workspace}/build/examples/react/dist`,
    emptyOutDir: true,
  },
})
