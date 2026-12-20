import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// Testar no celular antes do deploy: o Google não aceita IP da rede local como
// URL de retorno do login, então o celular abre o app por um túnel HTTPS
// (ngrok ou cloudflared). O Vite recusa hosts desconhecidos; estes são liberados.
const tunnelHosts = ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.trycloudflare.com']

// https://vite.dev/config/
export default defineConfig({
  // Trocado pelo texto no build: só a versão vai para o app, não o package.json inteiro.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },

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
    allowedHosts: tunnelHosts,
    strictPort: true, // a origem localhost:5173 é a liberada no CORS do backend
    // Em dev, /api/* vai para o backend Go local.
    proxy: { '/api': 'http://localhost:5025' },
  },

  // `npm run preview` (build + PWA) também pelo túnel; o proxy /api é herdado do server.
  preview: {
    allowedHosts: tunnelHosts,
  },
})
