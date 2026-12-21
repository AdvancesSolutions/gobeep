import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    minify: 'esbuild',
    chunkSizeWarningLimit: 600,
    // Alvo ES2017 + transpile agressivo dos vendors: Smart TVs antigas rodam
    // engines Chromium 45-63 (Samsung Tizen 2.x/3.x, LG webOS 1.x/2.x) e
    // travam/jam com sintaxe moderna. O es2015 cobre 2015->2025 sem perder
    // performance no streaming (o hls.js já traz seu próprio worker).
    target: ['es2017', 'chrome58', 'safari11'],
    cssTarget: ['chrome61', 'safari11'],
    rollupOptions: {
      output: {
        // Rolldown requires manualChunks as a function (not a plain object)
        manualChunks: (id: string) => {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'react-vendor';
          if (id.includes('node_modules/socket.io-client') || id.includes('node_modules/engine.io')) return 'socket';
          if (id.includes('node_modules/hls.js')) return 'hls';
          if (id.includes('node_modules/lucide-react')) return 'icons';
        },
      },
    },
  },
})

