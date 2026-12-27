import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // relative paths, so the site works at /resume-hy-hello/ and keeps working if the repo is renamed
  base: './',
  plugins: [react()],
})
