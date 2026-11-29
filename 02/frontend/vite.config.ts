import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

// The Vue app targets modern browsers. Keep every Noto subset and weight
// while letting Vite bundle just its WOFF2 source.
function compactNotoFonts(): Plugin {
  return {
    name: 'noto-serif-sc-woff2',
    enforce: 'pre',
    transform(css, id) {
      if (!id.includes('/@fontsource/noto-serif-sc/') || !id.endsWith('.css')) return
      return css.replace(/(format\('woff2'\)),\s*url\([^)]*\.woff\) format\('woff'\)/g, '$1')
    },
  }
}

const proxy = { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } }

export default defineConfig({
  plugins: [vue(), compactNotoFonts()],
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
})
