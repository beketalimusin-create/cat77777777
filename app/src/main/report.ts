// Support reports: what leaves the computer when the buyer writes to the developer or an error is reported.
// Pure (no Electron), so scripts/test-text.mjs can load it. Every string passes through redact() before it is sent.

export type ReportKind = 'message' | 'error'
export interface Report {
  kind: ReportKind
  install: string
  version: string
  os: string
  lang: string
  licence: 'paid' | 'trial'
  stage?: string
  error?: string
  model?: string
  message?: string
  email?: string
  log?: string
  fp?: string
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

// API keys, licence keys, the Windows user name and e-mail addresses (except the one the buyer typed for a reply).
export function redact(s: string, keepEmail?: string): string {
  const keep = (keepEmail || '').trim().toLowerCase()
  return s
    .replace(/sk-[A-Za-z0-9_-]{16,}/g, 'sk-…')
    .replace(/(Bearer|key=|token=)\s*[A-Za-z0-9._-]{12,}/gi, '$1 …')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza…')
    .replace(/\bCAT-[A-Za-z0-9]+-[A-Za-z2-7]{10}\b/gi, '[licence]')
    // a user folder name may contain spaces when a path continues after it; otherwise it ends at a space
    .replace(/([A-Za-z]:[\\/]Users[\\/])[^\\/\r\n"'<>|:*?]+(?=[\\/])/gi, '$1~')
    .replace(/([A-Za-z]:[\\/]Users[\\/])(?!~(?:[\\/]|$))[^\\/\s"'<>|:*?]+/gi, '$1~')
    .replace(EMAIL, (m) => (keep && m.toLowerCase() === keep ? m : '[email]'))
}

// The same error seen twice has the same fingerprint: stage + message, digits dropped. FNV-1a, 8 hex characters.
// license-server/lib.js has an identical copy; both are tested with the vector 'voice', 'Timeout after 120 s' -> b78390e5.
export function fingerprint(stage: string, message: string): string {
  const s = (stage + '|' + message).toLowerCase().replace(/\d+/g, '').replace(/\s+/g, ' ').trim()
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}

const MAX = 60000

// JSON of the report, every field redacted, at most 60 000 bytes: the oldest log lines go first.
export function buildReport(r: Report): string {
  const keep = r.email?.trim() || undefined
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(r)) {
    if (v === undefined || v === '') continue
    out[k] = typeof v === 'string' ? (k === 'email' ? v.trim() : redact(v, keep)) : v
  }
  let json = JSON.stringify(out)
  if (Buffer.byteLength(json, 'utf8') <= MAX || typeof out.log !== 'string') return json
  // JSON escapes (\n, quotes) make the text bigger than its bytes: keep the newest bytes that fit, shrinking until it does
  const bytes = Buffer.from(out.log, 'utf8')
  let budget = MAX - Buffer.byteLength(JSON.stringify({ ...out, log: '' }), 'utf8')
  while (budget > 0) {
    const tail = bytes.subarray(Math.max(0, bytes.length - budget)).toString('utf8')
    const nl = tail.indexOf('\n')
    // start at a whole line, so a character cut in half never reaches the report
    out.log = nl >= 0 && nl < tail.length - 1 ? tail.slice(nl + 1) : tail.replace(/^�+/, '')
    json = JSON.stringify(out)
    if (Buffer.byteLength(json, 'utf8') <= MAX) return json
    budget = Math.floor(budget * 0.9)
  }
  delete out.log
  return JSON.stringify(out)
}

export const shouldSend = (fp: string, sent: Record<string, string>, today: string): boolean => sent[fp] !== today

export const validMessage = (s: string): boolean => {
  const n = String(s ?? '').trim().length
  return n >= 10 && n <= 4000
}
export const validEmail = (s: string): boolean => {
  const v = String(s ?? '').trim()
  return v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
}

// Automatic error reports: 'ask' shows one question; a second error while the question is open is dropped, not queued.
export type ErrorReports = 'ask' | 'on' | 'off'
export function nextConsentAction(setting: ErrorReports, asking: boolean): 'send' | 'ask' | 'skip' {
  if (setting === 'on') return 'send'
  if (setting === 'ask' && !asking) return 'ask'
  return 'skip'
}
