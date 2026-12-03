// Topic radar (paid licence only): the user's competitor channels, their recent long videos, and the outliers,
// videos with 3x or more views than that channel's median. Uses the YouTube Data API with the user's own key
// (free quota: one scan costs about 2 units per channel out of 10,000 a day).
// The pure helpers at the top are covered by scripts/test-text.mjs.
import type { RadarChannel, RadarVideo } from '../shared/types'

export const OUTLIER_X = 3
const MIN_AGE_DAYS = 3        // views of a brand new video have not settled yet
const LONG_SECONDS = 180      // Shorts can be up to 3 minutes; the radar looks at long videos only

// A channel link or handle -> what the API can look up.
export function parseChannelInput(raw: string): { id: string } | { handle: string } | { user: string } | { custom: string } | null {
  const s = String(raw ?? '').trim()
  if (!s) return null
  if (/^UC[\w-]{22}$/.test(s)) return { id: s }
  if (/^@[\w.-]{3,100}$/.test(s)) return { handle: s }
  let u: URL
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s)
  } catch {
    return null
  }
  if (!/(^|\.)youtube\.com$/i.test(u.hostname)) return null
  const parts = u.pathname.split('/').filter(Boolean).map((x) => decodeURIComponent(x))
  if (!parts.length) return null
  if (parts[0].startsWith('@') && parts[0].length > 1) return { handle: parts[0] }
  if (parts[0] === 'channel' && /^UC[\w-]{22}$/.test(parts[1] ?? '')) return { id: parts[1] }
  if (parts[0] === 'user' && parts[1]) return { user: parts[1] }
  if (parts[0] === 'c' && parts[1]) return { custom: parts[1] }
  return null
}

// ISO 8601 duration (PT1H2M3S) -> seconds.
export function isoSeconds(d: string): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(d ?? ''))
  if (!m) return 0
  return (Number(m[1] ?? 0) * 86400) + (Number(m[2] ?? 0) * 3600) + (Number(m[3] ?? 0) * 60) + Number(m[4] ?? 0)
}

export function median(xs: number[]): number {
  if (!xs.length) return 0
  const a = [...xs].sort((x, y) => x - y)
  const h = Math.floor(a.length / 2)
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2
}

// Per channel: long videos older than a few days; median of their views; the ones at OUTLIER_X or more.
// A channel with fewer than 5 such videos has no reliable median and gives no outliers.
export function findOutliers(videos: Omit<RadarVideo, 'ratio' | 'median'>[], now = Date.now()): RadarVideo[] {
  const out: RadarVideo[] = []
  const byChannel = new Map<string, typeof videos>()
  for (const v of videos) {
    if (v.seconds <= LONG_SECONDS || now - v.published < MIN_AGE_DAYS * 86400000) continue
    byChannel.set(v.channelId, [...(byChannel.get(v.channelId) ?? []), v])
  }
  for (const list of byChannel.values()) {
    if (list.length < 5) continue
    const med = median(list.map((v) => v.views))
    if (med <= 0) continue
    for (const v of list) {
      const ratio = Math.round((v.views / med) * 10) / 10
      if (ratio >= OUTLIER_X) out.push({ ...v, ratio, median: Math.round(med) })
    }
  }
  return out.sort((a, b) => b.ratio - a.ratio)
}

// ---------- network ----------
export class RadarError extends Error {}

// The parts of the YouTube Data API answers read here; every field may be missing.
type YtSnippet = { title?: string; channelId?: string; publishedAt?: string; thumbnails?: { medium?: { url?: string }; default?: { url?: string } } }
type YtList<T> = { items?: T[] }
type YtFail = { error?: { message?: string; status?: string; errors?: { reason?: string }[] } }

async function yt<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const q = new URLSearchParams({ ...params, key })
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${q}`, { signal: ctl.signal })
    const j = (await r.json().catch(() => ({}))) as T & YtFail
    if (!r.ok) {
      const reason = String(j?.error?.errors?.[0]?.reason ?? j?.error?.status ?? '')
      if (/keyInvalid|API_KEY_INVALID|badRequest/i.test(reason) || /API key not valid/i.test(j?.error?.message ?? '')) throw new RadarError('The YouTube API key is not valid. Change it in the radar (Find topics).')
      if (/quota/i.test(reason)) throw new RadarError('The YouTube API daily quota is used up. It resets at midnight Pacific time.')
      if (/accessNotConfigured|SERVICE_DISABLED|forbidden/i.test(reason)) throw new RadarError('Turn on "YouTube Data API v3" for this key in Google Cloud Console, then try again.')
      throw new RadarError('YouTube did not answer: ' + (j?.error?.message ?? r.status))
    }
    return j
  } catch (e) {
    if (e instanceof RadarError) throw e
    throw new RadarError('Could not reach YouTube. Check the internet connection.')
  } finally {
    clearTimeout(t)
  }
}

const thumbOf = (sn: YtSnippet | undefined): string => sn?.thumbnails?.medium?.url ?? sn?.thumbnails?.default?.url ?? ''

export async function resolveChannel(raw: string, key: string): Promise<RadarChannel> {
  const p = parseChannelInput(raw)
  if (!p) throw new RadarError('Paste a YouTube channel link, for example https://www.youtube.com/@channel')
  let id = 'id' in p ? p.id : ''
  if ('custom' in p) {
    const s = await yt<YtList<{ snippet?: YtSnippet }>>('search', { part: 'snippet', type: 'channel', q: p.custom, maxResults: '1' }, key)
    id = s.items?.[0]?.snippet?.channelId ?? ''
    if (!id) throw new RadarError('Channel not found.')
  }
  const params: Record<string, string> = { part: 'snippet,contentDetails' }
  if (id) params.id = id
  else if ('handle' in p) params.forHandle = p.handle
  else if ('user' in p) params.forUsername = p.user
  const r = await yt<YtList<{ id: string; snippet?: YtSnippet; contentDetails?: { relatedPlaylists?: { uploads?: string } } }>>('channels', params, key)
  const c = r.items?.[0]
  if (!c) throw new RadarError('Channel not found.')
  return { id: c.id, title: String(c.snippet?.title ?? c.id), thumb: thumbOf(c.snippet), uploads: String(c.contentDetails?.relatedPlaylists?.uploads ?? '') }
}

// The newest 50 uploads of one channel with their views and length (2 quota units).
export async function channelVideos(ch: RadarChannel, key: string): Promise<Omit<RadarVideo, 'ratio' | 'median'>[]> {
  if (!ch.uploads) return []
  const list = await yt<YtList<{ contentDetails?: { videoId?: string } }>>('playlistItems', { part: 'contentDetails', playlistId: ch.uploads, maxResults: '50' }, key)
  const ids = (list.items ?? []).map((i) => i.contentDetails?.videoId).filter((x): x is string => !!x)
  if (!ids.length) return []
  const v = await yt<YtList<{ id: string; snippet?: YtSnippet; statistics?: { viewCount?: string }; contentDetails?: { duration?: string } }>>('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') }, key)
  return (v.items ?? []).map((x) => ({
    id: String(x.id),
    channelId: ch.id,
    channel: ch.title,
    title: String(x.snippet?.title ?? ''),
    views: Number(x.statistics?.viewCount ?? 0),
    published: Date.parse(x.snippet?.publishedAt ?? '') || 0,
    seconds: isoSeconds(x.contentDetails?.duration ?? ''),
    thumb: thumbOf(x.snippet),
  }))
}
