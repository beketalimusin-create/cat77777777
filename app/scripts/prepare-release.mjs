// Prepares resources for a release build:
// 1. bundles the Remotion video templates into resources/video
// 2. downloads Chrome Headless Shell (used by Remotion to render) and copies it into resources/chrome-headless-shell
// Run: npm run release:prepare
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { ensureBrowser } from '@remotion/renderer'

const root = path.resolve(import.meta.dirname, '..')
console.log('1/2 bundling video templates…')
execSync('npx remotion bundle video/src/index.ts --out-dir resources/video --public-dir video/public --log=error', { cwd: root, stdio: 'inherit' })

console.log('2/2 preparing Chrome Headless Shell…')
await ensureBrowser()
function find(dir, name, depth = 0) {
  if (depth > 7 || !fs.existsSync(dir)) return null
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isFile() && e.name === name) return p
    if (e.isDirectory()) {
      const r = find(p, name, depth + 1)
      if (r) return r
    }
  }
  return null
}
const exe = find(path.join(root, 'node_modules', '.remotion'), 'chrome-headless-shell.exe') || find(path.join(root, 'node_modules', '@remotion'), 'chrome-headless-shell.exe')
if (!exe) throw new Error('chrome-headless-shell.exe not found after ensureBrowser()')
const dest = path.join(root, 'resources', 'chrome-headless-shell')
fs.rmSync(dest, { recursive: true, force: true })
fs.cpSync(path.dirname(exe), dest, { recursive: true })
console.log('copied', path.dirname(exe), '->', dest)
