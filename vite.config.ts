import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 43816,
    strictPort: true,
    // Run `npm run preview` (the Express API server) alongside `npm run dev`.
    proxy: {
      '/api': { target: 'http://127.0.0.1:43817', changeOrigin: false },
      '/uploads': { target: 'http://127.0.0.1:43817', changeOrigin: false },
    },
  },
  preview: { host: '127.0.0.1', port: 43817, strictPort: true },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
      },
    },
  },
})
