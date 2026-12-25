import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig(async () => {
  const { default: tailwindcss } = await import('@tailwindcss/vite')

  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.IS_PREACT': JSON.stringify('true'),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: false,
          ws: true,
        },
      },
      watch: {
        ignored: [
          '**/src-tauri/**',
          '**/server_elixir/**',
          '**/server_rust/**',
          '**/dist/**',
          '**/asw-*',
        ],
      },
    },
  }
})
