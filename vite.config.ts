import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev uses "/" so module URLs and HMR stay stable. Production defaults to "./"
// for GitHub Pages project sites; override with VITE_BASE when needed.
export default defineConfig(({ command }) => ({
  base:
    command === 'build' ? (process.env.VITE_BASE ?? './') : '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
}))
