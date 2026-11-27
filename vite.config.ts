import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // No GitHub Pages o app fica em /escala-estacionamento-front/.
  // Em dev (npm run dev) continua na raiz /.
  base: command === 'build' ? '/escala-estacionamento-front/' : '/',

  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      // start_url e scope seguem o `base` automaticamente.
      manifest: {
        name: 'Escala Estacionamento',
        short_name: 'Estacionamento',
        lang: 'pt-BR',
        display: 'standalone',
        background_color: '#f8fafc',
        theme_color: '#1e3a8a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],

  server: {
    port: 5173,
    strictPort: true, // a origem localhost:5173 é a liberada no CORS do backend
    // Em dev, /api/* vai para o backend Go local.
    proxy: { '/api': 'http://localhost:5025' },
  },
}))
