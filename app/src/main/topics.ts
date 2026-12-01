// Topic finder: what people really type into YouTube search, from YouTube's own search suggestions
// (free, no key). A seed word is asked as it is, with question words in front and with letters after it;
// a suggestion that comes back for many of these and near the top of the lists is searched more often.

const HL: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }
const ASK: Record<string, string[]> = {
  English: ['why', 'how', 'what happened to', 'the truth about'],
  Russian: ['почему', 'как', 'что случилось с', 'правда о'],
  Spanish: ['por qué', 'cómo', 'qué pasó con', 'la verdad sobre'],
  Portuguese: ['por que', 'como', 'o que aconteceu com', 'a verdade sobre'],
  German: ['warum', 'wie', 'was geschah mit', 'die wahrheit über'],
  French: ['pourquoi', 'comment', 'que s’est-il passé', 'la vérité sur'],
  Italian: ['perché', 'come', 'cosa è successo a', 'la verità su'],
  Turkish: ['neden', 'nasıl', 'gerçek'],
  Indonesian: ['kenapa', 'bagaimana', 'apa yang terjadi'],
}
const LETTERS: Record<string, string> = { Russian: 'абвгдкмпс', English: 'abcdhmstw' }

export interface Search { q: string; score: number }

export async function suggestions(seed: string, language: string, signal?: AbortSignal): Promise<Search[]> {
  const s = seed.replace(/\s+/g, ' ').trim().slice(0, 80)
  if (s.length < 2) return []
  const hl = HL[language] ?? 'en'
  const letters = LETTERS[language] ?? (/^[\p{Script=Latin}\s\d'-]+$/u.test(s) ? LETTERS.English : '')
  const queries = [s, ...(ASK[language] ?? []).map((w) => `${w} ${s}`), ...[...letters].map((l) => `${s} ${l}`)]
  const score = new Map<string, number>()
  const one = async (q: string): Promise<void> => {
    const ctl = new AbortController()
    const tm = setTimeout(() => ctl.abort(), 8000)
    try {
      const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${hl}&q=${encodeURIComponent(q)}`, { signal: signal ? AbortSignal.any([ctl.signal, signal]) : ctl.signal })
      if (!r.ok) return
      const j = (await r.json()) as [string, string[]]
      ;(Array.isArray(j?.[1]) ? j[1] : []).slice(0, 10).forEach((x, i) => {
        const k = String(x).toLowerCase().trim()
        if (k && k !== s.toLowerCase()) score.set(k, (score.get(k) ?? 0) + (10 - i))
      })
    } catch {
      /* one query failed: the others still count */
    } finally {
      clearTimeout(tm)
    }
  }
  // A few at a time: the suggestion service is fast but does not like bursts.
  for (let i = 0; i < queries.length; i += 4) await Promise.all(queries.slice(i, i + 4).map(one))
  return [...score.entries()].map(([q, sc]) => ({ q, score: sc })).sort((a, b) => b.score - a.score).slice(0, 60)
}
