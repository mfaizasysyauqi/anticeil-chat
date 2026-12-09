import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'tailwindcss',
      async config() {
        const tailwindcss = (await import('@tailwindcss/vite')).default
        return tailwindcss()
      }
    }
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
  },
})