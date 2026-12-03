// Pure text helpers (no Electron): YouTube limits, quote matching, on-screen labels. Covered by scripts/test-text.mjs.
// Quote check text: lower case, letters and digits of any alphabet, single spaces.
export function norm(t: string): string {
  return t.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\s]+/gu, '').replace(/\s+/g, ' ').trim()
}

// YouTube forbids < and > in titles, descriptions and tags.
export const noAngles = (t: string): string => t.replace(/</g, '‹').replace(/>/g, '›')
export const YT_DESC_BYTES = 5000
const bytes = (t: string): number => Buffer.byteLength(t, 'utf8')
function cutBytes(t: string, max: number): string {
  if (max <= 0) return ''
  let out = ''
  let n = 0
  for (const ch of t) {
    n += bytes(ch)
    if (n > max) break
    out += ch
  }
  return out
}
// The description limit is 5000 bytes, not characters: Cyrillic, Hindi or Japanese text uses 2-3 bytes per letter.
// Required credits stay whole; the source list is shortened first, then the description text, then the chapters.
export function fitDescription(desc: string, chapters: string, sources: string[], required: string[], lang = 'English'): string {
  const NL = '\n'
  const w = descWords(lang)
  const build = (d: string, ch: string, src: string[]): string =>
    [d, ch ? w.chapters + NL + ch : '', src.length ? w.sources + NL + src.join(NL) : '', ...required].filter(Boolean).map(noAngles).join(NL + NL)
  let src = [...sources]
  let d = desc
  const ch = chapters
  let out = build(d, ch, src)
  while (bytes(out) > YT_DESC_BYTES && src.length > 3) out = build(d, ch, (src = src.slice(0, -1)))
  if (bytes(out) > YT_DESC_BYTES) {
    const room = YT_DESC_BYTES - bytes(build('', ch, src)) - 4
    d = room > 40 ? cutBytes(d, room - 4).replace(/\s+\S*$/, '') + '…' : ''
    out = build(d, ch, src)
  }
  if (bytes(out) > YT_DESC_BYTES) out = build(d, ch, (src = []))
  if (bytes(out) > YT_DESC_BYTES) out = build(d, '', src)
  if (bytes(out) <= YT_DESC_BYTES) return out
  // The required credits alone do not fit (a long video with many pictures). First drop the links from the credit
  // lines (author and licence stay for every picture; links stay in out/upload.txt). Only if that is still too long,
  // keep whole lines and say how many more there are: a credit is never cut in the middle.
  const short = required.map((r) => r.split(NL).map((l) => l.replace(/ · \S+$/, '')).join(NL))
  const lean = short.map(noAngles).join(NL + NL)
  if (bytes(lean) <= YT_DESC_BYTES) return lean
  const lines = lean.split(NL)
  const more = (i: number): string => w.more.replace('{n}', String(lines.slice(i).filter((x) => x.trim()).length))
  const kept: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (bytes([...kept, lines[i], more(i + 1)].join(NL)) > YT_DESC_BYTES) {
      kept.push(more(i))
      break
    }
    kept.push(lines[i])
  }
  return kept.join(NL)
}

// Headings of the YouTube description, in the video's language (a Russian video gets Russian headings).
export type DescWords = { chapters: string; sources: string; images: string; music: string; ai: string; more: string }
const DESC: Record<string, DescWords> = {
  English: { chapters: 'Chapters', sources: 'Sources', images: 'Image credits', music: 'Music', ai: 'Some illustrations in this video are AI-generated and labelled on screen.', more: '+ {n} more' },
  Spanish: { chapters: 'Capítulos', sources: 'Fuentes', images: 'Créditos de las imágenes', music: 'Música', ai: 'Algunas ilustraciones de este vídeo están generadas por IA y se indican en pantalla.', more: 'y {n} más' },
  Portuguese: { chapters: 'Capítulos', sources: 'Fontes', images: 'Créditos das imagens', music: 'Música', ai: 'Algumas ilustrações deste vídeo foram geradas por IA e estão indicadas na tela.', more: 'e mais {n}' },
  German: { chapters: 'Kapitel', sources: 'Quellen', images: 'Bildnachweise', music: 'Musik', ai: 'Einige Illustrationen in diesem Video sind KI-generiert und im Bild gekennzeichnet.', more: 'und {n} weitere' },
  French: { chapters: 'Chapitres', sources: 'Sources', images: 'Crédits des images', music: 'Musique', ai: 'Certaines illustrations de cette vidéo sont générées par IA et signalées à l’écran.', more: 'et {n} autres' },
  Italian: { chapters: 'Capitoli', sources: 'Fonti', images: 'Crediti delle immagini', music: 'Musica', ai: 'Alcune illustrazioni di questo video sono generate dall’IA e indicate sullo schermo.', more: 'e altri {n}' },
  Russian: { chapters: 'Главы', sources: 'Источники', images: 'Авторы изображений', music: 'Музыка', ai: 'Некоторые иллюстрации в этом видео созданы ИИ и подписаны на экране.', more: 'и ещё {n}' },
  Turkish: { chapters: 'Bölümler', sources: 'Kaynaklar', images: 'Görsel kaynakları', music: 'Müzik', ai: 'Bu videodaki bazı çizimler yapay zekâ ile üretildi ve ekranda belirtildi.', more: 've {n} tane daha' },
  Hindi: { chapters: 'अध्याय', sources: 'स्रोत', images: 'तस्वीरों का श्रेय', music: 'संगीत', ai: 'इस वीडियो के कुछ चित्र AI से बनाए गए हैं और स्क्रीन पर लिखा है।', more: 'और {n}' },
  Indonesian: { chapters: 'Bab', sources: 'Sumber', images: 'Kredit gambar', music: 'Musik', ai: 'Beberapa ilustrasi dalam video ini dibuat AI dan ditandai di layar.', more: 'dan {n} lagi' },
  Japanese: { chapters: 'チャプター', sources: '出典', images: '画像クレジット', music: '音楽', ai: 'この動画の一部のイラストはAIで生成したもので、画面に表示しています。', more: 'ほか{n}件' },
  Korean: { chapters: '챕터', sources: '출처', images: '이미지 출처', music: '음악', ai: '이 영상의 일부 일러스트는 AI로 만들었으며 화면에 표시되어 있습니다.', more: '외 {n}개' },
}
export const descWords = (lang: string): DescWords => DESC[lang] ?? DESC.English

// Archive titles: significant words (for matching a picture to the storyboard query) and clean captions.
const STOP = new Set(['почему', 'зачем', 'когда', 'который', 'которые', 'после', 'перед', 'inside', 'behind', 'secret', 'untold', 'really', 'the', 'and', 'with', 'from', 'that', 'this', 'into', 'over', 'their', 'there', 'were', 'when', 'what', 'which', 'about', 'after', 'before', 'during', 'photo', 'image', 'portrait', 'picture', 'scene', 'view', 'file', 'jpg', 'png', 'jpeg', 'why', 'how', 'had', 'has', 'did', 'was', 'who'])
export function sig(t: string): string[] {
  return String(t).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w))
}
// Does an archive title fit the query? Without a vision check (strict: the free team) one shared word lets in a bee
// photo tagged "panama" for the canal, so a query of two or more words needs two of them in the title.
export function titleMatches(title: string, query: string, strict: boolean): boolean {
  const words = sig(query)
  if (!words.length) return false
  const shared = new Set(sig(title).filter((w) => words.includes(w))).size
  return shared >= (strict ? Math.min(2, words.length) : 1)
}
// A caption from an archive title, or '' when the title is only a file code ("jsc2019e036695").
export function cleanTitle(t: string): string {
  const s = t
    .replace(/\.(jpe?g|png|tiff?|gif|webp)$/i, '')
    .replace(/_+/g, ' ')
    .replace(/\s+-\s+NARA\s+-\s+\d+/i, '')
    .replace(/\(cropped\)/i, '')
    .replace(/\s*\(\d{6,}\)/g, '') // Flickr photo numbers
    .replace(/\s*\d{4}-\d{2}-\d{2}[-T ]\d{2}[.:]\d{2}[.:]\d{2}\s*Z?/g, '') // camera time stamps
    .replace(/\s+/g, ' ')
    .trim()
  // Parts split by " - ": archive codes (AS11-36-5387, GPN-2000-001212 full) and parts repeated inside a longer part go.
  const real = (x: string): boolean => x.split(/\s+/).some((w) => /^\p{L}{3,}/u.test(w) && !/\d/.test(w) && !/^(main|full|large|small|orig|original)$/i.test(w))
  let parts = s.split(/\s+-\s+/).map((x) => x.trim()).filter(real)
  parts = parts.filter((x, i) => !parts.some((y, j) => j !== i && y.length > x.length && y.toLowerCase().includes(x.toLowerCase())))
  let out = parts.join(' - ')
  if (out.length > 70) out = out.slice(0, 69).replace(/\s+\S*$/, '').replace(/[\s,;:(-]+$/, '') + '…'
  return out
}

// On-screen words in the narration language.
export type Labels = { chapter: string; ai: string; cta: string; sub: string }
const LABELS: Record<string, Labels> = {
  English: { chapter: 'CHAPTER', ai: 'AI ILLUSTRATION', cta: 'Full story on YouTube', sub: 'SUBSCRIBE' },
  Spanish: { chapter: 'CAPÍTULO', ai: 'ILUSTRACIÓN IA', cta: 'Historia completa en YouTube', sub: 'SUSCRÍBETE' },
  Portuguese: { chapter: 'CAPÍTULO', ai: 'ILUSTRAÇÃO IA', cta: 'História completa no YouTube', sub: 'INSCREVA-SE' },
  German: { chapter: 'KAPITEL', ai: 'KI-ILLUSTRATION', cta: 'Die ganze Geschichte auf YouTube', sub: 'ABONNIEREN' },
  French: { chapter: 'CHAPITRE', ai: 'ILLUSTRATION IA', cta: 'L’histoire complète sur YouTube', sub: 'ABONNEZ-VOUS' },
  Italian: { chapter: 'CAPITOLO', ai: 'ILLUSTRAZIONE IA', cta: 'La storia completa su YouTube', sub: 'ISCRIVITI' },
  Russian: { chapter: 'ГЛАВА', ai: 'ИИ-ИЛЛЮСТРАЦИЯ', cta: 'Полная история на YouTube', sub: 'ПОДПИШИТЕСЬ' },
  Turkish: { chapter: 'BÖLÜM', ai: 'YAPAY ZEKA ÇİZİMİ', cta: 'Hikayenin tamamı YouTube’da', sub: 'ABONE OL' },
  Hindi: { chapter: 'अध्याय', ai: 'AI चित्र', cta: 'पूरी कहानी YouTube पर', sub: 'सब्सक्राइब करें' },
  Indonesian: { chapter: 'BAB', ai: 'ILUSTRASI AI', cta: 'Kisah lengkap di YouTube', sub: 'SUBSCRIBE' },
  Japanese: { chapter: 'チャプター', ai: 'AIイラスト', cta: '続きはYouTubeで', sub: 'チャンネル登録' },
  Korean: { chapter: '챕터', ai: 'AI 일러스트', cta: '전체 이야기는 YouTube에서', sub: '구독하기' },
}
export const labelsFor = (lang: string): Labels => LABELS[lang] ?? LABELS.English

// OpenRouter resets the free daily request counter at midnight UTC; the team starts again a few minutes after it.
export function nextFreeReset(now = Date.now()): number {
  const d = new Date(now)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 5)
}

// Word-by-word captions for Shorts. The voice gives one clip per line, not per word, so each word gets a share of the
// line's time by its length, plus a small pause after commas and full stops. Words come from Intl.Segmenter, which
// also splits Japanese (no spaces). Chunks of up to 3 words / 18 letters are shown together, the spoken word lit.
export interface WordChunk { at: number; end: number; words: { w: string; at: number }[] }
export function wordChunks(text: string, lang: string, at: number, dur: number): WordChunk[] {
  const seg = new Intl.Segmenter(lang || 'en', { granularity: 'word' })
  const words: { w: string; weight: number; stop: boolean }[] = []
  for (const s of seg.segment(text.replace(/\s+/g, ' ').trim())) {
    const piece = s.segment
    if (s.isWordLike) words.push({ w: piece, weight: [...piece].length + 2, stop: false })
    else if (words.length && piece.trim()) {
      // Punctuation sticks to the word before it and adds a pause; brackets and quotes opening the next word wait for it.
      const last = words[words.length - 1]
      const p = piece.trim()
      // Quotes and brackets are left out of the big captions: a lone » or ) at the end of a word looks broken.
      const kept = p.replace(/[«»“”„"'()[\]¿¡]/g, '')
      if (!kept) continue
      last.w += kept
      if (/[.!?…。！？]/.test(p)) { last.weight += 6; last.stop = true } else if (/[,;:—–、，]/.test(p)) { last.weight += 3; last.stop = true }
    }
  }
  if (!words.length || dur <= 0) return []
  const total = words.reduce((n, x) => n + x.weight, 0)
  const chunks: WordChunk[] = []
  let t = at
  let cur: WordChunk | null = null
  let letters = 0
  for (const x of words) {
    const d = (dur * x.weight) / total
    if (!cur || cur.words.length >= 3 || letters + [...x.w].length > 18) {
      if (cur) chunks.push(cur)
      cur = { at: t, end: t, words: [] }
      letters = 0
    }
    cur.words.push({ w: x.w, at: t })
    letters += [...x.w].length
    t += d
    cur.end = t
    if (x.stop) {
      chunks.push(cur)
      cur = null
    }
  }
  if (cur) chunks.push(cur)
  return chunks.map((c) => ({ ...c, at: Math.round(c.at * 100) / 100, end: Math.round(c.end * 100) / 100, words: c.words.map((w) => ({ w: w.w, at: Math.round(w.at * 100) / 100 })) }))
}

// Caption for TikTok / Instagram: the Short's title, then up to five hashtags from the video's tags.
export function socialCaption(title: string, tags: string[]): string {
  const hash = [...new Set(tags.map((t) => '#' + t.replace(/[^\p{L}\p{N}]+/gu, '')).filter((t) => t.length > 2))].slice(0, 5)
  return [title.trim(), hash.join(' ')].filter(Boolean).join('\n\n')
}

// Cut on the last space before max, without a dangling comma or dash at the end.
function cutWords(t: string, max: number): string {
  if (t.length <= max) return t
  const cut = t.slice(0, max + 1)
  const sp = cut.lastIndexOf(' ')
  return (sp > max * 0.6 ? cut.slice(0, sp) : t.slice(0, max)).replace(/[\s,;:–—-]+$/u, '')
}

// X post from Leo: at most 2 hashtags (a hashtag wall reads as spam) and 270 characters, cut on a word.
export function cleanXPost(s: string): string {
  let tags = 0
  const t = String(s ?? '').replace(/(^|\s)#[\p{L}\p{N}_]+/gu, (m) => (++tags <= 2 ? m : '')).replace(/[ \t]+/g, ' ').trim()
  return cutWords(t, 270)
}

// LinkedIn post from Leo: short paragraphs, at most 1300 characters (the part shown before "see more" and a bit).
export function cleanLinkedin(s: string): string {
  return cutWords(String(s ?? '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), 1300)
}

// Command line for scripts and AI agents: SmartestCatAI.exe --make "topic" [--make "another"] [--minutes 6]
// [--language Russian] [--shorts 2] [--budget 3]. The topics go to the queue (autopilot) of the running app.
export const CLI_LANGUAGES = ['English', 'Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Russian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean']
export function parseCli(argv: string[]): { topics: string[]; defaults: { minutes?: number; language?: string; shorts?: number; budget?: number; makeShort?: boolean } } | null {
  const topics: string[] = []
  const d: { minutes?: number; language?: string; shorts?: number; budget?: number; makeShort?: boolean } = {}
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].startsWith('--') && argv[i].includes('=') ? [argv[i].slice(0, argv[i].indexOf('=')), argv[i].slice(argv[i].indexOf('=') + 1)] : [argv[i], undefined]
    const val = (): string => (inline !== undefined ? inline : String(argv[++i] ?? ''))
    if (flag === '--make') topics.push(val())
    else if (flag === '--minutes') d.minutes = Number(val()) || undefined
    else if (flag === '--shorts') {
      const n = Number(val())
      if (n === 0) d.makeShort = false
      else if (n > 0) { d.shorts = n; d.makeShort = true }
    } else if (flag === '--budget') d.budget = Number(val()) || undefined
    else if (flag === '--language') {
      const v = val().toLowerCase()
      d.language = CLI_LANGUAGES.find((l) => l.toLowerCase() === v)
    }
  }
  const clean = topics.map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 8)
  return clean.length ? { topics: clean, defaults: d } : null
}

// Locked script blocks (paid): put the old text back into the new blocks with the same id.
// Returns the locked ids the new blocks still have; a lock on an id that is gone is dropped.
export function restoreLocked(blocks: { id: string; text: string }[], keep: Map<string, string>, locked: string[]): string[] {
  const ids = new Set(blocks.map((b) => b.id))
  for (const b of blocks) {
    const old = keep.get(b.id)
    if (old !== undefined) b.text = old
  }
  return locked.filter((x) => ids.has(x))
}

// Run fn over items with n workers. After the first error no worker takes a new item, and the promise rejects
// only when the items already started have finished: nothing keeps running (or spending) behind a failed step.
export async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>): Promise<void> {
  const todo = [...items]
  let failed: { e: unknown } | null = null
  const worker = async (): Promise<void> => {
    while (!failed && todo.length) {
      const x = todo.shift() as T
      try {
        await fn(x)
      } catch (e) {
        failed ??= { e }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, n) }, worker))
  if (failed) throw (failed as { e: unknown }).e
}
