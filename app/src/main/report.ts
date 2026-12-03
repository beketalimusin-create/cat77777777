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
  secrets?: string[] // the buyer's stored keys: removed from every field, never sent
}

// Video topics never leave in a report: older versions wrote them to app.log ("[queue] start <id>: <topic>",
// "[topics] find "<seed>""), and those lines can still be in the log.
export const stripTopics = (log: string): string =>
  log.replace(/^.*\[topics\] find .*(?:\r?\n|$)/gm, '').replace(/(\[queue\] start [^:\s]+):.*$/gm, '$1')

// "Write to the developer" with the Maya conversation attached: the message stays whole, the conversation is cut
// from its start so the total fits the worker's 4000-character limit.
export function withChat(message: string, chat: string, max = 4000): string {
  const m = String(message ?? '').trim()
  const c = String(chat ?? '').trim()
  if (!c) return m
  const head = m + '\n\n--- Conversation with Maya ---\n'
  const room = max - head.length
  return room > 20 ? head + c.slice(-room) : m.slice(0, max)
}

// Maya's question stays small whatever the model: the newest 12 000 characters of the conversation
// (each turn at most 3000) and the last 8000 characters of the log.
export function capHelp<T extends { text: string }>(turns: T[], log: string): { turns: T[]; log: string } {
  const out: T[] = []
  let n = 0
  for (const t of [...turns].reverse()) {
    const text = t.text.slice(0, 3000)
    if (n + text.length > 12000) break
    n += text.length
    out.unshift({ ...t, text })
  }
  return { turns: out, log: log.slice(-8000) }
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

// API keys, licence keys, the Windows user name and e-mail addresses (except the one the buyer typed for a reply).
// secrets: the buyer's stored keys, replaced by exact value (keys without a known prefix, e.g. Mistral).
export function redact(s: string, keepEmail?: string, secrets: string[] = []): string {
  const keep = (keepEmail || '').trim().toLowerCase()
  for (const k of secrets) if (k && k.length >= 8) s = s.split(k).join('[key]')
  return s
    .replace(/sk-[A-Za-z0-9_-]{16,}/g, 'sk-…')
    .replace(/\b(gsk_|xai-|pplx-|sk_|GOCSPX-)[A-Za-z0-9_-]{16,}/g, '$1…')
    .replace(/(Bearer|key=|token=)\s*[A-Za-z0-9._-]{12,}/gi, '$1 …')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza…')
    .replace(/\bCAT-[A-Za-z0-9]+-[A-Za-z2-7]{10}\b/gi, '[licence]')
    // a user folder name may contain spaces when a path continues after it; otherwise it ends at a space
    // [\\/]+ also matches JSON-escaped paths (C:\\Users\\name)
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\r\n"'<>|:*?]+(?=[\\/])/gi, '$1~')
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)(?!~(?:[\\/]|$))[^\\/\s"'<>|:*?]+/gi, '$1~')
    .replace(EMAIL, (m) => (keep && m.toLowerCase() === keep ? m : '[email]'))
}

// The same error seen twice has the same fingerprint: stage + message with the parts that change between runs removed
// (quoted strings holding digits or paths, paths down to the file name, UUIDs, hex ids, digits). FNV-1a, 8 hex characters.
// license-server/lib.js has an identical copy; both are tested with the vectors 'voice', 'Timeout after 120 s' -> b78390e5
// and the ENOENT one in scripts/test-text.mjs.
export function fingerprint(stage: string, message: string): string {
  const s = (stage + '|' + message)
    .toLowerCase()
    .replace(/(["'])(?=[^"'\n]*[\d\\/])[^"'\n]*\1/g, 'q')
    .replace(/(?:[a-z]:)?[\\/][^\s"'<>|]*[\\/]([^\s\\/"'<>|]*)/g, '$1')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'u')
    .replace(/\b(?=[0-9a-f]*\d)[0-9a-f]{6,}\b/g, 'h')
    .replace(/\d+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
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
    out[k] = typeof v === 'string' ? (k === 'email' ? v.trim() : redact(k === 'log' ? stripTopics(v) : v, keep, r.secrets)) : v
  }
  delete out.secrets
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

// The one-time question before error reports are sent, in the interface language (native dialog, so not the
// renderer's dictionary).
export type ConsentCopy = { q: string; d: string; yes: string; no: string }
const CONSENT: Record<string, ConsentCopy> = {
  en: { q: 'Something went wrong. Send error reports to the developer automatically?', d: 'They contain the error, the app version and the log, without your keys, topics or files. You can turn this off in Settings.', yes: 'Yes, send', no: 'No' },
  ru: { q: 'Что-то пошло не так. Отправлять отчёты об ошибках разработчику автоматически?', d: 'В них ошибка, версия программы и журнал, без ваших ключей, тем и файлов. Это можно выключить в настройках.', yes: 'Да, отправлять', no: 'Нет' },
  es: { q: 'Algo salió mal. ¿Enviar los informes de errores al desarrollador automáticamente?', d: 'Incluyen el error, la versión de la app y el registro, sin tus claves, temas ni archivos. Puedes desactivarlo en Ajustes.', yes: 'Sí, enviar', no: 'No enviar' },
  pt: { q: 'Algo deu errado. Enviar relatórios de erro ao desenvolvedor automaticamente?', d: 'Eles contêm o erro, a versão do app e o registro, sem suas chaves, temas ou arquivos. Você pode desativar isso nas Configurações.', yes: 'Sim, enviar', no: 'Não' },
  de: { q: 'Etwas ist schiefgelaufen. Fehlerberichte automatisch an den Entwickler senden?', d: 'Sie enthalten den Fehler, die App-Version und das Protokoll, ohne deine Schlüssel, Themen oder Dateien. Du kannst das in den Einstellungen ausschalten.', yes: 'Ja, senden', no: 'Nein' },
  fr: { q: 'Un problème est survenu. Envoyer automatiquement les rapports d’erreur au développeur ?', d: 'Ils contiennent l’erreur, la version de l’app et le journal, sans vos clés, sujets ni fichiers. Vous pouvez désactiver cela dans les Paramètres.', yes: 'Oui, envoyer', no: 'Non' },
  it: { q: 'Qualcosa è andato storto. Inviare automaticamente i rapporti di errore allo sviluppatore?', d: 'Contengono l’errore, la versione dell’app e il registro, senza le tue chiavi, i temi o i file. Puoi disattivarlo nelle Impostazioni.', yes: 'Sì, invia', no: 'No, grazie' },
  tr: { q: 'Bir şeyler ters gitti. Hata raporları geliştiriciye otomatik gönderilsin mi?', d: 'Raporlarda hata, uygulama sürümü ve günlük bulunur; anahtarların, konuların ve dosyaların bulunmaz. Bunu Ayarlar’dan kapatabilirsin.', yes: 'Evet, gönder', no: 'Hayır' },
  hi: { q: 'कुछ गड़बड़ हो गई। क्या त्रुटि रिपोर्ट अपने आप डेवलपर को भेजी जाएँ?', d: 'इनमें त्रुटि, ऐप का संस्करण और लॉग होता है, आपकी कुंजियाँ, विषय या फ़ाइलें नहीं। इसे सेटिंग्स में बंद कर सकते हैं।', yes: 'हाँ, भेजें', no: 'नहीं' },
  id: { q: 'Terjadi masalah. Kirim laporan galat ke pengembang secara otomatis?', d: 'Isinya galat, versi aplikasi, dan log, tanpa kunci, topik, atau file Anda. Anda bisa mematikannya di Pengaturan.', yes: 'Ya, kirim', no: 'Tidak' },
  ja: { q: '問題が発生しました。エラーレポートを開発者に自動で送信しますか?', d: 'エラー、アプリのバージョン、ログが含まれます。キー、テーマ、ファイルは含まれません。設定でオフにできます。', yes: 'はい、送信する', no: 'いいえ' },
  ko: { q: '문제가 발생했습니다. 오류 보고서를 개발자에게 자동으로 보낼까요?', d: '오류, 앱 버전, 로그가 포함되며 키, 주제, 파일은 포함되지 않습니다. 설정에서 끌 수 있습니다.', yes: '예, 보내기', no: '아니요' },
}
export const consentCopy = (lang: string | undefined): ConsentCopy => CONSENT[lang ?? ''] ?? CONSENT.en
