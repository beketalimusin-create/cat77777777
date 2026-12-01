/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed JSON answers of outside APIs, read field by field */
import fs from 'node:fs'
import { getPexelsKey, getPixabayKey, stockVideoOn } from './settings'

// Free image archives. Every candidate carries its licence and author so the credit line can be printed.
export interface Candidate {
  thumb: string
  full: string
  pageUrl: string
  title: string
  license: string
  author: string
  source: 'wikimedia' | 'openverse' | 'nasa' | 'pexels' | 'pixabay'
  rank: number // licence preference: 0 best
  video?: { url: string; seconds: number } // a stock video clip; thumb/full are then its still frame
}

const UA = { 'User-Agent': 'SmartestCatAI/1.0 (desktop video tool)' }
const ENT: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }
const strip = (h: string): string =>
  String(h || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
      e[0] === '#' ? codePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10), m) : ENT[e.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()

// A broken numeric entity in archive HTML (&#1114112;) must not throw and stop the image stage.
function codePoint(n: number, raw: string): string {
  return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : raw
}

// "Unknown authorUnknown author" and "Anonymous Unknown author" -> "Unknown author"
const dedupe = (t: string): string => t.replace(/^(.{4,}?)\s*\1+$/i, '$1').replace(/^(anonymous|unknown)\s*(?=unknown author)/i, '').trim()

function licRank(l: string): number {
  const s = l.toLowerCase()
  if (s.includes('public domain') || s.includes('pd') || s.includes('cc0') || s.includes('no restrictions')) return 0
  if (/cc[ -]?by(?![ -]?(sa|nc|nd))/.test(s) || s === 'by') return 1
  if (s.includes('sa')) return 2
  return 9
}

// Each request has its own timeout and also stops when the project is stopped.
const both = (ctl: AbortController, stop?: AbortSignal): AbortSignal => (stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal)

async function getJson(url: string, headers: Record<string, string> = {}, stop?: AbortSignal): Promise<any> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: { ...UA, ...headers }, signal: both(ctl, stop) })
    if (!r.ok) return null
    return await r.json()
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

export async function wikimedia(q: string, n = 8, stop?: AbortSignal): Promise<Candidate[]> {
  const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: q + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: String(n),
    prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '1920', origin: '*',
  })
  const j = await getJson(u, {}, stop)
  const pages = Object.values(j?.query?.pages ?? {}) as any[]
  return pages
    .map((p): Candidate | null => {
      const ii = p.imageinfo?.[0]
      if (!ii || !/image\/(jpeg|png)/.test(ii.mime) || (ii.width ?? 0) < 500) return null
      const md = ii.extmetadata ?? {}
      const license = strip(md.LicenseShortName?.value) || 'see source'
      return { thumb: ii.thumburl || ii.url, full: ii.thumburl || ii.url, pageUrl: ii.descriptionurl, title: strip(p.title).replace(/^File:/, ''), license, author: dedupe(strip(md.Artist?.value)).slice(0, 80) || 'Wikimedia Commons', source: 'wikimedia', rank: licRank(license) }
    })
    .filter((x): x is Candidate => !!x && x.rank < 9)
}

export async function openverse(q: string, n = 6, stop?: AbortSignal): Promise<Candidate[]> {
  const u = 'https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, page_size: String(n), license_type: 'commercial,modification', mature: 'false' })
  const j = await getJson(u, {}, stop)
  return (j?.results ?? [])
    .map((r: any) => {
      const license = (r.license === 'pdm' || r.license === 'cc0' ? 'Public domain' : 'CC ' + String(r.license).toUpperCase() + ' ' + (r.license_version ?? '')).trim()
      return { thumb: r.thumbnail || r.url, full: r.url, pageUrl: r.foreign_landing_url || r.url, title: r.title || q, license, author: r.creator || 'Unknown', source: 'openverse' as const, rank: licRank(license) }
    })
    .filter((x: Candidate) => x.rank < 9 && !/nd|nc/i.test(x.license))
}

export async function nasa(q: string, n = 4, stop?: AbortSignal): Promise<Candidate[]> {
  const j = await getJson('https://images-api.nasa.gov/search?' + new URLSearchParams({ q, media_type: 'image', page_size: String(n) }), {}, stop)
  return (j?.collection?.items ?? []).slice(0, n).map((it: any) => {
    const d = it.data?.[0] ?? {}
    const id = d.nasa_id
    return { thumb: it.links?.[0]?.href, full: `https://images-assets.nasa.gov/image/${id}/${id}~large.jpg`, pageUrl: `https://images.nasa.gov/details/${id}`, title: d.title || q, license: 'Public domain (NASA)', author: d.center ? 'NASA ' + d.center : 'NASA', source: 'nasa' as const, rank: 0 }
  }).filter((c: Candidate) => c.thumb)
}

export async function pexels(q: string, n = 4, stop?: AbortSignal): Promise<Candidate[]> {
  const key = getPexelsKey()
  if (!key) return []
  const j = await getJson('https://api.pexels.com/v1/search?' + new URLSearchParams({ query: q, per_page: String(n) }), { Authorization: key }, stop)
  return (j?.photos ?? []).map((p: any) => ({ thumb: p.src?.medium, full: p.src?.large2x || p.src?.original, pageUrl: p.url, title: p.alt || q, license: 'Pexels License', author: p.photographer || 'Pexels', source: 'pexels' as const, rank: 1 }))
}

// Stock video (Pexels and Pixabay, both free for commercial use, no credit required). Modern footage: the archivist
// is told to use it only for timeless things (sea, ice, fog, fire, sky, landscapes), never for a specific person or event.
// Clips come in HD (up to 1920 px wide) to keep downloads and rendering light.
// A slug with a stray '%' (e.g. "50%-off") must not throw and fail the whole image search.
const decodeSafe = (x: string): string => {
  try {
    return decodeURIComponent(x)
  } catch {
    return x
  }
}
const slugTitle = (u: string): string => decodeSafe((u.match(/\/video\/([^/]+?)(?:-\d+)?\/?$/) ?? [])[1] ?? '').replace(/-/g, ' ')
export async function pexelsVideos(q: string, n = 3, stop?: AbortSignal): Promise<Candidate[]> {
  const key = getPexelsKey()
  if (!key) return []
  const j = await getJson('https://api.pexels.com/v1/videos/search?' + new URLSearchParams({ query: q, per_page: String(n), size: 'medium' }), { Authorization: key }, stop)
  return (j?.videos ?? []).flatMap((v: any) => {
    const files = (v.video_files ?? []).filter((f: any) => f.file_type === 'video/mp4' && f.width >= 1000 && f.width <= 1920 && f.link)
    const best = files.sort((a: any, b: any) => b.width - a.width)[0]
    if (!best || !v.image) return []
    return [{ thumb: v.image, full: v.image, pageUrl: v.url, title: slugTitle(v.url || '') || q, license: 'Pexels License', author: v.user?.name || 'Pexels', source: 'pexels' as const, rank: 3, video: { url: best.link, seconds: Number(v.duration) || 10 } }]
  })
}
export async function pixabayVideos(q: string, n = 3, stop?: AbortSignal): Promise<Candidate[]> {
  const key = getPixabayKey()
  if (!key) return []
  const j = await getJson('https://pixabay.com/api/videos/?' + new URLSearchParams({ key, q: q.slice(0, 100), per_page: String(Math.max(3, n)), safesearch: 'true' }), {}, stop)
  return (j?.hits ?? []).slice(0, n).flatMap((h: any) => {
    const f = [h.videos?.large, h.videos?.medium].find((x: any) => x?.url && x.width >= 1000 && x.width <= 1920)
    if (!f || !f.thumbnail) return []
    return [{ thumb: f.thumbnail, full: f.thumbnail, pageUrl: h.pageURL, title: h.tags || q, license: 'Pixabay Content License', author: h.user || 'Pixabay', source: 'pixabay' as const, rank: 3, video: { url: f.url, seconds: Number(h.duration) || 10 } }]
  })
}

export async function searchAll(q: string, spaceish: boolean, stop?: AbortSignal): Promise<Candidate[]> {
  const vid = stockVideoOn()
  const [a, b, c, d, e, g] = await Promise.all([wikimedia(q, 8, stop), openverse(q, 6, stop), spaceish ? nasa(q, 4, stop) : Promise.resolve([]), pexels(q, 4, stop), vid ? pexelsVideos(q, 2, stop) : Promise.resolve([]), vid ? pixabayVideos(q, 2, stop) : Promise.resolve([])])
  const seen = new Set<string>()
  return [...a, ...c, ...b, ...d, ...e, ...g].filter((x) => (seen.has(x.full) ? false : (seen.add(x.full), true))).sort((x, y) => x.rank - y.rank)
}

export async function download(url: string, file: string, stop?: AbortSignal): Promise<boolean> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 45000)
  try {
    const r = await fetch(url, { headers: UA, signal: both(ctl, stop) })
    if (!r.ok) return false
    const type = r.headers.get('content-type') || ''
    if (!/image\/(jpeg|png|webp)/.test(type)) return false
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 10_000 || buf.length > 40_000_000) return false
    fs.writeFileSync(file, buf)
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

// A stock video clip: MP4 only, at most 150 MB, two minutes to arrive.
export async function downloadVideo(url: string, file: string, stop?: AbortSignal): Promise<boolean> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 120000)
  try {
    const r = await fetch(url, { headers: UA, signal: both(ctl, stop), redirect: 'follow' })
    if (!r.ok || !/video\/mp4|octet-stream/.test(r.headers.get('content-type') || '')) return false
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 50_000 || buf.length > 150_000_000) return false
    fs.writeFileSync(file, buf)
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

export const isSpacey = (topic: string): boolean => /space|nasa|apollo|moon|mars|rocket|orbit|planet|astronaut|satellite|galaxy|telescope/i.test(topic)
