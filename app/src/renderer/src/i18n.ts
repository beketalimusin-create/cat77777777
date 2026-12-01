// Interface languages. English is the default and the key language: every string is keyed by its English
// text, so the code stays readable and a missing translation simply shows English.
// t() is for UI text written in the renderer. tr() translates text that comes from the engine (logs, labels,
// toasts, errors): an exact dictionary match, or a dictionary key with {placeholders} used as a template.
import ru from './locales/ru'
import es from './locales/es'
import pt from './locales/pt'
import de from './locales/de'
import fr from './locales/fr'
import it from './locales/it'
import tur from './locales/tr'
import hi from './locales/hi'
import id from './locales/id'
import ja from './locales/ja'
import ko from './locales/ko'

export interface Locale {
  dict: Record<string, string>
  roles: Record<string, [string, string]> // agent id -> [role, description]
  stages: Record<string, string> // stage id -> title
}

export const LANGS: [string, string][] = [
  ['en', 'English'], ['ru', 'Русский'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français'],
  ['it', 'Italiano'], ['tr', 'Türkçe'], ['hi', 'हिन्दी'], ['id', 'Bahasa Indonesia'], ['ja', '日本語'], ['ko', '한국어'],
]
const LOCALES: Record<string, Locale> = { ru, es, pt, de, fr, it, tr: tur, hi, id, ja, ko }

let LANG = 'en'
let L: Locale | null = null

export function setLang(pref: string | undefined): string {
  const next = pref && LOCALES[pref] ? pref : 'en'
  if (next !== LANG) templates = null
  LANG = next
  L = LOCALES[LANG] ?? null
  document.documentElement.lang = LANG
  return LANG
}
export const lang = (): string => LANG

const fill = (s: string, v?: Record<string, string | number>): string => (v ? s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')) : s)

export function t(en: string, v?: Record<string, string | number>): string {
  return fill(L?.dict[en] ?? en, v)
}

export const roleOf = (id: string, en: string): string => L?.roles[id]?.[0] ?? en
export const descOf = (id: string, en: string): string => L?.roles[id]?.[1] ?? en
export const stageTitle = (id: string, en: string): string => L?.stages[id] ?? en

// English stage titles as the engine writes them in logs.
const STAGE_EN: Record<string, string> = {
  Angle: 'angles', Research: 'research', Script: 'script', 'Fact-check': 'factcheck', Storyboard: 'shotlist',
  Images: 'assets', Voice: 'voice', 'Edit + render': 'render', 'Quality check': 'inspect', Packaging: 'package',
}

// Dictionary keys with {placeholders} become patterns: "Recording line {a}/{b}" matches "Recording line 3/12".
let templates: { re: RegExp; names: string[]; key: string }[] | null = null
function compile(): NonNullable<typeof templates> {
  if (templates) return templates
  const esc = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  templates = Object.keys(L?.dict ?? {})
    .filter((k) => /\{\w+\}/.test(k))
    .map((key) => {
      const names: string[] = []
      const src = key.split(/\{(\w+)\}/).map((p, i) => (i % 2 ? (names.push(p), '(.+?)') : esc(p))).join('')
      return { re: new RegExp('^' + src + '$', 's'), names, key }
    })
    .sort((a, b) => b.key.replace(/\{\w+\}/g, '').length - a.key.replace(/\{\w+\}/g, '').length)
  return templates
}

function part(c: string, depth: number): string {
  if (STAGE_EN[c]) return stageTitle(STAGE_EN[c], c)
  return depth < 3 ? trDepth(c, depth + 1) : c
}

function trDepth(text: string, depth: number): string {
  if (!L || !text) return text
  if (L.dict[text]) return L.dict[text]
  for (const tp of compile()) {
    const m = text.match(tp.re)
    if (m) {
      const v: Record<string, string> = {}
      tp.names.forEach((n, i) => (v[n] = part(m[i + 1], depth)))
      return fill(L.dict[tp.key], v)
    }
  }
  const sm = text.match(/^(.+?): (.+)$/s)
  if (sm && STAGE_EN[sm[1]]) return `${stageTitle(STAGE_EN[sm[1]], sm[1])}: ${part(sm[2], depth)}`
  return text
}

export function tr(text: string | undefined): string {
  if (!text) return ''
  return trDepth(text, 0)
}
