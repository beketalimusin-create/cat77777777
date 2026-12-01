// The Smartest Cat AI licence server: a Cloudflare Worker (free plan is enough).
// The desktop app sends { key, hwid }; this worker checks the key with Whop and binds it to one computer.
// Secrets (set with `wrangler secret put`): WHOP_API_KEY. Never put this key in the desktop app.
// Optional variable PRODUCT_ID (prod_...): only keys of this Whop product are accepted, so a key bought for
// another product in the same Whop store does not unlock the app.
// Docs: https://docs.whop.com/supported-business-models/saas (license key integration)

// "completed" is a one-time purchase that keeps access (Whop docs); canceled and expired do not grant access.
const VALID = ['active', 'trialing', 'completed']
const API = 'https://api.whop.com/api/v1'

import { parseKey, makeKey, verifyUserToken, resetAllowed, keyPage } from './lib.js'

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } })

const productOf = (m) => (m && (m.product_id || (m.product && m.product.id))) || ''

// Releases (R2 bucket bound as RELEASES): the app's auto-update folder and the buyers' download link.
//   GET /updates/<file>  latest.yml, SmartestCatAI-Setup-x.y.z.exe and its .blockmap (updateUrl = .../updates)
//   GET /download        the newest installer named in latest.yml (the link to put on Whop)
// Upload a release: npx wrangler r2 object put smartest-cat-releases/<file> --file dist/<file> --remote
const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/

async function serveRelease(req, env, name) {
  if (!env.RELEASES || !FILE.test(name)) return json({ error: 'not found' }, 404)
  // one byte range is passed to R2 (resumed downloads); several ranges in one request are answered with the whole
  // file, and the updater then falls back to a full download
  const range = req.headers.get('Range')
  const one = range && !range.includes(',')
  const obj = req.method === 'HEAD' ? await env.RELEASES.head(name) : await env.RELEASES.get(name, one ? { range: req.headers } : {})
  if (!obj) return json({ error: 'not found' }, 404)
  const h = new Headers()
  obj.writeHttpMetadata(h)
  h.set('ETag', obj.httpEtag)
  h.set('Accept-Ranges', 'bytes')
  if (name.endsWith('.yml')) h.set('Cache-Control', 'no-cache')
  if (name.endsWith('.exe')) h.set('Content-Disposition', `attachment; filename="${name}"`)
  if (req.method === 'HEAD') {
    h.set('Content-Length', String(obj.size))
    return new Response(null, { headers: h })
  }
  if (one && obj.range && 'offset' in obj.range) {
    const start = obj.range.offset
    const len = obj.range.length ?? obj.size - start
    h.set('Content-Range', `bytes ${start}-${start + len - 1}/${obj.size}`)
    h.set('Content-Length', String(len))
    return new Response(obj.body, { status: 206, headers: h })
  }
  h.set('Content-Length', String(obj.size))
  return new Response(obj.body, { headers: h })
}

// ---------------------------------------------------------------- "Your licence key" inside the Whop purchase
// Our private Whop app (WHOP_APP_ID) shows /whop/experiences/<exp_id> in the buyer's purchase. Whop adds a signed
// x-whop-user-token to every request from that iframe; we verify it, find the buyer's membership of PRODUCT_ID and
// show the CAT- key (KEY_SECRET). Keys of Whop's own Software app keep working in /validate as before.
const JWKS_URL = 'https://api.whop.com/.well-known/jwks.json'
let jwksCache = { at: 0, data: null }

async function jwks(force) {
  const now = Date.now()
  if (!jwksCache.data || now - jwksCache.at > 12 * 3600 * 1000 || (force && now - jwksCache.at > 30 * 1000)) {
    const r = await fetch(JWKS_URL, { signal: AbortSignal.timeout(10000) })
    if (r.ok) jwksCache = { at: now, data: await r.json() }
  }
  return jwksCache.data
}

async function whopUser(req, env) {
  const token = req.headers.get('x-whop-user-token')
  if (!token || !env.WHOP_APP_ID) return null
  const now = Math.floor(Date.now() / 1000)
  let set = await jwks(false)
  let user = set && (await verifyUserToken(token, set, env.WHOP_APP_ID, now))
  if (!user) {
    set = await jwks(true) // Whop may have rotated its signing key
    user = set && (await verifyUserToken(token, set, env.WHOP_APP_ID, now))
  }
  return user
}

async function buyerMembership(env, userId) {
  const q = new URLSearchParams({ user_id: userId, product_id: env.PRODUCT_ID })
  for (const s of VALID) q.append('statuses', s)
  const r = await fetch(`${API}/memberships?${q}`, { headers: { Authorization: 'Bearer ' + env.WHOP_API_KEY }, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error('whop ' + r.status)
  const j = await r.json()
  return (j.data || [])[0] || null
}

const html = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
const STORE = 'https://whop.com/smartcatalgo-com/the-smartest-cat'

async function keyRoute(req, env, exp, reset) {
  if (!env.WHOP_API_KEY || !env.KEY_SECRET || !env.PRODUCT_ID) return html(keyPage({ kind: 'no_token' }), 500)
  const user = await whopUser(req, env)
  if (!user) return html(keyPage({ kind: 'no_token' }), 401)
  let m
  try {
    m = await buyerMembership(env, user.userId)
  } catch {
    return html('<p>The licence service is busy. Reload this page in a minute.</p>', 502)
  }
  if (!m) return html(keyPage({ kind: 'no_purchase', storeUrl: STORE }))
  const key = await makeKey(m.id, env.KEY_SECRET)
  if (reset) {
    if (!resetAllowed(m, user.userId, env.PRODUCT_ID)) return html(keyPage({ kind: 'no_purchase', storeUrl: STORE }), 403)
    const u = await fetch(`${API}/memberships/${encodeURIComponent(m.id)}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + env.WHOP_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ metadata: {} }), signal: AbortSignal.timeout(20000),
    })
    if (!u.ok) return html('<p>The licence service is busy. Go back and try again in a minute.</p>', 502)
    return html(keyPage({ kind: 'reset_done', key, exp }))
  }
  return html(keyPage({ kind: 'key', key, bound: !!(m.metadata && m.metadata.hwid), exp }))
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    const exp = /^\/whop\/experiences\/(exp_[A-Za-z0-9]{1,40})(\/reset)?\/?$/.exec(url.pathname)
    if (exp && req.method === 'GET' && !exp[2]) return keyRoute(req, env, exp[1], false)
    if (exp && req.method === 'POST' && exp[2]) return keyRoute(req, env, exp[1], true)
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (url.pathname.startsWith('/updates/')) return serveRelease(req, env, decodeURIComponent(url.pathname.slice(9)))
      if (url.pathname === '/download') {
        const yml = env.RELEASES && (await env.RELEASES.get('latest.yml'))
        const file = yml && ((await yml.text()).match(/^path:\s*(\S+)/m) || [])[1]
        return file ? Response.redirect(`${url.origin}/updates/${encodeURIComponent(file)}`, 302) : json({ error: 'no release yet' }, 404)
      }
    }
    if (req.method !== 'POST' || url.pathname !== '/validate') return json({ error: 'not found' }, 404)
    if (!env.WHOP_API_KEY) return json({ valid: false, reason: 'not_configured' }, 500)
    let body
    try {
      body = await req.json()
    } catch {
      return json({ valid: false, reason: 'bad_request' }, 400)
    }
    const key = String(body.key || '').trim()
    const hwid = String(body.hwid || '').trim()
    if (!key || !hwid || key.length > 200 || !/^[a-f0-9]{16,64}$/i.test(hwid)) return json({ valid: false, reason: 'bad_request' }, 400)

    const headers = { Authorization: 'Bearer ' + env.WHOP_API_KEY, 'Content-Type': 'application/json' }
    // our own keys (CAT-...) carry the membership id and a signature; anything else is looked up as a Whop key
    let lookup = key
    if (/^CAT-/i.test(key)) {
      lookup = await parseKey(key, env.KEY_SECRET)
      if (!lookup) return json({ valid: false, reason: 'unknown_key' })
    }
    const get = () => fetch(`${API}/memberships/${encodeURIComponent(lookup)}`, { headers })
    const r = await get()
    if (r.status === 404) return json({ valid: false, reason: 'unknown_key' })
    if (!r.ok) return json({ valid: false, reason: 'whop_unavailable', step: 'read', whop_status: r.status, whop_error: (await r.text().catch(() => '')).slice(0, 300) }, 502)
    const m = await r.json()
    if (!VALID.includes(m.status)) return json({ valid: false, reason: 'membership_inactive' })
    if (env.PRODUCT_ID && productOf(m) && productOf(m) !== env.PRODUCT_ID) return json({ valid: false, reason: 'unknown_key' })

    const bound = m.metadata && m.metadata.hwid
    if (!bound) {
      const u = await fetch(`${API}/memberships/${encodeURIComponent(m.id)}`, { method: 'PATCH', headers, body: JSON.stringify({ metadata: { ...(m.metadata || {}), hwid } }) })
      if (!u.ok) return json({ valid: false, reason: 'whop_unavailable', step: 'bind', whop_status: u.status, whop_error: (await u.text().catch(() => '')).slice(0, 300) }, 502)
      // Two computers activating the same key at the same moment: read back and let only the one that was stored win.
      const again = await get()
      if (!again.ok) return json({ valid: false, reason: 'whop_unavailable', step: 'reread', whop_status: again.status }, 502)
      const m2 = await again.json()
      const stored = m2.metadata && m2.metadata.hwid
      if (stored && stored !== hwid) return json({ valid: false, reason: 'bound_to_another_machine' })
      return json({ valid: true })
    }
    if (bound !== hwid) return json({ valid: false, reason: 'bound_to_another_machine' })
    return json({ valid: true })
  },
}
