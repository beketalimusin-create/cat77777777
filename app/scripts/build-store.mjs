// Builds the Microsoft Store package (dist/*.appx).
// 1. Checks that the identity values from Partner Center are filled in electron-builder.store.yml.
// 2. Keeps the electron-builder tool cache on an ASCII path: the Windows packaging tools fail when
//    the user folder has non-Latin letters (for example C:\Users\Админ).
// Run: npm run build:store
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const cfg = fs.readFileSync(path.join(root, 'electron-builder.store.yml'), 'utf8')
if (cfg.includes('COPY_FROM_PARTNER_CENTER')) {
  console.error('Fill in identityName, publisher and publisherDisplayName in electron-builder.store.yml first (Partner Center > your app > Product identity).')
  process.exit(1)
}
const cache = path.join(path.parse(root).root, 'eb-cache')
fs.mkdirSync(cache, { recursive: true })
const env = { ...process.env, ELECTRON_BUILDER_CACHE: process.env.ELECTRON_BUILDER_CACHE || cache }
execSync('npm run build', { cwd: root, stdio: 'inherit', env })
execSync('npx electron-builder --win appx --config electron-builder.store.yml', { cwd: root, stdio: 'inherit', env })
