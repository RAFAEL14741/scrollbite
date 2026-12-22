import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
export default defineConfig({ root: import.meta.dirname, base: '/', envDir: false, plugins: [react()], build: { emptyOutDir: true, minify: false }, logLevel: 'error' })
