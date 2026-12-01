// Free research for models that cannot search the web (free models, local models, most direct providers):
// the app itself finds Wikipedia articles on the topic and gives their text to the researcher, who may quote only
// from that text. Wikipedia's API is free and needs no key. Articles come from the narration language edition and
// from the English one (usually the most detailed).

const UA = { 'User-Agent': 'SmartestCatAI/1.0 (desktop documentary tool)' }
const WIKI: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }

export interface FoundText { id: string; title: string; url: string; publisher: string; text: string }

async function getJson(url: string, stop?: AbortSignal): Promise<any> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: UA, signal: stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal })
    return r.ok ? await r.json() : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

async function search(lang: string, q: string, n: number, stop?: AbortSignal): Promise<string[]> {
  const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', list: 'search', srsearch: q, srlimit: String(n), format: 'json', origin: '*' }), stop)
  return (j?.query?.search ?? []).map((x: any) => String(x.title))
}

async function article(lang: string, title: string, stop?: AbortSignal): Promise<{ title: string; text: string } | null> {
  const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', titles: title, format: 'json', origin: '*' }), stop)
  const page: any = Object.values(j?.query?.pages ?? {})[0]
  const text = String(page?.extract ?? '')
    .replace(/\n==+\s*(See also|References|Notes|Further reading|External links|Bibliography|Sources|Литература|Примечания|Ссылки|См\. также)\s*==+[\s\S]*$/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.length > 400 ? { title: String(page.title), text } : null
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
