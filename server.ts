import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import {
  handleContactHealth,
  handleContactSubmit,
  handleProjectsHealth,
  handleProjectWake,
  handleSendBrief,
} from './server/automation.ts'
import { handleChatHealth, handleChatStream, handleDeleteSession, handleDirectRoleFit } from './server/chat.ts'
import { handleMcpDiscovery, handleMcpRpc } from './server/mcp.ts'

// Load local .env if present (Node 22 built-in, no-op when absent or running with injected env vars)
try {
  if (fs.existsSync('.env')) {
    process.loadEnvFile?.('.env')
  }
} catch {
  // Ignore unreadable/missing .env
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 3000)
const IS_PROD = process.env.NODE_ENV === 'production'

function normalizeHttpOrigin(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    return u.origin
  } catch {
    return null
  }
}

function escapeHtmlAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function resolveSiteOrigin(req: express.Request): string | null {
  const configured =
    normalizeHttpOrigin(process.env.PUBLIC_SITE_URL) ?? normalizeHttpOrigin(process.env.RENDER_EXTERNAL_URL)
  if (configured) return configured

  const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'].split(',')[0].trim() : ''
  const host = forwardedHost || (typeof req.headers.host === 'string' ? req.headers.host.trim() : '')
  if (!host || /[^\w.:[\]-]/.test(host)) return null
  const protoHeader = typeof req.headers['x-forwarded-proto'] === 'string' ? req.headers['x-forwarded-proto'].split(',')[0].trim() : ''
  const proto = protoHeader === 'http' || protoHeader === 'https' ? protoHeader : req.protocol === 'https' ? 'https' : 'http'
  return normalizeHttpOrigin(`${proto}://${host}`)
}

function injectSiteOrigin(html: string, origin: string | null): string {
  if (!origin) {
    return html.replace('"__PUBLIC_SITE_URL__"', '"/"')
  }
  const safeOrigin = escapeHtmlAttr(origin)
  const safeJsonOrigin = JSON.stringify(`${origin}/`)
  const injectedTags = [
    `    <link rel="canonical" href="${safeOrigin}/" />`,
    `    <meta property="og:url" content="${safeOrigin}/" />`,
    `    <meta property="og:image" content="${safeOrigin}/og-card.png" />`,
    `    <meta name="twitter:image" content="${safeOrigin}/og-card.png" />`,
  ].join('\n')
  return html
    .replace('"__PUBLIC_SITE_URL__"', safeJsonOrigin)
    .replace('</head>', `${injectedTags}\n  </head>`)
}

async function startServer(): Promise<void> {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()')
    next()
  })

  app.use('/api', express.json({ limit: '24kb' }))
  app.get('/api/chat/health', handleChatHealth)
  app.post('/api/chat', handleChatStream)
  app.post('/api/chat/role-fit', handleDirectRoleFit)
  app.delete('/api/chat/session', handleDeleteSession)
  app.get('/api/contact/health', handleContactHealth)
  app.post('/api/contact', handleContactSubmit)
  app.post('/api/contact/send-brief', handleSendBrief)
  app.get('/api/projects/health', handleProjectsHealth)
  app.post('/api/projects/wake', handleProjectWake)
  app.use('/api', (_req, res) => {
    res.status(404).json({ code: 'NOT_FOUND', message: 'API route not found.' })
  })

  // Public read-only Model Context Protocol (MCP) endpoint for AI clients & technical reviewers.
  app.get('/mcp', handleMcpDiscovery)
  app.post('/mcp', express.json({ limit: '16kb' }), handleMcpRpc)

  // Malformed JSON error handler for /api
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path === '/mcp') {
      res.status(400).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON.' },
      })
      return
    }
    if (req.path.startsWith('/api')) {
      const rec = typeof err === 'object' && err !== null ? (err as { status?: number }) : {}
      const status = typeof rec.status === 'number' && rec.status >= 400 && rec.status < 500 ? rec.status : 400
      res.status(status).json({ code: 'BAD_REQUEST', message: 'Invalid JSON request body.' })
      return
    }
    next(err)
  })

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist')
    const assetsDir = path.join(distDir, 'assets')
    const indexHtmlPath = path.join(distDir, 'index.html')
    const indexTemplate = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : null

    // Fingerprinted Vite bundles never change content across deploys.
    app.use('/assets', express.static(assetsDir, { maxAge: '365d', immutable: true, index: false }))
    app.use(express.static(distDir, { maxAge: '1d', index: false }))
    app.get('/{*splat}', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache')
      if (indexTemplate) {
        const html = injectSiteOrigin(indexTemplate, resolveSiteOrigin(req))
        res.type('html').send(html)
        return
      }
      res.sendFile(indexHtmlPath)
    })
  } else {
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`)
  })
}

startServer().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
