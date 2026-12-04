// Buyers' download: dist/SmartestCatAI-<version>.zip = the installer + "How to install (read me first).pdf".
// Run after `npm run build:win` (npm run build:zip does both). The PDF is printed from release/install-guide.html
// with the bundled headless Chrome (Edge as a fallback); the ZIP is made with Windows' own tar.exe.
// The auto-updater keeps using the bare .exe + latest.yml; only /download on the licence server hands out the ZIP.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version
const dist = path.join(root, 'dist')
const exe = `SmartestCatAI-Setup-${version}.exe`
const guide = 'How to install (read me first).pdf'
const zip = path.join(dist, `SmartestCatAI-${version}.zip`)
if (!fs.existsSync(path.join(dist, exe))) throw new Error(`${exe} not found in dist: run npm run build:win first`)

// 1. the guide, with this version's file names, printed to PDF
const rel = path.join(root, 'release')
const page = path.join(rel, '.render.html')
const stage = path.join(dist, `zip-${version}`)
fs.rmSync(stage, { recursive: true, force: true })
fs.mkdirSync(stage, { recursive: true })
fs.writeFileSync(page, fs.readFileSync(path.join(rel, 'install-guide.html'), 'utf8').replaceAll('{{VERSION}}', version))
const browsers = [
  path.join(root, 'resources', 'chrome-headless-shell', 'chrome-headless-shell.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]
const browser = browsers.find((b) => fs.existsSync(b))
if (!browser) throw new Error('No Chrome or Edge found to print the guide')
const pdf = path.join(stage, guide)
try {
  execFileSync(browser, ['--headless', '--disable-gpu', '--no-pdf-header-footer', '--run-all-compositor-stages-before-draw',
    '--virtual-time-budget=4000', `--print-to-pdf=${pdf}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 120000 })
} finally {
  fs.rmSync(page, { force: true })
}
if (!fs.existsSync(pdf) || fs.statSync(pdf).size < 20000) throw new Error('The guide PDF was not printed')
const pages = (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length
if (pages !== 2) throw new Error(`The guide should be 2 pages, got ${pages}: check release/install-guide.html`)

// 2. the ZIP (stored, not compressed: the installer is already compressed)
fs.rmSync(zip, { force: true })
const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
execFileSync(tar, ['-a', '-c', '-f', zip, '--options', 'zip:compression=store', '-C', dist, exe, '-C', stage, guide], { stdio: 'inherit' })
const list = execFileSync(tar, ['-t', '-f', zip], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean).sort()
if (JSON.stringify(list) !== JSON.stringify([guide, exe].sort())) throw new Error('Unexpected ZIP contents: ' + list.join(', '))
// the same guide is linked from the landing footer (publish with landing/build.mjs + deploy.mjs)
const site = path.join(root, '..', 'landing', 'src', 'assets')
if (fs.existsSync(site)) fs.copyFileSync(pdf, path.join(site, 'how-to-install.pdf'))
console.log(`${path.relative(root, zip)}  ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB  (${list.join(' + ')})`)
