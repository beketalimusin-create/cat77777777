import { shell, nativeImage } from 'electron'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import crypto from 'node:crypto'
import fs from 'node:fs'
import type { ChannelVideoStat, EngineEvent } from '../shared/types'
import { YT_CLIENT_ID, YT_CLIENT_SECRET } from './config'
import { ytGet, ytSet } from './settings'
import { isoSeconds } from './radar'

// Upload to the buyer's YouTube channel with the YouTube Data API v3.
// Sign-in: OAuth 2.0 for desktop apps (browser + loopback redirect + PKCE). Only the refresh token is kept, encrypted.
// The OAuth client is the seller's (resources/release.json) or the buyer's own (Settings), the latter for buyers who
// want their own quota. Scopes: upload + read the channel name.
const SCOPES = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly'
// Paid option (learn from your channel): watch time and retention need the read-only YouTube Analytics scope too.
const ANALYTICS = 'https://www.googleapis.com/auth/yt-analytics.readonly'
const CHUNK = 8 * 1024 * 1024

export class YtError extends Error {}

function client(): { id: string; secret: string } {
  const y = ytGet()
  if (y.clientId) return { id: y.clientId, secret: y.clientSecret || '' }
  if (YT_CLIENT_ID) return { id: YT_CLIENT_ID, secret: YT_CLIENT_SECRET }
  throw new YtError('YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.')
}

const b64url = (b: Buffer): string => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

// Google answers read in this file; every field may be missing.
type TokenAnswer = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string }
type ApiFail = { error?: { status?: string; errors?: { reason?: string }[] } }
type YtSnippet = { title?: string; publishedAt?: string }
type YtList<T> = { items?: T[] }
type MyChannel = YtList<{ snippet?: YtSnippet; contentDetails?: { relatedPlaylists?: { uploads?: string } } }>
type MyVideos = YtList<{ id: string; snippet?: YtSnippet; statistics?: { viewCount?: string }; contentDetails?: { duration?: string; videoId?: string } }>
type Report = { rows?: (string | number)[][] }

async function tokenRequest(params: Record<string, string>): Promise<TokenAnswer> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString(), signal: AbortSignal.timeout(30_000),
  })
  const j = (await r.json().catch(() => ({}))) as TokenAnswer
  if (!r.ok) throw new YtError(j.error === 'invalid_grant' ? 'YouTube access expired. Connect your channel again.' : `Google sign-in failed: ${j.error_description || j.error || r.status}`)
  return j
}

let access: { token: string; until: number } | null = null

async function accessToken(): Promise<string> {
  if (access && access.until > Date.now() + 60_000) return access.token
  const { refresh } = ytGet()
  if (!refresh) throw new YtError('Connect your YouTube channel first.')
  const c = client()
  const j = await tokenRequest({ client_id: c.id, ...(c.secret ? { client_secret: c.secret } : {}), refresh_token: refresh, grant_type: 'refresh_token' })
  access = { token: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 }
  return access.token
}

async function channelName(): Promise<string> {
  const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + (await accessToken()) }, signal: AbortSignal.timeout(30_000) })
  const j = (await r.json().catch(() => ({}))) as MyChannel
  return j.items?.[0]?.snippet?.title || 'your channel'
}

// Opens the browser for Google sign-in and waits for the redirect to a one-shot local server.
export async function connect(withAnalytics = false): Promise<{ channel: string }> {
  const c = client()
  const verifier = b64url(crypto.randomBytes(48))
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest())
  const state = b64url(crypto.randomBytes(16))
  const { code, redirect } = await new Promise<{ code: string; redirect: string }>((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url || '/', 'http://127.0.0.1')
      if (u.pathname !== '/') return void res.writeHead(404).end()
      const ok = u.searchParams.get('state') === state && u.searchParams.get('code')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(`<!doctype html><meta charset="utf-8"><body style="font:16px Segoe UI,sans-serif;background:#0a0d16;color:#ece7de;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>${ok ? 'YouTube connected' : 'Sign-in was cancelled'}</h2><p>You can close this tab and go back to The Smartest Cat AI.</p></div>`)
      clearTimeout(timer)
      srv.close()
      if (ok) resolve({ code: u.searchParams.get('code')!, redirect: `http://127.0.0.1:${port}` })
      else reject(new YtError('Google sign-in was cancelled.'))
    })
    let port = 0
    const timer = setTimeout(() => (srv.close(), reject(new YtError('Google sign-in timed out. Try again.'))), 5 * 60_000)
    srv.listen(0, '127.0.0.1', () => {
      port = (srv.address() as AddressInfo).port
      const q = new URLSearchParams({
        client_id: c.id, redirect_uri: `http://127.0.0.1:${port}`, response_type: 'code', scope: withAnalytics ? `${SCOPES} ${ANALYTICS}` : SCOPES, state,
        code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent',
      })
      void shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + q.toString())
    })
  })
  const j = await tokenRequest({ client_id: c.id, ...(c.secret ? { client_secret: c.secret } : {}), code, code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' })
  if (!j.refresh_token) throw new YtError('Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.')
  // Google says which scopes it really granted (the person can untick the analytics one).
  ytSet({ refresh: j.refresh_token, analytics: String(j.scope ?? '').includes(ANALYTICS) })
  access = { token: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 }
  const channel = await channelName().catch(() => 'your channel')
  ytSet({ channel })
  return { channel }
}

export function disconnect(): void {
  const { refresh } = ytGet()
  if (refresh) void fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(refresh), { method: 'POST' }).catch(() => {})
  ytSet({ refresh: null, channel: null, analytics: false })
  access = null
}

export function setOwnClient(id: string, secret: string): void {
  ytSet({ clientId: id || null, clientSecret: secret || null, refresh: null, channel: null, analytics: false })
  access = null
}

function apiError(status: number, body: ApiFail): YtError {
  const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || ''
  if (status === 401) return new YtError('YouTube access expired. Connect your channel again.')
  if (/quotaExceeded|rateLimitExceeded/.test(reason)) return new YtError('YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.')
  if (/uploadLimitExceeded/.test(reason)) return new YtError('Your channel reached its daily upload limit on YouTube. Try again tomorrow.')
  if (/youtubeSignupRequired/.test(reason)) return new YtError('This Google account has no YouTube channel yet. Create one at youtube.com, then try again.')
  return new YtError(`YouTube refused the upload (${status}${reason ? ': ' + reason : ''}).`)
}

export interface UploadMeta {
  title: string
  description: string
  tags: string[]
  privacy: 'private' | 'unlisted' | 'public'
  publishAt?: string          // ISO time; YouTube requires privacy "private" for a scheduled video
  aiUse: boolean
  categoryId?: string
  language?: string           // BCP-47 code of the narration ("en", "ru")
  localizations?: Record<string, { title: string; description: string }>   // titles and descriptions in other languages
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

// Resumable upload in 8 MB chunks; a dropped connection resumes from the byte YouTube confirms.
export async function uploadVideo(file: string, meta: UploadMeta, onProgress: (f: number) => void): Promise<string> {
  const size = fs.statSync(file).size
  // YouTube rules: no < or > anywhere, title up to 100 characters, description up to 5000 bytes (not characters).
  const clean = (t: string): string => String(t ?? '').replace(/</g, '‹').replace(/>/g, '›')
  const title = [...clean(meta.title).trim()].slice(0, 100).join('')
  if (!title) throw new YtError('Write a title first.')
  const description = clean(meta.description)
  const bytes = Buffer.byteLength(description, 'utf8')
  if (bytes > 5000) throw new YtError(`The description is too long for YouTube: ${bytes} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.`)
  let tags = meta.tags.map((t) => t.replace(/[<>"]/g, '').trim()).filter(Boolean)
  while (tags.join(',').length > 480) tags = tags.slice(0, -1)
  // Other languages: YouTube shows the translated title and description to viewers who use those languages.
  const locs: Record<string, { title: string; description: string }> = {}
  for (const [code, v] of Object.entries(meta.localizations ?? {})) {
    if (!/^[a-z]{2}$/.test(code) || code === meta.language) continue
    const lt = [...clean(v.title).trim()].slice(0, 100).join('')
    const ld = clean(v.description)
    if (lt && Buffer.byteLength(ld, "utf8") <= 5000) locs[code] = { title: lt, description: ld }
  }
  const hasLoc = !!meta.language && Object.keys(locs).length > 0
  const body = {
    snippet: { title, description, tags, categoryId: meta.categoryId || '27', ...(meta.language ? { defaultLanguage: meta.language, defaultAudioLanguage: meta.language } : {}) },
    ...(hasLoc ? { localizations: locs } : {}),
    status: {
      privacyStatus: meta.publishAt ? 'private' : meta.privacy,
      ...(meta.publishAt ? { publishAt: meta.publishAt } : {}),
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: meta.aiUse,
    },
  }
  const init = await fetch(`https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status${hasLoc ? ',localizations' : ''}`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(size), 'X-Upload-Content-Type': 'video/mp4' },
    body: JSON.stringify(body),
  })
  if (!init.ok) throw apiError(init.status, await init.json().catch(() => ({})))
  const loc = init.headers.get('location')
  if (!loc) throw new YtError('YouTube did not start the upload. Try again.')
  const fd = fs.openSync(file, 'r')
  try {
    let pos = 0
    let fails = 0
    while (pos < size) {
      const len = Math.min(CHUNK, size - pos)
      const buf = Buffer.alloc(len)
      fs.readSync(fd, buf, 0, len, pos)
      let r: Response
      try {
        r = await fetch(loc, { method: 'PUT', headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Length': String(len), 'Content-Range': `bytes ${pos}-${pos + len - 1}/${size}` }, body: buf })
      } catch {
        if (++fails > 6) throw new YtError('The connection to YouTube kept dropping. Check your internet and press Upload again.')
        await sleep(2000 * fails)
        pos = await resumeOffset(loc, size)
        continue
      }
      if (r.status === 308) {
        // No Range header: YouTube kept nothing yet (Google's resumable upload docs), so the chunk is sent again.
        const range = r.headers.get('range')
        if (!range && ++fails > 6) throw new YtError('The connection to YouTube kept dropping. Check your internet and press Upload again.')
        pos = range ? Number(range.split('-')[1]) + 1 : 0
        if (range) fails = 0
        onProgress(pos / size)
        continue
      }
      if (r.ok) {
        const j = (await r.json()) as { id: string }
        onProgress(1)
        return j.id
      }
      if (r.status >= 500 && ++fails <= 6) {
        await sleep(2000 * fails)
        pos = await resumeOffset(loc, size)
        continue
      }
      throw apiError(r.status, await r.json().catch(() => ({})))
    }
    throw new YtError('YouTube did not confirm the upload.')
  } finally {
    fs.closeSync(fd)
  }
}

async function resumeOffset(loc: string, size: number): Promise<number> {
  try {
    const r = await fetch(loc, { method: 'PUT', headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Length': '0', 'Content-Range': `bytes */${size}` }, signal: AbortSignal.timeout(30_000) })
    const range = r.headers.get('range')
    return range ? Number(range.split('-')[1]) + 1 : 0
  } catch {
    return 0
  }
}

// Custom thumbnails need a phone-verified channel; a refusal is reported, not fatal.
export async function setThumbnail(videoId: string, png: string): Promise<string | null> {
  try {
    let img = nativeImage.createFromPath(png)
    if (img.isEmpty()) return 'Thumbnail file is missing.'
    if (img.getSize().width > 1280) img = img.resize({ width: 1280 })
    const jpg = img.toJPEG(88)
    const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'image/jpeg' }, body: new Uint8Array(jpg), signal: AbortSignal.timeout(60_000),
    })
    if (r.ok) return null
    const j = (await r.json().catch(() => ({}))) as ApiFail
    const reason = j?.error?.errors?.[0]?.reason || ''
    return /forbidden|insufficientPermissions/i.test(reason) || r.status === 403
      ? 'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.'
      : 'The thumbnail was not uploaded (' + r.status + '). Set it in YouTube Studio.'
  } catch {
    return 'The thumbnail was not uploaded. Set it in YouTube Studio.'
  }
}

export type Emit = (e: EngineEvent) => void

// ---------- learn from your channel (paid) ----------
async function getJson<T>(url: string): Promise<{ ok: boolean; status: number; body: Partial<T> }> {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + (await accessToken()) }, signal: AbortSignal.timeout(30_000) })
  return { ok: r.ok, status: r.status, body: ((await r.json().catch(() => ({}))) ?? {}) as Partial<T> }
}

// The newest 50 uploads of the connected channel with views and length (Data API, already granted), plus
// average view duration and the share watched when the analytics permission was given.
export async function myVideoStats(): Promise<{ stats: ChannelVideoStat[]; analytics: boolean }> {
  const ch = await getJson<MyChannel>('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true')
  if (ch.status === 401) throw new YtError('YouTube access expired. Connect your channel again.')
  const uploads = ch.body?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads
  if (!uploads) throw new YtError('This Google account has no YouTube channel yet. Create one at youtube.com, then try again.')
  const list = await getJson<MyVideos>(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${encodeURIComponent(uploads)}`)
  const ids = (list.body?.items ?? []).map((i) => i.contentDetails?.videoId).filter((x): x is string => !!x)
  if (!ids.length) return { stats: [], analytics: false }
  const v = await getJson<MyVideos>(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids.join(',')}`)
  const stats: ChannelVideoStat[] = (v.body?.items ?? []).map((x) => ({
    id: String(x.id), title: String(x.snippet?.title ?? ''), views: Number(x.statistics?.viewCount ?? 0),
    published: Date.parse(x.snippet?.publishedAt ?? '') || 0, seconds: isoSeconds(x.contentDetails?.duration ?? ''),
  }))
  if (!ytGet().analytics) return { stats, analytics: false }
  const today = new Date().toISOString().slice(0, 10)
  const q = new URLSearchParams({ ids: 'channel==MINE', startDate: '2006-01-01', endDate: today, metrics: 'views,averageViewDuration,averageViewPercentage', dimensions: 'video', sort: '-views', maxResults: '200' })
  const a = await getJson<Report>('https://youtubeanalytics.googleapis.com/v2/reports?' + q.toString())
  // No access (permission removed, API not enabled for an own client): the views alone still teach something.
  if (!a.ok) return { stats, analytics: false }
  const rows = new Map<string, [number, number]>((a.body?.rows ?? []).map((r) => [String(r[0]), [Number(r[2]), Number(r[3])]] as [string, [number, number]]))
  for (const s of stats) {
    const r = rows.get(s.id)
    if (r) Object.assign(s, { avgSec: Math.round(r[0]), avgPct: Math.round(r[1] * 10) / 10 })
  }
  return { stats, analytics: true }
}
