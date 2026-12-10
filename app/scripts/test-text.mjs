// Quick checks for the pure main-process modules: node scripts/test-text.mjs  (add --net for the Wikipedia check)
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import http from 'node:http'

const tmp = mkdtempSync(path.join(tmpdir(), 'cat-test-'))
async function load(file) {
  const out = path.join(tmp, path.basename(file).replace('.ts', '.mjs'))
  await build({ entryPoints: [file], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error' })
  return import(pathToFileURL(out).href)
}
let n = 0
const ok = (name) => console.log('ok', ++n, name)

// ---------- text.ts ----------
const T = await load('src/main/text.ts')
assert.equal(T.noAngles('a <b> c'), 'a ‹b› c'); ok('no angle brackets')
assert.equal(T.norm('«Вперёд, — сказал он!»'), 'вперёд сказал он'); ok('quote normalisation keeps Cyrillic')
assert.ok(T.norm('Il a dit: « Nous partons »').includes('nous partons')); ok('French quotes')
const credits = ['Image credits\n' + Array.from({ length: 20 }, (_, i) => `Автор ${i}, CC BY 4.0 (https://commons.wikimedia.org/wiki/File:${i}.jpg)`).join('\n'), 'Music\n"Inspired" Kevin MacLeod']
const longRu = 'Это очень длинное описание видео на русском языке. '.repeat(120)
const src = Array.from({ length: 30 }, (_, i) => `- Источник номер ${i}: https://example.org/${i}`)
const d = T.fitDescription(longRu, '00:00 Начало\n01:10 Глава', src, credits)
assert.ok(Buffer.byteLength(d, 'utf8') <= 5000, 'fits 5000 bytes'); ok('Russian description fits 5000 bytes: ' + Buffer.byteLength(d, 'utf8'))
assert.ok(d.includes('Автор 19') && d.includes('Kevin MacLeod'), 'credits kept'); ok('licence credits are never cut')
assert.ok(d.includes('00:00 Начало'), 'chapters kept'); ok('chapters kept while there is room')
{
  // a long video: the credits alone are over 5000 bytes. Links go first, a credit line is never cut in the middle.
  const many = (n, len) => ['Image credits\n' + Array.from({ length: n }, (_, i) => `Автор номер ${i} · CC BY-SA 4.0 · commons.wikimedia.org/wiki/File:${'Очень_длинное_имя_'.repeat(len)}${i}.jpg`).join('\n'), 'Music\n"Inspired" Kevin MacLeod']
  const a = T.fitDescription(longRu, '00:00 Начало', src, many(60, 3))
  assert.ok(Buffer.byteLength(a, 'utf8') <= 5000, 'fits'); assert.ok(a.includes('Автор номер 59 · CC BY-SA 4.0') && !a.includes('commons.wikimedia'), 'every author kept, links dropped')
  assert.ok(a.includes('Kevin MacLeod'), 'music credit kept'); ok('too many credits: links dropped, every author and licence kept')
  const b = T.fitDescription('x', '', [], many(400, 1))
  assert.ok(Buffer.byteLength(b, 'utf8') <= 5000, 'fits'); assert.ok(/\+ \d+ more$/.test(b), 'says how many more')
  assert.ok(b.split('\n').slice(1, -1).every((l) => /^Автор номер \d+ · CC BY-SA 4\.0$/.test(l)), 'no line cut in the middle'); ok('far too many credits: whole lines only, then "+ N more"')
}
const short = T.fitDescription('Short text', '', ['- a: https://a'], ['Music\nx'])
assert.equal(short, 'Short text\n\nSources\n- a: https://a\n\nMusic\nx'); ok('short description unchanged')
assert.equal(T.labelsFor('Russian').chapter, 'ГЛАВА'); assert.equal(T.labelsFor('Klingon').chapter, 'CHAPTER'); ok('video labels by language')
assert.equal(T.nextFreeReset(Date.UTC(2026, 10, 28, 18, 30)), Date.UTC(2026, 10, 29, 0, 5)); ok('free limit resumes at 00:05 UTC (05:05 in Astana)')
assert.equal(T.nextFreeReset(Date.UTC(2026, 11, 31, 23, 59)), Date.UTC(2027, 0, 1, 0, 5)); ok('resume time crosses the new year')
{
  const ch = T.wordChunks('В апреле 1912 года, впередсмотрящие «Титаника» остались без биноклей.', 'ru', 10, 6)
  const all = ch.flatMap((c) => c.words.map((w) => w.w))
  assert.deepEqual(all, ['В', 'апреле', '1912', 'года,', 'впередсмотрящие', 'Титаника', 'остались', 'без', 'биноклей.'])
  assert.equal(ch[0].at, 10); assert.ok(Math.abs(ch.at(-1).end - 16) < 0.02)
  assert.ok(ch.every((c) => c.words.length <= 3)); assert.equal(ch.find((c) => c.words.some((w) => w.w === 'года,')).words.at(-1).w, 'года,')
  for (let i = 1; i < all.length; i++) assert.ok(ch.flatMap((c) => c.words)[i].at > ch.flatMap((c) => c.words)[i - 1].at)
  ok('Shorts captions: words in order, commas end a chunk, timing fills the line')
  const ja = T.wordChunks('タイタニック号の見張りは双眼鏡を持っていなかった。', 'ja', 0, 4)
  assert.ok(ja.flatMap((c) => c.words).length >= 5); ok('Shorts captions split Japanese without spaces')
  const cap = T.socialCaption('Почему у них не было биноклей', ['Титаник', 'Titanic history', '1912', 'Титаник', 'a', 'ice', 'sea', 'ships'])
  assert.equal(cap, 'Почему у них не было биноклей' + String.fromCharCode(10, 10) + '#Титаник #Titanichistory #1912 #ice #sea'); ok('TikTok caption: title plus five clean hashtags')
  const cli = T.parseCli(['--make', 'Почему у Титаника не было биноклей', '--make=Short', '--minutes', '4', '--language', 'russian', '--shorts', '2'])
  assert.deepEqual(cli, { topics: ['Почему у Титаника не было биноклей'], defaults: { minutes: 4, language: 'Russian', shorts: 2, makeShort: true } })
  assert.equal(T.parseCli(['--inspect', 'x']), null); ok('command line: topics to the queue, short topics and unknown flags ignored')
}
{
  // Free-team captions are archive titles: these came out raw on screen (hero recording 3 Dec 2026).
  assert.equal(T.cleanTitle('jsc2019e036695'), ''); assert.equal(T.cleanTitle('372772main GPN-2000-001212 full'), ''); ok('a bare archive code gives no caption')
  const as11 = T.cleanTitle('AS11-36-5387 - Apollo 11 - Apollo 11 Mission image - Lunar Module instrument panel')
  assert.ok(!/AS11|\d{4}/.test(as11) && as11.includes('Lunar Module instrument panel'), as11); ok('NASA photo numbers and repeated parts dropped: ' + as11)
  assert.equal(T.cleanTitle('Purple Hotel Brick, Allen Dorfman Assassination (50160590198)'), 'Purple Hotel Brick, Allen Dorfman Assassination')
  assert.equal(T.cleanTitle('SS Monte Carlo near Coronado Shores, California (4320415303).jpg'), 'SS Monte Carlo near Coronado Shores, California'); ok('Flickr numbers dropped')
  assert.equal(T.cleanTitle('Megalopta genalis, back, panama 2014-09-19-16.42.09 Z'), 'Megalopta genalis, back, panama'); ok('camera time stamps dropped')
  assert.equal(T.cleanTitle('Theodore Roosevelt (1858-1919) portrait'), 'Theodore Roosevelt (1858-1919) portrait'); ok('years in brackets kept')
  const long = 'Apollo 11 Lunar Module Eagle in landing configuration in lunar orbit from the Command Module Columbia'
  const c = T.cleanTitle(long)
  assert.ok(c.length <= 70 && long.startsWith(c.replace(/…$/, '')) && /(^|\s)\S+$/.test(c) && long.split(' ').includes(c.replace(/…$/, '').split(' ').at(-1)), c); ok('long titles end on a whole word: ' + c)
  // Without a vision check (free team) one shared word is not enough: a bee "panama" photo for the canal, a hotel brick for "assassination".
  assert.equal(T.titleMatches('Megalopta genalis, M, back, panama, barocolorado', 'Panama Canal construction', true), false)
  assert.equal(T.titleMatches('Purple Hotel Brick, Allen Dorfman Assassination', 'McKinley assassination', true), false)
  assert.equal(T.titleMatches('Panama Canal construction workers arrival', 'Panama Canal construction', true), true)
  assert.equal(T.titleMatches('Edith Roosevelt - Brady-Handy', 'Roosevelt', true), true); ok('free team: a picture must share two words with a two-word query')
  assert.equal(T.titleMatches('Purple Hotel Brick, Allen Dorfman Assassination', 'McKinley assassination', false), true); ok('with a vision check one shared word still makes a candidate')
}

{
  // A Russian video got English headings in its YouTube description (hero recording 3 Dec 2026).
  const ru = T.fitDescription('Описание.', '00:00 Начало', ['- Статья: https://x.org'], [T.descWords('Russian').images + '\nАвтор · CC BY 4.0'], 'Russian')
  assert.ok(ru.includes('Главы\n00:00 Начало') && ru.includes('Источники\n- Статья') && ru.includes('Авторы изображений'), ru)
  assert.ok(!/Chapters|Sources|Image credits/.test(ru)); ok('Russian description: Russian headings')
  for (const l of ['Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean'])
    assert.notEqual(T.descWords(l).chapters, 'Chapters', l)
  assert.equal(T.descWords('Klingon').chapters, 'Chapters'); ok('every narration language has its own description headings')
  const many = [T.descWords('Russian').images + '\n' + Array.from({ length: 400 }, (_, i) => `Автор номер ${i} · CC BY-SA 4.0`).join('\n')]
  assert.match(T.fitDescription('x', '', [], many, 'Russian'), /и ещё \d+$/); ok('"+ N more" in the video language')
}

// ---------- server.ts: token, path escape, ranges, deleted file ----------
const S = await load('src/main/server.ts')
const root = path.join(tmp, 'Projects'), sibling = path.join(tmp, 'Projects_backup')
mkdirSync(path.join(root, 'p1'), { recursive: true }); mkdirSync(sibling, { recursive: true })
writeFileSync(path.join(root, 'p1', 'a.json'), '0123456789')
writeFileSync(path.join(sibling, 'secret.json'), 'secret')
await S.startServer({ p: root })
const url = S.fileUrl('p', 'p1/a.json')
const get = (u, headers = {}) => new Promise((res) => http.get(u, { headers }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => res({ s: r.statusCode, b, h: r.headers })) }).on('error', () => res({ s: 0 })))
assert.equal((await get(url)).b, '0123456789'); ok('serves a project file with the token')
const noTok = url.replace(/\/[0-9a-f]{36}\//, '/')
assert.equal((await get(noTok)).s, 404); ok('no token: 404')
assert.equal((await get(url.replace('p1/a.json', '..%2FProjects_backup%2Fsecret.json'))).s, 404); ok('sibling folder with the same prefix: 404')
const r1 = await get(url, { Range: 'bytes=2-4' }); assert.equal(r1.s, 206); assert.equal(r1.b, '234'); ok('range 2-4')
const r2 = await get(url, { Range: 'bytes=-3' }); assert.equal(r2.b, '789'); ok('suffix range')
assert.equal((await get(url, { Range: 'bytes=50-60' })).s, 416); ok('range past the end: 416')
rmSync(path.join(root, 'p1', 'a.json'))
assert.equal((await get(url)).s, 404); ok('deleted file: 404, no crash')
{
  // a fresh copy of the module: the render and the export can start the server at the same moment
  const out = path.join(tmp, 'server-race.mjs')
  await build({ entryPoints: ['src/main/server.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error' })
  const S2 = await import(pathToFileURL(out).href)
  const [a, b] = await Promise.all([S2.startServer({ p: root }), S2.startServer({ music: root })])
  assert.ok(a > 0 && a === b, `both callers get the port: ${a}, ${b}`); ok('two callers starting the file server at once both get its port')
}

// ---------- estimate.ts ----------
const E = await load('src/main/estimate.ts')
const free = { model: 'x:free', free: true, local: false, priceIn: 0, priceOut: 0 }
const freePlan = Object.fromEntries(['producer', 'researcher', 'writer', 'factchecker', 'storyboarder', 'archivist', 'artist', 'narrator', 'inspector', 'packager'].map((a) => [a, free]))
const ef = E.estimateVideo({ minutes: 6, shorts: 1, webResearch: false, frugal: true, localVoice: false, plan: freePlan })
assert.equal(ef.usd, 0); assert.ok(ef.freeRequests > 50 && ef.freeRequests < 90, String(ef.freeRequests)); ok(`free team, 6 min: $0, ${ef.freeRequests} free requests`)
const el = E.estimateVideo({ minutes: 6, shorts: 1, webResearch: false, frugal: true, localVoice: true, plan: freePlan })
assert.ok(el.freeRequests < 30, String(el.freeRequests)); ok(`free team with a local voice: ${el.freeRequests} free requests`)
const paid = (i, o) => ({ model: 'm', free: false, local: false, priceIn: i, priceOut: o })
const cheapPlan = { ...Object.fromEntries(Object.keys(freePlan).map((a) => [a, paid(0.3, 1.2)])), researcher: { ...paid(1, 1), perRequest: 0.006 }, artist: { ...paid(0, 0), perImage: 0.035 }, narrator: paid(4, 0) }
const ec = E.estimateVideo({ minutes: 6, shorts: 1, webResearch: true, frugal: false, localVoice: false, plan: cheapPlan })
// real cheap-team run, 6 minutes, 13 AI pictures: $0.49
assert.ok(ec.usd > 0.25 && ec.usd < 0.9, String(ec.usd)); assert.equal(ec.freeRequests, 0); ok(`cheap team, 6 min: $${ec.usd}`)

// ---------- xmeml.ts ----------
const X = await load('src/main/xmeml.ts')
assert.equal(X.pathUrl('C:\\Users\\Админ\\a b.png'), 'file://localhost/C:/Users/%D0%90%D0%B4%D0%BC%D0%B8%D0%BD/a%20b.png'); ok('file URLs for Cyrillic folders and spaces')
const xml = X.buildXmeml({ name: 'Test & <1>', fps: 30, width: 1920, height: 1080, total: 10, clips: [
  { kind: 'video', track: 1, file: 'C:\\p\\a.jpg', start: 0, dur: 4, still: true },
  { kind: 'video', track: 1, file: 'C:\\p\\a.jpg', start: 4, dur: 6, still: true },
  { kind: 'audio', track: 1, file: 'C:\\p\\v.wav', start: 0.4, dur: 3.2, srcDur: 3.2 },
  { kind: 'audio', track: 2, file: 'C:\\p\\m.mp3', start: 0, dur: 10, srcDur: 120, level: 0.16 },
] })
const opens = (xml.match(/<clipitem /g) || []).length, closes = (xml.match(/<\/clipitem>/g) || []).length
assert.equal(opens, 4); assert.equal(closes, 4); ok('four clips, every one closed')
assert.ok(xml.includes('<file id="file-1"/>'), 'second use of a picture refers to the first'); ok('a repeated picture is referenced, not repeated')
assert.ok(xml.includes('<start>12</start><end>108</end>'), 'voice at 0.4 s for 3.2 s = frames 12-108'); ok('voice clip frames')
assert.ok(xml.includes('Test &amp; &lt;1&gt;') && xml.includes('<value>0.16</value>')); ok('names escaped, music level kept')

// ---------- social posts (text.ts) and labels (shared/format.ts) ----------
{
  const F = await load('src/shared/format.ts')
  assert.equal(F.costLabel(0), '$0'); assert.equal(F.costLabel(0.004), 'under $0.01'); assert.equal(F.costLabel(0.493), '$0.49'); assert.equal(F.costLabel(NaN), '$0'); ok('cost label: $0, under a cent, two decimals, never NaN')
  assert.equal(F.clockLabel(429), '7:09'); assert.equal(F.clockLabel(3725), '1:02:05'); assert.equal(F.clockLabel(-1), '0:00'); ok('clock label like YouTube')
  const x = T.cleanXPost('word '.repeat(80) + '#a #b #c #d')
  assert.ok(x.length <= 270 && !/\s$/.test(x), 'X post fits'); ok('X post cut on a word, max 270: ' + x.length)
  assert.equal(T.cleanXPost('Hi #a #b #c').match(/#/g).length, 2); ok('X post keeps 2 hashtags')
  assert.ok(!/\n{3}/.test(T.cleanLinkedin('a\n\n\n\nb'))); assert.ok(T.cleanLinkedin('w '.repeat(900)).length <= 1300); ok('LinkedIn post tidy and under 1300')
}

// ---------- research.ts: a page given as the main source ----------
{
  const R = await load('src/main/research.ts')
  const html = '<html><head><title>Uruk &amp; writing | Site</title><meta property="og:title" content="How Uruk wrote first"><style>.x{}</style><script>var a="<p>no</p>"</script></head><body><nav>Home About</nav><article><h1>Uruk</h1><p>Clay tablets were used for accounts&nbsp;of barley.</p><p>Signs &#8220;became&#8221; writing.</p></article><footer>Copyright</footer></body></html>'
  const pg = R.pageText(html, 'https://www.example.org/uruk')
  assert.equal(pg.title, 'How Uruk wrote first'); ok('page title from og:title')
  assert.equal(pg.publisher, 'example.org'); ok('publisher is the site name')
  assert.ok(pg.text.includes('Clay tablets were used for accounts of barley.') && pg.text.includes('Signs “became” writing.'), 'text and entities'); ok('page text keeps paragraphs, decodes entities')
  assert.ok(!/no<|var a|Home About|Copyright|\.x\{/.test(pg.text), 'no script, style, nav, footer'); ok('scripts, styles, menus and footers dropped')
  for (const bad of ['file:///C:/x', 'http://localhost:3000/', 'http://127.0.0.1/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://169.254.169.254/', 'http://[::1]/', 'https://user:pw@example.org/', 'ftp://example.org/', 'not a url']) assert.equal(R.safeUrl(bad), null, bad)
  ok('local, private, credential and non-web links refused')
  assert.equal(R.safeUrl(' https://en.wikipedia.org/wiki/Uruk ')?.hostname, 'en.wikipedia.org'); ok('a normal link passes')
  assert.deepEqual(R.wikiPage('https://ru.wikipedia.org/wiki/%D0%A3%D1%80%D1%83%D0%BA'), { lang: 'ru', title: 'Урук' }); assert.equal(R.wikiPage('https://example.org/wiki/x'), null); ok('Wikipedia links read through the article API')
}

// ---------- locked blocks ----------
{
  const blocks = [{ id: 'h1', text: 'new hook' }, { id: 'c1b1', text: 'new one' }, { id: 'c1b2', text: 'new two' }]
  const keep = new Map([['c1b1', 'old one I liked'], ['c9b9', 'gone']])
  const left = T.restoreLocked(blocks, keep, ['c1b1', 'c9b9'])
  assert.equal(blocks[1].text, 'old one I liked'); assert.equal(blocks[0].text, 'new hook'); assert.equal(blocks[2].text, 'new two'); ok('a locked block keeps its text after a script redo')
  assert.deepEqual(left, ['c1b1']); ok('a lock on a block that no longer exists is dropped')
}

// ---------- radar.ts ----------
{
  const Rd = await load('src/main/radar.ts')
  assert.deepEqual(Rd.parseChannelInput('https://www.youtube.com/@Kurzgesagt'), { handle: '@Kurzgesagt' })
  assert.deepEqual(Rd.parseChannelInput('youtube.com/@kurzgesagt/videos'), { handle: '@kurzgesagt' })
  assert.deepEqual(Rd.parseChannelInput('@historymarche'), { handle: '@historymarche' })
  assert.deepEqual(Rd.parseChannelInput('https://www.youtube.com/channel/UCsXVk37bltHxD1rDPwtNM8Q'), { id: 'UCsXVk37bltHxD1rDPwtNM8Q' })
  assert.deepEqual(Rd.parseChannelInput('https://m.youtube.com/user/vsauce'), { user: 'vsauce' })
  assert.deepEqual(Rd.parseChannelInput('https://www.youtube.com/c/TheHistoryGuyChannel'), { custom: 'TheHistoryGuyChannel' })
  assert.equal(Rd.parseChannelInput('https://evil.com/@x'), null); assert.equal(Rd.parseChannelInput('https://www.youtube.com/watch?v=abc'), null); assert.equal(Rd.parseChannelInput(''), null)
  ok('channel links and handles are read; other sites are refused')
  assert.equal(Rd.isoSeconds('PT1H2M3S'), 3723); assert.equal(Rd.isoSeconds('PT45S'), 45); assert.equal(Rd.isoSeconds('P1DT1M'), 86460); assert.equal(Rd.isoSeconds('bad'), 0); ok('video lengths are read')
  assert.equal(Rd.median([5, 1, 3]), 3); assert.equal(Rd.median([1, 2, 3, 4]), 2.5); assert.equal(Rd.median([]), 0); ok('median')
  const now = Date.parse('2026-12-03T00:00:00Z'), day = 86400000
  const vid = (id, views, ch = 'A', seconds = 600, age = 10) => ({ id, channelId: ch, channel: ch, title: id, views, published: now - age * day, seconds, thumb: '' })
  const vids = [vid('a1', 1000), vid('a2', 1200), vid('a3', 900), vid('a4', 1100), vid('a5', 1000), vid('hit', 5000), vid('short', 90000, 'A', 50), vid('new', 90000, 'A', 600, 1),
    vid('b1', 100, 'B'), vid('b2', 9000, 'B'), vid('b3', 120, 'B')]
  const out = Rd.findOutliers(vids, now)
  assert.deepEqual(out.map((v) => v.id), ['hit']); assert.equal(out[0].median, 1050); assert.equal(out[0].ratio, 4.8)
  ok('outliers: 3x the channel median; Shorts, videos under 3 days and channels with under 5 videos are left out')
}

// ---------- learn.ts ----------
{
  const Ln = await load('src/main/learn.ts')
  const now = Date.parse('2026-12-03T00:00:00Z'), day = 86400000
  const v = (title, views, min, age, avgPct) => ({ id: title, title, views, published: now - age * day, seconds: min * 60, avgPct })
  const stats = [v('Ten minute hit', 20000, 10, 10, 52), v('Ten minute ok', 3000, 9, 30, 41), v('Long one', 2000, 25, 20, 30), v('Long two', 1000, 22, 10, 28),
    v('Short form', 99999, 0.5, 5), v('Brand new', 5000, 10, 1), v('Five min', 500, 5, 50, 45), v('Five min b', 250, 6, 50, 40)]
  const l = Ln.channelLessons(stats, now)
  assert.equal(l.videos, 6); assert.equal(l.analytics, true); ok('Shorts and videos under 3 days are left out')
  assert.equal(l.best[0].title, 'Ten minute hit'); assert.equal(l.best[0].perDay, 2000); assert.equal(l.worst[0].title, 'Five min b'); ok('best and weakest by views a day')
  const b = Object.fromEntries(l.buckets.map((x) => [x.label, x]))
  assert.equal(b['8-12 min'].videos, 2); assert.equal(b['8-12 min'].perDay, 1050); assert.equal(b['8-12 min'].avgPct, 46.5); assert.equal(b['20+ min'].videos, 2); assert.equal(b['12-20 min'], undefined); ok('length buckets: median views a day and share watched')
  assert.match(l.text, /8-12 min: 2 videos, median 1050 views a day, 46.5% watched/); assert.match(l.text, /"Ten minute hit" \(2000, 52% watched\)/); ok('summary text for Maya')
  assert.equal(Ln.channelLessons(stats.slice(0, 2), now).text, ''); ok('too few videos: no summary')
}

// ---------- report.ts (support reports) ----------
{
  const R = await load('src/main/report.ts')
  assert.equal(R.redact('at C:\\Users\\Админ\\AppData\\x.js and C:/Users/bob/y'), 'at C:\\Users\\~\\AppData\\x.js and C:/Users/~/y'); ok('Windows user name removed, Cyrillic too')
  assert.equal(R.redact('mail a@b.com and me@x.io', 'me@x.io'), 'mail [email] and me@x.io'); ok('emails hidden except the reply address')
  assert.equal(R.redact('key CAT-ABC123xyz-ABCDEFGHIJ sk-abcdefghijklmnopqrst'), 'key [licence] sk-…'); ok('licence and API keys hidden')
  assert.equal(R.fingerprint('voice', 'Timeout after 120 s'), R.fingerprint('voice', 'Timeout after 95 s')); ok('fingerprint ignores numbers')
  assert.notEqual(R.fingerprint('voice', 'x'), R.fingerprint('render', 'x')); assert.equal(R.fingerprint('voice', 'Timeout after 120 s'), 'b78390e5'); ok('fingerprint vector')
  // The error-report question came up in English for 10 of the 12 interface languages (hero recording 3 Dec 2026).
  const en = R.consentCopy('en')
  for (const l of ['ru', 'es', 'pt', 'de', 'fr', 'it', 'tr', 'hi', 'id', 'ja', 'ko']) {
    const c = R.consentCopy(l)
    assert.ok(c.q !== en.q && c.d !== en.d && c.yes !== en.yes && c.no, l)
  }
  assert.equal(R.consentCopy('xx').q, en.q); ok('error-report question in every interface language')
  const big = 'Ошибка 🐱 строка\n'.repeat(200000)
  const j = R.buildReport({ kind: 'error', install: 'u', version: '1.0.4', os: 'win', lang: 'ru', licence: 'trial', stage: 'voice', error: 'x', log: big })
  assert.ok(Buffer.byteLength(j, 'utf8') <= 60000); assert.ok(!j.includes('\uFFFD')); assert.ok(JSON.parse(j).log.endsWith('строка\n')); assert.ok(Buffer.byteLength(j, 'utf8') > 50000, 'most of the room is used by the log'); ok('report under 60 KB, newest log lines kept, no broken characters')
  const small = JSON.parse(R.buildReport({ kind: 'message', install: 'u', version: '1', os: 'w', lang: 'en', licence: 'paid', message: 'Help, C:\\Users\\Bob\\x broke', email: 'me@x.io', log: 'from a@b.com' }))
  assert.equal(small.message, 'Help, C:\\Users\\~\\x broke'); assert.equal(small.email, 'me@x.io'); assert.equal(small.log, 'from [email]'); ok('every field redacted, reply email kept')
  assert.equal(R.shouldSend('ab', { ab: '2026-12-03' }, '2026-12-03'), false); assert.equal(R.shouldSend('ab', { ab: '2026-12-02' }, '2026-12-03'), true); ok('one report per error per day')
  assert.equal(R.validMessage('too short'), false); assert.equal(R.validMessage('x'.repeat(4001)), false); assert.equal(R.validMessage('  Озвучка не работает  '), true)
  assert.equal(R.validEmail('a@b.co'), true); assert.equal(R.validEmail('a@b'), false); assert.equal(R.validEmail(''), false); ok('form checks')
  assert.equal(R.nextConsentAction('off', false), 'skip'); assert.equal(R.nextConsentAction('on', false), 'send'); assert.equal(R.nextConsentAction('ask', false), 'ask')
  assert.equal(R.nextConsentAction('ask', true), 'skip'); assert.equal(R.nextConsentAction('on', true), 'send'); ok('consent: one question at a time, a second error while asking is dropped')
  // final review fixes
  const joined = R.withChat('The voice stage fails', 'BUYER: hi\n\nMAYA: '.padEnd(6000, 'x') + 'END')
  assert.ok(joined.length <= 4000); assert.ok(joined.startsWith('The voice stage fails')); assert.ok(joined.endsWith('END')); assert.ok(R.validMessage(joined))
  assert.equal(R.withChat('Only a message here', ''), 'Only a message here'); ok('a Maya conversation fits the 4000-character message limit, newest part kept')
  const tl = '2026 INFO [queue] start 2026-12-03-ab12cd: Why Patton ran out of fuel\n2026 INFO [topics] find "Secret topic" English\n2026 INFO [topics] 3 searches in 20 ms\n2026 ERROR [voice] boom\n'
  const st = R.stripTopics(tl)
  assert.ok(!st.includes('Patton') && !st.includes('Secret topic')); assert.ok(st.includes('[queue] start 2026-12-03-ab12cd')); assert.ok(st.includes('3 searches')); assert.ok(st.includes('[voice] boom'))
  const viaReport = JSON.parse(R.buildReport({ kind: 'error', install: 'u', version: '1', os: 'w', lang: 'en', licence: 'paid', stage: 'voice', error: 'x', log: tl }))
  assert.ok(!viaReport.log.includes('Patton') && !viaReport.log.includes('Secret topic')); ok('video topics never reach a report, even from old logs')
  assert.equal(R.redact('my key is gsk_abcdefghijklmnop1234 and xai-abcdefghijklmnop1234 pplx-abcdefghijklmnop1234 sk_abcdefghijklmnop1234 GOCSPX-abcdefghijklmnop12'), 'my key is gsk_… and xai-… pplx-… sk_… GOCSPX-…')
  assert.equal(R.redact('Mistral key Zq9PlainKeyWithoutPrefix77 rejected', undefined, ['Zq9PlainKeyWithoutPrefix77', '', 'ab']), 'Mistral key [key] rejected')
  const withSecret = R.buildReport({ kind: 'message', install: 'u', version: '1', os: 'w', lang: 'en', licence: 'paid', message: 'key Zq9PlainKeyWithoutPrefix77 fails', log: 'used Zq9PlainKeyWithoutPrefix77', secrets: ['Zq9PlainKeyWithoutPrefix77'] })
  assert.ok(!withSecret.includes('Zq9Plain') && !withSecret.includes('secrets')); ok('keys of every provider hidden, stored keys by exact value')
  assert.equal(R.redact('{"p":"C:\\\\Users\\\\Админ\\\\AppData\\\\x"}'), '{"p":"C:\\\\Users\\\\~\\\\AppData\\\\x"}'); ok('user name hidden in JSON-escaped paths')
  const fa = R.fingerprint('render', "ENOENT: no such file, open 'C:\\Users\\Bob\\Videos\\2026-12-03-ab12cd\\cut.mp4'")
  assert.equal(fa, R.fingerprint('render', "ENOENT: no such file, open 'C:\\Users\\Ann\\Videos\\2026-11-30-ff09e1\\cut.mp4'"))
  assert.equal(R.fingerprint('render', 'ffmpeg exited: C:\\P\\2026-12-01-0a1b2c\\a.mp4 failed'), R.fingerprint('render', 'ffmpeg exited: D:/Q/2026-12-02-9f8e7d/a.mp4 failed'))
  assert.equal(R.fingerprint('writer', 'Provider error: {"error":"overloaded","id":"req_8f3a9c2b1d"}'), R.fingerprint('writer', 'Provider error: {"error":"overloaded","id":"req_77aa00bb11"}'))
  assert.notEqual(R.fingerprint('writer', 'Provider error: {"error":"overloaded"}'), R.fingerprint('writer', 'Provider error: {"error":"invalid model"}'))
  assert.equal(R.fingerprint('voice', 'Timeout after 120 s'), 'b78390e5'); assert.equal(fa, '8ad9ad4f'); ok('one bug, one fingerprint: paths, ids and request ids ignored')
  const cap = R.capHelp(Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'maya' : 'user', text: String(i).padEnd(3000, '.') })), 'L'.repeat(50000) + 'LAST')
  assert.ok(cap.log.length <= 8000 && cap.log.endsWith('LAST')); assert.ok(cap.turns.map((t) => t.text).join('').length <= 12000); assert.ok(cap.turns.at(-1).text.startsWith('19')); ok('Maya question stays small: log 8 KB, history 12 KB')
}

// ---------- ai.ts: Piper is built in, never a provider to "connect" (buyer report 3 Dec 2026) ----------
{
  // ai.ts reaches Electron through settings.ts: bundle it against a small stand-in (no app window needed)
  const stub = path.join(tmp, 'electron-stub.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(tmp)}, isPackaged: false, getVersion: () => '0.0.0' }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell }`)
  const out = path.join(tmp, 'ai.mjs')
  await build({ entryPoints: ['src/main/ai.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const A = await import(pathToFileURL(out).href)
  const r = await A.checkKey('', 'piper')
  assert.equal(r.ok, true, 'Piper check must pass: ' + r.message); ok('Piper check passes without a server or key')
  const piper = A.providerList().find((p) => p.id === 'piper')
  assert.equal(piper.builtIn, true); ok('Piper is marked built in (left out of the setup wizard)')
  // Free voice (hero recording 3 Dec 2026): a busy spell gave up after ~18 s; a retry a minute later worked.
  assert.deepEqual([0, 1, 2, 3].map((i) => A.voiceRetryWait(i, null)), [5000, 15000, 30000, 45000]); ok('voice retries wait up to a minute and a half in all')
  assert.equal(A.voiceRetryWait(0, '20'), 20000); assert.equal(A.voiceRetryWait(1, '900'), 60000); assert.equal(A.voiceRetryWait(2, 'soon'), 30000)
  ok('voice retries follow Retry-After, at most a minute')
}

// ---------- ai.ts: a reasoning model that thinks past the token cap (Russian fact-check, 3 Dec 2026) ----------
{
  // ernie-5.5-flash-preview:free thinks 1000-2800 tokens on the same request; at the cap it stops with no answer.
  const seen = []
  const srv = http.createServer((req, res) => {
    let b = ''
    req.on('data', (c) => (b += c))
    req.on('end', () => {
      const body = JSON.parse(b)
      seen.push(body.max_tokens)
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const ev = (j) => res.write('data: ' + JSON.stringify(j) + '\n\n')
      ev({ model: 'thinker', choices: [{ delta: { reasoning: 'thinking hard '.repeat(50) } }] })
      if (body.max_tokens > 4000) ev({ choices: [{ delta: { content: '{"issues":[]}' }, finish_reason: 'stop' }] })
      else ev({ choices: [{ delta: {}, finish_reason: 'length' }] })
      res.end('data: [DONE]\n\n')
    })
  })
  await new Promise((r) => srv.listen(0, '::1', r))
  const home = path.join(tmp, 'thinker'); mkdirSync(home, { recursive: true })
  writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ customBase: `http://[::1]:${srv.address().port}/v1` }))
  const stub = path.join(tmp, 'electron-stub-thinker.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(home)}, isPackaged: false, getVersion: () => '0.0.0' }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell }`)
  const out = path.join(tmp, 'ai-thinker.mjs')
  await build({ entryPoints: ['src/main/ai.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const A = await import(pathToFileURL(out).href)
  const r = await A.chat({ model: 'custom:thinker', system: 's', user: 'u', maxTokens: 3000 })
  srv.close()
  assert.equal(r.text, '{"issues":[]}'); assert.equal(seen[0], 4000); assert.ok(seen[1] >= 8000, String(seen)); ok('an answer cut off by thinking is asked again with room to answer: ' + seen.join(' -> '))
}

// ---------- presets.ts: the free team never keeps a model OpenRouter dropped (hero recording 3 Dec 2026) ----------
{
  const stub = path.join(tmp, 'electron-stub.mjs')
  const out = path.join(tmp, 'presets.mjs')
  await build({ entryPoints: ['src/main/presets.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const P = await import(pathToFileURL(out).href)
  const G = await load('src/main/agents.ts')
  const free = P.PRESETS.find((p) => p.id === 'free')
  const m = (id, outputs, usd = 0) => ({ id, name: id, promptUsd: usd, completionUsd: usd, context: 0, vision: false, outputs })
  // today's OpenRouter: free text and voice models, image models only paid
  const today = [...Object.values(free.models).filter((id) => !/recraft/.test(id)).map((id) => m(id, /heygen/.test(id) ? ['speech'] : ['text'])), m('recraft/recraft-v4.1-flash-v2', ['image'], 1.7)]
  const a = P.pickPresetModels(free, G.AGENTS, today)
  assert.equal(a.models.artist, 'none', 'no free image model: no AI pictures, never a dead or paid id'); ok('free team without a free image model draws nothing (no wasted requests)')
  assert.ok(Object.entries(a.models).every(([k, v]) => k === 'artist' || /:free$/.test(v)), 'every other agent stays free'); ok('free team stays on free models')
  const b = P.pickPresetModels(free, G.AGENTS, [...today, m('acme/pic-1:free', ['image'])])
  assert.equal(b.models.artist, 'acme/pic-1:free'); ok('a free image model, once OpenRouter has one, is used')
  // OpenRouter prices image models per picture: their token prices are 0, which must not read as "free"
  const c = P.pickPresetModels(free, G.AGENTS, [...today, m('recraft/recraft-v4.1-flash', ['image'], 0)])
  assert.equal(c.models.artist, 'none'); ok('a paid image model with zero token prices is not taken for free')
}
{
  // A buyer who picked the free team before Dec 2026 has the dropped model saved: it reads as "off", not as a failing call.
  const home = path.join(tmp, 'old-free-user'); mkdirSync(home, { recursive: true })
  writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ models: { artist: 'recraft/recraft-v4.1-flash-v2:free', writer: 'nvidia/nemotron-3-ultra-550b-a55b:free' } }))
  const stub = path.join(tmp, 'electron-stub-old.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(home)}, isPackaged: false, getVersion: () => '0.0.0' }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell }`)
  const out = path.join(tmp, 'settings-old.mjs')
  await build({ entryPoints: ['src/main/settings.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const St = await import(pathToFileURL(out).href)
  assert.equal(St.modelFor('artist', 'x'), 'none'); assert.equal(St.modelFor('writer', 'x'), 'nvidia/nemotron-3-ultra-550b-a55b:free')
  ok('saved settings with the dropped free image model switch the artist off')
}

// ---------- engine.ts: the free trial video is never exported for editing (its clips carry no trial mark) ----------
{
  const home = mkdtempSync(path.join(tmpdir(), 'cat-engine-'))
  const stub = path.join(tmp, 'electron-stub-engine.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(home)}, isPackaged: false, getVersion: () => '0.0.0', getAppPath: () => ${JSON.stringify(home)} }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const nativeImage = { createFromPath: () => ({ isEmpty: () => true }) }
export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell, nativeImage }`)
  // inside the app folder, so the packages left external (Remotion, ffmpeg) resolve from node_modules
  mkdirSync(path.join('node_modules', '.cache'), { recursive: true })
  const out = path.resolve('node_modules', '.cache', 'engine-test.mjs')
  await build({ entryPoints: ['src/main/engine.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const { Engine } = await import(pathToFileURL(out).href)
  const eng = new Engine(() => {}, home)
  const p = eng.create({ topic: 'Why the Titanic had no binoculars', minutes: 2, language: 'English' }, 1, true)
  Object.assign(eng.get(p.id), { status: 'done', video: { file: 'out/video.mp4', duration: 60 }, script: { title: 't', hook: [], chapters: [], outro: [] } })
  await assert.rejects(eng.exportEdit(p.id), /full version/); ok('the trial video cannot be exported for editing')
}

// ---------- queue.ts: a topic left half-made by a closed app must not block the queue for good ----------
{
  const home = mkdtempSync(path.join(tmpdir(), 'cat-queue-'))
  const stub = path.join(tmp, 'electron-stub-queue.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(home)}, isPackaged: false, getVersion: () => '0.0.0' }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell }`)
  const out = path.join(tmp, 'queue.mjs')
  await build({ entryPoints: ['src/main/queue.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const { Queue } = await import(pathToFileURL(out).href)
  // the app was closed mid-run: the project loads as paused, the queue item is still "working"
  writeFileSync(path.join(home, 'queue.json'), JSON.stringify({ items: [{ id: 'a1', topic: 'Why the Titanic had no binoculars', status: 'working', projectId: 'p1' }, { id: 'a2', topic: 'Why the Hindenburg burned so fast', status: 'waiting' }], running: true }))
  const proj = { id: 'p1', status: 'paused', stages: [], brief: {} }
  const started = []
  const engine = { get: (id) => (id === 'p1' ? proj : undefined), isRunning: () => false, busyWithOther: () => false, preflight: () => null, start: async (id) => void started.push(id), create: () => ({ id: 'p2' }), approve: async () => {} }
  const q = new Queue(engine, () => {}, async () => true)
  const st = await q.start()
  assert.deepEqual(started, ['p1'], 'Start continues the half-made video'); assert.equal(st.running, true, 'the queue keeps running')
  ok('queue Start after a restart continues the half-made video instead of stopping at once')
  started.length = 0
  await q.tick()
  assert.equal(q.state().running, false, 'a video stopped by the user stops the queue'); assert.deepEqual(started, [])
  ok('a video the user stops still stops the queue')
  const q2 = new Queue(engine, () => {}, async () => false)
  await assert.rejects(q2.start(), /licence/); ok('continuing a queued video needs a licence too')
}

// ---------- social.ts: one network hiccup while Upload-Post works must not report a failure (the buyer posts twice) ----------
{
  const stub = path.join(tmp, 'electron-stub.mjs')
  const out = path.join(tmp, 'social.mjs')
  await build({ entryPoints: ['src/main/social.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const S = await import(pathToFileURL(out).href)
  const file = path.join(tmp, 'short.mp4')
  writeFileSync(file, Buffer.alloc(2000))
  const real = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(String(url))
    if (calls.length === 1) return new Response(JSON.stringify({ success: true, request_id: 'r1' }), { status: 200 })
    if (calls.length === 2) throw new TypeError('fetch failed')
    return new Response(JSON.stringify({ status: 'completed', results: { instagram: { success: true, url: 'https://www.instagram.com/reel/x' } } }), { status: 200 })
  }
  try {
    const r = await S.postShort({ key: 'k'.repeat(20), user: 'me', file, caption: 'c', platforms: ['instagram'], waitMs: 1 })
    assert.deepEqual(r, [{ platform: 'instagram', ok: true, url: 'https://www.instagram.com/reel/x', message: undefined }]); assert.equal(calls.length, 3)
    ok('Upload-Post: a failed status check is asked again, the post is reported once it is done')
  } finally {
    globalThis.fetch = real
  }
}

// ---------- youtube.ts: a 308 without Range means YouTube kept nothing of that chunk (Google's resumable upload docs) ----------
{
  const home = mkdtempSync(path.join(tmpdir(), 'cat-yt-'))
  writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ yt: { refreshEnc: 'plain:' + Buffer.from('refresh-token').toString('base64'), clientId: 'cid' } }))
  const stub = path.join(tmp, 'electron-stub-yt.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(home)}, isPackaged: false, getVersion: () => '0.0.0' }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const nativeImage = {}; export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell }`)
  const out = path.join(tmp, 'youtube.mjs')
  await build({ entryPoints: ['src/main/youtube.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const Y = await import(pathToFileURL(out).href)
  const size = 8 * 1024 * 1024 + 100
  const file = path.join(home, 'video.mp4')
  writeFileSync(file, Buffer.alloc(size))
  const real = globalThis.fetch
  const puts = []
  let kept = 0
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('oauth2')) return new Response(JSON.stringify({ access_token: 'a', expires_in: 3600 }))
    if (String(url).includes('uploadType=resumable')) return new Response('{}', { headers: { location: 'https://upload.example/u1' } })
    const range = o.headers['Content-Range']
    puts.push(range)
    if (range.startsWith('bytes */')) return new Response('', { status: 308, ...(kept ? { headers: { range: `bytes=0-${kept - 1}` } } : {}) })
    const from = Number(range.split(' ')[1].split('-')[0])
    if (puts.length === 1) return new Response('', { status: 308 }) // the first chunk was lost on YouTube's side
    if (from !== kept) return new Response('{}', { status: 400 })
    kept = Number(range.split('-')[1].split('/')[0]) + 1
    return kept === size ? new Response(JSON.stringify({ id: 'vid1' })) : new Response('', { status: 308, headers: { range: `bytes=0-${kept - 1}` } })
  }
  try {
    const id = await Y.uploadVideo(file, { title: 't', description: 'd', tags: [], privacy: 'private', aiUse: false }, () => {})
    assert.equal(id, 'vid1'); assert.ok(puts.filter((r) => r.startsWith('bytes 0-')).length === 2, 'the first chunk is sent again: ' + puts.join(' | '))
    ok('YouTube upload: a chunk YouTube did not keep is sent again')
  } finally {
    globalThis.fetch = real
  }
}

// ---------- render.ts: a failed render says what to do, a stopped one stays "stopped" ----------
{
  const stub = path.join(tmp, 'electron-stub-render.mjs')
  writeFileSync(stub, `export const app = { getPath: () => ${JSON.stringify(tmp)}, isPackaged: false, getVersion: () => '0.0.0', getAppPath: () => ${JSON.stringify(tmp)} }
export const safeStorage = { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => String(b) }
export const shell = {}; export const BrowserWindow = class {}; export const net = {}; export default { app, safeStorage, shell }`)
  const rem = path.join(tmp, 'remotion-stub.mjs')
  writeFileSync(rem, `export const selectComposition = async () => ({})
export const ensureBrowser = async () => {}
export const renderStill = async () => {}
let cancelled = false
export const makeCancelSignal = () => ({ cancelSignal: {}, cancel: () => { cancelled = true } })
export const renderMedia = async () => { await new Promise((r) => setTimeout(r, 20)); throw new Error(cancelled ? 'renderMedia() got cancelled' : 'The writable stream closed before it accepted all data.') }`)
  const out = path.join(tmp, 'render.mjs')
  await build({ entryPoints: ['src/main/render.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub, '@remotion/renderer': rem }, packages: 'external' })
  const R = await import(pathToFileURL(out).href)
  const e = await R.renderVideo('doc', {}, path.join(tmp, 'r', 'video.mp4'), () => {}).then(() => null, (x) => x)
  assert.equal(e?.message, 'The video could not be rendered. Press Retry. If it fails again, close other programs: rendering needs a lot of memory. (The writable stream closed before it accepted all data.)')
  assert.ok(e.retry === false || e.retry === undefined, 'no automatic retry'); ok('a failed render explains what to do')
  const sig = {}
  const p2 = R.renderVideo('doc', {}, path.join(tmp, 'r', 'video2.mp4'), () => {}, sig).then(() => null, (x) => x)
  await new Promise((r) => setTimeout(r, 5))
  sig.cancel()
  assert.match((await p2).message, /cancelled/); ok('a stopped render is not reported as a failure')
}

// ---------- piper.ts: a voice settings file cut off mid-write must not break every later line ----------
{
  const stub = path.join(tmp, 'electron-stub.mjs')
  const out = path.join(tmp, 'piper.mjs')
  await build({ entryPoints: ['src/main/piper.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', alias: { electron: stub }, packages: 'external' })
  const P = await import(pathToFileURL(out).href)
  const dir = mkdtempSync(path.join(tmp, 'voice-'))
  const json = path.join(dir, 'v.onnx.json')
  writeFileSync(json, JSON.stringify({ audio: { sample_rate: 22050 }, phoneme_id_map: { a: [1], 'aɪ': [2] }, vowel_clusters: {} }))
  P.fitOldEngine(json)
  const fixed = JSON.parse(readFileSync(json, 'utf8'))
  assert.deepEqual(Object.keys(fixed.phoneme_id_map), ['a']); assert.deepEqual(readdirSync(dir), ['v.onnx.json'], 'no temp file left')
  ok('old-engine fix drops vowel clusters and leaves no temp file')
  writeFileSync(path.join(dir, 'v.onnx'), 'model')
  writeFileSync(json, '{"audio": {"sample_ra')
  assert.throws(() => P.fitOldEngine(json), /Retry/)
  assert.deepEqual(readdirSync(dir), [], 'damaged voice removed, so Retry downloads it again'); ok('a damaged voice settings file is removed and Retry downloads the voice again')
}

// ---------- pool: parallel workers stop together (a failed voice line left two workers recording in the background) ----------
{
  const started = []
  let inFlight = 0
  const items = Array.from({ length: 12 }, (_, i) => i)
  const err = await T.pool(items, 3, async (i) => {
    started.push(i)
    inFlight++
    await new Promise((r) => setTimeout(r, i === 1 ? 5 : 20))
    inFlight--
    if (i === 1) throw new Error('line 1 failed')
  }).then(() => null, (e) => e)
  assert.equal(err?.message, 'line 1 failed'); assert.equal(inFlight, 0, 'nothing still running when it rejects')
  assert.ok(started.length <= 4, 'no new items after the failure: ' + started.join()); ok('pool: the first error stops the other workers and waits for them')
  const seen = []
  await T.pool([1, 2, 3, 4, 5], 2, async (i) => void seen.push(i))
  assert.deepEqual(seen.sort(), [1, 2, 3, 4, 5]); ok('pool: every item runs once')
}

// ---------- locales: every interface language has every phrase (98 were English-only in 10 languages, 4 Dec 2026) ----------
{
  const dir = 'src/renderer/src/locales'
  const loc = {}
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) loc[f.slice(0, -3)] = (await load(path.join(dir, f))).default
  const all = new Set(Object.values(loc).flatMap((l) => Object.keys(l.dict)))
  const gaps = Object.entries(loc).map(([k, l]) => [k, [...all].filter((x) => !(x in l.dict))]).filter(([, m]) => m.length)
  assert.deepEqual(gaps.map(([k, m]) => `${k}: ${m.length} missing, e.g. ${m[0]}`), []); ok(`all ${Object.keys(loc).length} translations have all ${all.size} phrases`)
  for (const [k, l] of Object.entries(loc)) for (const [en, tr] of Object.entries(l.dict)) {
    const want = [...en.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join()
    assert.equal([...String(tr).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(), want, `${k}: placeholders of "${en}"`)
  }
  ok('every translation keeps the {placeholders} of its phrase')
}

// ---------- i18n: engine errors with a technical reason or a price are translated as templates ----------
{
  globalThis.document ??= { documentElement: {} }
  const I = await load('src/renderer/src/i18n.ts')
  I.setLang('ru')
  assert.equal(I.tr('The video could not be rendered. Press Retry. If it fails again, close other programs: rendering needs a lot of memory. (The writable stream closed before it accepted all data.)'),
    'Не получилось собрать видео. Нажмите «Повторить». Если снова не выйдет, закройте другие программы: для сборки видео нужно много памяти. (The writable stream closed before it accepted all data.)')
  ok('render failure is translated, the technical reason kept')
  assert.ok(I.tr('This project reached its budget ($3.00). Raise the budget (the $ button next to Stop) and press Continue.').includes('$3.00') && !/reached its budget/.test(I.tr('This project reached its budget ($3.00). Raise the budget (the $ button next to Stop) and press Continue.')))
  ok('budget stop is translated with its amount')
  I.setLang('en')
}

// ---------- funnel.ts: trial funnel calls to the licence server ----------
{
  const F = await load('src/main/funnel.ts')
  const seen = []
  let trialAnswer = { allowed: false }
  const srv = http.createServer((req, res) => {
    let b = ''
    req.on('data', (c) => (b += c))
    req.on('end', () => {
      seen.push({ path: req.url, body: JSON.parse(b || '{}') })
      res.setHeader('Content-Type', 'application/json')
      if (req.url === '/trial') return res.end(JSON.stringify(trialAnswer))
      if (req.url === '/event') return res.end(JSON.stringify({ ok: true, trialUsed: true }))
      res.statusCode = 500
      res.end('{}')
    })
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${srv.address().port}/`
  const id = { hwid: 'a'.repeat(32), install: '12345678-1234-1234-1234-123456789abc', version: '1.0.6', lang: 'ru' }
  assert.equal(await F.askTrial(url, id), false); ok('funnel: the server can refuse a second free trial on this computer')
  assert.deepEqual(seen.at(-1), { path: '/trial', body: id }); ok('funnel: the trial check sends the hashed machine id, install id, version, language')
  trialAnswer = { allowed: true }
  assert.equal(await F.askTrial(url, id), true); ok('funnel: an allowed trial')
  assert.equal(await F.askTrial('http://127.0.0.1:1/', id), true); ok('funnel: no server = trial allowed (never blocks honest people offline)')
  assert.equal(await F.askTrial('', id), true); ok('funnel: developer build without a licence server = trial allowed')
  assert.deepEqual(await F.sendEvent(url, id, 'app_start'), { trialUsed: true }); ok('funnel: app_start returns whether the trial was used on this computer')
  assert.deepEqual(seen.at(-1), { path: '/event', body: { ...id, event: 'app_start' } }); ok('funnel: event body')
  assert.equal(await F.sendEvent('http://127.0.0.1:1/', id, 'trial_done'), null); ok('funnel: a failed event is silent')
  srv.close()
}

// ---------- research.ts (network, optional) ----------
if (process.argv.includes('--net')) {
  const R = await load('src/main/research.ts')
  const f = await R.wikiSources(['Titanic lookouts binoculars', 'RMS Titanic'], 'Russian')
  assert.ok(f.length >= 2, 'found articles'); ok(`Wikipedia: ${f.length} articles: ` + f.map((x) => x.publisher + ' ' + x.title).join('; '))
  assert.ok(f.every((x) => x.url.startsWith('https://') && x.text.length > 400)); ok('articles have URLs and text')
}
console.log('ALL', n, 'CHECKS PASSED')
process.exit(0)
