import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const allowedHosts = process.env.TIDE_PREVIEW_HOST ? [process.env.TIDE_PREVIEW_HOST] : []
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { allowedHosts },
  preview: { allowedHosts },
})
