// Publishes dist/ to https://thesmartestcat.com over SFTP (Namecheap shared hosting, port 21098).
// Run: node build.mjs && node deploy.mjs        (add --all to upload every file again)
// Only files that changed since the last deploy are sent: their hashes are kept in .deployed.json (not in git).
// The key is C:\AgentStudio\secrets\namecheap_ssh_ed25519 (cPanel -> SSH Access, key "smartest-cat-deploy").
// The hosting has no shell, only SFTP, so this script never runs commands on the server.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(here, 'dist')
const secrets = path.join(here, '..', 'secrets')
const key = path.join(secrets, 'namecheap_ssh_ed25519')
const known = path.join(secrets, 'namecheap_known_hosts')
const HOST = 'smarjyem@server259.web-hosting.com'
const REMOTE = 'thesmartestcat.com'
const SKIP = new Set(['_headers']) // Cloudflare Pages only; Apache reads the .htaccess files
const manifestFile = path.join(here, '.deployed.json')

if (!existsSync(key)) throw new Error('SSH key not found: ' + key)
if (!existsSync(path.join(dist, 'index.html'))) throw new Error('dist/ is empty: run node build.mjs first')

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) walk(full)
    else {
      const rel = path.relative(dist, full).split(path.sep).join('/')
      if (!SKIP.has(rel)) files.push(rel)
    }
  }
}
walk(dist)

const hash = (rel) => createHash('sha256').update(readFileSync(path.join(dist, rel))).digest('hex')
const old = process.argv.includes('--all') || !existsSync(manifestFile) ? {} : JSON.parse(readFileSync(manifestFile, 'utf8'))
const now = Object.fromEntries(files.map((f) => [f, hash(f)]))
const todo = files.filter((f) => old[f] !== now[f])
if (!todo.length) {
  console.log('Nothing changed since the last deploy.')
  process.exit(0)
}

// sftp batch: "-" before mkdir means "ignore the error if it already exists"
const q = (s) => '"' + s.replace(/"/g, '\\"') + '"'
const dirs = [...new Set(todo.flatMap((f) => f.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))))].sort()
const batch = [...dirs.map((d) => `-mkdir ${q(REMOTE + '/' + d)}`), ...todo.map((f) => `put ${q(f)} ${q(REMOTE + '/' + f)}`)].join('\n') + '\n'
const tmp = mkdtempSync(path.join(tmpdir(), 'sftp-'))
const batchFile = path.join(tmp, 'batch.txt')
writeFileSync(batchFile, batch)
try {
  execFileSync('sftp', ['-q', '-i', key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', `UserKnownHostsFile=${known}`,
    '-o', 'StrictHostKeyChecking=yes', '-P', '21098', '-b', batchFile, HOST], { cwd: dist, stdio: ['ignore', 'ignore', 'inherit'] })
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
writeFileSync(manifestFile, JSON.stringify(now, null, 1) + '\n')
console.log(`Uploaded ${todo.length} file(s) to ${REMOTE}:`)
for (const f of todo.slice(0, 30)) console.log('  ' + f)
if (todo.length > 30) console.log(`  ... and ${todo.length - 30} more`)
