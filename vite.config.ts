import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves this project from /music/, not the domain root.
export default defineConfig({
  base: '/music/',
  plugins: [react()],
})
