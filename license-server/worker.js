// The Smartest Cat AI licence server: a Cloudflare Worker (free plan is enough).
// The desktop app sends { key, hwid }; this worker checks the key with Whop and binds it to one computer.
// Secrets (set with `wrangler secret put`): WHOP_API_KEY. Never put this key in the desktop app.
// Optional variable PRODUCT_ID (prod_...): only keys of this Whop product are accepted, so a key bought for
// another product in the same Whop store does not unlock the app.
// Docs: https://docs.whop.com/supported-business-models/saas (license key integration)

// "completed" is a one-time purchase that keeps access (Whop docs); canceled and expired do not grant access.
const VALID = ['active', 'trialing', 'completed']
const API = 'https://api.whop.com/api/v1'

import { parseKey, makeKey, verifyUserToken, resetAllowed, keyPage, validateReport, limitKeys, issueTitle, issueBody, seenComment, telegramText, ipBucket, capKeys, DAILY_TELEGRAM, DAILY_ISSUES, downloadFiles } from './lib.js'
import { validateEvent, validHwid, applyEvent, trialDecision, applyTrial, applyLicence, summary } from './funnel.js'

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } })

const productOf = (m) => (m && (m.product_id || (m.product && m.product.id))) || ''

// Releases (R2 bucket bound as RELEASES): the app's auto-update folder and the buyers' download link.
//   GET /updates/<file>  latest.yml, SmartestCatAI-Setup-x.y.z.exe and its .blockmap (updateUrl = .../updates)
//   GET /download        the newest SmartestCatAI-<version>.zip (installer + install guide), else the bare installer
//                        named in latest.yml (the link on the landing and in the Whop purchase)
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
  if (name.endsWith('.exe') || name.endsWith('.zip')) h.set('Content-Disposition', `attachment; filename="${name}"`)
  if (name.endsWith('.zip')) h.set('Content-Type', 'application/zip')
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

// Support (R2 bucket SUPPORT): a buyer's message or an error report from the app.
//   POST /support  -> { ok: true } | 400 bad_request | 413 too big | 429 limit
// Stored as reports/<day>/<id>.json, then a GitHub issue (secret GITHUB_TOKEN, optional) and a Telegram ping
// (secrets TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID). GitHub or Telegram failing never fails the request.
const REPO = 'beketalimusin-create/cat77777777'
const LIMIT_INSTALL = 10
const LIMIT_IP = 30

async function readJson(bucket, key) {
  const o = await bucket.get(key)
  if (!o) return null
  try { return JSON.parse(await o.text()) } catch { return null }
}

async function github(env, path, body) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'smartest-cat-support', 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw new Error('github ' + r.status)
  return r.json()
}

async function telegram(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }), signal: AbortSignal.timeout(15000),
  })
}

// salted hash of the IP (IPv6: its /64), so R2 key names never hold a buyer's address
async function ipHash(env, ip) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((env.KEY_SECRET || '') + '|' + ipBucket(ip)))
  return [...new Uint8Array(d).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// a daily counter for pings / new issues; true while under the cap (and counts this one)
async function underCap(env, key, cap) {
  const n = (await readJson(env.SUPPORT, key)) || 0
  if (n >= cap) return false
  await env.SUPPORT.put(key, String(n + 1))
  return true
}

async function supportRoute(req, env, ctx) {
  if (!env.SUPPORT) return json({ ok: false, reason: 'not_configured' }, 500)
  if (Number(req.headers.get('Content-Length') || 0) > 65536) return json({ ok: false, reason: 'too_big' }, 413)
  const raw = await req.text()
  if (new TextEncoder().encode(raw).length > 65536) return json({ ok: false, reason: 'too_big' }, 413)
  let body
  try { body = JSON.parse(raw) } catch { return json({ ok: false, reason: 'bad_request' }, 400) }
  const v = validateReport(body)
  if (!v.ok) return json({ ok: false, reason: 'bad_request' }, 400)
  const r = v.report
  const now = new Date()
  const day = now.toISOString().slice(0, 10)
  const ip = await ipHash(env, req.headers.get('CF-Connecting-IP') || 'unknown')
  const [ki, kp] = limitKeys(day, r.install, ip)
  const [ni, np] = await Promise.all([readJson(env.SUPPORT, ki), readJson(env.SUPPORT, kp)])
  if ((ni || 0) >= LIMIT_INSTALL || (np || 0) >= LIMIT_IP) return json({ ok: false, reason: 'limit' }, 429)
  await Promise.all([env.SUPPORT.put(ki, String((ni || 0) + 1)), env.SUPPORT.put(kp, String((np || 0) + 1))])
  await env.SUPPORT.put(`reports/${day}/${crypto.randomUUID()}.json`, JSON.stringify({ at: now.toISOString(), ...r }))
  // stored: answer now, GitHub and Telegram run after the response (a slow GitHub never makes the app say "could not send")
  const work = notify(env, r, day).catch(() => {})
  if (ctx && ctx.waitUntil) ctx.waitUntil(work)
  else await work
  return json({ ok: true })
}

async function notify(env, r, day) {
  const [kTg, kIssues] = capKeys(day)
  // errors: one issue per fingerprint, at most one "seen again" comment a day, Telegram only the first time
  const fpKey = r.kind === 'error' ? `fp/${r.fp}` : ''
  const known = fpKey ? await readJson(env.SUPPORT, fpKey) : null
  let issueUrl = known ? known.url || '' : ''
  let saved = false
  if (env.GITHUB_TOKEN) {
    try {
      if ((!known || !known.issue) && (await underCap(env, kIssues, DAILY_ISSUES))) {
        const labels = [r.kind === 'message' ? 'support' : 'error-report']
        const issue = await github(env, 'issues', { title: issueTitle(r), body: issueBody(r), labels })
        issueUrl = issue.html_url
        if (fpKey) { await env.SUPPORT.put(fpKey, JSON.stringify({ issue: issue.number, url: issueUrl, lastComment: day })); saved = true }
      } else if (known && known.issue && known.lastComment !== day) {
        await github(env, `issues/${known.issue}/comments`, { body: seenComment(r) })
        await env.SUPPORT.put(fpKey, JSON.stringify({ ...known, lastComment: day }))
      }
    } catch { /* the report is stored; GitHub can be caught up later */ }
  }
  // no GitHub (no token yet, or it failed): still remember the fingerprint, so Telegram is not pinged again
  if (fpKey && !known && !saved) await env.SUPPORT.put(fpKey, JSON.stringify({ issue: 0, url: issueUrl, lastComment: day })).catch(() => {})
  if ((r.kind === 'message' || !known) && (await underCap(env, kTg, DAILY_TELEGRAM))) {
    try { await telegram(env, telegramText(r, issueUrl)) } catch { /* stored anyway */ }
  }
}

// ---------------------------------------------------------------- trial funnel (funnel.js)
//   POST /event {hwid, install, event, version, lang} -> { ok, trialUsed }   app_start, trial_done
//   POST /trial {hwid, install, version, lang}        -> { allowed }          one free trial video per computer
//   /validate (licence ok) and GET /download are counted too; a Telegram summary goes out every evening (cron).
// Records live in the SUPPORT bucket: machines/<hwid>.json, stats/dl/<YYYY-MM-DDTHH>, stats/dl/total.
const LIMIT_EVENTS = 60
const recKey = (hwid) => `machines/${hwid.toLowerCase()}.json`

async function counted(env, key) {
  const n = (await readJson(env.SUPPORT, key)) || 0
  await env.SUPPORT.put(key, String(n + 1))
  return n + 1
}

async function funnelBody(req, env) {
  if (!env.SUPPORT) return { err: json({ ok: false, reason: 'not_configured' }, 500) }
  const raw = await req.text()
  if (raw.length > 4096) return { err: json({ ok: false, reason: 'too_big' }, 413) }
  let body
  try { body = JSON.parse(raw) } catch { return { err: json({ ok: false, reason: 'bad_request' }, 400) } }
  if (!body || !validHwid(body.hwid)) return { err: json({ ok: false, reason: 'bad_request' }, 400) }
  const day = new Date().toISOString().slice(0, 10)
  if ((await counted(env, `limits/${day}/e/${String(body.hwid).toLowerCase()}`)) > LIMIT_EVENTS) return { err: json({ ok: false, reason: 'limit' }, 429) }
  return { body }
}

async function eventRoute(req, env) {
  const { body, err } = await funnelBody(req, env)
  if (err) return err
  const v = validateEvent(body)
  if (!v.ok) return json({ ok: false, reason: 'bad_request' }, 400)
  const now = new Date().toISOString()
  const rec = applyEvent(await readJson(env.SUPPORT, recKey(v.ev.hwid)), v.ev, now)
  await env.SUPPORT.put(recKey(v.ev.hwid), JSON.stringify(rec))
  return json({ ok: true, trialUsed: !trialDecision(rec).allowed })
}

async function trialRoute(req, env) {
  const { body, err } = await funnelBody(req, env)
  if (err) return err
  const hwid = String(body.hwid)
  const now = new Date().toISOString()
  const old = await readJson(env.SUPPORT, recKey(hwid))
  const { allowed } = trialDecision(old)
  let rec = applyTrial(old, hwid, allowed, now)
  const v = validateEvent({ ...body, event: 'app_start' })
  if (v.ok) {
    if (v.ev.install) rec.install = v.ev.install
    if (v.ev.version) rec.version = v.ev.version
    if (v.ev.lang) rec.lang = v.ev.lang
  }
  await env.SUPPORT.put(recKey(hwid), JSON.stringify(rec))
  return json({ allowed })
}

async function recordLicence(env, hwid) {
  if (!env.SUPPORT || !validHwid(hwid)) return
  const rec = applyLicence(await readJson(env.SUPPORT, recKey(hwid)), hwid, new Date().toISOString())
  await env.SUPPORT.put(recKey(hwid), JSON.stringify(rec))
}

async function countDownload(env) {
  if (!env.SUPPORT) return
  await counted(env, `stats/dl/${new Date().toISOString().slice(0, 13)}`)
  await counted(env, 'stats/dl/total')
}

async function funnelSummary(env, nowMs) {
  const recs = []
  let cursor
  do {
    const page = await env.SUPPORT.list({ prefix: 'machines/', cursor, limit: 1000 })
    for (const o of page.objects) {
      const r = await readJson(env.SUPPORT, o.key)
      if (r) recs.push(r)
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor && recs.length < 20000)
  let day = 0
  for (let h = 0; h < 24; h++) day += (await readJson(env.SUPPORT, `stats/dl/${new Date(nowMs - h * 3600 * 1000).toISOString().slice(0, 13)}`)) || 0
  const total = (await readJson(env.SUPPORT, 'stats/dl/total')) || 0
  return summary(recs, { day, total }, nowMs)
}

export default {
  async scheduled(event, env, ctx) {
    if (!env.SUPPORT) return
    const s = await funnelSummary(env, event.scheduledTime || Date.now())
    await telegram(env, s.text)
  },

  async fetch(req, env, ctx) {
    const url = new URL(req.url)
    const exp = /^\/whop\/experiences\/(exp_[A-Za-z0-9]{1,40})(\/reset)?\/?$/.exec(url.pathname)
    if (exp && req.method === 'GET' && !exp[2]) return keyRoute(req, env, exp[1], false)
    if (exp && req.method === 'POST' && exp[2]) return keyRoute(req, env, exp[1], true)
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (url.pathname.startsWith('/updates/')) return serveRelease(req, env, decodeURIComponent(url.pathname.slice(9)))
      if (url.pathname === '/download') {
        if (req.method === 'GET') ctx.waitUntil(countDownload(env).catch(() => {}))
        const yml = env.RELEASES && (await env.RELEASES.get('latest.yml'))
        let file = null
        for (const f of downloadFiles(yml ? await yml.text() : '')) if (await env.RELEASES.head(f)) { file = f; break }
        return file ? Response.redirect(`${url.origin}/updates/${encodeURIComponent(file)}`, 302) : json({ error: 'no release yet' }, 404)
      }
    }
    if (req.method === 'POST' && url.pathname === '/support') return supportRoute(req, env, ctx)
    if (req.method === 'POST' && url.pathname === '/event') return eventRoute(req, env)
    if (req.method === 'POST' && url.pathname === '/trial') return trialRoute(req, env)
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
      ctx.waitUntil(recordLicence(env, hwid).catch(() => {}))
      return json({ valid: true })
    }
    if (bound !== hwid) return json({ valid: false, reason: 'bound_to_another_machine' })
    ctx.waitUntil(recordLicence(env, hwid).catch(() => {}))
    return json({ valid: true })
  },
}
