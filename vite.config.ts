import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import { campusHosts } from './src/lib/campus-hosts'
import react from '@vitejs/plugin-react-swc'

function campusRouting(base: string): Plugin {
  const hosts = campusHosts(base)
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method ?? '')) return next()
    const authority = req.headers.host
    if (!authority) return next()
    const hostname = authority.replace(/:\d+$/, '').toLowerCase()
    const path = (req.url ?? '/').split('?')[0]
    if (!hosts.isPublic(hostname)) {
      if (path === '/campus.html') {
        res.writeHead(302, {Location: '/'})
        return res.end()
      }
      return next()
    }
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (path === '/' || path === '/index.html') {
      req.url = (req.url ?? '/').replace(path, '/campus.html')
      return next()
    }
    if (path === '/campus.html' || path.startsWith('/api/')) return next()
    if (path === '/favicon.ico' || path === '/media/campus-girgit.webp') return next()
    const landingAsset = /^\/assets\/(?:campus-[\w-]+\.(?:js|css)|classroom-[\w-]+\.webp|modulepreload-polyfill-[\w-]+\.js)$/
    const font = /^\/bulletin-editor\/assets\/fonts\/catalog\/(?:dmsans|sourceserif4)\/font\.woff2$/
    const devAsset = /^\/(?:src\/campus\/(?:tour\.ts|forms\.ts|campus\.css|classroom\.webp)|@vite\/client|@react-refresh|node_modules\/vite\/dist\/client\/env\.mjs)$/
    if (landingAsset.test(path) || font.test(path) || devAsset.test(path)) return next()
    if (!req.headers.accept?.includes('text/html') && /\.[^/]+$/.test(path)) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(302, {Location: '/'})
    res.end()
  }
  return {
    name: 'campus-domains',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}

export default defineConfig(({mode}) => {
  const backend = fileURLToPath(new URL('../colegio-saas-backend/', import.meta.url))
  const backendMode = process.env.APP_ENV === 'compartido' ? 'compartido' : mode
  const frontend = loadEnv(mode, '.', ['FRONTEND_URL', 'VITE_TENANT_BASE_DOMAIN'])
  const publicUrl = frontend.FRONTEND_URL || loadEnv(backendMode, backend, 'FRONTEND_URL').FRONTEND_URL
  const origin = publicUrl ? new URL(publicUrl) : undefined
  if (origin && (!['http:', 'https:'].includes(origin.protocol) || origin.pathname !== '/' || origin.search || origin.hash || origin.username || origin.password)) {
    throw new Error('FRONTEND_URL debe ser un origen HTTP o HTTPS con nombre de dominio.')
  }
  const domain = origin?.hostname || frontend.VITE_TENANT_BASE_DOMAIN || 'localhost'
  return {
    plugins: [campusRouting(domain), react()],
    define: {
      'import.meta.env.VITE_TENANT_BASE_DOMAIN': JSON.stringify(domain),
      'import.meta.env.VITE_CAMPUS_ORIGIN': JSON.stringify(origin?.origin ?? ''),
    },
    base: "/",
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      rollupOptions: {input: {index: 'index.html', campus: 'campus.html'}},
      chunkSizeWarningLimit: 3000,
    },
    server: {
      host: '127.0.0.1',
      allowedHosts: [domain, `.${domain}`],
      proxy: {
        // Las llamadas /api se redirigen al backend Laravel CONSERVANDO el Host
        // (changeOrigin: false), para que el backend resuelva el tenant por el
        // subdominio. Asi evitamos CORS en desarrollo.
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: false,
        },
      },
    },
  }
})
