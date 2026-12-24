import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_PUBLIC_BASE_PATH || '/'
  const { default: tailwindcss } = await import('@tailwindcss/vite')

  return {
    base,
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
