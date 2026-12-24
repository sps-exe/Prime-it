import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The public browser demo: the same renderer without Electron. With no bridge it shows sample data only.
export default defineConfig({
  root: 'src/renderer',
  base: './',
  envDir: false, // never bake account or payment settings into the demo
  publicDir: '../../public',
  plugins: [react()],
  build: { outDir: '../../website/demo', emptyOutDir: true },
})
