import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSupabaseApi } from './supabaseAuth.ts'

if (process.env.CRM_DATA_MODE !== 'supabase') throw new Error('Yayın sunucusunda CRM_DATA_MODE=supabase gerekli.')
const configuredOrigin = process.env.CRM_APP_ORIGIN ||
  (process.env.RENDER === 'true' ? process.env.RENDER_EXTERNAL_URL : undefined)
if (!configuredOrigin) throw new Error('CRM yayın adresi yapılandırılmadı.')
const origin = new URL(configuredOrigin)
const port = Number(process.env.PORT || 8080)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT geçersiz.')
const root = fileURLToPath(new URL('../dist/', import.meta.url))
await stat(resolve(root, 'index.html'))
const api = createSupabaseApi({ ...process.env, CRM_APP_ORIGIN: configuredOrigin })
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.woff2':'font/woff2', '.webp':'image/webp', '.png':'image/png',
  '.svg':'image/svg+xml', '.jpg':'image/jpeg' }

async function serve(req, res) {
  const path = new URL(req.url ?? '/', origin).pathname
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('Cache-Control', 'no-store')
  if (req.headers.host !== origin.host) return res.writeHead(403).end()
  if (path.startsWith('/api/')) return api(req,res,() => res.writeHead(404).end())
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
  const asset = /^\/assets\/[a-z\d._-]+$/i.test(path)
  if (!asset && !/^\/(?:[a-z\d-]+\/?)*$/i.test(path)) return res.writeHead(404).end()
  const file = resolve(root, asset ? path.slice(1) : 'index.html')
  const type = types[extname(file)]
  const info = type && await stat(file).catch(() => null)
  if (!info?.isFile()) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type':type, 'Content-Length':info.size,
    ...(asset && { 'Cache-Control':'public, max-age=31536000, immutable' }) })
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file)
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}

createServer((req,res) => {
  void serve(req,res).catch(() => {
    if (res.headersSent) res.destroy()
    else res.writeHead(500).end()
  })
}).listen(port, process.env.HOST || '127.0.0.1')
