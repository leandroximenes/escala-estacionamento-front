import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: 'Escala Estacionamento',
        short_name: 'Estacionamento',
        lang: 'pt-BR',
        display: 'standalone',
        background_color: '#fdf3e3',
        theme_color: '#0b3d91',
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
})
