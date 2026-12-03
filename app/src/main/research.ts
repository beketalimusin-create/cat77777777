// Free research for models that cannot search the web (free models, local models, most direct providers):
// the app itself finds Wikipedia articles on the topic and gives their text to the researcher, who may quote only
// from that text. Wikipedia's API is free and needs no key. Articles come from the narration language edition and
// from the English one (usually the most detailed).

const UA = { 'User-Agent': 'SmartestCatAI/1.0 (desktop documentary tool)' }
const WIKI: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }

export interface FoundText { id: string; title: string; url: string; publisher: string; text: string }

// Wikipedia API answers (action=query), only the fields read below.
type WikiAnswer = { query?: { search?: { title: string }[]; pages?: Record<string, { title?: string; extract?: string }> } }

async function getJson(url: string, stop?: AbortSignal): Promise<WikiAnswer | null> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: UA, signal: stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal })
    return r.ok ? ((await r.json()) as WikiAnswer) : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

async function search(lang: string, q: string, n: number, stop?: AbortSignal): Promise<string[]> {
  const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', list: 'search', srsearch: q, srlimit: String(n), format: 'json', origin: '*' }), stop)
  return (j?.query?.search ?? []).map((x) => String(x.title))
}

async function article(lang: string, title: string, stop?: AbortSignal): Promise<{ title: string; text: string } | null> {
  const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', titles: title, format: 'json', origin: '*' }), stop)
  const page = Object.values(j?.query?.pages ?? {})[0]
  const text = String(page?.extract ?? '')
    .replace(/\n==+\s*(See also|References|Notes|Further reading|External links|Bibliography|Sources|Литература|Примечания|Ссылки|См\. также)\s*==+[\s\S]*$/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.length > 400 ? { title: String(page?.title), text } : null
}

// Up to `max` articles, most relevant first; each text is cut to `chars` characters.
export async function wikiSources(queries: string[], language: string, stop?: AbortSignal, max = 6, chars = 6000): Promise<FoundText[]> {
  const langs = [...new Set([WIKI[language] ?? 'en', 'en'])]
  const titles: { lang: string; title: string }[] = []
  for (const lang of langs) {
    for (const q of queries.filter(Boolean)) {
      for (const t of await search(lang, q, 4, stop)) if (!titles.some((x) => x.lang === lang && x.title === t)) titles.push({ lang, title: t })
    }
  }
  const out: FoundText[] = []
  for (const { lang, title } of titles) {
    if (out.length >= max) break
    const a = await article(lang, title, stop)
    if (!a || out.some((o) => o.title === a.title)) continue
    out.push({ id: 'S' + (out.length + 1), title: a.title, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(a.title.replace(/ /g, '_'))}`, publisher: `Wikipedia (${lang})`, text: a.text.slice(0, chars) })
  }
  return out
}

// ---------- one page the user gives as the main source (paid feature "video from a link") ----------

// Only ordinary web pages: no files, no local or private network addresses, no passwords in the link.
export function safeUrl(raw: string): URL | null {
  let u: URL
  try {
    u = new URL(String(raw ?? '').trim())
  } catch {
    return null
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null
  const h = u.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!h.includes('.') && !h.includes(':')) return null // localhost, intranet names
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h === '::1' || /^f[cd]|^fe80/.test(h) || h.endsWith('.local') || h.endsWith('.localhost')) return null
  return u
}

// https://ru.wikipedia.org/wiki/Урук -> { lang: 'ru', title: 'Урук' }: read through the article API (clean text).
export function wikiPage(raw: string): { lang: string; title: string } | null {
  const u = safeUrl(raw)
  const m = u && /^([a-z-]{2,12})\.(?:m\.)?wikipedia\.org$/.exec(u.hostname)
  const t = u && /^\/wiki\/(.+)$/.exec(u.pathname)
  if (!m || !t) return null
  try {
    return { lang: m[1], title: decodeURIComponent(t[1]).replace(/_/g, ' ') }
  } catch {
    return null
  }
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' }
const decode = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m
    }
    return ENT[e.toLowerCase()] ?? m
  })

// Readable text of an HTML page: the article (or main, or body) without scripts, styles, menus and footers.
export function pageText(html: string, url: string): { title: string; text: string; publisher: string } {
  const og = /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1]
  const tt = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]
  let body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, '')
  body = /<article\b[\s\S]*<\/article>/i.exec(body)?.[0] ?? /<main\b[\s\S]*<\/main>/i.exec(body)?.[0] ?? /<body\b[\s\S]*<\/body>/i.exec(body)?.[0] ?? body
  body = body.replace(/<(nav|header|footer|aside|form|button|figure)\b[\s\S]*?<\/\1>/gi, ' ')
  const text = decode(body.replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|article)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\u00a0]+/g, ' ').split('\n').map((l) => l.trim()).filter((l) => l.length > 1).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  let host = url
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch { /* keep the raw link */ }
  return { title: decode((og || tt || host).replace(/\s+/g, ' ').trim()).slice(0, 200), text, publisher: host }
}

// Fetch the page (or the Wikipedia article) as source S0. Null when it cannot be read or has too little text.
export async function fetchPage(raw: string, stop?: AbortSignal, chars = 12000): Promise<FoundText | null> {
  const u = safeUrl(raw)
  if (!u) return null
  const w = wikiPage(u.href)
  if (w) {
    const a = await article(w.lang, w.title, stop)
    return a ? { id: 'S0', title: a.title, url: u.href, publisher: `Wikipedia (${w.lang})`, text: a.text.slice(0, chars) } : null
  }
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(u.href, { headers: { ...UA, Accept: 'text/html,text/plain' }, redirect: 'follow', signal: stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal })
    if (!r.ok || !safeUrl(r.url || u.href)) return null
    const type = r.headers.get('content-type') ?? ''
    if (!/text\/(html|plain)|xhtml/.test(type)) return null
    const html = (await r.text()).slice(0, 3_000_000)
    const pg = /text\/plain/.test(type) ? { title: u.hostname, text: html, publisher: u.hostname.replace(/^www\./, '') } : pageText(html, u.href)
    return pg.text.length > 400 ? { id: 'S0', title: pg.title, url: u.href, publisher: pg.publisher, text: pg.text.slice(0, chars) } : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}
