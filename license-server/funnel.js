// The trial funnel: which computers started the app, used the free trial video, finished it and bought.
// One record per computer in R2 (SUPPORT bucket, machines/<hwid>.json). hwid is the app's hashed machine id
// (app/src/main/license.ts hwid()), already sent with every licence check; no names, emails or IPs are stored.
// Pure helpers: the worker reads and writes the records, these functions decide what goes in them.

export const EVENTS = ['app_start', 'trial_done']
const HWID = /^[a-f0-9]{16,64}$/i
const INSTALL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')

export function validateEvent(body) {
  if (!body || typeof body !== 'object') return { ok: false }
  const hwid = str(body.hwid, 64)
  if (!HWID.test(hwid)) return { ok: false }
  const event = str(body.event, 20)
  if (!EVENTS.includes(event)) return { ok: false }
  const install = str(body.install, 64)
  return { ok: true, ev: { hwid, install: INSTALL.test(install) ? install : '', event, version: str(body.version, 20), lang: str(body.lang, 10) } }
}

export const validHwid = (h) => HWID.test(String(h || ''))

const base = (rec, hwid, now) => ({ hwid, first: now, ...(rec || {}), last: now })

export function applyEvent(rec, ev, now) {
  const r = base(rec, ev.hwid, now)
  if (ev.install) r.install = ev.install
  if (ev.version) r.version = ev.version
  if (ev.lang) r.lang = ev.lang
  if (ev.event === 'app_start') {
    r.startAt = r.startAt || now
    r.starts = (r.starts || 0) + 1
  }
  if (ev.event === 'trial_done') r.trialDoneAt = r.trialDoneAt || now
  return r
}

// One free trial video per computer. A computer with a licence may always (it does not need the trial anyway).
export function trialDecision(rec) {
  if (!rec || !rec.trialAt || rec.licenceAt) return { allowed: true }
  return { allowed: false }
}

export function applyTrial(rec, hwid, allowed, now) {
  const r = base(rec, hwid, now)
  if (allowed) r.trialAt = r.trialAt || now
  else {
    r.blocked = (r.blocked || 0) + 1
    r.blockedAt = now
  }
  return r
}

export function applyLicence(rec, hwid, now) {
  const r = base(rec, hwid, now)
  r.licenceAt = r.licenceAt || now
  return r
}

// downloads: { day, total } from the /download counters. The day is the 24 hours before now.
export function summary(recs, downloads, nowMs) {
  const from = nowMs - 24 * 3600 * 1000
  const inDay = (t) => !!t && Date.parse(t) > from && Date.parse(t) <= nowMs
  const count = (pick) => recs.filter(pick).length
  const day = {
    downloads: downloads.day || 0,
    started: count((r) => inDay(r.startAt)),
    trial: count((r) => inDay(r.trialAt)),
    trialDone: count((r) => inDay(r.trialDoneAt)),
    bought: count((r) => inDay(r.licenceAt)),
    blocked: count((r) => inDay(r.blockedAt)),
    trialNoBuy: count((r) => inDay(r.trialDoneAt) && !r.licenceAt),
  }
  const total = {
    downloads: downloads.total || 0,
    started: count((r) => !!r.startAt),
    trial: count((r) => !!r.trialAt),
    trialDone: count((r) => !!r.trialDoneAt),
    bought: count((r) => !!r.licenceAt),
    blocked: count((r) => !!r.blocked),
    trialNoBuy: count((r) => !!r.trialDoneAt && !r.licenceAt),
  }
  const lines = (c) => [
    `Скачали: ${c.downloads}`,
    `Запустили программу: ${c.started}`,
    `Начали пробное видео: ${c.trial}`,
    `Сделали пробное видео: ${c.trialDone}`,
    `Купили (активировали ключ): ${c.bought}`,
    `Сделали пробное видео и не купили: ${c.trialNoBuy}`,
    `Пытались взять пробную второй раз: ${c.blocked}`,
  ]
  const text = ['The Smartest Cat AI, воронка', '', 'За 24 ч:', ...lines(day), '', 'За всё время:', ...lines(total)].join('\n')
  return { day, total, text }
}
