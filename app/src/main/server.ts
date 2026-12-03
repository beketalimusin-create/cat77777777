import http from 'node:http'
import type { AddressInfo } from 'node:net'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

// Tiny read-only static server on 127.0.0.1 so the headless browser used for rendering (and the app window) can
// load project files. Every URL starts with a random token made at launch: a web page open in the user's browser
// cannot guess it, so it cannot read project files even though the server listens on localhost.
// Only files inside the allowed roots are served.
let srv: http.Server | null = null
let port = 0
// One start for everyone: a second caller during listen() waits for the same port instead of getting 0.
let starting: Promise<number> | null = null
const token = crypto.randomBytes(18).toString('hex')
const roots: Record<string, string> = {}

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.json': 'application/json' }

// true when f is base itself or inside it ("…/The Smartest Cat AI_backup" is not inside "…/The Smartest Cat AI")
function inside(base: string, f: string): boolean {
  const rel = path.relative(base, f)
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel)
}

export async function startServer(r: Record<string, string>): Promise<number> {
  Object.assign(roots, r)
  starting ??= listen()
  return starting
}

async function listen(): Promise<number> {
  srv = http.createServer((req, res) => {
    try {
      const u = new URL(req.url || '/', 'http://x')
      const [, tok, root, ...rest] = decodeURIComponent(u.pathname).split('/')
      const base = roots[root]
      if (tok !== token || !base || (req.method !== 'GET' && req.method !== 'HEAD')) return void res.writeHead(404).end()
      const f = path.resolve(base, ...rest)
      if (!inside(path.resolve(base), f) || !fs.existsSync(f)) return void res.writeHead(404).end()
      const st = fs.statSync(f)
      if (st.isDirectory()) return void res.writeHead(404).end()
      const type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream'
      // The renderer page is served from another local port, so it needs CORS; the token keeps other pages out.
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Accept-Ranges', 'bytes')
      res.setHeader('Cache-Control', 'no-store')
      const send = (opts?: { start: number; end: number }): void => {
        if (req.method === 'HEAD') return void res.end()
        const s = fs.createReadStream(f, opts)
        // The file can disappear mid-stream (project deleted, file replaced): end this response, never crash.
        s.on('error', () => res.destroy())
        s.pipe(res)
      }
      const range = req.headers.range
      if (range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
        let s = m && m[1] ? Number(m[1]) : NaN
        let e = m && m[2] ? Number(m[2]) : NaN
        if (m && !m[1] && m[2]) {
          s = Math.max(0, st.size - Number(m[2])) // suffix range: the last N bytes
          e = st.size - 1
        }
        if (Number.isNaN(s)) s = 0
        if (Number.isNaN(e) || e >= st.size) e = st.size - 1
        if (!m || s > e || s >= st.size) return void res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end()
        res.writeHead(206, { 'Content-Type': type, 'Content-Length': e - s + 1, 'Content-Range': `bytes ${s}-${e}/${st.size}` })
        send({ start: s, end: e })
      } else {
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size })
        send()
      }
    } catch {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  })
  srv.on('clientError', (_e, sock) => sock.destroy())
  await new Promise<void>((ok) => srv!.listen(0, '127.0.0.1', () => ok()))
  port = (srv.address() as AddressInfo).port
  return port
}

export const fileUrl = (root: string, rel: string): string => `http://127.0.0.1:${port}/${token}/${root}/${rel.split(/[\\/]/).map(encodeURIComponent).join('/')}`
