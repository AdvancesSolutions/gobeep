import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    minify: 'esbuild',
    chunkSizeWarningLimit: 600,
    target: 'es2017',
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

