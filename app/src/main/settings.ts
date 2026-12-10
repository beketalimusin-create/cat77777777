import { app, safeStorage } from 'electron'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { NO_MODEL } from '../shared/types'
import type { AgentId, Brand, ChannelLessons, RadarChannel, Settings } from '../shared/types'
import { LICENSE_ENDPOINT, YT_CLIENT_ID, YT_VERIFIED } from './config'
import type { ErrorReports } from './report'

// Settings live in userData/settings.json. Secrets (OpenRouter key, Pexels key, licence key) are stored
// encrypted with Electron safeStorage (Windows DPAPI) and are never sent to the renderer in full.

interface Stored {
  keyEnc?: string
  pexelsEnc?: string
  pixabayEnc?: string
  uploadPostEnc?: string   // Upload-Post API key (TikTok, Instagram)
  uploadPostUser?: string  // Upload-Post profile name that holds the connected accounts
  stockVideo?: boolean   // use stock video clips (Pexels, Pixabay) for timeless shots; default on
  licenseEnc?: string
  models: Partial<Record<AgentId, string>>
  budgetDefault: number
  voice: string
  language: string
  projectsDir?: string
  onboarded: boolean
  license: { status: 'dev' | 'valid' | 'invalid' | 'none'; keyHint: string; checkedAt: number; hwid?: string }
  licenseSeal?: string   // the licence state encrypted with Windows DPAPI: editing settings.json by hand does not unlock the app
  trialProjectId?: string
  trialUsedHere?: boolean   // the licence server says this computer already used its free trial video (funnel.ts)
  trialDoneSent?: boolean   // trial_done was reported to the licence server
  uiLang?: string
  providerKeys?: Record<string, string>   // encrypted API keys of other providers (OpenRouter keeps keyEnc)
  customBase?: string
  yt?: { refreshEnc?: string; channel?: string; clientId?: string; clientSecretEnc?: string; analytics?: boolean }
  brand?: Partial<Brand>
  ytApiEnc?: string                 // paid: YouTube Data API key for the topic radar
  radar?: RadarChannel[]            // paid: competitor channels the radar watches
  lessons?: ChannelLessons          // paid: what worked on the buyer's own channel
  installId?: string                // random id for support reports (never the licence hwid)
  errorReports?: ErrorReports       // automatic error reports: ask once, then on or off
  reportsSent?: Record<string, string>   // error fingerprint -> day it was last sent
}

// Channel look: off by default, so a video looks the same as before until the buyer sets it up.
const BRAND: Brand = { channel: '', logo: '', accent: '#E8913A', font: 'Anton', intro: false, outro: false, corner: false, words: true }
export const brandDir = (): string => path.join(app.getPath('userData'), 'brand')
export function getBrand(): Brand {
  const b = { ...BRAND, ...(load().brand ?? {}) }
  if (b.logo && !fs.existsSync(path.join(brandDir(), b.logo))) b.logo = ''
  return b
}
function cleanBrand(v: Partial<Brand>, cur: Brand): Brand {
  const b = { ...cur }
  if (v.channel !== undefined) b.channel = String(v.channel).replace(/[<>]/g, '').trim().slice(0, 60)
  if (v.accent !== undefined && /^#[0-9a-f]{6}$/i.test(String(v.accent))) b.accent = String(v.accent)
  if (v.font === 'Anton' || v.font === 'Playfair') b.font = v.font
  for (const k of ['intro', 'outro', 'corner', 'words'] as const) if (v[k] !== undefined) b[k] = !!v[k]
  if (v.logo !== undefined) b.logo = /^logo\.(png|jpg|jpeg|webp)$/.test(String(v.logo)) ? String(v.logo) : ''
  return b
}

const file = (): string => path.join(app.getPath('userData'), 'settings.json')

let cache: Stored | null = null
const DROPPED_FREE = ['recraft/recraft-v4.1-flash-v2:free']

function load(): Stored {
  if (cache) return cache
  let s: Stored = { models: {}, budgetDefault: 3, voice: 'bram', language: 'English', onboarded: false, license: { status: 'none', keyHint: '', checkedAt: 0 } }
  for (const f of [file(), file() + '.tmp']) {
    try {
      s = { ...s, ...JSON.parse(fs.readFileSync(f, 'utf8')) }
      break
    } catch {
      /* first run, or a broken file: try the temp copy */
    }
  }
  // OpenRouter dropped the free team's image model in Dec 2026 (no free one left): saved settings turn the artist off.
  if (s.models?.artist && DROPPED_FREE.includes(s.models.artist)) s.models = { ...s.models, artist: NO_MODEL }
  cache = s
  return s
}

function save(s: Stored): void {
  cache = s
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  // Atomic: a crash or power cut mid-write leaves the old file, never a half-written one.
  const tmp = file() + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2))
  fs.renameSync(tmp, file())
}

const enc = (v: string): string => (safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(v).toString('base64') : 'plain:' + Buffer.from(v).toString('base64'))
const dec = (v?: string): string => {
  if (!v) return ''
  try {
    if (v.startsWith('plain:')) return Buffer.from(v.slice(6), 'base64').toString()
    return safeStorage.decryptString(Buffer.from(v, 'base64'))
  } catch {
    return ''
  }
}

// Budget in USD: a real number between 0.1 and 1000 (an empty field or NaN must not switch the limit off or to zero).
export function cleanBudget(v: unknown, fallback = 3): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.round(Math.min(1000, Math.max(0.1, n)) * 100) / 100
}

export function projectsDir(): string {
  const s = load()
  const d = s.projectsDir || path.join(app.getPath('documents'), 'The Smartest Cat AI')
  fs.mkdirSync(d, { recursive: true })
  return d
}

export function getKey(): string {
  // Developer convenience: AGENT_STUDIO_KEY env var (never in packaged builds unless the user sets it).
  return dec(load().keyEnc) || process.env.AGENT_STUDIO_KEY || ''
}
export function getProviderKey(id: string): string {
  if (id === 'openrouter') return getKey()
  return dec(load().providerKeys?.[id])
}
export const getCustomBase = (): string => load().customBase || ''

export const getPexelsKey = (): string => dec(load().pexelsEnc)
export const getYtApiKey = (): string => dec(load().ytApiEnc)
export const getRadar = (): RadarChannel[] => load().radar ?? []
export const getLessons = (): ChannelLessons | undefined => load().lessons
export function setLessons(l: ChannelLessons | undefined): void {
  save({ ...load(), lessons: l })
}
export function setRadar(list: RadarChannel[]): void {
  save({ ...load(), radar: list.slice(0, 20) })
}
export const getPixabayKey = (): string => dec(load().pixabayEnc)
export const getUploadPost = (): { key: string; user: string } => ({ key: dec(load().uploadPostEnc), user: load().uploadPostUser || '' })
export const stockVideoOn = (): boolean => load().stockVideo !== false
export const getLicenseKey = (): string => dec(load().licenseEnc)
// Every key the buyer stored, decrypted, for support reports to remove by exact value (never sent anywhere).
export function storedSecrets(): string[] {
  const s = load()
  const yt = s.yt ?? {}
  return [getKey(), ...Object.values(s.providerKeys ?? {}).map((v) => dec(v)), getPexelsKey(), getYtApiKey(), getPixabayKey(), getUploadPost().key, getLicenseKey(), dec(yt.refreshEnc), dec(yt.clientSecretEnc)].filter((k) => !!k && k.length >= 8)
}

export function publicSettings(): Settings {
  const s = load()
  const k = getKey()
  const pk = s.providerKeys ?? {}
  const providers: Record<string, { hasKey: boolean; hint: string }> = { openrouter: { hasKey: !!k, hint: k ? '…' + k.slice(-4) : '' } }
  for (const [id, v] of Object.entries(pk)) {
    const d = dec(v)
    providers[id] = { hasKey: !!d, hint: d ? '…' + d.slice(-4) : '' }
  }
  const local = Object.values(s.models).some((m) => /^(ollama|lmstudio|custom):/.test(m || ''))
  return {
    hasKey: !!k || Object.values(providers).some((x) => x.hasKey) || local,
    providers,
    customBase: s.customBase || '',
    keyHint: k ? '…' + k.slice(-4) : '',
    models: s.models,
    budgetDefault: s.budgetDefault,
    voice: s.voice,
    language: s.language,
    pexelsKeySet: !!s.pexelsEnc,
    radar: { keySet: !!s.ytApiEnc, channels: s.radar ?? [] },
    lessons: s.lessons,
    pixabayKeySet: !!s.pixabayEnc,
    stockVideo: s.stockVideo !== false,
    projectsDir: projectsDir(),
    onboarded: s.onboarded,
    license: { status: licenseState().status, keyHint: s.license.keyHint, checkedAt: licenseState().checkedAt },
    trial: { available: !!LICENSE_ENDPOINT && licenseState().status !== 'valid' && !s.trialProjectId && !s.trialUsedHere, projectId: s.trialProjectId },
    uiLang: s.uiLang ?? installLang(),
    youtube: { connected: !!s.yt?.refreshEnc, channel: s.yt?.channel, ownClient: !!s.yt?.clientId, builtInClient: !!YT_CLIENT_ID, verified: YT_VERIFIED, analytics: !!s.yt?.refreshEnc && !!s.yt?.analytics },
    brand: getBrand(),
    social: { keySet: !!s.uploadPostEnc, user: s.uploadPostUser || '' },
    errorReports: s.errorReports ?? 'ask',
  }
}

// Language picked in the installer: the NSIS script writes its LCID to install-lang.txt next to the exe.
const LCID: Record<string, string> = { 1033: 'en', 2057: 'en', 1049: 'ru', 1034: 'es', 3082: 'es', 1046: 'pt', 2070: 'pt', 1031: 'de', 1036: 'fr', 1040: 'it', 1055: 'tr', 1081: 'hi', 1057: 'id', 1041: 'ja', 1042: 'ko' }
let installLangCache: string | null = null
function installLang(): string {
  if (installLangCache) return installLangCache
  let l = 'en'
  try {
    const id = fs.readFileSync(path.join(path.dirname(app.getPath('exe')), 'install-lang.txt'), 'utf8').replace(/[^0-9]/g, '')
    l = LCID[id] || 'en'
  } catch {
    /* not installed with the NSIS installer (dev build) */
  }
  installLangCache = l
  return l
}

// Support: a random install id made once, the error report setting and which errors were already sent today.
export function installId(): string {
  const s = load()
  if (s.installId) return s.installId
  const id = crypto.randomUUID()
  save({ ...s, installId: id })
  return id
}
export const errorReports = (): ErrorReports => load().errorReports ?? 'ask'
export const reportsSent = (): Record<string, string> => load().reportsSent ?? {}
export function markReportSent(fp: string, day: string): void {
  // keep only today's entries: older days can never block a report again
  const sent = Object.fromEntries(Object.entries(reportsSent()).filter(([, d]) => d === day))
  save({ ...load(), reportsSent: { ...sent, [fp]: day } })
}

export const trialProjectId = (): string | undefined => load().trialProjectId
export function setTrialProject(id: string): void {
  save({ ...load(), trialProjectId: id })
}
export const trialUsedHere = (): boolean => !!load().trialUsedHere
export function markTrialUsedHere(): void {
  save({ ...load(), trialUsedHere: true })
}
export const trialDoneSent = (): boolean => !!load().trialDoneSent
export function markTrialDoneSent(): void {
  save({ ...load(), trialDoneSent: true })
}

// YouTube: refresh token and the buyer's own OAuth client (optional) are stored encrypted
export function ytGet(): { refresh: string; channel?: string; clientId?: string; clientSecret?: string; analytics?: boolean } {
  const y = load().yt ?? {}
  return { refresh: dec(y.refreshEnc), channel: y.channel, clientId: y.clientId, clientSecret: dec(y.clientSecretEnc), analytics: !!y.analytics }
}
export function ytSet(patch: { refresh?: string | null; channel?: string | null; clientId?: string | null; clientSecret?: string | null; analytics?: boolean }): void {
  const s = { ...load() }
  const y = { ...(s.yt ?? {}) }
  if (patch.refresh !== undefined) y.refreshEnc = patch.refresh ? enc(patch.refresh) : undefined
  if (patch.channel !== undefined) y.channel = patch.channel ?? undefined
  if (patch.analytics !== undefined) y.analytics = patch.analytics || undefined
  if (patch.clientId !== undefined) y.clientId = patch.clientId?.trim() || undefined
  if (patch.clientSecret !== undefined) y.clientSecretEnc = patch.clientSecret ? enc(patch.clientSecret.trim()) : undefined
  s.yt = y
  save(s)
}

export function update(patch: Partial<{ key: string; ytApiKey: string; pexelsKey: string; pixabayKey: string; stockVideo: boolean; uploadPostKey: string; uploadPostUser: string; licenseKey: string; models: Partial<Record<AgentId, string>>; budgetDefault: number; voice: string; language: string; projectsDir: string; onboarded: boolean; uiLang: string; providerKey: { id: string; key: string }; customBase: string; brand: Partial<Brand>; errorReports: ErrorReports }>): Settings {
  const s = { ...load() }
  if (patch.key !== undefined) s.keyEnc = patch.key ? enc(patch.key.trim()) : undefined
  if (patch.pexelsKey !== undefined) s.pexelsEnc = patch.pexelsKey ? enc(patch.pexelsKey.trim()) : undefined
  if (patch.ytApiKey !== undefined) s.ytApiEnc = patch.ytApiKey ? enc(patch.ytApiKey.trim()) : undefined
  if (patch.pixabayKey !== undefined) s.pixabayEnc = patch.pixabayKey ? enc(patch.pixabayKey.trim()) : undefined
  if (patch.stockVideo !== undefined) s.stockVideo = !!patch.stockVideo
  if (patch.uploadPostKey !== undefined) s.uploadPostEnc = patch.uploadPostKey ? enc(patch.uploadPostKey.trim()) : undefined
  if (patch.uploadPostUser !== undefined) s.uploadPostUser = String(patch.uploadPostUser).trim().slice(0, 80)
  if (patch.licenseKey !== undefined) s.licenseEnc = patch.licenseKey ? enc(patch.licenseKey.trim()) : undefined
  if (patch.models) s.models = { ...s.models, ...patch.models }
  if (patch.budgetDefault !== undefined) s.budgetDefault = cleanBudget(patch.budgetDefault)
  if (patch.voice !== undefined) s.voice = patch.voice
  if (patch.language !== undefined) s.language = patch.language
  if (patch.projectsDir !== undefined) {
    if (!path.isAbsolute(patch.projectsDir)) throw new Error('Pick a folder on this computer.')
    s.projectsDir = patch.projectsDir
  }
  if (patch.onboarded !== undefined) s.onboarded = patch.onboarded
  if (patch.uiLang !== undefined) s.uiLang = patch.uiLang
  if (patch.providerKey) {
    if (patch.providerKey.id === 'openrouter') s.keyEnc = patch.providerKey.key ? enc(patch.providerKey.key.trim()) : undefined
    else {
      const pk = { ...(s.providerKeys ?? {}) }
      if (patch.providerKey.key) pk[patch.providerKey.id] = enc(patch.providerKey.key.trim())
      else delete pk[patch.providerKey.id]
      s.providerKeys = pk
    }
  }
  if (patch.brand) s.brand = cleanBrand(patch.brand, getBrand())
  if (patch.errorReports === 'ask' || patch.errorReports === 'on' || patch.errorReports === 'off') s.errorReports = patch.errorReports
  if (patch.customBase !== undefined) {
    const b = patch.customBase.trim().replace(/\/$/, '')
    if (b && !/^https?:\/\/[^\s/]+/i.test(b)) throw new Error('The server address must start with http:// or https://')
    s.customBase = b
  }
  save(s)
  return publicSettings()
}

export function setLicenseState(status: Stored['license']['status'], keyHint: string, hwid?: string): void {
  const s = { ...load() }
  s.license = { status, keyHint, checkedAt: Date.now(), hwid: hwid ?? s.license.hwid }
  s.licenseSeal = enc(sealText(s.license))
  save(s)
}
const sealText = (l: Stored['license']): string => JSON.stringify([l.status, l.checkedAt, l.hwid ?? '', l.keyHint])
// The stored state counts only if its encrypted copy matches; otherwise the app checks the licence online again.
export function licenseState(): Stored['license'] {
  const s = load()
  if (s.license.status === 'none' || dec(s.licenseSeal) === sealText(s.license)) return s.license
  return { ...s.license, status: 'invalid', checkedAt: 0 }
}

export function modelFor(id: AgentId, fallback: string): string {
  return load().models[id] || fallback
}
