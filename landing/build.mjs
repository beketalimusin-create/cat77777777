// Builds dist/<lang>/index.html from src/index.html and i18n/strings.json, copies the shared files.
// Run: node build.mjs   Then publish: node deploy.mjs (SFTP to thesmartestcat.com; the copy on smartest-cat.pages.dev: npx.cmd wrangler pages deploy dist --project-name smartest-cat)
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs'
import { createHash } from 'node:crypto'

const LINKS = {
  // the site's own address for the preview image and language links (Namecheap hosting, SSL.com certificate)
  site: process.env.SITE || 'https://thesmartestcat.com',
  buy_url: 'https://whop.com/smartcatalgo-com/the-smartest-cat',
  whop_plan: 'plan_XnOCU4gI61tGH', // the $98 plan: Buy opens Whop's checkout for it in a window over the page
  trial_url: 'https://smartest-cat-license.thesmartestcat.workers.dev/download',
  ga_id: 'G-9ZEK2QW0HB', // Google Analytics measurement ID (G-XXXXXXX): empty means no analytics at all
  buy_url_google: '', // a Whop tracking link for visitors who came from a Google ad, so Whop shows Google's own sales
}
const strings = JSON.parse(readFileSync('i18n/strings.json', 'utf8'))
const tpl = readFileSync('src/index.html', 'utf8')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

rmSync('dist', { recursive: true, force: true })
mkdirSync('dist', { recursive: true })
for (const f of ['assets', 'vendor', 'site.css']) cpSync('src/' + f, 'dist/' + f, { recursive: true })
const cats = readFileSync('src/assets/cats/cats.json', 'utf8').trim()
const js = readFileSync('src/site.js', 'utf8')
if (!js.includes('/*CATS*/{}')) throw new Error('site.js: cat layer marker missing')
writeFileSync('dist/site.js', js.replace('/*CATS*/{}', cats))
// the hosting keeps site.css and site.js in browser caches for a week: their links carry a content hash, so a
// changed file is always fetched again
const ver = (f) => createHash('sha256').update(readFileSync('dist/' + f)).digest('hex').slice(0, 10)
const bust = (html) => html.replace('href="/site.css"', `href="/site.css?v=${ver('site.css')}"`).replace('src="/site.js"', `src="/site.js?v=${ver('site.js')}"`)

const langs = Object.keys(strings)
for (const lang of langs) {
  const t = { ...LINKS, ...strings[lang] }
  const missing = new Set()
  const html = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in t ? esc(t[k]) : (missing.add(k), '')))
  if (missing.size) throw new Error(`${lang}: missing ${[...missing].join(', ')}`)
  mkdirSync('dist/' + lang, { recursive: true })
  const page = bust(html)
  if (!page.includes('/site.css?v=') || !page.includes('/site.js?v=')) throw new Error('site.css / site.js links not found for the version stamp')
  writeFileSync(`dist/${lang}/index.html`, page)
  if (lang === langs[0]) writeFileSync('dist/index.html', page) // the root shows the first language until translations exist
}
// search engines: everything open, the sitemap lists each language page with its alternates
const day = new Date().toISOString().slice(0, 10)
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${LINKS.site}/sitemap.xml\n`)
const alts = langs.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${LINKS.site}/${l}/"/>`).join('\n')
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${langs.map((l) => `  <url>\n    <loc>${LINKS.site}/${l}/</loc>\n    <lastmod>${day}</lastmod>\n${alts}\n  </url>`).join('\n')}\n</urlset>\n`)
writeFileSync('dist/_headers', '/assets/*\n  Cache-Control: public, max-age=604800\n/vendor/*\n  Cache-Control: public, max-age=31536000, immutable\n')
// the same cache rules for the Namecheap (LiteSpeed/Apache) hosting; _headers is Cloudflare-only
const htCache = (age, extra = '') => `<IfModule mod_headers.c>\nHeader set Cache-Control "public, max-age=${age}${extra}"\n</IfModule>\n`
writeFileSync('dist/.htaccess', 'DirectoryIndex index.html\nOptions -Indexes\nAddType font/woff2 .woff2\nAddType image/webp .webp\nAddType video/mp4 .mp4\n' +
  '<IfModule mod_headers.c>\n<FilesMatch "\\.html$">\nHeader set Cache-Control "no-cache"\n</FilesMatch>\n</IfModule>\n')
writeFileSync('dist/assets/.htaccess', htCache(604800))
writeFileSync('dist/vendor/.htaccess', htCache(31536000, ', immutable'))
console.log('built', langs.join(', '))
