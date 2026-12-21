import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const DEV_API_TARGET = process.env.VITE_DEV_PROXY || 'https://monitor.example.com'

function injectStaticMetaPlugin() {
  return {
    name: 'cfsm-static-meta',
    transformIndexHtml(html) {
      const apiBase = (process.env.API_BASE || '').trim()
      const title = (process.env.TITLE || '').trim()
      const bg = (process.env.BACKGROUND_IMAGE || '').trim()
      let out = html
      if (title) {
        out = out.replace(/<title>.*?<\/title>/is, `<title>${title.replace(/</g, '&lt;')}</title>`)
      }
      const extras = []
      if (apiBase) {
        extras.push(`<meta name="apiBase" content="${apiBase.replace(/"/g, '&quot;')}">`)
      }
      if (bg) {
        extras.push(`<style>body{background-image:url('${bg.replace(/'/g, "\\'")}');background-size:cover;background-attachment:fixed;background-position:center;}</style>`)
      }
      if (extras.length) {
        out = out.replace(/<\/head>/i, `  ${extras.join('\n  ')}\n</head>`)
      }
      return out
    }
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), injectStaticMetaPlugin()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: undefined
      }
    }
  },
  server: {
    port: 5179,
    strictPort: false,
    proxy: {
      '/api/ws': {
        target: DEV_API_TARGET,
        changeOrigin: true,
        ws: true
      },
      '/api': {
        target: DEV_API_TARGET,
        changeOrigin: true
      },
      '/flags': {
        target: DEV_API_TARGET,
        changeOrigin: true
      },
      '/os-icons': {
        target: DEV_API_TARGET,
        changeOrigin: true
      }
    }
  },
  preview: {
    port: 4179,
    proxy: {
      '/api/ws': {
        target: DEV_API_TARGET,
        changeOrigin: true,
        ws: true
      },
      '/api': {
        target: DEV_API_TARGET,
        changeOrigin: true
      },
      '/flags': {
        target: DEV_API_TARGET,
        changeOrigin: true
      },
      '/os-icons': {
        target: DEV_API_TARGET,
        changeOrigin: true
      }
    }
  }
})
