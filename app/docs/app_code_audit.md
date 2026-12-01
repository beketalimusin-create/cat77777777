# The Smartest Cat AI: исходный код всей программы (одним файлом для аудита)

Версия 1.0.0. Настольное приложение для Windows: команда из 12 «котов-агентов» делает видео
(YouTube и Shorts) по теме пользователя: исследование, сценарий, проверка фактов, озвучка, сборка видео.

Стек: TypeScript, Electron (main + preload + renderer), React, Remotion (рендер видео), electron-vite,
electron-builder (NSIS-установщик и пакет для Microsoft Store). ИИ-модели вызываются через OpenRouter по ключу
пользователя. Озвучка: Piper (офлайн) и облачные голоса.

Структура:
- src/main: процесс Electron (движок пайплайна engine.ts, агенты, ИИ-вызовы ai.ts, рендер, лицензия, обновления,
  настройки, локальный сервер, экспорт в монтажные программы xmeml.ts и т. д.).
- src/preload: мост между main и интерфейсом.
- src/shared: общие типы.
- src/renderer: интерфейс на React (офис с котами, панели, мастер, переводы).
- video/src: композиция Remotion, по которой рендерится видео.
- scripts: сборка релиза и пакета Store, тесты текста.
- В конце: конфиги сборки.

Переводы интерфейса на 11 языков (src/renderer/src/locales/*.ts) вынесены в полную версию файла: это словари строк без логики.
Не включено: node_modules, сборки (out, dist, resources), картинки, шрифты, звуки, package-lock.json.

Что нужно от аудита: ошибки и баги, безопасность (ключи, IPC, локальный сервер, лицензия), надёжность пайплайна,
производительность, качество кода; конкретные правки с указанием файла и строки.

## Файлы
- src/main/agents.ts
- src/main/ai.ts
- src/main/audio.ts
- src/main/config.ts
- src/main/engine.ts
- src/main/estimate.ts
- src/main/index.ts
- src/main/license.ts
- src/main/log.ts
- src/main/piper.ts
- src/main/presets.ts
- src/main/queue.ts
- src/main/render.ts
- src/main/research.ts
- src/main/server.ts
- src/main/settings.ts
- src/main/social.ts
- src/main/sources.ts
- src/main/text.ts
- src/main/topics.ts
- src/main/updater.ts
- src/main/xmeml.ts
- src/main/youtube.ts
- src/preload/index.d.ts
- src/preload/index.ts
- src/shared/types.ts
- src/renderer/src/App.tsx
- src/renderer/src/assets/app.css
- src/renderer/src/env.d.ts
- src/renderer/src/i18n.ts
- src/renderer/src/main.tsx
- src/renderer/src/office/CatRig.tsx
- src/renderer/src/office/Office.tsx
- src/renderer/src/office/cats.ts
- src/renderer/src/panels/Panels.tsx
- src/renderer/src/store.ts
- src/renderer/index.html
- src/renderer/public/cats/cats.json
- video/src/Doc.tsx
- video/src/index.ts
- scripts/build-store.mjs
- scripts/prepare-release.mjs
- scripts/test-text.mjs
- .prettierrc.yaml
- README.md
- build/entitlements.mac.plist
- build/installer.nsh
- electron-builder.store.yml
- electron-builder.yml
- electron.vite.config.ts
- eslint.config.mjs
- package.json
- tsconfig.json
- tsconfig.node.json
- tsconfig.web.json

---

## src/main/agents.ts

```ts
import type { AgentId, AgentInfo } from '../shared/types'

// Default models: cheapest model per role that holds the job, each from a different provider (OpenRouter prices 26 Nov 2026).
export const AGENTS: AgentInfo[] = [
  { id: 'producer', name: 'Maya', role: 'Producer', description: 'Plans the video, checks every result, sends work back when it is not good enough.', usesModel: true,
    defaultModel: 'anthropic/claude-haiku-5.5', fallbacks: ['deepseek/deepseek-v4.1-flash'], kind: 'text',
    look: { skin: '#C98E6B', hair: '#2B1B12', shirt: '#16181D', accent: '#FF4A2E', hairStyle: 'bun', glasses: true } },
  { id: 'researcher', name: 'Theo', role: 'Researcher', description: 'Searches the web for primary sources and collects exact quotes with links.', usesModel: true,
    defaultModel: 'perplexity/sonar', fallbacks: ['perplexity/sonar-pro'], kind: 'search',
    look: { skin: '#F1C7A5', hair: '#8A5A2B', shirt: '#2E6F8E', accent: '#9FC9D9', hairStyle: 'short' } },
  { id: 'writer', name: 'Lena', role: 'Scriptwriter', description: 'Writes the narration chapter by chapter, only from the research.', usesModel: true,
    defaultModel: 'moonshotai/kimi-k2.5', fallbacks: ['qwen/qwen3.8-flash'], kind: 'text',
    look: { skin: '#E8B48E', hair: '#C2492C', shirt: '#7A3E9D', accent: '#E3C7F0', hairStyle: 'long' } },
  { id: 'factchecker', name: 'Omar', role: 'Fact-checker', description: 'Checks every name, date, number and quote against the sources.', usesModel: true,
    defaultModel: 'z-ai/glm-5.3-flash', fallbacks: ['mistralai/mistral-small-2603'], kind: 'text',
    look: { skin: '#8D5B3E', hair: '#111111', shirt: '#18925A', accent: '#DCF2E6', hairStyle: 'short', glasses: true } },
  { id: 'storyboarder', name: 'Ivy', role: 'Storyboarder', description: 'Decides what the viewer sees on every line: photo, document, quote, map, number.', usesModel: true,
    defaultModel: 'mistralai/mistral-small-2603', fallbacks: ['minimax/minimax-m3.1-flash'], kind: 'text',
    look: { skin: '#F3D2B8', hair: '#E8C35A', shirt: '#E8913A', accent: '#FFE3C2', hairStyle: 'curly' } },
  { id: 'archivist', name: 'Sam', role: 'Archivist', description: 'Finds free-licence images in public archives, looks at them and checks the licence.', usesModel: true,
    defaultModel: 'xiaomi/mimo-v2.6-flash', fallbacks: ['meta-llama/llama-4-scout'], kind: 'vision',
    look: { skin: '#B07A55', hair: '#3A2A1E', shirt: '#5D6B3A', accent: '#C9D3A5', hairStyle: 'bald', glasses: true } },
  { id: 'artist', name: 'Kai', role: 'Illustrator', description: 'Draws clearly stylised illustrations where no real image exists, and the thumbnail art.', usesModel: true,
    defaultModel: 'google/gemini-3.1-flash-lite-image', fallbacks: ['google/gemini-3.1-flash-image'], kind: 'image',
    look: { skin: '#F0C9A8', hair: '#1E1E1E', shirt: '#D2452A', accent: '#FFD0C4', hairStyle: 'curly' } },
  { id: 'narrator', name: 'Bram', role: 'Narrator', description: 'Voices the script line by line.', usesModel: true,
    defaultModel: 'heygen/heygen-voice-1-turbo', fallbacks: [], kind: 'speech',
    look: { skin: '#D9A07A', hair: '#5A3A22', shirt: '#30353A', accent: '#E8DCB8', hairStyle: 'short' } },
  { id: 'sound', name: 'Nia', role: 'Sound mixer', description: 'Picks the music and sets the levels: voice on top, music quiet underneath.', usesModel: false,
    defaultModel: 'local', fallbacks: [], kind: 'local',
    look: { skin: '#6E4630', hair: '#151515', shirt: '#2B2F7A', accent: '#C9CCF5', hairStyle: 'long' } },
  { id: 'editor', name: 'Rui', role: 'Video editor', description: 'Builds the edit and renders the video on this computer.', usesModel: false,
    defaultModel: 'local', fallbacks: [], kind: 'local',
    look: { skin: '#EBC09C', hair: '#2A2A2A', shirt: '#16181D', accent: '#FF4A2E', hairStyle: 'short', glasses: true } },
  { id: 'inspector', name: 'Ada', role: 'Quality check', description: 'Looks at stills from the finished video and flags empty frames, typos and mismatches.', usesModel: true,
    defaultModel: 'nvidia/nemotron-3.5-super-vl:free', fallbacks: ['meta-llama/llama-4-scout'], kind: 'vision',
    look: { skin: '#F2CFB1', hair: '#6B4A2E', shirt: '#9C2B4F', accent: '#F5C9D7', hairStyle: 'bun' } },
  { id: 'packager', name: 'Leo', role: 'Packaging', description: 'Writes titles, description with sources, chapters, tags and thumbnail text.', usesModel: true,
    defaultModel: 'deepseek/deepseek-v4.1-flash', fallbacks: ['amazon/nova-lite-v1'], kind: 'text',
    look: { skin: '#C48A63', hair: '#3B2416', shirt: '#0F7A7A', accent: '#BDEDED', hairStyle: 'short' } },
]

export const agent = (id: AgentId): AgentInfo => AGENTS.find((a) => a.id === id)!

const RULES = `Rules that always apply:
- Never invent facts, names, dates, numbers or quotes. Use only the material you are given.
- Write in plain, natural English unless another language is requested.
- Never use the em dash character.
- Answer with the JSON object only, no commentary, no markdown fences.`

export const PROMPTS = {
  angles: `You are Maya, the producer of a faceless YouTube channel that makes documentary videos.
Given a topic, propose 3 distinct angles for one video. Each angle is a specific question or story with a curiosity gap, not a general overview.
Titles: 60 characters or less, name a real person, place or object, no clickbait words.
${RULES}
JSON: {"angles":[{"title":"...","angle":"one sentence: what the video argues or reveals","why":"one sentence: why viewers will click and stay"}]}`,

  research: `You are Theo, a researcher. Find reliable sources for a documentary video and extract exact quotes.
Prefer primary sources (official records, archives, transcripts, government and university pages), then reputable books and journalism. Wikipedia only as a pointer.
For every source give the real URL you used. Quotes must be copied word for word from the page.
${RULES}
JSON: {"summary":"6-10 sentences: the story in order","sources":[{"id":"S1","title":"...","url":"https://...","publisher":"...","quotes":["exact sentence"],"notes":"what this source supports"}],"facts":[{"fact":"one checkable fact","sourceId":"S1"}]}`,

  researchText: `You are Theo, a researcher. You are given encyclopedia articles about the topic of a documentary video, each with an id like [S1] and its URL.
Use ONLY these articles. Pick the ones that support the video's angle, summarise the story in order, and copy exact sentences as quotes: every quote must be copied character for character from the article text.
Write the summary, notes and facts in the narration language; quotes stay in the language of the article.
${RULES}
JSON: {"summary":"6-10 sentences: the story in order","sources":[{"id":"S1","quotes":["exact sentence from article S1"],"notes":"what this source supports"}],"facts":[{"fact":"one checkable fact","sourceId":"S1"}]}`,

  script: `You are Lena, a documentary scriptwriter for YouTube. Write narration to be read aloud by a voice actor.
Structure: a hook that starts inside the most dramatic moment (no greeting, no channel intro), a promise of what the viewer will know by the end, chapters that each end with an open question, a twist the usual videos miss, and a payoff that answers the title.
Style: short sentences, one idea each, concrete details, no hype adjectives, no "delve", "tapestry", "testament". Spell out years and numbers the way they are spoken.
Every block is 1-3 sentences (15-45 words). Use only facts from the research notes. Quote sources word for word and say who said it.
${RULES}
JSON: {"title":"...","hook":[{"id":"h1","text":"..."}],"chapters":[{"title":"short chapter title","blocks":[{"id":"c1b1","text":"..."}]}],"outro":[{"id":"o1","text":"..."}]}`,

  revise: `You are Lena, the scriptwriter. The fact-checker found problems in your script. Rewrite only the blocks listed, fixing each problem using the research notes. Keep the block ids.
${RULES}
JSON: {"blocks":[{"id":"c2b3","text":"corrected text"}]}`,

  factcheck: `You are Omar, a strict fact-checker. Compare every name, date, number and quote in the script with the research notes.
Report only real problems: a claim that is not supported by the notes, a wrong number or date, a quote that does not match the source text. Do not report style.
${RULES}
JSON: {"issues":[{"blockId":"c1b2","claim":"...","problem":"...","fix":"what it should say, based on the notes"}]}`,

  shotlist: `You are Ivy, a storyboard artist for documentary YouTube videos. For every script block choose what the viewer sees.
Scene types: "photo" (a real photograph: person, place, object, event), "document" (a real document, letter, newspaper, map image), "quote" (big quote text on screen), "stat" (one big number with a unit), "map" (a real historical or geographic map image), "illustration" (only when no real image can exist: a stylised drawing), "chapter" (only for the first block of a chapter).
Mix types; about 60% photo/document/map. Never two quote or stat scenes in a row.
query: 2-6 words to search a free image archive (e.g. "Admiral Husband Kimmel portrait"), in English. For illustration, query is a short visual prompt.
caption: who/what/when in under 70 characters, e.g. "Adm. Husband E. Kimmel, 1941". overlay: big text for quote/stat/chapter scenes, else "". sub: speaker or unit for quote/stat, else "".
${RULES}
JSON: {"shots":[{"blockId":"h1","type":"photo","query":"...","caption":"...","overlay":"","sub":""}]}`,

  pickImage: `You are Sam, an archivist. You are shown candidate images for one shot of a documentary. Choose the image that best matches the shot description and is a real, clear, relevant picture (not a logo, not a blank page, not a modern unrelated photo).
Reject an image whose title points to a different subject that only shares a word or a similar name (another ship, person, place or event).
Candidates marked VIDEO are modern stock video clips (you see one frame). Pick one only for something timeless that looks the same in any period (open sea, ice, fog, fire, night sky, clouds, a forest, rain, a landscape); never for a specific person, ship, building, vehicle, uniform or historical event, and never when the narration is about a particular past moment that a modern clip would misrepresent. A real archive image of the subject is always better than a clip.
${RULES}
Then write an accurate on-screen caption for the chosen image based on what it really shows and its title (who/what/when, under 60 characters). Use only names that appear in the image title; never change or extend them.
JSON: {"best": 1-based index of the best image or 0 if none fits, "caption":"accurate caption for that image", "reason":"short"}`,

  inspect: `You are Ada, a video quality checker. You see stills from a finished documentary with the narration line for each. Flag only real problems: empty or broken frames, unreadable or misspelled text, an image that clearly contradicts the narration.
${RULES}
JSON: {"notes":["frame 4: ..."],"ok":true}`,

  topics: `You are Maya, the producer of a documentary YouTube channel. You get real YouTube search suggestions: what people type into the search box, most searched first, with a score.
Propose 6 documentary video topics that answer what these people are looking for. Each topic is one specific story or question (a person, an event, a decision, a mystery), not a broad subject, written as the topic of one video in the narration language, under 100 characters.
For each give "why": one short sentence saying which searches it answers, and "searches": up to 3 of the given suggestions, copied exactly. Prefer suggestions with a high score. Skip suggestions about songs, games, films and trailers unless the documentary is about the real event.
${RULES}
JSON: {"ideas":[{"topic":"...","why":"...","searches":["..."]}]}`,

  translate: `You are Lena, the scriptwriter. Translate a finished documentary narration and its on-screen text into another language for a dubbed version of the same video.
Write natural spoken narration in the target language, not a word-for-word copy: short sentences a voice actor can read, about the same length as the original lines, numbers and years written the way they are spoken.
Keep every id exactly as given (block ids, shot blockIds), the same blocks in the same order, and the same chapters. Add nothing and leave nothing out: no new facts.
Quotes: translate them faithfully and keep who said it; use the quotation marks of the target language. Names of people, ships and places: the usual spelling in the target language.
On-screen text (caption, overlay, sub) stays short. Packaging: titles under 70 characters, a description of 2-4 short paragraphs, tags in the target language, thumbText of 1-3 words.
${RULES}
JSON: {"title":"...","hook":[{"id":"h1","text":"..."}],"chapters":[{"title":"...","blocks":[{"id":"c1b1","text":"..."}]}],"outro":[{"id":"o1","text":"..."}],"shots":[{"blockId":"h1","caption":"...","overlay":"...","sub":"..."}],"packaging":{"titles":["..."],"description":"...","tags":["..."],"thumbText":["..."]}}`,

  package: `You are Leo, responsible for YouTube packaging of a documentary video.
Write: 3 title options (60 characters or less, real names, the angle, no clickbait), a description (first 2 lines repeat the promise in plain words with the main search phrase, then 3-4 sentences on what the viewer will learn; no hashtags list), 8-12 tags (mostly name spellings and topic phrases), and 4 thumbnail texts of 1-2 words each that add curiosity without repeating the title.
${RULES}
JSON: {"titles":["..."],"description":"...","tags":["..."],"thumbText":["..."]}`,

  review: `You are Maya, the producer. Check one result from your team against the checklist. Be strict but practical: approve good work, send back only for real problems.
${RULES}
JSON: {"approve":true,"notes":"what must be fixed, if anything"}`,
}
```

---

## src/main/ai.ts

````ts
import type { AgentPlan } from './estimate'
import type { AgentInfo, Cap, ModelInfo, ProviderInfo, VoiceInfo } from '../shared/types'
import { getProviderKey, getCustomBase } from './settings'
import { PIPER_VOICES, piperSpeak } from './piper'

// All model calls go through this file. A model is addressed as "provider:model" (e.g. "openai:gpt-5-mini",
// "elevenlabs:eleven_multilingual_v2"); a plain id without a known provider prefix is an OpenRouter model
// ("anthropic/claude-haiku-5.5", "heygen/heygen-voice-1-turbo:free"). Text, vision and search use the
// OpenAI-compatible chat API that almost every provider offers; images and speech have small adapters.

interface Provider extends ProviderInfo { base: string }
export const PROVIDERS: Provider[] = [
  { id: 'openrouter', name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', caps: ['text', 'vision', 'search', 'image', 'speech'] },
  { id: 'openai', name: 'OpenAI', base: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys', caps: ['text', 'vision', 'image', 'speech'] },
  { id: 'anthropic', name: 'Anthropic (Claude)', base: 'https://api.anthropic.com/v1', keyUrl: 'https://console.anthropic.com/settings/keys', caps: ['text', 'vision'] },
  { id: 'google', name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', keyUrl: 'https://aistudio.google.com/apikey', caps: ['text', 'vision', 'image'] },
  { id: 'deepseek', name: 'DeepSeek', base: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys', caps: ['text'] },
  { id: 'groq', name: 'Groq', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', caps: ['text', 'vision'] },
  { id: 'xai', name: 'xAI (Grok)', base: 'https://api.x.ai/v1', keyUrl: 'https://console.x.ai', caps: ['text', 'vision', 'image'] },
  { id: 'mistral', name: 'Mistral', base: 'https://api.mistral.ai/v1', keyUrl: 'https://console.mistral.ai/api-keys', caps: ['text', 'vision'] },
  { id: 'perplexity', name: 'Perplexity', base: 'https://api.perplexity.ai', keyUrl: 'https://www.perplexity.ai/settings/api', caps: ['text', 'search'] },
  { id: 'elevenlabs', name: 'ElevenLabs', base: 'https://api.elevenlabs.io/v1', keyUrl: 'https://elevenlabs.io/app/settings/api-keys', caps: ['speech'] },
  { id: 'ollama', name: 'Ollama (local)', base: 'http://localhost:11434/v1', keyUrl: 'https://ollama.com/download', noKey: true, caps: ['text', 'vision'] },
  { id: 'lmstudio', name: 'LM Studio (local)', base: 'http://localhost:1234/v1', keyUrl: 'https://lmstudio.ai', noKey: true, caps: ['text', 'vision'] },
  { id: 'custom', name: 'Custom server', base: '', keyUrl: '', noKey: true, caps: ['text', 'vision'] },
  { id: 'piper', name: 'Piper (free voice on this computer)', base: '', keyUrl: 'https://github.com/rhasspy/piper', noKey: true, caps: ['speech'] },
]
export const providerList = (): ProviderInfo[] => PROVIDERS.map(({ base: _b, ...p }) => p)

export class FriendlyError extends Error {
  // quota: the free daily request limit is used up (the team continues by itself when it resets)
  constructor(msg: string, public retry = false, public quota = false) {
    super(msg)
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const fill = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

export function splitModel(m: string): { p: Provider; model: string } {
  const i = m.indexOf(':')
  if (i > 0) {
    const p = PROVIDERS.find((x) => x.id === m.slice(0, i))
    if (p) return { p, model: m.slice(i + 1) }
  }
  return { p: PROVIDERS[0], model: m }
}
const base = (p: Provider): string => (p.id === 'custom' ? getCustomBase() : p.base)
const isLocal = (p: Provider): boolean => /^https?:\/\/(localhost|127\.)/.test(base(p))

function headers(p: Provider, key = getProviderKey(p.id)): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (p.id === 'elevenlabs') {
    if (key) h['xi-api-key'] = key
    return h
  }
  if (key) h.Authorization = 'Bearer ' + key
  if (p.id === 'openrouter') h['X-Title'] = 'The Smartest Cat AI'
  if (p.id === 'anthropic') {
    h['x-api-key'] = key
    h['anthropic-version'] = '2023-06-01'
  }
  return h
}

function needKey(p: Provider): void {
  if (p.id === 'custom' && !getCustomBase()) throw new FriendlyError('Add the address of your custom server in Settings first.')
  if (!p.noKey && !getProviderKey(p.id)) throw new FriendlyError(fill('Add your {name} key in Settings first.', { name: p.name }))
}

function explain(p: Provider, status: number, body: string): FriendlyError {
  const name = p.name
  if (status === 401) return new FriendlyError(fill('{name} rejected the API key. Check it in Settings.', { name }))
  if (status === 402) {
    if (p.id === 'openrouter') return new FriendlyError('Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.')
    return new FriendlyError(fill('Not enough credits on {name} for this model. Top up the balance, then press Retry.', { name }))
  }
  if (status === 403) return new FriendlyError(fill('{name} refused this request (moderation, region or plan). Try another model for this agent.', { name }))
  if (status === 404) return new FriendlyError(fill('This model is not available on {name}. Pick another model for this agent.', { name }))
  if (status === 429 && /free-models-per-day|free_model_daily|per day/i.test(body))
    return new FriendlyError('The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.', false, true)
  if (status === 408 || status === 429) return new FriendlyError('The model provider is busy. Retrying…', true)
  if (status >= 500) return new FriendlyError('The model provider had an error. Retrying…', true)
  return new FriendlyError(fill('{name} error {status}: {body}', { name, status, body: body.replace(/\s+/g, ' ').slice(0, 200) }))
}

function offline(p: Provider): FriendlyError {
  if (isLocal(p)) return new FriendlyError(fill('{name} is not running on this computer. Start it, then press Retry.', { name: p.name }))
  return new FriendlyError(fill('No connection to {name}. Check your internet. Retrying…', { name: p.name }), true)
}

// Some providers reject parameters others accept (temperature on reasoning models, max_tokens limits,
// stream_options, reasoning). On a 400 that names a parameter, drop it and send again.
const OPTIONAL = ['reasoning_effort', 'reasoning', 'stream_options', 'temperature', 'max_completion_tokens', 'max_tokens', 'response_format', 'size', 'usage']
function dropRejected(body: Record<string, unknown>, err: string): boolean {
  for (const k of OPTIONAL) {
    if (k in body && err.toLowerCase().includes(k)) {
      delete body[k]
      return true
    }
  }
  return false
}

async function post(p: Provider, url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
  for (let i = 0; i < 5; i++) {
    let r: Response
    try {
      r = await fetch(url, { method: 'POST', headers: headers(p), body: JSON.stringify(body), signal })
    } catch {
      if (signal?.aborted) throw new FriendlyError('Stopped.')
      throw offline(p)
    }
    if (r.status === 400 || r.status === 422) {
      const t = await r.text().catch(() => '')
      if (dropRejected(body, t)) continue
      throw explain(p, r.status, t)
    }
    return r
  }
  throw new FriendlyError(fill('{name} rejected the request settings for this model. Pick another model for this agent.', { name: p.name }))
}

// ---------------- prices (for providers that do not report cost) ----------------
const OR_PREFIX: Record<string, string> = { openai: 'openai/', anthropic: 'anthropic/', google: 'google/', deepseek: 'deepseek/', xai: 'x-ai/', mistral: 'mistralai/', perplexity: 'perplexity/' }
function priceOf(p: Provider, model: string): { in: number; out: number } | null {
  const list = orModels?.list
  const pre = OR_PREFIX[p.id]
  if (!list || !pre) return null
  const m = model.replace(/^models\//, '').replace(/-\d{8}$/, '').replace(/-latest$/, '')
  for (const c of [pre + m, pre + m.replace(/(\d)-(\d)/g, '$1.$2')]) {
    const x = list.find((y) => y.id === c)
    if (x) return { in: x.promptUsd, out: x.completionUsd }
  }
  return null
}
function estimate(p: Provider, model: string, tin: number, tout: number): number {
  if (isLocal(p)) return 0
  const pr = priceOf(p, model)
  // Perplexity also charges a fee per search request (about $5-12 per 1000).
  const fee = p.id === 'perplexity' ? (/pro|reasoning|deep/.test(model) ? 0.012 : 0.006) : 0
  return (pr ? (tin * pr.in + tout * pr.out) / 1e6 : 0) + fee
}

// Estimated prices for speech and images of providers that do not report the cost in the response.
// Rough public list prices (Nov 2026); an unknown model gets a cautious default so the budget still counts it.
export function speechCost(p: { id: string }, model: string, chars: number): number {
  if (p.id === 'openrouter') return 0
  const per1k = p.id === 'elevenlabs' ? (/flash|turbo/.test(model) ? 0.08 : 0.17) : /hd/.test(model) ? 0.03 : /^tts-1/.test(model) ? 0.015 : 0.012
  return (chars / 1000) * per1k
}
export function imageCost(p: { id: string }, model: string): number {
  if (p.id === 'openrouter') return 0
  if (/mini/.test(model)) return 0.02
  if (/imagen.*fast|flash/.test(model)) return 0.03
  if (/dall-e-3|grok|imagen.*ultra/.test(model)) return 0.08
  return 0.06
}

// ---------------- chat ----------------
export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
export interface ChatArgs {
  model: string
  fallbacks?: string[]
  system: string
  user: string | Part[]
  onDelta?: (t: string) => void
  maxTokens?: number
  temperature?: number
  signal?: AbortSignal
  webSearch?: boolean
  retries?: number // attempts on retryable errors, default 4
  idleMs?: number // abort when nothing arrives for this long, default 120 s
}
export interface ChatResult { text: string; model: string; usd: number; tokensIn: number; tokensOut: number; citations: string[] }

export async function chat(a: ChatArgs): Promise<ChatResult> {
  const { p } = splitModel(a.model)
  needKey(p)
  if (p.id !== 'openrouter' && !orModels && !isLocal(p)) await listModels().catch(() => {}) // prices for the estimate
  let last: Error | null = null
  for (let attempt = 0; attempt < (a.retries ?? 4); attempt++) {
    try {
      return await chatOnce(a)
    } catch (e) {
      last = e as Error
      if (a.signal?.aborted) throw new FriendlyError('Stopped.')
      if (!(e instanceof FriendlyError) || !e.retry) throw e
      await sleep(2000 * (attempt + 1) ** 2)
    }
  }
  throw last
}

async function chatOnce(a: ChatArgs): Promise<ChatResult> {
  const { p, model: modelId } = splitModel(a.model)
  const or = p.id === 'openrouter'
  const body: Record<string, unknown> = {
    model: modelId,
    messages: [
      { role: 'system', content: a.system },
      { role: 'user', content: a.user },
    ],
    stream: true,
    temperature: a.temperature ?? 0.6,
  }
  const maxTok = Math.max(4000, a.maxTokens ?? 8000)
  if (or) {
    body.usage = { include: true }
    body.max_tokens = maxTok
    body.reasoning = { effort: 'low' } // reasoning models: keep thinking short, leave room for the answer
    const fb = (a.fallbacks ?? []).filter((m) => splitModel(m).p.id === 'openrouter')
    // OpenRouter takes at most 3 models per request (the model itself and two fallbacks), no repeats.
    if (fb.length) body.models = [...new Set([modelId, ...fb])].slice(0, 3)
  } else {
    body.stream_options = { include_usage: true }
    if (p.id === 'openai') {
      body.max_completion_tokens = maxTok
      body.reasoning_effort = 'low'
    } else if (!isLocal(p)) body.max_tokens = maxTok
  }
  // Idle timeout: abort only if nothing arrives for 120 s (reasoning chunks count); hard cap 20 min.
  const ctl = new AbortController()
  let timedOut = false
  const idle = a.idleMs ?? (isLocal(p) ? 600000 : 120000)
  let timer = setTimeout(() => ((timedOut = true), ctl.abort()), idle)
  const bump = (): void => {
    clearTimeout(timer)
    timer = setTimeout(() => ((timedOut = true), ctl.abort()), idle)
  }
  const cap = setTimeout(() => ((timedOut = true), ctl.abort()), 1200000)
  const onAbort = (): void => ctl.abort()
  a.signal?.addEventListener('abort', onAbort, { once: true })
  const release = (): void => {
    clearTimeout(timer)
    clearTimeout(cap)
    a.signal?.removeEventListener('abort', onAbort)
  }
  let r: Response
  try {
    r = await post(p, base(p) + '/chat/completions', body, ctl.signal)
  } catch (e) {
    release()
    if (a.signal?.aborted) throw new FriendlyError('Stopped.')
    if (timedOut) throw new FriendlyError('The model did not answer in time. Retrying…', true)
    throw e
  }
  if (!r.ok || !r.body) {
    release()
    throw explain(p, r.status, await r.text().catch(() => ''))
  }
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  let buf = '', text = '', model = a.model, usd = 0, tin = 0, tout = 0
  let citations: string[] = []
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bump()
      buf += dec.decode(value, { stream: true })
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim()
        buf = buf.slice(i + 1)
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') continue
        let j: any
        try {
          j = JSON.parse(data)
        } catch {
          continue
        }
        if (j.error) throw explain(p, Number(j.error.code) || 500, j.error.message || '')
        if (j.model) model = or ? j.model : p.id + ':' + String(j.model).replace(/^models\//, '')
        const d = j.choices?.[0]?.delta?.content
        if (d) {
          text += d
          a.onDelta?.(d)
        }
        if (Array.isArray(j.citations)) citations = j.citations
        else if (Array.isArray(j.search_results)) citations = j.search_results.map((x: any) => x.url).filter(Boolean)
        if (j.usage) {
          tin = j.usage.prompt_tokens ?? j.usage.input_tokens ?? 0
          tout = j.usage.completion_tokens ?? j.usage.output_tokens ?? 0
          usd = or ? Number(j.usage.cost ?? 0) : estimate(p, modelId, tin, tout)
        }
      }
    }
  } catch (e) {
    if (a.signal?.aborted) throw new FriendlyError('Stopped.')
    if (timedOut) throw new FriendlyError('The model stopped answering. Retrying…', true)
    if (e instanceof FriendlyError) throw e
    throw new FriendlyError(fill('The connection to {name} dropped. Retrying…', { name: p.name }), true)
  } finally {
    release()
  }
  if (!text.trim()) throw new FriendlyError('The model returned an empty answer. Retrying…', true)
  return { text, model, usd, tokensIn: tin, tokensOut: tout, citations }
}

// Extract and parse the first JSON object in a model answer.
export function parseJson<T>(text: string): T {
  let t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  const s = t.indexOf('{'), e = t.lastIndexOf('}')
  if (s < 0 || e < s) throw new Error('No JSON object in the answer')
  t = t.slice(s, e + 1)
  return JSON.parse(t) as T
}

// Chat that must return JSON; validates and retries once with the error message.
export async function chatJson<T>(a: ChatArgs, validate: (v: any) => T, onCost: (r: ChatResult) => void): Promise<T> {
  let lastErr = ''
  for (let i = 0; i < 2; i++) {
    const note = `\n\nYour previous answer could not be used: ${lastErr}. Answer again with valid JSON only.`
    // With pictures the request is a list of parts: add the note as one more text part, never turn the images into text.
    const user: string | Part[] = !lastErr ? a.user : typeof a.user === 'string' ? a.user + note : [...a.user, { type: 'text', text: note.trim() }]
    const r = await chat({ ...a, user })
    onCost(r)
    try {
      return validate(parseJson(r.text))
    } catch (e) {
      lastErr = (e as Error).message.slice(0, 300)
    }
  }
  throw new FriendlyError('The model did not return usable data twice. Try again or pick another model for this agent.')
}

// ---------------- model lists ----------------
let orModels: { at: number; list: ModelInfo[] } | null = null
const otherModels = new Map<string, { at: number; list: ModelInfo[] }>()

function orInfo(m: any): ModelInfo {
  return {
    id: m.id,
    name: m.name,
    promptUsd: Number(m.pricing?.prompt ?? 0) * 1e6,
    completionUsd: Number(m.pricing?.completion ?? 0) * 1e6,
    context: m.context_length ?? 0,
    vision: (m.architecture?.input_modalities ?? []).includes('image'),
    outputs: m.architecture?.output_modalities ?? ['text'],
    voices: Array.isArray(m.supported_voices) && m.supported_voices.length ? m.supported_voices : undefined,
  }
}

const OPENAI_VOICES = ['alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx', 'sage', 'shimmer', 'verse', 'marin', 'cedar']
const STATIC: Record<string, ModelInfo[]> = {
  perplexity: ['sonar', 'sonar-pro', 'sonar-reasoning-pro', 'sonar-deep-research'].map((id) => ({ id, name: id, promptUsd: 0, completionUsd: 0, context: 0, vision: false, outputs: ['text'] })),
}
// Models that can look at pictures, by family name (OpenRouter lists this; other providers mostly do not).
const VISION = /gpt-4o|gpt-4\.1|gpt-5|o3|o4|claude|gemini|gemma-3|grok-(2-vision|4)|grok-vision|pixtral|mistral-(small|medium)|llama-4|llama3\.2-vision|llava|bakllava|qwen.*vl|vl-|minicpm-v|moondream|vision|nemotron.*vl|internvl/i
export const seesImages = (id: string): boolean => VISION.test(id)

function guessOutputs(id: string): string[] {
  // audio-preview and realtime models talk in a chat session; they are not text-to-speech models
  if (/audio-preview|realtime|native-audio/i.test(id)) return ['other']
  if (/tts|speech|eleven/i.test(id)) return ['speech']
  if (/image|imagen|dall-e/i.test(id)) return ['image']
  if (/embed|whisper|transcribe|moderation|rerank|search-preview/i.test(id)) return ['other']
  return ['text']
}

// OpenRouter: all text/image models plus speech models (with their voices), with prices.
// Other providers: their own /models list; prices borrowed from OpenRouter where the same model is listed there.
export async function listModels(provider = 'openrouter'): Promise<ModelInfo[]> {
  if (provider === 'openrouter') {
    if (orModels && Date.now() - orModels.at < 3600_000) return orModels.list
    const [a, b] = await Promise.all([
      fetch(PROVIDERS[0].base + '/models').then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch(PROVIDERS[0].base + '/models?output_modalities=speech').then((r) => (r.ok ? r.json() : { data: [] })).catch(() => ({ data: [] })),
    ]).catch(() => {
      throw new FriendlyError('Could not load the model list from OpenRouter.')
    })
    const seen = new Set<string>()
    const list = [...(a as any).data, ...(b as any).data].filter((m) => !seen.has(m.id) && seen.add(m.id)).map(orInfo)
    orModels = { at: Date.now(), list }
    return list
  }
  const p = PROVIDERS.find((x) => x.id === provider)
  if (!p) return []
  const c = otherModels.get(provider)
  if (c && Date.now() - c.at < 600_000) return c.list
  if (!orModels) await listModels().catch(() => [])
  let list: ModelInfo[]
  if (provider === 'piper') list = [{ id: 'local', name: 'Piper voices (free, offline)', promptUsd: 0, completionUsd: 0, context: 0, vision: false, outputs: ['speech'], voices: PIPER_VOICES.map((v) => v.language) }]
  else if (STATIC[provider]) list = STATIC[provider]
  else if (provider === 'elevenlabs') {
    const r = await fetch(base(p) + '/models', { headers: headers(p) }).catch(() => null)
    if (!r || !r.ok) throw r ? explain(p, r.status, '') : offline(p)
    const j = (await r.json()) as any[]
    list = j.filter((m) => m.can_do_text_to_speech !== false).map((m) => ({ id: m.model_id, name: m.name || m.model_id, promptUsd: 0, completionUsd: 0, context: 0, vision: false, outputs: ['speech'] }))
  } else {
    needKey(p)
    const r = await fetch(base(p) + '/models', { headers: headers(p) }).catch(() => null)
    if (!r) throw offline(p)
    if (!r.ok) throw explain(p, r.status, await r.text().catch(() => ''))
    const j = (await r.json()) as any
    const arr: any[] = j.data ?? j.models ?? []
    list = arr.map((m) => {
      const id = String(m.id ?? m.name ?? '').replace(/^models\//, '')
      const pr = priceOf(p, id)
      const outputs = guessOutputs(id)
      return { id, name: m.display_name || m.name || id, promptUsd: pr?.in ?? 0, completionUsd: pr?.out ?? 0, context: m.context_length ?? m.context_window ?? 0, vision: seesImages(id), outputs, voices: outputs[0] === 'speech' && p.id === 'openai' ? OPENAI_VOICES : undefined }
    }).filter((m) => m.id && m.outputs[0] !== 'other')
  }
  list = list.map((m) => ({ ...m, id: provider + ':' + m.id }))
  otherModels.set(provider, { at: Date.now(), list })
  return list
}

// Voices for a speech model.
export async function voices(modelStr: string): Promise<VoiceInfo[]> {
  const { p, model } = splitModel(modelStr)
  if (p.id === 'openai') return OPENAI_VOICES.map((v) => ({ id: v, name: v }))
  // Piper: one voice per narration language; the app picks it from the video's language.
  if (p.id === 'piper') return PIPER_VOICES.map((v) => ({ id: v.language, name: `${v.language} · ${v.speaker}` }))
  if (p.id === 'elevenlabs') {
    needKey(p)
    const r = await fetch(base(p) + '/voices', { headers: headers(p) }).catch(() => null)
    if (!r) throw offline(p)
    if (!r.ok) throw explain(p, r.status, '')
    const j = (await r.json()) as any
    return (j.voices ?? []).map((v: any) => ({ id: v.voice_id, name: [v.name, v.labels?.accent, v.labels?.gender].filter(Boolean).join(' · ') }))
  }
  if (p.id === 'openrouter') {
    const list = await listModels()
    const m = list.find((x) => x.id === model) ?? list.find((x) => x.id === model.replace(/:free$/, ''))
    return (m?.voices ?? []).map((v) => ({ id: v, name: v }))
  }
  return []
}

export async function balance(): Promise<{ total: number; used: number } | null> {
  if (!getProviderKey('openrouter')) return null
  try {
    const r = await fetch(PROVIDERS[0].base + '/credits', { headers: headers(PROVIDERS[0]) })
    if (!r.ok) return null
    const j = (await r.json()) as any
    return { total: Number(j.data?.total_credits ?? 0), used: Number(j.data?.total_usage ?? 0) }
  } catch {
    return null
  }
}

export async function checkKey(key: string, provider = 'openrouter'): Promise<{ ok: boolean; message: string }> {
  const p = PROVIDERS.find((x) => x.id === provider) ?? PROVIDERS[0]
  const k = key.trim()
  try {
    let r: Response
    if (p.id === 'openrouter') r = await fetch(p.base + '/key', { headers: { Authorization: 'Bearer ' + k } })
    else if (p.id === 'elevenlabs') r = await fetch(p.base + '/user', { headers: headers(p, k) })
    else if (p.id === 'perplexity') r = await fetch(p.base + '/chat/completions', { method: 'POST', headers: headers(p, k), body: JSON.stringify({ model: 'sonar', messages: [{ role: 'user', content: 'Hi' }], max_tokens: 1 }) })
    else {
      if (p.id === 'custom' && !getCustomBase()) return { ok: false, message: 'Add the address of your custom server in Settings first.' }
      r = await fetch(base(p) + '/models', { headers: headers(p, k) })
    }
    if (r.status === 401 || r.status === 403) return { ok: false, message: fill('{name} rejected this key.', { name: p.name }) }
    if (!r.ok) return { ok: false, message: fill('{name} answered with error {status}.', { name: p.name, status: r.status }) }
    otherModels.delete(p.id)
    return { ok: true, message: p.noKey ? fill('{name} is running.', { name: p.name }) : 'Key works.' }
  } catch {
    return { ok: false, message: isLocal(p) ? fill('{name} is not running on this computer. Start it, then press Retry.', { name: p.name }) : fill('No connection to {name}.', { name: p.name }) }
  }
}

// ---------------- speech ----------------
export const SR = 44100

function resample(pcm: Buffer, from: number, to = SR): Buffer {
  if (from === to) return pcm
  const n = Math.floor(pcm.length / 2)
  const m = Math.floor((n * to) / from)
  const out = Buffer.alloc(m * 2)
  for (let i = 0; i < m; i++) {
    const x = (i * from) / to
    const a = Math.floor(x), f = x - a
    const s0 = pcm.readInt16LE(Math.min(a, n - 1) * 2), s1 = pcm.readInt16LE(Math.min(a + 1, n - 1) * 2)
    out.writeInt16LE(Math.round(s0 + (s1 - s0) * f), i * 2)
  }
  return out
}
const rateOf = (ct: string | null, dflt: number): number => Number(/rate=(\d+)/.exec(ct || '')?.[1]) || dflt

// Text to speech: returns raw PCM s16le mono at 44.1 kHz whatever the provider sends.
export async function speech(modelStr: string, voice: string, input: string, signal?: AbortSignal): Promise<{ pcm: Buffer; usd: number; genId: string }> {
  const { p, model } = splitModel(modelStr)
  needKey(p)
  if (p.id === 'piper') {
    // voice = the narration language (see voiceFor in engine.ts); a preview gets the voice id from the picker
    const lang = PIPER_VOICES.find((v) => v.language === voice || v.id === voice)?.language ?? voice
    try {
      const r = await piperSpeak(lang, input, signal)
      return { pcm: resample(r.pcm.subarray(0, r.pcm.length - (r.pcm.length % 2)), r.rate), usd: 0, genId: '' }
    } catch (e) {
      if (signal?.aborted) throw new FriendlyError('Stopped.')
      throw new FriendlyError((e as Error).message)
    }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    let r: Response
    let dflt = 24000
    try {
      if (p.id === 'elevenlabs') {
        r = await fetch(`${base(p)}/text-to-speech/${encodeURIComponent(voice)}?output_format=pcm_24000`, { method: 'POST', headers: headers(p), body: JSON.stringify({ text: input, model_id: model }), signal })
      } else if (p.id === 'openai') {
        r = await fetch(base(p) + '/audio/speech', { method: 'POST', headers: headers(p), body: JSON.stringify({ model, input, voice, response_format: 'pcm' }), signal })
      } else if (p.id === 'openrouter') {
        dflt = 44100
        r = await fetch(base(p) + '/audio/speech', { method: 'POST', headers: headers(p), body: JSON.stringify({ model, input, voice, response_format: 'pcm' }), signal })
      } else throw new FriendlyError(fill('{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.', { name: p.name }))
    } catch (e) {
      if (e instanceof FriendlyError) throw e
      if (signal?.aborted) throw new FriendlyError('Stopped.')
      await sleep(3000 * (attempt + 1))
      continue
    }
    if (!r.ok) {
      const e = explain(p, r.status, await r.text().catch(() => ''))
      if (!e.retry) throw e
      await sleep(3000 * (attempt + 1))
      continue
    }
    const raw = Buffer.from(await r.arrayBuffer())
    if (raw.length < 4000) {
      await sleep(2000)
      continue
    }
    const pcm = resample(raw.subarray(0, raw.length - (raw.length % 2)), rateOf(r.headers.get('content-type'), dflt))
    return { pcm, usd: speechCost(p, model, input.length), genId: p.id === 'openrouter' ? r.headers.get('x-generation-id') || '' : '' }
  }
  throw new FriendlyError('The voice service did not answer. Press Retry in a minute.')
}

// ---------------- images ----------------
export async function image(modelStr: string, prompt: string, signal?: AbortSignal): Promise<{ png: Buffer; usd: number; model: string }> {
  const { p, model } = splitModel(modelStr)
  needKey(p)
  for (let attempt = 0; attempt < 3; attempt++) {
    if (p.id === 'openrouter') {
      // Image-only models (Recraft, Flux…) must be asked for ["image"]; models that also write text for ["image","text"].
      const info = (await listModels().catch(() => [] as ModelInfo[])).find((m) => m.id === model)
      const modalities = info && !info.outputs.includes('text') ? ['image'] : ['image', 'text']
      const r = await post(p, base(p) + '/chat/completions', { model, modalities, messages: [{ role: 'user', content: prompt }], usage: { include: true } }, signal).catch((e) => {
        if (e instanceof FriendlyError && !e.retry) throw e
        return null
      })
      if (!r) {
        await sleep(3000)
        continue
      }
      if (!r.ok) {
        const e = explain(p, r.status, await r.text().catch(() => ''))
        if (!e.retry) throw e
        await sleep(3000 * (attempt + 1))
        continue
      }
      const j = (await r.json()) as any
      const url: string | undefined = j.choices?.[0]?.message?.images?.[0]?.image_url?.url
      if (url && url.startsWith('data:')) return { png: Buffer.from(url.split(',')[1], 'base64'), usd: Number(j.usage?.cost ?? 0), model: j.model ?? model }
      await sleep(2000)
      continue
    }
    if (!p.caps.includes('image')) throw new FriendlyError(fill('{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.', { name: p.name }))
    const r = await post(p, base(p) + '/images/generations', { model, prompt, n: 1, size: '1536x1024', response_format: 'b64_json' }, signal)
    if (!r.ok) {
      const e = explain(p, r.status, await r.text().catch(() => ''))
      if (!e.retry) throw e
      await sleep(3000 * (attempt + 1))
      continue
    }
    const j = (await r.json()) as any
    const d = j.data?.[0]
    if (d?.b64_json) return { png: Buffer.from(d.b64_json, 'base64'), usd: imageCost(p, model), model: modelStr }
    if (d?.url) {
      const img = await fetch(d.url, { signal }).then((x) => (x.ok ? x.arrayBuffer() : null)).catch(() => null)
      if (img) return { png: Buffer.from(img), usd: imageCost(p, model), model: modelStr }
    }
    await sleep(2000)
  }
  throw new FriendlyError('The illustrator model did not return an image.')
}

// Cost of a finished OpenRouter generation (speech, where the price is not in the response).
export async function generationCost(id: string): Promise<number> {
  if (!id) return 0
  for (let i = 0; i < 4; i++) {
    await sleep(1500 * (i + 1))
    try {
      const r = await fetch(PROVIDERS[0].base + '/generation?id=' + encodeURIComponent(id), { headers: headers(PROVIDERS[0]) })
      if (r.ok) {
        const j = (await r.json()) as any
        const c = Number(j.data?.total_cost ?? j.data?.usage ?? 0)
        if (c > 0) return c
      }
    } catch {
      /* try again */
    }
  }
  return 0
}

// ---------------- presets: one provider for the whole team ----------------
const PREFER: Record<string, Partial<Record<Cap, RegExp[]>>> = {
  openai: { text: [/^gpt-5(\.\d+)?-mini$/, /^gpt-4\.1-mini$/, /^gpt-4o-mini$/, /^gpt-5(\.\d+)?$/], vision: [/^gpt-5(\.\d+)?-mini$/, /^gpt-4\.1-mini$/, /^gpt-4o-mini$/], image: [/^gpt-image-1(\.\d+)?$/, /^gpt-image/, /^dall-e-3$/], speech: [/^gpt-4o-mini-tts$/, /tts/] },
  anthropic: { text: [/haiku/, /sonnet/], vision: [/haiku/, /sonnet/] },
  google: { text: [/^gemini-[\d.]+-flash$/, /^gemini-[\d.]+-flash-lite$/, /^gemini-.*flash(?!.*(image|tts|live|audio))/], vision: [/^gemini-[\d.]+-flash$/, /^gemini-.*flash(?!.*(image|tts|live|audio))/], image: [/^imagen-[\d.]+-fast/, /^imagen/, /flash.*image/] },
  deepseek: { text: [/^deepseek-chat$/, /deepseek/] },
  groq: { text: [/llama-3\.3-70b/, /gpt-oss-120b/, /llama/], vision: [/llama-4-scout/, /llama-4/, /vision/] },
  xai: { text: [/^grok-[\d.]+-fast/, /mini/, /^grok/], vision: [/^grok-4/, /vision/], image: [/image/] },
  mistral: { text: [/^mistral-small-latest$/, /^mistral-medium-latest$/, /mistral/], vision: [/^mistral-small-latest$/, /^pixtral/, /^mistral-medium-latest$/] },
  perplexity: { search: [/^sonar$/, /sonar/] },
  elevenlabs: { speech: [/multilingual_v2/, /flash_v2_5/, /eleven/] },
}

function pick(list: ModelInfo[], res: RegExp[] | undefined, out: string): string | null {
  const ids = list.filter((m) => m.outputs.includes(out)).map((m) => m.id.slice(m.id.indexOf(':') + 1))
  if (!res) return ids[0] ?? null
  for (const re of res) {
    const hit = ids.filter((id) => re.test(id)).sort((a, b) => a.length - b.length)
    if (hit.length) return hit[0]
  }
  return null
}

// Model per agent for one provider. Only agents whose kind the provider can do are changed.
export async function presetFor(provider: string, agents: AgentInfo[]): Promise<Record<string, string>> {
  const p = PROVIDERS.find((x) => x.id === provider)
  if (!p || provider === 'openrouter') return Object.fromEntries(agents.filter((a) => a.usesModel).map((a) => [a.id, '']))
  const list = await listModels(provider)
  const pref = PREFER[provider] ?? {}
  const out: Record<string, string> = {}
  for (const a of agents) {
    if (!a.usesModel) continue
    const kind = a.kind as Cap
    if (!p.caps.includes(kind)) continue
    const m = pick(list, pref[kind] ?? (kind === 'vision' ? pref.text : undefined), kind === 'image' ? 'image' : kind === 'speech' ? 'speech' : 'text')
    if (m) out[a.id] = provider + ':' + m
  }
  return out
}

// Agents whose model (and every fallback) belongs to a provider without a key or server address.
export function missingProviders<A>(list: { agent: A; model: string }[]): { agent: A; provider: string }[] {
  const ok = (m: string): boolean => {
    const { p } = splitModel(m)
    if (p.id === 'custom') return !!getCustomBase()
    return !!p.noKey || !!getProviderKey(p.id)
  }
  return list.filter((x) => !ok(x.model)).map((x) => ({ agent: x.agent, provider: splitModel(x.model).p.name }))
}

// Free models on OpenRouter: ids ending in ":free" and the openrouter/free router. They cost nothing but share
// a daily request limit, so the team works more sparingly with them.
export const isFreeModel = (m: string): boolean => /:free$/.test(m) || m === 'openrouter/free'

// Free requests left today on this OpenRouter key (null when unknown).
export async function freeQuota(): Promise<{ used: number; limit: number; remaining: number } | null> {
  const key = getProviderKey('openrouter')
  if (!key) return null
  try {
    const r = await fetch(PROVIDERS[0].base + '/key', { headers: headers(PROVIDERS[0]) })
    if (!r.ok) return null
    const f = ((await r.json()) as any).data?.free_model_daily_requests
    return f && Number.isFinite(f.limit) ? { used: Number(f.used) || 0, limit: Number(f.limit), remaining: Number(f.remaining) || 0 } : null
  } catch {
    return null
  }
}

// Prices of one agent's model for the estimate before a video starts (see estimate.ts).
export async function agentPlan(modelStr: string): Promise<AgentPlan> {
  const { p, model } = splitModel(modelStr)
  const free = isFreeModel(model)
  const local = isLocal(p) || !!p.noKey
  const plan: AgentPlan = { model: modelStr, free, local, priceIn: 0, priceOut: 0, perRequest: p.id === 'perplexity' || (p.id === 'openrouter' && /^perplexity\//.test(model)) ? (/pro|reasoning|deep/.test(model) ? 0.012 : 0.006) : 0 }
  if (free || local) return plan
  if (p.id === 'openrouter') {
    const m = (await listModels().catch(() => [] as ModelInfo[])).find((x) => x.id === model)
    plan.priceIn = m?.promptUsd ?? 1
    plan.priceOut = m?.completionUsd ?? 4
    if (m?.outputs.includes('image')) plan.perImage = 0.035 // measured: about $0.03-0.04 a picture
    return plan
  }
  if (!orModels) await listModels().catch(() => {})
  const pr = priceOf(p, model)
  plan.priceIn = pr?.in ?? 1
  plan.priceOut = pr?.out ?? 4
  plan.perImage = imageCost(p, model)
  if (p.caps.includes('speech') && /tts|speech|eleven|voice/i.test(model)) plan.priceIn = speechCost(p, model, 1e6)
  return plan
}

// Models that can search the web themselves (others get sources gathered by the app, see research.ts).
export function searchesWeb(m: string): boolean {
  const { p, model } = splitModel(m)
  return p.id === 'perplexity' || (p.id === 'openrouter' && (/^perplexity\//.test(model) || /:online$/.test(model)))
}
````

---

## src/main/audio.ts

```ts
import fs from 'node:fs'

// PCM s16le mono helpers: trim leading/trailing silence, write a WAV file, report duration.
export const SR = 44100

export function trimSilence(pcm: Buffer, threshold = 0.012, padMs = 60): Buffer {
  const n = Math.floor(pcm.length / 2)
  const thr = threshold * 32768
  const win = Math.floor(SR * 0.01)
  const loud = (i: number): boolean => {
    let peak = 0
    for (let k = i; k < Math.min(n, i + win); k++) peak = Math.max(peak, Math.abs(pcm.readInt16LE(k * 2)))
    return peak > thr
  }
  let s = 0
  while (s < n && !loud(s)) s += win
  let e = n - win
  while (e > s && !loud(e)) e -= win
  const pad = Math.floor((SR * padMs) / 1000)
  s = Math.max(0, s - pad)
  e = Math.min(n, e + win + pad)
  return pcm.subarray(s * 2, e * 2)
}

export function writeWav(file: string, pcm: Buffer, sampleRate = SR): void {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20) // PCM
  h.writeUInt16LE(1, 22) // mono
  h.writeUInt32LE(sampleRate, 24)
  h.writeUInt32LE(sampleRate * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(pcm.length, 40)
  fs.writeFileSync(file, Buffer.concat([h, pcm]))
}

export const pcmSeconds = (pcm: Buffer, sampleRate = SR): number => pcm.length / 2 / sampleRate

// Loudness normalisation for speech: bring the RMS of the voiced part to a target level, then a soft limiter
// keeps peaks under full scale. Voice at about -16 dBFS RMS gives a final mix near -14 LUFS.
export function normalise(pcm: Buffer, targetRms = 0.24): Buffer {
  const n = Math.floor(pcm.length / 2)
  if (!n) return pcm
  let sum = 0, cnt = 0
  for (let i = 0; i < n; i++) {
    const v = pcm.readInt16LE(i * 2) / 32768
    if (Math.abs(v) > 0.01) {
      sum += v * v
      cnt++
    }
  }
  const rms = Math.sqrt(sum / Math.max(1, cnt))
  const g = Math.min(8, targetRms / Math.max(1e-4, rms))
  const out = Buffer.alloc(n * 2)
  const knee = 0.7
  for (let i = 0; i < n; i++) {
    let v = (pcm.readInt16LE(i * 2) / 32768) * g
    const a = Math.abs(v)
    if (a > knee) v = Math.sign(v) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)))
    out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 32767 * 0.97))), i * 2)
  }
  return out
}

export function writeWavBuffer(pcm: Buffer, sampleRate = SR): Buffer {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(sampleRate, 24)
  h.writeUInt32LE(sampleRate * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}
```

---

## src/main/config.ts

```ts
import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'

// Release configuration lives in resources/release.json (see SELLING.md):
//   { "licenseEndpoint": "https://smartest-cat-license.<you>.workers.dev", "purchaseUrl": "https://whop.com/<your-store>",
//     "updateUrl": "https://<your-update-folder>", "youtubeClientId": "...apps.googleusercontent.com", "youtubeClientSecret": "..." }
// licenseEndpoint empty = developer build without the licence screen. updateUrl empty = no auto-update.
// youtubeClientId empty = the "Upload to YouTube" button asks the buyer for their own Google OAuth client.
interface Release { licenseEndpoint?: string; purchaseUrl?: string; updateUrl?: string; youtubeClientId?: string; youtubeClientSecret?: string; youtubeVerified?: boolean }
function read(): Release {
  try {
    const base = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'resources')
    return JSON.parse(fs.readFileSync(path.join(base, 'release.json'), 'utf8'))
  } catch {
    return {}
  }
}
const cfg = read()
// Environment overrides are for developer builds only: in the shipped app they would let anyone point the licence
// check at a fake server.
const dev = !app.isPackaged
export const LICENSE_ENDPOINT = (dev && process.env.AGENT_STUDIO_LICENSE_ENDPOINT) || cfg.licenseEndpoint || ''
export const PURCHASE_URL = cfg.purchaseUrl || 'https://whop.com'
export const UPDATE_URL = (dev && process.env.AGENT_STUDIO_UPDATE_URL) || cfg.updateUrl || ''
export const YT_CLIENT_ID = cfg.youtubeClientId || ''
export const YT_CLIENT_SECRET = cfg.youtubeClientSecret || ''
// false until the Google Cloud project passes the YouTube API audit: until then YouTube locks uploads to private
export const YT_VERIFIED = !!cfg.youtubeVerified
export const APP_NAME = 'The Smartest Cat AI'
```

---

## src/main/engine.ts

```ts
import fs from 'node:fs'
import path from 'node:path'
import { nativeImage } from 'electron'
import crypto from 'node:crypto'
import type { AgentId, AgentState, Asset, Brief, EngineEvent, Project, Research, Script, ScriptBlock, Shot, StageId, StageState, VoiceClip, Packaging, FactIssue, Angle, LangVersion } from '../shared/types'
import { AGENTS, PROMPTS, agent } from './agents'
import { chatJson, ChatResult, FriendlyError, image, speech, generationCost, Part, missingProviders, isFreeModel, searchesWeb } from './ai'
import { modelFor, projectsDir, cleanBudget, trialProjectId, getBrand } from './settings'
import { log } from './log'
import { wikiSources } from './research'
import { FREE_FALLBACKS } from './presets'
import { norm, noAngles, fitDescription, labelsFor, nextFreeReset, wordChunks, type WordChunk } from './text'
import { searchAll, download, downloadVideo, isSpacey } from './sources'
import { trimSilence, writeWav, pcmSeconds, normalise } from './audio'
import { renderVideo, renderStillImage, prepareBrowser, ffTool } from './render'
import { buildXmeml, type XClip } from './xmeml'
import { piperVoice } from './piper'
import { execFile } from 'node:child_process'
import { startServer, fileUrl } from './server'

export const TRIAL_MARK = 'Made with The Smartest Cat AI'

export const STAGES: { id: StageId; agent: AgentId; title: string; gate: boolean }[] = [
  { id: 'angles', agent: 'producer', title: 'Angle', gate: true },
  { id: 'research', agent: 'researcher', title: 'Research', gate: false },
  { id: 'script', agent: 'writer', title: 'Script', gate: false },
  { id: 'factcheck', agent: 'factchecker', title: 'Fact-check', gate: true },
  { id: 'shotlist', agent: 'storyboarder', title: 'Storyboard', gate: false },
  { id: 'assets', agent: 'archivist', title: 'Images', gate: true },
  { id: 'voice', agent: 'narrator', title: 'Voice', gate: false },
  { id: 'render', agent: 'editor', title: 'Edit + render', gate: false },
  { id: 'inspect', agent: 'inspector', title: 'Quality check', gate: false },
  { id: 'package', agent: 'packager', title: 'Packaging', gate: true },
]

const MUSIC = [
  { file: 'Inspired.mp3', credit: '"Inspired" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License' },
  { file: 'Wallpaper.mp3', credit: '"Wallpaper" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License' },
  { file: 'Carefree.mp3', credit: '"Carefree" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License' },
]

type Emit = (e: EngineEvent) => void

export class Engine {
  private projects = new Map<string, Project>()
  private aborts = new Map<string, AbortController>()
  private renderCancel = new Map<string, { cancel?: () => void }>()
  private running = new Set<string>()
  private noArt = new Set<string>() // projects whose balance is too low for image models in the current stage

  onSettled?: (p: Project) => void   // a run ended (finished, paused, waiting for review, error)

  constructor(private emit: Emit, private musicDir: string) {
    this.loadAll()
    // Projects that stopped on the free daily limit continue by themselves when it resets.
    setInterval(() => this.resumeDue(), 60_000).unref?.()
  }

  private resumeDue(): void {
    for (const p of this.projects.values()) {
      if (!p.resumeAt || p.resumeAt > Date.now() || this.running.has(p.id)) continue
      p.resumeAt = undefined
      this.log(p, 'system', 'The free limit has reset: continuing')
      void this.start(p.id)
    }
  }
  // Something is waiting for the free limit to reset (the computer should not go to sleep).
  waitingForQuota(): boolean {
    return [...this.projects.values()].some((x) => !!x.resumeAt)
  }

  // ---------- persistence ----------
  dir(p: Project | string): string {
    return path.join(projectsDir(), typeof p === 'string' ? p : p.id)
  }
  // Projects folder changed in Settings: show the projects that live in the new folder.
  reload(): void {
    for (const id of [...this.projects.keys()]) if (!this.running.has(id)) this.projects.delete(id)
    this.loadAll()
  }
  isRunning(id: string): boolean {
    return this.running.has(id)
  }
  private loadAll(): void {
    const root = projectsDir()
    for (const d of fs.readdirSync(root)) {
      const f = path.join(root, d, 'project.json')
      if (!fs.existsSync(f)) continue
      try {
        const p = JSON.parse(fs.readFileSync(f, 'utf8')) as Project
        if (p.status === 'running') p.status = 'paused' // the app was closed mid-run
        for (const s of p.stages) if (s.status === 'running') s.status = 'pending'
        for (const v of Object.values(p.versions ?? {})) if (v.status === 'running') Object.assign(v, { status: 'error', error: 'Stopped.' })
        this.projects.set(p.id, p)
      } catch (e) {
        log('warn', 'projects', `skipped broken ${f}: ${(e as Error).message}`)
      }
    }
  }
  private save(p: Project): void {
    // A deleted project must not come back: a stage that finishes after the delete would recreate its folder.
    if (this.projects.get(p.id) !== p) return
    p.updatedAt = Date.now()
    fs.mkdirSync(this.dir(p), { recursive: true })
    const f = path.join(this.dir(p), 'project.json')
    fs.writeFileSync(f + '.tmp', JSON.stringify(p, null, 1))
    fs.renameSync(f + '.tmp', f)
    this.emit({ type: 'project', project: p })
  }
  list(): Project[] {
    return [...this.projects.values()].sort((a, b) => b.updatedAt - a.updatedAt)
  }
  get(id: string): Project | undefined {
    return this.projects.get(id)
  }

  create(input: Brief, budget: number, trial = false): Project {
    const topic = String(input?.topic ?? '').trim()
    if (!topic) throw new FriendlyError('Write a topic first.')
    const brief: Brief = { ...input, topic: topic.slice(0, 300), minutes: Math.min(30, Math.max(1, Math.round(Number(input.minutes) || 6))), shorts: Math.min(5, Math.max(1, Math.round(Number(input.shorts) || 1))), auto: !!input.auto }
    const budgetUsd = cleanBudget(budget)
    const id = new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(3).toString('hex')
    const p: Project = {
      id, name: brief.topic.slice(0, 80), createdAt: Date.now(), updatedAt: Date.now(), brief, budgetUsd, spentUsd: 0, costs: [],
      ...(trial ? { trial: true } : {}),
      stages: STAGES.map((s) => ({ id: s.id, status: 'pending', agent: s.agent, attempt: 0 })), status: 'idle', log: [],
    }
    for (const sub of ['assets', 'voice', 'out', 'stills']) fs.mkdirSync(path.join(this.dir(p), sub), { recursive: true })
    this.projects.set(id, p)
    this.save(p)
    return p
  }

  // Text for the YouTube upload form: description with chapters, sources and the credits the licences require.
  youtubeDefaults(id: string, language?: string): { titles: string[]; description: string; tags: string[]; aiUse: boolean; hasShort: boolean; shorts: { which: string; title: string }[]; versions: string[]; language: string; localizations: Record<string, { title: string; description: string }>; done: Record<string, string>; social: Record<string, string> } {
    const p0 = this.projects.get(id)
    if (!p0?.packaging || !p0.video) throw new FriendlyError('Finish the video first.')
    const ver = language && language !== p0.brief.language ? p0.versions?.[language] : undefined
    if (language && language !== p0.brief.language && ver?.status !== 'done') throw new FriendlyError('This language version is not finished yet.')
    const p = ver ? this.view(p0, ver) : p0
    const k = p.packaging!
    const credits = [...new Set((p.assets ?? []).filter((a) => a.source !== 'none' && !a.ai).map((a) => `${a.author}, ${a.license} (${a.pageUrl})`))]
    const NL = '\n'
    // The credits the image and music licences require are never shortened; the description text and the source list are.
    const required = [
      credits.length ? 'Image credits' + NL + credits.join(NL) : '',
      p.music?.credit ? 'Music' + NL + p.music.credit : '',
      k.aiUse ? 'Some illustrations in this video are AI-generated and labelled on screen.' : '',
    ].filter(Boolean)
    const sources = (p.research?.sources ?? []).map((s) => `- ${s.title}: ${s.url}`)
    const description = fitDescription(k.description.trim(), k.chapters.trim(), sources, required)
    const shorts = this.shortList(p).map((x, i) => ({ which: shortKey(i), title: x.title }))
    // Titles and descriptions of the finished language versions: YouTube shows them to viewers in those languages.
    const localizations: Record<string, { title: string; description: string }> = {}
    if (!ver) {
      for (const v of Object.values(p0.versions ?? {})) {
        const code = LANG_CODE[v.language]
        if (v.status !== 'done' || !code || !v.packaging) continue
        localizations[code] = { title: noAngles(v.packaging.titles[0] ?? '').slice(0, 100), description: fitDescription(v.packaging.description.trim(), v.packaging.chapters.trim(), sources, required) }
      }
    }
    const done = Object.fromEntries(Object.entries(p0.youtube ?? {}).filter(([kk]) => (ver ? kk.endsWith(':' + ver.language) : !kk.includes(':'))).map(([kk, u]) => [kk.split(':')[0], u]))
    // TikTok / Instagram posts of this language: 'short:tiktok' -> URL or 'posted'.
    const social = Object.fromEntries(Object.entries(p0.social ?? {}).filter(([kk]) => (ver ? kk.endsWith(':' + ver.language) : kk.split(':').length === 2)).map(([kk, u]) => [kk.split(':').slice(0, 2).join(':'), u]))
    return { titles: k.titles.map(noAngles), description, tags: k.tags.map(noAngles), aiUse: k.aiUse, hasShort: shorts.length > 0, shorts, versions: Object.values(p0.versions ?? {}).filter((v) => v.status === 'done').map((v) => v.language), language: p.brief.language, localizations, done, social }
  }

  // which: 'video', 'short' (the first Short), 'short2'…, 'thumb'; language: a finished language version.
  mediaFile(id: string, which: string, language?: string): string {
    const p0 = this.projects.get(id)
    if (!p0) throw new FriendlyError('Project not found.')
    const ver = language && language !== p0.brief.language ? p0.versions?.[language] : undefined
    const p = ver ? this.view(p0, ver) : p0
    const si = which === 'short' ? 0 : /^short\d$/.test(which) ? Number(which.slice(5)) - 1 : -1
    const rel = which === 'video' ? p.video?.file : si >= 0 ? this.shortList(p)[si]?.file : which === 'thumb' ? p.thumbs?.[0] : undefined
    if (!rel) throw new FriendlyError(si >= 0 ? 'This project has no Short.' : 'The video file is missing.')
    return path.join(this.dir(p0), rel)
  }

  // The Shorts of a project (older projects have only "short").
  shortList(p: Project): { file: string; duration: number; title: string }[] {
    return p.shorts?.length ? p.shorts : p.short ? [{ ...p.short, title: p.script?.title ?? p.name }] : []
  }

  setYoutube(id: string, which: string, url: string, language?: string): void {
    const p = this.projects.get(id)
    if (!p) return
    const key = language && language !== p.brief.language ? `${which}:${language}` : which
    p.youtube = { ...(p.youtube ?? {}), [key]: url }
    this.log(p, 'packager', `Uploaded to YouTube: ${url}`)
    this.save(p)
  }

  setSocial(id: string, which: string, platform: string, url: string, language?: string): void {
    const p = this.projects.get(id)
    if (!p) return
    const key = `${which}:${platform}` + (language && language !== p.brief.language ? `:${language}` : '')
    p.social = { ...(p.social ?? {}), [key]: url }
    this.log(p, 'packager', `Posted to ${platform === 'tiktok' ? 'TikTok' : 'Instagram'}${url.startsWith('http') ? ': ' + url : ''}`)
    this.save(p)
  }

  remove(id: string): void {
    if (!this.projects.has(id)) return
    this.stop(id)
    const dir = this.dir(id)
    this.projects.delete(id)
    // A render may still hold a file open for a moment after Stop: retry instead of failing.
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 })
  }

  // ---------- helpers ----------
  private log(p: Project, a: AgentId | 'system', text: string): void {
    p.log.push({ at: Date.now(), agent: a, text })
    if (p.log.length > 400) p.log.splice(0, p.log.length - 400)
  }
  private setAgent(a: AgentId, state: AgentState, label?: string, projectId?: string): void {
    this.emit({ type: 'agent', agent: a, state, label, projectId })
  }
  private stage(p: Project, id: StageId): StageState {
    return p.stages.find((s) => s.id === id)!
  }
  private model(a: AgentId): { model: string; fallbacks: string[] } {
    const info = agent(a)
    const m = modelFor(a, info.defaultModel)
    // A free model falls back only to other free models: a busy free model must never turn into a paid one.
    const fb = isFreeModel(m) ? FREE_FALLBACKS[info.kind] ?? [] : info.fallbacks
    return { model: m, fallbacks: fb.filter((x) => x !== m) }
  }
  // Free team: the producer's extra review rounds and most image look-ups are skipped to stay inside the
  // free daily request limit (about 45 requests for a 6-minute video instead of about 70).
  private frugal(): boolean {
    return isFreeModel(this.model('producer').model)
  }
  private cost(p: Project, a: AgentId, stage: StageId, r: { usd: number; model: string; tokensIn?: number; tokensOut?: number }): void {
    p.spentUsd += r.usd || 0
    p.costs.push({ agent: a, model: r.model, usd: r.usd || 0, tokensIn: r.tokensIn ?? 0, tokensOut: r.tokensOut ?? 0, at: Date.now(), stage })
    this.save(p)
  }
  private budget(p: Project): void {
    if (this.aborts.get(p.id)?.signal.aborted) throw new FriendlyError('Stopped.')
    if (!Number.isFinite(p.budgetUsd) || p.budgetUsd <= 0) p.budgetUsd = cleanBudget(p.budgetUsd)
    if (p.spentUsd >= p.budgetUsd) throw new FriendlyError(`This project reached its budget ($${p.budgetUsd.toFixed(2)}). Raise the budget (the $ button next to Stop) and press Continue.`)
  }
  private signal(p: Project): AbortSignal {
    return this.aborts.get(p.id)!.signal
  }

  private async ask<T>(p: Project, a: AgentId, stage: StageId, system: string, user: string | Part[], validate: (v: any) => T, opts: { maxTokens?: number; temperature?: number; label?: string; retries?: number; idleMs?: number } = {}): Promise<T> {
    this.budget(p)
    const { model, fallbacks } = this.model(a)
    this.setAgent(a, 'thinking', opts.label, p.id)
    this.emit({ type: 'stream', agent: a, delta: '', reset: true })
    const out = await chatJson(
      { model, fallbacks, system, user, maxTokens: opts.maxTokens, temperature: opts.temperature, retries: opts.retries, idleMs: opts.idleMs, signal: this.signal(p), onDelta: (d) => this.emit({ type: 'stream', agent: a, delta: d }) },
      validate,
      (r: ChatResult) => this.cost(p, a, stage, r),
    )
    this.setAgent(a, 'done', undefined, p.id)
    return out
  }

  private handoff(from: AgentId, to: AgentId, label: string): void {
    this.emit({ type: 'handoff', from, to, label })
  }

  // ---------- control ----------
  async start(id: string): Promise<void> {
    const p = this.projects.get(id)
    if (!p || this.running.has(id)) return
    const missing = this.preflight()
    if (missing) {
      this.emit({ type: 'toast', level: 'error', text: missing })
      return
    }
    this.running.add(id)
    this.aborts.set(id, new AbortController())
    p.status = 'running'
    p.resumeAt = undefined
    this.save(p)
    try {
      for (const def of STAGES) {
        const st = this.stage(p, def.id)
        if (st.status === 'done') continue
        if (st.status === 'review') {
          p.status = 'review'
          break
        }
        st.status = 'running'
        st.attempt++
        st.error = undefined
        st.startedAt = Date.now()
        this.save(p)
        try {
          await this.runStage(p, def.id)
          st.finishedAt = Date.now()
          st.status = def.gate && !p.brief.auto ? 'review' : 'done'
          this.setAgent(def.agent, 'done', undefined, p.id)
          this.log(p, def.agent, `${def.title}: finished`)
          if (def.gate && p.brief.auto) this.autoApprove(p, def.id)
          this.save(p)
          if (def.gate && !p.brief.auto) {
            p.status = 'review'
            this.emit({ type: 'toast', level: 'info', text: `${def.title} is ready for your review.` })
            break
          }
        } catch (e) {
          const raw = (e as Error).message || String(e)
          // A "Retrying…" error that is still there after the retries ran out: say what to do instead.
          const msg = e instanceof FriendlyError && e.retry && / Retrying…$/.test(raw) ? raw.replace(/ Retrying…$/, '') + ' Press Retry to try again.' : raw
          const stopped = this.aborts.get(id)?.signal.aborted
          if (!stopped && e instanceof FriendlyError && e.quota) {
            // Free daily limit: wait for the reset instead of failing; the step starts again from where it was.
            st.status = 'pending'
            p.status = 'paused'
            p.resumeAt = nextFreeReset()
            this.setAgent(def.agent, 'idle', undefined, p.id)
            this.log(p, def.agent, msg)
            this.save(p)
            this.emit({ type: 'toast', level: 'info', text: msg })
            break
          }
          st.status = stopped ? 'pending' : 'error'
          st.error = stopped ? undefined : msg
          p.status = stopped ? 'paused' : 'error'
          this.setAgent(def.agent, stopped ? 'idle' : 'error', stopped ? undefined : msg.slice(0, 120), p.id)
          this.log(p, def.agent, stopped ? 'Stopped by you' : 'Error: ' + msg)
          this.save(p)
          if (!stopped) this.emit({ type: 'toast', level: 'error', text: `${def.title}: ${msg}` })
          break
        }
      }
      if (p.stages.every((s) => s.status === 'done')) {
        p.status = 'done'
        this.emit({ type: 'toast', level: 'success', text: 'Your video is finished.' })
      }
      this.save(p)
    } finally {
      this.running.delete(id)
      for (const a of AGENTS) this.setAgent(a.id, 'idle', undefined, p.id)
      this.onSettled?.(p)
    }
  }

  // Autopilot (queue): take the producer's first angle and accept the reviews as they are.
  private autoApprove(p: Project, stage: StageId): void {
    if (stage === 'angles' && p.angles?.length) {
      p.chosenAngle = p.angles[0]
      p.name = p.chosenAngle.title
    }
    if (stage === 'package') this.writeUpload(p)
    this.log(p, 'system', `Autopilot approved: ${STAGES.find((s) => s.id === stage)!.title}`)
  }

  stop(id: string): void {
    const p = this.projects.get(id)
    if (p?.resumeAt) {
      p.resumeAt = undefined // Stop also cancels the automatic continue
      this.save(p)
    }
    this.aborts.get(id)?.abort()
    this.renderCancel.get(id)?.cancel?.()
  }

  // Approve a gate. Payload: angles -> chosen index; factcheck -> edited script; assets -> nothing; package -> edited packaging.
  async approve(id: string, stage: StageId, payload?: any): Promise<void> {
    const p = this.projects.get(id)
    if (!p) return
    const st = this.stage(p, stage)
    if (stage === 'angles' && p.angles) {
      if (typeof payload === 'number') p.chosenAngle = p.angles[payload]
      else if (payload && typeof payload === 'object') p.chosenAngle = payload as Angle
      if (!p.chosenAngle) throw new FriendlyError('Choose an angle first.')
      p.name = p.chosenAngle.title
    }
    if (stage === 'factcheck' && payload) p.script = payload as Script
    if (stage === 'package' && payload) {
      p.packaging = payload as Packaging
      this.writeUpload(p)
    }
    st.status = 'done'
    this.log(p, 'system', `You approved: ${STAGES.find((s) => s.id === stage)!.title}`)
    this.save(p)
    void this.start(id)
  }

  // Redo a stage (and mark the stages after it as needing a redo).
  async redo(id: string, stage: StageId): Promise<void> {
    const p = this.projects.get(id)
    if (!p || this.running.has(id)) return
    const i = STAGES.findIndex((s) => s.id === stage)
    const idx = (id: StageId): number => STAGES.findIndex((s) => s.id === id)
    // Redo means redo: drop the outputs of this stage and the ones after it.
    if (i <= idx('assets')) p.assets = []
    if (i <= idx('voice')) p.voice = []
    if (i <= idx('render')) {
      p.video = undefined
      p.short = undefined
      p.shorts = undefined
    }
    p.stages.forEach((s, k) => {
      if (k >= i) {
        s.status = 'pending'
        s.error = undefined
      }
    })
    p.status = 'paused'
    this.save(p)
    void this.start(id)
  }

  setBudget(id: string, usd: number): Project | undefined {
    const p = this.projects.get(id)
    if (!p) return
    p.budgetUsd = cleanBudget(usd, p.budgetUsd)
    this.log(p, 'system', `Budget: $${p.budgetUsd.toFixed(2)}`)
    this.save(p)
    return p
  }

  // Before a run: every agent's model must belong to a provider that has a key (or runs locally).
  preflight(): string | null {
    const miss = missingProviders(AGENTS.filter((a) => a.usesModel).map((a) => ({ agent: a, model: modelFor(a.id, a.defaultModel) })))
    if (!miss.length) return null
    const lines = miss.map((m) => `${m.agent.name} (${m.agent.role}): ${m.provider}`)
    return `Some agents use a provider without a key: ${lines.join('; ')}. Add the key in Settings → AI providers, or pick a ready-made team preset.`
  }

  // Replace one image during the review: new search query, or an AI illustration.
  async replaceAsset(id: string, blockId: string, query: string, ai: boolean): Promise<void> {
    const p = this.projects.get(id)
    if (!p || !p.shots) return
    if (!this.aborts.get(id) || this.aborts.get(id)!.signal.aborted) this.aborts.set(id, new AbortController())
    const shot = p.shots.find((s) => s.blockId === blockId)
    if (!shot) return
    this.noArt.delete(id)
    shot.query = query || shot.query
    if (ai) shot.type = 'illustration'
    const used = new Set((p.assets ?? []).filter((a) => a.blockId !== blockId).map((a) => a.pageUrl))
    const a = await this.findAsset(p, shot, used, true)
    p.assets = [...(p.assets ?? []).filter((x) => x.blockId !== blockId), a]
    this.save(p)
    this.setAgent(ai ? 'artist' : 'archivist', 'done', undefined, p.id)
  }

  // ---------- stages ----------
  private allBlocks(s: Script): ScriptBlock[] {
    return [...s.hook, ...s.chapters.flatMap((c) => c.blocks), ...s.outro]
  }

  private async runStage(p: Project, id: StageId): Promise<void> {
    const b = p.brief
    if (id === 'angles') {
      const r = await this.ask(p, 'producer', id, PROMPTS.angles, `Topic: ${b.topic}\nAudience: ${b.audience}\nTone: ${b.tone}\nLength: about ${b.minutes} minutes\nNarration language: ${b.language}`, (v) => {
        if (!Array.isArray(v.angles) || v.angles.length < 2) throw new Error('need 3 angles')
        return v.angles.slice(0, 3).map((a: any) => ({ title: String(a.title), angle: String(a.angle), why: String(a.why ?? '') })) as Angle[]
      }, { label: 'Thinking of angles' })
      p.angles = r
      return
    }

    if (id === 'research') {
      const ang = p.chosenAngle!
      if (!searchesWeb(this.model('researcher').model)) {
        p.research = await this.researchFromWikipedia(p)
        this.save(p)
        this.writeSources(p)
        this.handoff('researcher', 'writer', 'sources.md')
        return
      }
      let notes = ''
      for (let round = 0; round < 2; round++) {
        const res = await this.ask(p, 'researcher', id, PROMPTS.research,
          `Video title: ${ang.title}\nAngle: ${ang.angle}\nTopic: ${b.topic}\nFind 6-10 sources.${notes ? '\nThe producer asked for: ' + notes : ''}`,
          (v) => {
            if (!Array.isArray(v.sources) || v.sources.length < 3) throw new Error('need at least 3 sources with urls')
            const sources = v.sources.filter((s: any) => /^https?:\/\//.test(String(s.url))).map((s: any, i: number) => ({ id: String(s.id || 'S' + (i + 1)), title: String(s.title ?? ''), url: String(s.url), publisher: String(s.publisher ?? ''), quotes: (s.quotes ?? []).map(String).slice(0, 6), notes: String(s.notes ?? '') }))
            if (sources.length < 3) throw new Error('sources need real urls')
            return { summary: String(v.summary ?? ''), sources, facts: (v.facts ?? []).map((f: any) => ({ fact: String(f.fact), sourceId: String(f.sourceId ?? '') })) } as Research
          }, { maxTokens: 6000, temperature: 0.2, label: 'Searching sources' })
        p.research = res
        this.save(p)
        if (this.frugal()) break
        this.handoff('researcher', 'producer', 'sources.md')
        const rev = await this.ask(p, 'producer', id, PROMPTS.review,
          `Checklist for research: at least 5 sources with real URLs, at least 2 primary or official sources, enough facts for a ${b.minutes}-minute video, quotes look like exact sentences.\n\n${JSON.stringify(res).slice(0, 14000)}`,
          (v) => ({ approve: !!v.approve, notes: String(v.notes ?? '') }), { maxTokens: 600, temperature: 0.1, label: 'Checking the research' })
        if (rev.approve || round === 1) break
        notes = rev.notes
        this.log(p, 'producer', 'Research sent back: ' + notes)
      }
      this.writeSources(p)
      this.handoff('producer', 'writer', 'research')
      return
    }

    if (id === 'script') {
      const r = p.research!
      const words = Math.round(b.minutes * 150)
      const chapters = Math.max(2, Math.min(6, Math.round(b.minutes / 2)))
      const notes = `Research summary:\n${r.summary}\n\nSources and exact quotes:\n${r.sources.map((s) => `[${s.id}] ${s.title} (${s.publisher}) ${s.url}\n${s.quotes.map((q) => '  "' + q + '"').join('\n')}\n  notes: ${s.notes}`).join('\n')}\n\nFacts:\n${r.facts.map((f) => `- ${f.fact} [${f.sourceId}]`).join('\n')}`
      let extra = ''
      for (let round = 0; round < 2; round++) {
        const sc = await this.ask(p, 'writer', id, PROMPTS.script,
          `Title: ${p.chosenAngle!.title}\nAngle: ${p.chosenAngle!.angle}\nLanguage: ${b.language}\nTone: ${b.tone}\nTarget: about ${words} words in total, ${chapters} chapters, hook of 3-5 blocks, outro of 1-2 blocks.${extra}\n\n${notes}`,
          (v) => this.normScript(v), { maxTokens: 9000, temperature: 0.7, label: 'Writing the script' })
        p.script = sc
        this.save(p)
        if (this.frugal()) break
        this.handoff('writer', 'producer', 'script')
        const total = this.allBlocks(sc).reduce((n, x) => n + x.text.split(/\s+/).length, 0)
        const rev = await this.ask(p, 'producer', id, PROMPTS.review,
          `Checklist for a script: the hook starts inside a scene (no greeting), the promise is clear, each chapter ends with an open question, it answers the title, about ${words} words (it has ${total}), no invented facts compared with the research.\n\nSCRIPT:\n${JSON.stringify(sc).slice(0, 16000)}`,
          (v) => ({ approve: !!v.approve, notes: String(v.notes ?? '') }), { maxTokens: 700, temperature: 0.1, label: 'Reading the script' })
        if (rev.approve || round === 1) break
        extra = '\nThe producer asked you to fix: ' + rev.notes
        this.log(p, 'producer', 'Script sent back: ' + rev.notes)
      }
      this.handoff('producer', 'factchecker', 'script')
      return
    }

    if (id === 'factcheck') {
      const sc = p.script!
      const r = p.research!
      // Code check first: quoted passages must appear in the research quotes.
      const hay = norm(r.sources.flatMap((s) => s.quotes).join(' \n '))
      const codeIssues: FactIssue[] = []
      for (const blk of this.allBlocks(sc)) {
        for (const m of blk.text.matchAll(/["“„«»「『]([^"“”„«»「」『』]{12,})["”“»«」』]/g)) {
          const q = norm(m[1])
          if (q.length >= 8 && !hay.includes(q.slice(0, Math.min(40, q.length)))) codeIssues.push({ blockId: blk.id, claim: m[1], problem: 'This quote is not in the sources word for word.', fix: 'Use an exact quote from the sources or paraphrase without quotation marks.' })
        }
      }
      const issues = await this.ask(p, 'factchecker', id, PROMPTS.factcheck,
        `RESEARCH NOTES:\n${JSON.stringify(r).slice(0, 18000)}\n\nSCRIPT:\n${this.allBlocks(sc).map((x) => `[${x.id}] ${x.text}`).join('\n')}`,
        (v) => (Array.isArray(v.issues) ? v.issues : []).map((i: any) => ({ blockId: String(i.blockId), claim: String(i.claim ?? ''), problem: String(i.problem ?? ''), fix: String(i.fix ?? '') })) as FactIssue[],
        { maxTokens: 3000, temperature: 0.1, label: 'Checking facts' })
      const all = [...codeIssues, ...issues].filter((i) => this.allBlocks(sc).some((x) => x.id === i.blockId))
      p.factIssues = all
      this.save(p)
      if (all.length) {
        this.handoff('factchecker', 'writer', `${all.length} fixes`)
        const fixed = await this.ask(p, 'writer', id, PROMPTS.revise,
          `RESEARCH NOTES:\n${JSON.stringify(r).slice(0, 14000)}\n\nBLOCKS TO FIX:\n${all.map((i) => `[${i.blockId}] current: ${this.allBlocks(sc).find((x) => x.id === i.blockId)?.text}\n  problem: ${i.problem}\n  fix: ${i.fix}`).join('\n')}`,
          (v) => (v.blocks ?? []).map((x: any) => ({ id: String(x.id), text: String(x.text) })) as ScriptBlock[],
          { maxTokens: 4000, temperature: 0.4, label: 'Fixing the script' })
        for (const f of fixed) {
          const blk = this.allBlocks(sc).find((x) => x.id === f.id)
          if (blk && f.text.trim()) blk.text = f.text.trim().replace(/—/g, ',')
        }
        this.save(p)
      }
      return
    }

    if (id === 'shotlist') {
      const sc = p.script!
      const blocks = this.allBlocks(sc)
      const shots = await this.ask(p, 'storyboarder', id, PROMPTS.shotlist,
        `Topic: ${b.topic}\nTitle: ${sc.title}\nOn-screen text language: ${b.language}. Write caption, overlay and sub in ${b.language}; keep query in English (it searches English-language archives).\n\nBLOCKS:\n${blocks.map((x) => `[${x.id}] ${x.text}`).join('\n')}`,
        (v) => {
          const arr = Array.isArray(v.shots) ? v.shots : []
          if (arr.length < blocks.length * 0.6) throw new Error('need one shot per block')
          return arr as any[]
        }, { maxTokens: Math.min(16000, Math.max(7000, 1500 + blocks.length * 90)), temperature: 0.5, label: 'Drawing the storyboard' })
      const valid = new Set(['photo', 'document', 'quote', 'map', 'stat', 'illustration'])
      p.shots = blocks.map((blk, i) => {
        const s = shots.find((x) => String(x.blockId) === blk.id) ?? shots[i] ?? {}
        let type = valid.has(s.type) ? s.type : 'photo'
        if ((type === 'quote' || type === 'stat') && !String(s.overlay ?? '').trim()) type = 'photo'
        return { blockId: blk.id, type, query: String(s.query || b.topic).slice(0, 120), caption: String(s.caption ?? '').slice(0, 90), overlay: String(s.overlay ?? '').slice(0, 220), sub: String(s.sub ?? '').slice(0, 80) } as Shot
      })
      this.handoff('storyboarder', 'archivist', `${p.shots.length} shots`)
      return
    }

    if (id === 'assets') {
      this.noArt.delete(p.id)
      const shots = p.shots!
      const need = shots.filter((s) => s.type !== 'quote' && s.type !== 'stat')
      const used = new Set<string>()
      const out: Asset[] = (p.assets ?? []).filter((a) => fs.existsSync(path.join(this.dir(p), a.file)))
      for (const a of out) used.add(a.pageUrl)
      const todo = need.filter((s) => !out.some((a) => a.blockId === s.blockId))
      let done = 0
      const worker = async (): Promise<void> => {
        for (;;) {
          if (this.signal(p).aborted) throw new FriendlyError('Stopped.')
          const s = todo.shift()
          if (!s) return
          const a = await this.findAsset(p, s, used, false)
          out.push(a)
          p.assets = out
          done++
          this.setAgent('archivist', 'thinking', `Images ${done}/${need.length}`, p.id)
          this.save(p)
        }
      }
      await Promise.all([worker(), worker(), worker()])
      p.assets = out
      return
    }

    if (id === 'voice') {
      p.voice = await this.record(p, this.allBlocks(p.script!), 'voice', p.voice ?? [], p.brief.language, (v) => (p.voice = v))
      return
    }

    if (id === 'render') {
      const port = await startServer({ p: projectsDir(), music: this.musicDir })
      void port
      this.setAgent('sound', 'thinking', 'Choosing the music', p.id)
      const mi = Math.abs([...p.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % MUSIC.length
      p.music = { file: MUSIC[mi].file, credit: MUSIC[mi].credit }
      this.save(p)
      this.handoff('sound', 'editor', 'music + levels')
      this.setAgent('sound', 'done', undefined, p.id)
      await prepareBrowser((l) => this.setAgent('editor', 'thinking', l, p.id))
      const doc = this.buildTimeline(p, false)
      const sig: { cancel?: () => void } = {}
      this.renderCancel.set(p.id, sig)
      this.setAgent('editor', 'thinking', 'Rendering the video', p.id)
      const trial = p.trial || p.id === trialProjectId()
      if (trial) Object.assign(doc, { watermark: TRIAL_MARK })
      const r = await this.renderAll(p, p, 'out', sig, trial)
      p.video = r.video
      p.shorts = r.shorts
      p.short = r.shorts[0] ? { file: r.shorts[0].file, duration: r.shorts[0].duration } : undefined
      this.save(p)
      this.writeCaptions(p, r.doc, path.join(this.dir(p), 'out', 'captions.srt'))
      this.handoff('editor', 'inspector', 'video.mp4')
      return
    }

    if (id === 'inspect') {
      const doc = this.buildTimeline(p, false)
      const picks = doc.scenes.filter((s) => s.type !== 'card' && s.type !== 'intro' && s.type !== 'endcard').slice(0, 40)
      const step = Math.max(1, Math.floor(picks.length / 6))
      const frames = picks.filter((_, i) => i % step === 0).slice(0, 6)
      const parts: Part[] = [{ type: 'text', text: 'Stills from the video, each with the narration line spoken at that moment:' }]
      const blocks = this.allBlocks(p.script!)
      let k = 0
      for (const s of frames) {
        k++
        const file = path.join(this.dir(p), 'stills', `qc${k}.jpg`)
        this.setAgent('inspector', 'thinking', `Looking at frame ${k}/${frames.length}`, p.id)
        await renderStillImage('doc', doc, Math.round((s.at + s.dur * 0.6) * 30), file, 0.5)
        const line = blocks.find((x) => x.id === (s as any).blockId)?.text ?? ''
        parts.push({ type: 'text', text: `Frame ${k}. Narration: ${line}` }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64') } })
      }
      try {
        const r = await this.ask(p, 'inspector', id, PROMPTS.inspect, parts, (v) => ({ notes: (v.notes ?? []).map(String) as string[] }), { maxTokens: 1200, temperature: 0.1, label: 'Checking the stills' })
        p.inspectNotes = r.notes.length ? r.notes : ['No problems found.']
      } catch (e) {
        p.inspectNotes = ['The quality check model was not available: ' + (e as Error).message]
      }
      this.handoff('inspector', 'packager', 'report')
      return
    }

    if (id === 'package') {
      const sc = p.script!
      const r = await this.ask(p, 'packager', id, PROMPTS.package,
        `Video: ${sc.title}\nAngle: ${p.chosenAngle?.angle}\nSummary: ${p.research?.summary}\nChapters: ${sc.chapters.map((c) => c.title).join('; ')}`,
        (v) => ({ titles: (v.titles ?? []).map(String).slice(0, 3), description: String(v.description ?? ''), tags: (v.tags ?? []).map(String).slice(0, 15), thumbText: (v.thumbText ?? []).map(String).slice(0, 4) }),
        { maxTokens: 1500, temperature: 0.7, label: 'Writing title and description' })
      const doc = this.buildTimeline(p, false)
      p.packaging = { titles: r.titles.length ? r.titles : [sc.title], description: r.description, tags: r.tags, thumbText: r.thumbText.length ? r.thumbText : ['WATCH'], chapters: this.chapters(doc), aiUse: (p.assets ?? []).some((a) => a.ai) }
      // Thumbnails: the two best photos with two text options.
      const photos = (p.assets ?? []).filter((a) => a.source !== 'none')
      const thumbs: string[] = []
      for (let i = 0; i < Math.min(2, Math.max(1, p.packaging.thumbText.length)); i++) {
        const a = photos[i] ?? photos[0]
        const file = `out/thumb_${'AB'[i]}.png`
        this.setAgent('packager', 'thinking', `Thumbnail ${i + 1}`, p.id)
        await renderStillImage('thumb', thumbProps(a ? fileUrl('p', `${p.id}/${a.file}`) : undefined, p.packaging.thumbText[i] ?? p.packaging.thumbText[0]), 0, path.join(this.dir(p), file))
        thumbs.push(file)
      }
      p.thumbs = thumbs
      this.writeUpload(p)
      return
    }
  }

  // Record narration lines (the voice stage and language versions). Keeps lines already recorded.
  private async record(p: Project, blocks: ScriptBlock[], dir: string, have: VoiceClip[], language: string, onSave: (v: VoiceClip[]) => void): Promise<VoiceClip[]> {
    let { model } = this.model('narrator')
    let voiceName = voiceFor(model, p.brief.voice || 'bram', language)
    if (/^piper:/.test(model) && !piperVoice(language)) {
      // No free offline voice for this language: the online narrator (the free one for the free team).
      model = this.frugal() ? 'heygen/heygen-voice-1-turbo:free' : agent('narrator').defaultModel
      voiceName = 'bram'
      this.log(p, 'narrator', `No voice on this computer for ${language}: using ${model}`)
    }
    const voice = have.filter((v) => fs.existsSync(path.join(this.dir(p), v.file)))
    const todo = blocks.filter((x) => !voice.some((v) => v.blockId === x.id))
    fs.mkdirSync(path.join(this.dir(p), dir), { recursive: true })
    let n = voice.length
    const worker = async (): Promise<void> => {
      for (;;) {
        const blk = todo.shift()
        if (!blk) return
        this.budget(p)
        this.setAgent('narrator', 'thinking', `Recording line ${n + 1}/${blocks.length}`, p.id)
        this.emit({ type: 'stream', agent: 'narrator', delta: blk.text, reset: true })
        const { pcm, genId, usd } = await speech(model, voiceName, speakable(blk.text), this.signal(p))
        const clean = normalise(trimSilence(pcm))
        const file = `${dir}/${blk.id}.wav`
        writeWav(path.join(this.dir(p), file), clean)
        voice.push({ blockId: blk.id, file, duration: pcmSeconds(clean) })
        n++
        onSave(voice)
        this.save(p)
        // OpenRouter reports the price a moment later; other providers get an estimate from the price table.
        if (genId) void generationCost(genId).then((c) => this.cost(p, 'narrator', 'voice', { usd: c, model }))
        else this.cost(p, 'narrator', 'voice', { usd, model })
      }
    }
    // A voice that runs on this computer works one line at a time (it already uses every CPU core).
    const local = /^piper:/.test(model)
    await Promise.all(local ? [worker()] : [worker(), worker(), worker()])
    return voice
  }

  // Long video plus the Shorts, into folder `out` of the project. v is the project or a language view of it.
  private async renderAll(p: Project, v: Project, out: string, sig: { cancel?: () => void }, trial: boolean): Promise<{ doc: Timeline; video: { file: string; duration: number }; shorts: { file: string; duration: number; title: string }[] }> {
    const doc = this.buildTimeline(v, false)
    const count = v.brief.makeShort ? Math.max(1, Math.min(5, v.brief.shorts ?? 1)) : 0
    const shortDocs: Timeline[] = []
    for (let k = 0; k < count; k++) {
      const d = this.timeline(v, k)
      if (d) shortDocs.push(d)
    }
    const share = shortDocs.length ? 0.75 : 1
    this.setAgent('editor', 'thinking', 'Rendering the video', p.id)
    if (trial) Object.assign(doc, { watermark: TRIAL_MARK })
    await renderVideo('doc', doc, path.join(this.dir(p), out, 'video.mp4'), (pr) => this.emit({ type: 'render', projectId: p.id, progress: pr * share, label: 'Rendering the video' }), sig)
    const shorts: { file: string; duration: number; title: string }[] = []
    for (let k = 0; k < shortDocs.length; k++) {
      const sh = shortDocs[k]
      const file = `${out}/${k === 0 ? 'short' : 'short_' + (k + 1)}.mp4`
      this.setAgent('editor', 'thinking', shortDocs.length > 1 ? `Rendering Short ${k + 1}/${shortDocs.length}` : 'Rendering the Short', p.id)
      if (trial) Object.assign(sh, { watermark: TRIAL_MARK })
      await renderVideo('short', sh, path.join(this.dir(p), file), (pr) => this.emit({ type: 'render', projectId: p.id, progress: share + ((k + pr) / shortDocs.length) * (1 - share), label: 'Rendering the Short' }), sig)
      shorts.push({ file, duration: sh.total, title: sh.title })
    }
    this.emit({ type: 'render', projectId: p.id, progress: 1, label: 'Done' })
    return { doc, video: { file: `${out}/video.mp4`, duration: doc.total }, shorts }
  }

  // The project as it looks in another narration language (same pictures, translated text and voice).
  private view(p: Project, v: LangVersion): Project {
    return { ...p, brief: { ...p.brief, language: v.language }, script: v.script, shots: v.shots, voice: v.voice, packaging: v.packaging, video: v.video, shorts: v.shorts, short: v.shorts?.[0], thumbs: v.video ? [`out/${langDir(v.language)}/thumb_A.png`] : [] }
  }

  // The same finished video in other languages: the writer translates, the narrator records, the editor renders.
  async makeVersions(id: string, languages: string[]): Promise<void> {
    const p = this.projects.get(id)
    if (!p || this.running.has(id)) return
    if (p.status !== 'done' || !p.script || !p.packaging) throw new FriendlyError('Finish the video first.')
    if (p.trial || p.id === trialProjectId()) throw new FriendlyError('Other languages need a licence.')
    const langs = [...new Set(languages.map(String))].filter((l) => LANG_CODE[l] && l !== p.brief.language).slice(0, 11)
    if (!langs.length) return
    this.running.add(id)
    this.aborts.set(id, new AbortController())
    p.versions = p.versions ?? {}
    for (const l of langs) if (p.versions[l]?.status !== 'done') p.versions[l] = { ...(p.versions[l] ?? {}), language: l, status: 'running', error: undefined }
    this.save(p)
    try {
      for (const l of langs) {
        const v = p.versions[l]
        if (v.status === 'done') continue
        try {
          await this.makeVersion(p, v)
          v.status = 'done'
          this.log(p, 'system', `Version ready: ${l}`)
          this.emit({ type: 'toast', level: 'success', text: `Version ready: ${l}` })
        } catch (e) {
          const stopped = this.signal(p).aborted
          const quota = e instanceof FriendlyError && e.quota
          v.status = 'error'
          v.error = stopped ? 'Stopped.' : (e as Error).message
          this.log(p, 'system', `${l}: ${v.error}`)
          if (!stopped) this.emit({ type: 'toast', level: 'error', text: `${l}: ${v.error}` })
          this.save(p)
          if (stopped || quota) break
        }
        this.save(p)
      }
    } finally {
      this.running.delete(id)
      for (const a of AGENTS) this.setAgent(a.id, 'idle', undefined, p.id)
      this.save(p)
    }
  }

  private async makeVersion(p: Project, v: LangVersion): Promise<void> {
    const code = langDir(v.language)
    const blocks = this.allBlocks(p.script!)
    if (!v.script || !v.shots || !v.packaging) {
      this.handoff('editor', 'writer', v.language)
      const src = {
        title: p.script!.title,
        hook: p.script!.hook, chapters: p.script!.chapters.map((c) => ({ title: c.title, blocks: c.blocks })), outro: p.script!.outro,
        shots: (p.shots ?? []).map((s) => ({ blockId: s.blockId, caption: s.caption, overlay: s.overlay, sub: s.sub ?? '' })),
        packaging: { titles: p.packaging!.titles, description: p.packaging!.description, tags: p.packaging!.tags, thumbText: p.packaging!.thumbText },
      }
      const r = await this.ask(p, 'writer', 'script', PROMPTS.translate, `From: ${p.brief.language}\nInto: ${v.language}\n\n${JSON.stringify(src)}`, (x) => {
        // Every line must come back under its own id, so pictures and timing stay with the right words.
        const byId = new Map<string, string>()
        const flat = (arr: any[]): void => (Array.isArray(arr) ? arr : []).forEach((b: any) => b?.id && byId.set(String(b.id), String(b.text ?? '').replace(/—/g, ',').trim()))
        flat(x.hook)
        for (const c of Array.isArray(x.chapters) ? x.chapters : []) flat(c?.blocks)
        flat(x.outro)
        const missing = blocks.filter((b) => !byId.get(b.id))
        if (missing.length) throw new Error(`keep every block id; missing: ${missing.slice(0, 5).map((b) => b.id).join(', ')}`)
        const script: Script = {
          title: String(x.title || p.script!.title),
          hook: p.script!.hook.map((b) => ({ id: b.id, text: byId.get(b.id)! })),
          chapters: p.script!.chapters.map((c, i) => ({ title: String(x.chapters?.[i]?.title || c.title), blocks: c.blocks.map((b) => ({ id: b.id, text: byId.get(b.id)! })) })),
          outro: p.script!.outro.map((b) => ({ id: b.id, text: byId.get(b.id)! })),
        }
        const sh = new Map<string, any>((Array.isArray(x.shots) ? x.shots : []).map((s: any) => [String(s?.blockId), s]))
        const shots: Shot[] = (p.shots ?? []).map((s) => ({ ...s, caption: String(sh.get(s.blockId)?.caption ?? s.caption).slice(0, 90), overlay: String(sh.get(s.blockId)?.overlay ?? s.overlay).slice(0, 220), sub: String(sh.get(s.blockId)?.sub ?? s.sub ?? '').slice(0, 80) }))
        const k = x.packaging ?? {}
        const packaging: Packaging = { ...p.packaging!, titles: (k.titles ?? []).map(String).slice(0, 3), description: String(k.description ?? ''), tags: (k.tags ?? []).map(String).slice(0, 15), thumbText: (k.thumbText ?? []).map(String).slice(0, 4) }
        if (!packaging.titles.length) packaging.titles = [script.title]
        if (!packaging.thumbText.length) packaging.thumbText = p.packaging!.thumbText
        return { script, shots, packaging }
      }, { maxTokens: Math.min(32000, 4000 + blocks.length * 160), temperature: 0.3, label: `Translating into ${v.language}` })
      Object.assign(v, r)
      this.save(p)
    }
    this.handoff('writer', 'narrator', v.language)
    v.voice = await this.record(p, this.allBlocks(v.script!), `voice_${code}`, v.voice ?? [], v.language, (x) => (v.voice = x))
    this.save(p)
    this.handoff('narrator', 'editor', v.language)
    await prepareBrowser((l) => this.setAgent('editor', 'thinking', l, p.id))
    await startServer({ p: projectsDir(), music: this.musicDir })
    const view = this.view(p, v)
    const sig: { cancel?: () => void } = {}
    this.renderCancel.set(p.id, sig)
    const r = await this.renderAll(p, view, `out/${code}`, sig, false)
    v.video = r.video
    v.shorts = r.shorts
    v.packaging = { ...v.packaging!, chapters: this.chapters(r.doc) }
    this.writeCaptions(view, r.doc, path.join(this.dir(p), 'out', code, 'captions.srt'))
    // Thumbnail with the translated words on the same picture.
    const photos = (p.assets ?? []).filter((a) => a.source !== 'none')
    const a = photos[0]
    await renderStillImage('thumb', thumbProps(a ? fileUrl('p', `${p.id}/${a.file}`) : undefined, v.packaging.thumbText[0] ?? ''), 0, path.join(this.dir(p), 'out', code, 'thumb_A.png'))
    this.writeUpload({ ...this.view(p, v) }, `out/${code}`)
  }

  // Edit timeline for DaVinci Resolve / Premiere Pro: the pictures, stills of the text cards, every voice line and
  // the music on their own tracks, the rendered video switched off on top for reference. Folder: export/.
  async exportEdit(id: string, language?: string): Promise<string> {
    const p0 = this.projects.get(id)
    if (!p0?.video || !p0.script) throw new FriendlyError('Finish the video first.')
    if (this.running.has(id)) throw new FriendlyError('Wait until the team has finished.')
    const ver = language && language !== p0.brief.language ? p0.versions?.[language] : undefined
    const p = ver?.status === 'done' ? this.view(p0, ver) : p0
    const root = this.dir(p0)
    const sub = ver ? `export/${langDir(ver.language)}` : 'export'
    const ex = path.join(root, sub)
    fs.mkdirSync(path.join(ex, 'pictures'), { recursive: true })
    fs.mkdirSync(path.join(ex, 'cards'), { recursive: true })
    this.running.add(id)
    try {
      await startServer({ p: projectsDir(), music: this.musicDir })
      await prepareBrowser((l) => this.setAgent('editor', 'thinking', l, p0.id))
      const doc = this.buildTimeline(p, false)
      const clips: XClip[] = []
      const amap = new Map((p.assets ?? []).map((a) => [a.blockId, a] as [string, Asset]))
      let k = 0
      for (const sc of doc.scenes) {
        k++
        this.setAgent('editor', 'thinking', `Export: scene ${k}/${doc.scenes.length}`, p0.id)
        const a = sc.blockId ? amap.get(sc.blockId) : undefined
        let file: string
        if (sc.type === 'photo' || sc.type === 'document' || sc.type === 'map') {
          // The picture itself (WebP is turned into PNG: Premiere does not open WebP).
          const own = a?.file ? path.join(root, a.file) : ''
          const src = own && fs.existsSync(own) ? own : ''
          if (!src) file = await this.cardStill(doc, sc, path.join(ex, 'cards', `scene_${String(k).padStart(3, '0')}.png`))
          else if (/\.webp$/i.test(src)) file = await toPng(src, path.join(ex, 'pictures', path.basename(src).replace(/\.webp$/i, '.png')))
          else file = src
        } else file = await this.cardStill(doc, sc, path.join(ex, 'cards', `scene_${String(k).padStart(3, '0')}.png`))
        const clip = a?.video && sc.type === 'photo' ? path.join(root, a.video) : ''
        if (clip && fs.existsSync(clip)) {
          // A stock video clip, repeated back to back when the line is longer than the clip (as in the rendered video).
          const len = Math.max(0.5, a!.seconds || (await mediaSeconds(clip)) || sc.dur)
          for (let at = 0; at < sc.dur - 0.02; at += len) clips.push({ kind: 'video', track: 1, file: clip, start: sc.at + at, dur: Math.min(len, sc.dur - at), srcDur: len, name: `${k} clip` })
        } else clips.push({ kind: 'video', track: 1, file, start: sc.at, dur: sc.dur, still: true, name: `${k} ${sc.type}` })
      }
      for (const v of doc.voice) {
        const blk = (p.voice ?? []).find((x) => v.src.endsWith('/' + x.file))
        if (blk) clips.push({ kind: 'audio', track: 1, file: path.join(root, blk.file), start: v.at, dur: v.dur, srcDur: v.dur })
      }
      if (p.music) {
        const music = path.join(ex, p.music.file)
        fs.copyFileSync(path.join(this.musicDir, p.music.file), music)
        const len = (await mediaSeconds(music)) || doc.total
        for (let at = 0; at < doc.total; at += len) clips.push({ kind: 'audio', track: 2, file: music, start: at, dur: Math.min(len, doc.total - at), srcDur: len, level: 0.16, name: 'music' })
      }
      const video = path.join(root, p.video!.file)
      clips.push({ kind: 'video', track: 2, file: video, start: 0, dur: doc.total, srcDur: doc.total, enabled: false, name: 'rendered video (reference)' })
      const name = (p.script!.title || p.name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'timeline'
      const xml = path.join(ex, `${name}.xml`)
      fs.writeFileSync(xml, buildXmeml({ name, fps: 30, width: 1920, height: 1080, total: doc.total, clips }))
      const srt = path.join(root, ver ? `out/${langDir(ver.language)}` : 'out', 'captions.srt')
      if (fs.existsSync(srt)) fs.copyFileSync(srt, path.join(ex, 'captions.srt'))
      fs.writeFileSync(path.join(ex, 'README.txt'), [
        `Edit timeline: ${name}.xml (1920x1080, 30 fps)`, '',
        'DaVinci Resolve: File → Import → Timeline…, pick the .xml file. Premiere Pro: File → Import…, pick the .xml file.',
        'Keep this folder and the project folder where they are: the timeline points to the pictures and voice files in them.', '',
        'Video 1: the pictures and stills of the text cards (titles, quotes, numbers, chapter cards).',
        'Video 2: the video the app rendered, switched off. Switch it on to compare.',
        'Audio 1: the narration, one clip per line. Audio 2: the music, already turned down under the voice.',
        'Captions: captions.srt (Resolve: File → Import → Subtitle; Premiere: File → Import).', '',
        'The camera moves, captions on pictures and the music ducking are not in the timeline: add them in your editor.',
        'Picture credits and licences: out/upload.txt in the project folder.', '',
      ].join('\n'))
      this.log(p0, 'editor', `Edit timeline exported: ${sub}/${name}.xml`)
      this.save(p0)
      return ex
    } finally {
      this.running.delete(id)
      this.setAgent('editor', 'idle', undefined, p0.id)
    }
  }

  // A still of a text scene (title, quote, number, chapter card, intro, end card) after its words are in.
  private async cardStill(doc: Timeline, sc: any, out: string): Promise<string> {
    const at = sc.at + Math.min(1.4, sc.dur * 0.6)
    await renderStillImage('doc', doc, Math.round(at * 30), out)
    return out
  }

  // Sources for a researcher model without web search: Wikipedia articles fetched by the app; quotes are kept only
  // when they really appear in the fetched text.
  private async researchFromWikipedia(p: Project): Promise<Research> {
    const b = p.brief
    const ang = p.chosenAngle!
    this.setAgent('researcher', 'thinking', 'Reading Wikipedia', p.id)
    const found = await wikiSources([b.topic, ang.title, topicEntities(b.topic).slice(0, 2).join(' ')], b.language, this.signal(p))
    if (found.length < 2) throw new FriendlyError('Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.')
    const byId = new Map(found.map((f) => [f.id, f]))
    return this.ask(p, 'researcher', 'research', PROMPTS.researchText,
      `Video title: ${ang.title}\nAngle: ${ang.angle}\nTopic: ${b.topic}\nNarration language: ${b.language}\n\nARTICLES:\n${found.map((f) => `[${f.id}] ${f.title} (${f.url})\n${f.text}`).join('\n\n')}`,
      (v) => {
        const sources = (Array.isArray(v.sources) ? v.sources : []).map((s: any) => {
          const f = byId.get(String(s.id))
          if (!f) return null
          const hay = norm(f.text)
          const quotes = (s.quotes ?? []).map(String).filter((q: string) => norm(q).length > 10 && hay.includes(norm(q).slice(0, 60))).slice(0, 6)
          return { id: f.id, title: f.title, url: f.url, publisher: f.publisher, quotes, notes: String(s.notes ?? '') }
        }).filter(Boolean) as Research['sources']
        if (sources.length < 2) throw new Error('use at least 2 of the given articles, by their ids S1, S2…')
        const ids = new Set(sources.map((s) => s.id))
        const facts = (v.facts ?? []).map((f: any) => ({ fact: String(f.fact ?? ''), sourceId: String(f.sourceId ?? '') })).filter((f: any) => f.fact && ids.has(f.sourceId))
        return { summary: String(v.summary ?? ''), sources, facts } as Research
      }, { maxTokens: 6000, temperature: 0.2, label: 'Reading the articles' })
  }

  private normScript(v: any): Script {
    const blk = (arr: any[], prefix: string): ScriptBlock[] => (Array.isArray(arr) ? arr : []).map((x: any) => ({ id: '', text: String(x?.text ?? x ?? '').replace(/—/g, ',').trim() })).filter((x) => x.text).map((x, i) => ({ ...x, id: prefix + (i + 1) }))
    const s: Script = {
      title: String(v.title ?? ''),
      hook: blk(v.hook, 'h'),
      chapters: (Array.isArray(v.chapters) ? v.chapters : []).map((c: any, ci: number) => ({ title: String(c.title ?? `Chapter ${ci + 1}`), blocks: blk(c.blocks, `c${ci + 1}b`) })).filter((c: any) => c.blocks.length),
      outro: blk(v.outro, 'o'),
    }
    if (!s.hook.length || s.chapters.length < 1) throw new Error('script needs a hook and chapters')
    return s
  }

  private async findAsset(p: Project, s: Shot, used: Set<string>, manual: boolean): Promise<Asset> {
    const base = path.join(this.dir(p), 'assets')
    const none: Asset = { blockId: s.blockId, file: '', source: 'none', pageUrl: '', license: '', author: '', credit: '', ai: false }
    if (s.type !== 'illustration') {
      this.setAgent('archivist', 'thinking', manual ? 'Searching again' : 'Searching archives', p.id)
      // Queries from specific to broad: the storyboard query, its first words, then the video topic itself.
      const ents = topicEntities(p.brief.topic)
      const exact = [s.query, s.query.split(' ').slice(0, 3).join(' ')]
      const broad = [ents.slice(0, 2).join(' '), ents[0] ?? '', topicQuery(p.brief.topic)]
      const queries = [...new Set([...exact, ...broad].map((q) => q.trim()).filter((q) => q.length > 2))].slice(0, 5)
      for (const q of queries) {
        const isBroad = !exact.includes(q)
        const sigl = this.signal(p)
        if (sigl.aborted) throw new FriendlyError('Stopped.')
        const found = (await searchAll(q, isSpacey(p.brief.topic), sigl)).filter((c) => !used.has(c.pageUrl) && !used.has(c.full))
        // Keep only candidates whose title shares a meaningful word with the query (catches "Gardner Symons" landscapes for "George Symons").
        const words = sig(q)
        let cands = found.filter((c) => c.source === 'nasa' || sig(c.title).some((w) => words.includes(w))).slice(0, 5)
        if (!cands.length) continue
        let order = cands.map((_, i) => i)
        const thumbs = await Promise.all(cands.map((c) => thumbData(c.thumb, sigl)))
        const ok = cands.map((_, i) => !!thumbs[i])
        cands = cands.filter((_, i) => ok[i])
        const data = thumbs.filter((t): t is string => !!t)
        order = cands.map((_, i) => i)
        const captions = new Map<number, string>()
        if (cands.length && this.frugal() && !isBroad) {
          // Without a vision check a modern stock clip could land on a historical line: the free team uses still images only.
          cands = cands.filter((c) => !c.video)
          if (!cands.length) continue
          order = [0] // free team: the best keyword match, captioned with its archive title (saves a vision request)
          // Archive titles are English: a video in another language shows the picture without a caption instead.
          if (p.brief.language === 'English') captions.set(0, cleanTitle(cands[0].title))
          else captions.set(0, '')
        } else if (cands.length) {
          try {
            const parts: Part[] = [{ type: 'text', text: `Shot type: ${s.type}. What the viewer should see: ${s.query}. Caption: ${s.caption}. Video topic: ${p.brief.topic}. Write the caption in ${p.brief.language}.${isBroad ? ' No exact match was found, so these come from a broader search: pick an image that clearly belongs to the video topic and suits this moment (the same ship, place, person, object or period), or 0 if none is related to the topic.' : ''} Candidates in order:` }]
            cands.forEach((c, i) => parts.push({ type: 'text', text: `Image ${i + 1}${c.video ? ' (VIDEO, modern stock clip)' : ''}: ${c.title}` }, { type: 'image_url', image_url: { url: data[i] } }))
            const pick = await this.ask(p, 'archivist', 'assets', PROMPTS.pickImage, parts, (v) => ({ best: Number(v.best ?? 0), caption: String(v.caption ?? '').slice(0, 80) }), { maxTokens: 400, temperature: 0, label: 'Looking at candidates', retries: 2, idleMs: 60000 })
            if (pick.best > 0 && pick.best <= cands.length) {
              order = [pick.best - 1]
              if (pick.caption) captions.set(pick.best - 1, pick.caption)
            } else order = []
          } catch (e) {
            if (sigl.aborted) throw e
            order = order.slice(0, 1) // vision unavailable: only the best keyword match, captioned with its archive title
            if (cands[0] && p.brief.language === 'English') captions.set(0, cleanTitle(cands[0].title))
            else captions.set(0, '')
          }
        }
        for (const i of order) {
          const c = cands[i]
          if (used.has(c.pageUrl)) continue
          used.add(c.pageUrl)
          used.add(c.full)
          const ext = c.full.toLowerCase().includes('.png') ? 'png' : 'jpg'
          const file = `assets/${s.blockId}.${ext}`
          if (c.video) {
            // A stock clip: the MP4 plus its still frame (thumbnails, the quality check and the export use the still).
            this.setAgent('archivist', 'thinking', 'Downloading a video clip', p.id)
            const still = await download(c.full, path.join(base, `${s.blockId}.jpg`), sigl)
            if (still && (await downloadVideo(c.video.url, path.join(base, `${s.blockId}.mp4`), sigl))) {
              if (captions.has(i)) s.caption = captions.get(i)!
              return { blockId: s.blockId, file: `assets/${s.blockId}.jpg`, video: `assets/${s.blockId}.mp4`, seconds: c.video.seconds, source: c.source, pageUrl: c.pageUrl, license: c.license, author: c.author, credit: `${c.author} · ${c.license}`.slice(0, 120), ai: false }
            }
            continue
          }
          if (await download(c.full, path.join(base, `${s.blockId}.${ext}`), sigl)) {
            // The caption describes the picture that is really on screen, so it changes only when a picture is used.
            if (captions.has(i)) s.caption = captions.get(i)!
            return { blockId: s.blockId, file, source: c.source, pageUrl: c.pageUrl, license: c.license, author: c.author, credit: `${c.author} · ${c.license}`.slice(0, 120), ai: false }
          }
        }
      }
    }
    // No real image: a clearly stylised illustration (needs at least $1 on the OpenRouter balance).
    if (this.noArt.has(p.id)) return none
    try {
      this.budget(p)
      this.setAgent('artist', 'thinking', 'Drawing an illustration', p.id)
      const { model } = this.model('artist')
      const r = await image(model, `${s.query}. Style: ink and watercolour illustration, muted documentary palette, clearly a drawing, not a photograph, no text, no logos, 16:9.`, this.signal(p))
      this.cost(p, 'artist', 'assets', { usd: r.usd, model: r.model })
      const ext = r.png.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : r.png[0] === 0xff ? 'jpg' : 'png'
      const file = `assets/${s.blockId}.${ext}`
      fs.writeFileSync(path.join(base, `${s.blockId}.${ext}`), r.png)
      this.setAgent('artist', 'done', undefined, p.id)
      return { blockId: s.blockId, file, source: 'ai', pageUrl: '', license: 'AI illustration', author: 'AI', credit: 'AI illustration', ai: true }
    } catch (e) {
      if (this.signal(p).aborted) throw e
      const msg = (e as Error).message
      // Out of credits for image models: say it once and stop trying for the rest of this stage.
      if (/credits/i.test(msg)) this.noArt.add(p.id)
      this.log(p, 'artist', 'No illustration: ' + msg)
      this.setAgent('artist', 'idle', undefined, p.id)
      return none
    }
  }

  // Timeline for the renderer: one scene per voiced block, chapter cards between chapters.
  buildTimeline(p: Project, short: false | number): Timeline {
    return this.timeline(p, short)!
  }
  // short: false = the long video; 0 = the first Short (the opening); k = a Short from chapter k+1 (null if none).
  private timeline(p: Project, short: false | number): Timeline | null {
    const sc = p.script!
    if (short !== false && short > 0 && !sc.chapters[short]) return null
    const L = labelsFor(p.brief.language)
    const vmap = new Map((p.voice ?? []).map((v) => [v.blockId, v] as [string, VoiceClip]))
    const amap = new Map((p.assets ?? []).map((a) => [a.blockId, a] as [string, Asset]))
    const smap = new Map((p.shots ?? []).map((s) => [s.blockId, s] as [string, Shot]))
    const url = (a?: Asset): string | undefined => (a && a.file ? fileUrl('p', `${p.id}/${a.file}`) : undefined)
    const scenes: any[] = []
    const voice: any[] = []
    // Shorts get word-by-word captions (Settings → Channel look), the long video does not (YouTube captions are the .srt).
    const words: WordChunk[] = []
    // Channel look (Settings → Channel look): a logo sting before the long video, an end card after it.
    const br = getBrand()
    const brand = { accent: br.accent, font: br.font, channel: br.channel, logo: br.logo ? fileUrl('brand', br.logo) : undefined, corner: br.corner && !!br.logo }
    const intro = short === false && br.intro ? 2.2 : 0
    if (intro) scenes.push({ at: 0, dur: intro, type: 'intro', overlay: br.channel })
    let t = 0.4 + intro
    let n = 0
    // A line without its own picture reuses one of the video's real pictures (not the one just shown, no caption)
    // instead of an empty text card.
    const real = (p.assets ?? []).filter((x) => x.file && x.source !== 'none')
    let fill = 0
    let prevImg: string | undefined
    const seq = [...sc.hook, ...sc.chapters.flatMap((c) => c.blocks), ...sc.outro].map((b) => b.id)
    const nextImg = (id: string): string | undefined => url(amap.get(seq[seq.indexOf(id) + 1] ?? ''))
    const addBlock = (blk: ScriptBlock, first: boolean): void => {
      const v = vmap.get(blk.id)
      if (!v) return
      const shot = smap.get(blk.id)
      let a = amap.get(blk.id)
      let caption = first ? '' : shot?.caption ?? ''
      const card = shot?.type === 'quote' || shot?.type === 'stat'
      if (!first && !card && !a?.file && real.length) {
        for (let k = 0; k < real.length; k++) {
          const cand = real[(fill + k) % real.length]
          if ((url(cand) !== prevImg && url(cand) !== nextImg(blk.id)) || k === real.length - 1) {
            a = cand
            fill = (fill + k + 1) % real.length
            break
          }
        }
        caption = ''
      }
      const dur = v.duration + 0.45
      const type = first ? 'title' : card ? shot!.type : a?.file ? (shot?.type === 'illustration' || shot?.type === 'chapter' || !shot ? 'photo' : shot.type) : 'card'
      const img = url(a)
      if (img) prevImg = img
      const video = a?.video ? fileUrl('p', `${p.id}/${a.video}`) : undefined
      scenes.push({ at: first ? intro : t, dur: first ? dur + t - intro : dur, type, img, video, seconds: a?.seconds, caption, overlay: first ? firstTitle : type === 'card' ? shot?.caption || '' : shot?.overlay ?? '', sub: shot?.sub ?? '', credit: a?.credit ?? '', ai: !!a?.ai, aiLabel: L.ai, num: n++, blockId: blk.id })
      voice.push({ src: fileUrl('p', `${p.id}/${v.file}`), at: t, dur: v.duration })
      if (short !== false && br.words) words.push(...wordChunks(blk.text, LANG_CODE[p.brief.language] ?? 'en', t, v.duration))
      t += dur
    }
    let firstTitle = sc.title
    if (short !== false && short > 0) {
      // A Short from one chapter: its title on the first line, then the chapter up to about 40 seconds.
      const c = sc.chapters[short]
      firstTitle = c.title
      c.blocks.forEach((blk, i) => {
        if (t <= 38) addBlock(blk, i === 0)
      })
    } else sc.hook.forEach((blk, i) => addBlock(blk, i === 0))
    if (short !== false) {
      if (short === 0) {
        for (const c of sc.chapters) {
          for (const blk of c.blocks) {
            if (t > 38) break
            addBlock(blk, false)
          }
          if (t > 38) break
        }
      }
      if (!scenes.length) return null
      const total = t + 3.4
      return { title: firstTitle, total, scenes: extendLast(scenes, total), voice, words: words.length ? words : undefined, music: p.music ? { src: fileUrl('music', p.music.file), vol: 0.16 } : undefined, cta: L.cta, labels: L, brand }
    }
    sc.chapters.forEach((c, ci) => {
      const firstImg = amap.get(c.blocks[0]?.id)
      scenes.push({ at: t, dur: 2.6, type: 'chapter', overlay: c.title, num: ci + 1, img: url(firstImg), label: L.chapter })
      t += 2.6
      c.blocks.forEach((blk) => addBlock(blk, false))
    })
    sc.outro.forEach((blk) => addBlock(blk, false))
    if (br.outro) {
      // End card: 5 seconds with the channel name; YouTube end-screen elements can be placed over it in Studio.
      extendLast(scenes, t + 0.6)
      t += 0.6
      scenes.push({ at: t, dur: 5.4, type: 'endcard', overlay: br.channel, sub: L.sub })
      t += 5.4
      return { title: sc.title, total: t, scenes, voice, music: p.music ? { src: fileUrl('music', p.music.file), vol: 0.16 } : undefined, labels: L, brand }
    }
    const total = t + 1.8
    return { title: sc.title, total, scenes: extendLast(scenes, total), voice, music: p.music ? { src: fileUrl('music', p.music.file), vol: 0.16 } : undefined, labels: L, brand }
  }

  private chapters(doc: { scenes: any[] }): string {
    const out = ['00:00 ' + (doc.scenes.find((s) => s.type === 'title')?.overlay ?? doc.scenes[0]?.overlay ?? 'Intro')]
    for (const s of doc.scenes) if (s.type === 'chapter') out.push(`${mmss(s.at)} ${s.overlay}`)
    return out.join('\n')
  }

  private writeSources(p: Project): void {
    const r = p.research
    if (!r) return
    const md = `# Sources: ${p.chosenAngle?.title ?? p.name}\n\n${r.summary}\n\n${r.sources.map((s) => `## [${s.id}] ${s.title}\n${s.publisher}\n${s.url}\n\n${s.quotes.map((q) => '> ' + q).join('\n\n')}\n\n${s.notes}`).join('\n\n')}\n`
    fs.writeFileSync(path.join(this.dir(p), 'sources.md'), md)
  }

  private writeCaptions(p: Project, doc: { voice: any[]; scenes: any[] }, out: string): void {
    const blocks = this.allBlocks(p.script!)
    const lines: string[] = []
    let k = 1
    doc.scenes.forEach((s) => {
      const blk = blocks.find((x) => x.id === s.blockId)
      const v = doc.voice.find((x) => Math.abs(x.at - (s.type === 'title' ? 0.4 : s.at)) < 0.01)
      if (!blk || !v) return
      const parts = blk.text.split(/(?<=[.!?])\s+/).filter(Boolean)
      const totalLen = parts.reduce((n, x) => n + x.length, 0) || 1
      let t = v.at
      for (const x of parts) {
        const d = (v.dur * x.length) / totalLen
        lines.push(`${k++}\n${srt(t)} --> ${srt(Math.max(t + 0.3, t + d - 0.05))}\n${x}\n`)
        t += d
      }
    })
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, lines.join('\n'))
  }

  private writeUpload(p: Project, dir = 'out'): void {
    const k = p.packaging
    if (!k) return
    const credits = [...new Set((p.assets ?? []).filter((a) => a.source !== 'none' && !a.ai).map((a) => `${a.author}, ${a.license} (${a.pageUrl})`))]
    const txt = `TITLE OPTIONS\n${k.titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nDESCRIPTION\n${k.description}\n\nCHAPTERS\n${k.chapters}\n\nSOURCES\n${(p.research?.sources ?? []).map((s) => `- ${s.title}, ${s.publisher}: ${s.url}`).join('\n')}\n\nIMAGE CREDITS\n${credits.join('\n') || '-'}\n\nMUSIC\n${p.music?.credit ?? '-'}\n\nTAGS\n${k.tags.join(', ')}\n\nYOUTUBE STUDIO\nAI use (altered or synthetic content): ${k.aiUse ? 'YES: the video contains AI illustrations, labelled on screen.' : 'No realistic AI scenes. The narration voice is synthetic, which does not need the label.'}\nCaptions: upload ${dir}/captions.srt\n`
    fs.mkdirSync(path.join(this.dir(p), dir), { recursive: true })
    fs.writeFileSync(path.join(this.dir(p), dir, 'upload.txt'), txt)
  }
}

const STOP = new Set(['почему', 'зачем', 'когда', 'который', 'которые', 'после', 'перед', 'inside', 'behind', 'secret', 'untold', 'really', 'the', 'and', 'with', 'from', 'that', 'this', 'into', 'over', 'their', 'there', 'were', 'when', 'what', 'which', 'about', 'after', 'before', 'during', 'photo', 'image', 'portrait', 'picture', 'scene', 'view', 'file', 'jpg', 'png', 'jpeg', 'why', 'how', 'had', 'has', 'did', 'was', 'who'])
function sig(t: string): string[] {
  return String(t).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w))
}
function cleanTitle(t: string): string {
  return t.replace(/\.(jpe?g|png|tiff?)$/i, '').replace(/[_]+/g, ' ').replace(/\s+-\s+NARA\s+-\s+\d+/i, '').replace(/\(cropped\)/i, '').replace(/\s+/g, ' ').trim().slice(0, 70)
}
// Proper names in the topic ("Why the Titanic's lookouts had no binoculars" -> ["Titanic"]), most specific first.
function topicEntities(topic: string): string[] {
  // Capitalised words in any alphabet; question words at the start are in STOP, so the first word is kept
  // ("Chernobyl cleanup robots" keeps Chernobyl).
  const words = String(topic).replace(/['’]s\b/gu, '').split(/[^\p{L}\p{N}-]+/u).filter(Boolean)
  return [...new Set(words.filter((w) => /^\p{Lu}/u.test(w) && sig(w).length > 0))]
}
function topicQuery(topic: string): string {
  return sig(topic).slice(0, 3).join(' ')
}
async function thumbData(url: string, stop?: AbortSignal): Promise<string | null> {
  // Small JPEG preview for the vision model: big archive thumbnails (1-2 MB each) make the request stall.
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'SmartestCatAI/1.0 (desktop video tool)' }, signal: stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal })
    const type = r.headers.get('content-type') || ''
    if (!r.ok || !/image\/(jpeg|png|webp)/.test(type)) return null
    const buf = Buffer.from(await r.arrayBuffer())
    const img = nativeImage.createFromBuffer(buf)
    if (!img.isEmpty()) {
      const sz = img.getSize()
      const small = sz.width > 512 ? img.resize({ width: 512, quality: 'good' }) : img
      return 'data:image/jpeg;base64,' + small.toJPEG(78).toString('base64')
    }
    if (buf.length > 400_000) return null
    return `data:${type.split(';')[0]};base64,${buf.toString('base64')}`
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

function extendLast(scenes: any[], total: number): any[] {
  if (scenes.length) {
    const l = scenes[scenes.length - 1]
    l.dur = Math.max(l.dur, total - l.at)
  }
  return scenes
}
type Timeline = { title: string; total: number; scenes: any[]; voice: any[]; words?: WordChunk[]; music?: any; cta?: string; labels: { chapter: string; ai: string }; watermark?: string; brand?: { accent: string; font: string; channel: string; logo?: string; corner: boolean } }

// Thumbnail props with the channel look.
function thumbProps(img: string | undefined, text: string): object {
  const b = getBrand()
  return { img, text, accent: b.accent, font: b.font, logo: b.logo && b.corner ? fileUrl('brand', b.logo) : undefined }
}

export const LANG_CODE: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }
const langDir = (l: string): string => l.toLowerCase().replace(/[^a-z]/g, '')
const shortKey = (i: number): string => (i === 0 ? 'short' : 'short' + (i + 1))
// Piper voices speak one language each: pick the one for this language. Other providers' voices speak many.
function voiceFor(model: string, voice: string, language: string): string {
  if (!/^piper:/.test(model)) return voice
  return language
}

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((res, rej) => execFile(cmd, args, { windowsHide: true, timeout: 120000 }, (e, out) => (e ? rej(e) : res(String(out)))))
}
async function toPng(src: string, out: string): Promise<string> {
  if (!fs.existsSync(out)) await run(ffTool('ffmpeg'), ['-y', '-loglevel', 'error', '-i', src, out])
  return out
}
async function mediaSeconds(f: string): Promise<number> {
  try {
    return Number((await run(ffTool('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).trim()) || 0
  } catch {
    return 0
  }
}

const mmss = (s: number): string => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const srt = (s: number): string => {
  const ms = Math.max(0, Math.round(s * 1000))
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`
}
// Small fixes so the voice reads naturally.
function speakable(t: string): string {
  return t.replace(/—/g, ', ').replace(/\s+/g, ' ').trim()
}
```

---

## src/main/estimate.ts

```ts
import type { AgentId, Estimate } from '../shared/types'

// Cost and request count of one video before it starts. Pure function: prices come in from ai.ts.
// Numbers come from real runs (Nov 2026): a 6-minute brief gives about 50 narration lines of about 70 characters,
// the storyboard asks for a picture for about 80% of them, and the archives have nothing for about one in four.

export interface AgentPlan {
  model: string
  free: boolean
  local: boolean
  priceIn: number      // USD per 1M input tokens (text models) or per 1M characters (speech)
  priceOut: number     // USD per 1M output tokens
  perImage?: number    // USD per picture (image models)
  perRequest?: number  // fixed fee per request (Perplexity search)
}

export interface EstimateInput {
  minutes: number
  shorts: number        // Shorts to render (0 = none); rendering is local and free
  webResearch: boolean  // the researcher searches the web itself (otherwise Wikipedia + one request)
  frugal: boolean       // free team: no producer review rounds, fewer looks at pictures
  localVoice: boolean   // the narrator runs on this computer
  plan: Partial<Record<AgentId, AgentPlan>>
}

export const linesFor = (minutes: number): number => Math.max(6, Math.round(minutes * 8.3))

export function estimateVideo(x: EstimateInput): Estimate {
  const lines = linesFor(x.minutes)
  const chars = lines * 70
  const pictures = Math.round(lines * 0.8)
  const aiPictures = Math.round(pictures * 0.25)
  const out: Estimate['lines'] = []
  const add = (agent: AgentId, requests: number, tin: number, tout: number, extra = 0): void => {
    const p = x.plan[agent]
    if (!p || requests <= 0) return
    const usd = p.free || p.local ? 0 : (requests * (tin * p.priceIn + tout * p.priceOut)) / 1e6 + requests * (p.perRequest ?? 0) + extra
    const row = out.find((r) => r.agent === agent)
    if (row) {
      row.requests += requests
      row.usd += usd
    } else out.push({ agent, requests, usd })
  }
  const reviews = x.frugal ? 0 : 1.6 // the producer reads research and script, sometimes twice
  add('producer', 1, 700, 600)
  add('producer', Math.round(reviews * 2), 5000, 300)
  if (x.webResearch) add('researcher', x.frugal ? 1 : 1.3, 900, 3500)
  else add('researcher', 1, 9000, 2500)
  add('writer', x.frugal ? 1 : 1.3, 5000, Math.round(chars / 3.2))
  add('factchecker', 1, 9000, 1200)
  add('writer', 1, 7000, 1500) // fixes after the fact check
  add('storyboarder', 1, 3500, lines * 90)
  // The archivist looks at up to 5 candidates per picture; the free team only for broad searches.
  add('archivist', x.frugal ? Math.round(pictures * 0.25) : pictures, 5 * 900 + 300, 60)
  const art = x.plan.artist
  if (art) add('artist', aiPictures, 0, 0, art.free || art.local ? 0 : aiPictures * (art.perImage ?? 0.04))
  const nar = x.plan.narrator
  if (nar && !x.localVoice) add('narrator', lines, 0, 0, nar.free ? 0 : (chars * nar.priceIn) / 1e6)
  add('inspector', 1, 6 * 1100 + 800, 400)
  add('packager', 1, 1500, 800)
  const requests = Math.round(out.reduce((n, r) => n + r.requests, 0))
  const freeRequests = Math.round(out.filter((r) => x.plan[r.agent]?.free).reduce((n, r) => n + r.requests, 0))
  const usd = out.reduce((n, r) => n + r.usd, 0)
  return { usd: Math.round(usd * 1000) / 1000, requests, freeRequests, lines: out.map((r) => ({ ...r, requests: Math.round(r.requests), usd: Math.round(r.usd * 1000) / 1000 })) }
}
```

---

## src/main/index.ts

```ts
import { app, shell, BrowserWindow, ipcMain, dialog, Menu, session, powerSaveBlocker } from 'electron'
import { join } from 'path'
import fs from 'node:fs'
import path from 'node:path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import type { EngineEvent, StageId } from '../shared/types'
import { AGENTS } from './agents'
import { Engine, STAGES } from './engine'
import { publicSettings, update, projectsDir, trialProjectId, setTrialProject, modelFor, brandDir, getUploadPost } from './settings'
import { initUpdater, installUpdate, updateState } from './updater'
import { connect as ytConnect, disconnect as ytDisconnect, setOwnClient, uploadVideo, setThumbnail, type UploadMeta } from './youtube'
import { listModels, balance, checkKey, voices, speech, presetFor, providerList, freeQuota, agentPlan, searchesWeb, isFreeModel, splitModel, chatJson } from './ai'
import { estimateVideo, type AgentPlan } from './estimate'
import { PRESETS, resolvePreset, activePreset, FREE_FALLBACKS } from './presets'
import { writeWavBuffer } from './audio'
import { activate, recheck, licenseRequired, purchaseUrl } from './license'
import { startServer, fileUrl } from './server'
import { FriendlyError } from './ai'
import { installCrashLog, log, logDir } from './log'
import { Queue } from './queue'
import { piperState, installPiper, PIPER_VOICES } from './piper'
import { suggestions } from './topics'
import { postShort, type SocialPlatform } from './social'
import { socialCaption, parseCli } from './text'
import { PROMPTS } from './agents'

let win: BrowserWindow | null = null
let engine: Engine
let queue: Queue

// While the queue works or a project waits for the free limit to reset, Windows must not put the computer to sleep.
let awake = -1
function keepAwake(): void {
  const need = !!(queue?.busy() || engine?.waitingForQuota())
  if (need && awake < 0) awake = powerSaveBlocker.start('prevent-app-suspension')
  if (!need && awake >= 0) {
    powerSaveBlocker.stop(awake)
    awake = -1
  }
}

// Test and debug hooks (AGENT_STUDIO_SHOT, _AUTOTEST, _PROBE, window.__studio) work only in developer builds.
const DEBUG = !app.isPackaged

// One running copy only: two copies would write the same projects and settings at the same time.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()
else {
  installCrashLog()
  app.on('second-instance', (_e, argv) => {
    runCli(argv)
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
}

// Topics given on the command line (by a script or an AI agent) go to the queue and start on autopilot.
// The first launch reads its own arguments once the queue exists; later launches pass them here and quit.
let cliPending: string[] | null = null
function runCli(argv: string[]): void {
  const cmd = parseCli(argv.slice(1))
  if (!cmd) return
  if (!queue) {
    cliPending = argv
    return
  }
  queue.add(cmd.topics, cmd.defaults)
  void queue.start().catch((e) => send({ type: 'toast', level: 'error', text: (e as Error).message }))
  send({ type: 'toast', level: 'info', text: `Added to the queue: ${cmd.topics.length}` })
}

const musicDir = (): string => (app.isPackaged ? path.join(process.resourcesPath, 'music') : path.join(app.getAppPath(), 'resources', 'music'))

let lastStatus = ''
let afterDone = false
function send(e: EngineEvent): void {
  win?.webContents.send('engine', e)
  if (e.type === 'toast' && e.level === 'error') log('error', 'engine', e.text)
  if (DEBUG && process.env.AGENT_STUDIO_AUTOTEST && e.type === 'project') autotestStep(e.project)
}

// Automated end-to-end test: AGENT_STUDIO_AUTOTEST="topic" creates a project, approves every gate, and saves screenshots.
function snap(name: string): void {
  const dir = process.env.AGENT_STUDIO_AUTOTEST_DIR
  if (!dir || !win) return
  void win.webContents.capturePage().then((img) => fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG()))
}
function autotestStep(p: import('../shared/types').Project): void {
  const key = p.status + ':' + p.stages.map((s) => s.status[0]).join('')
  if (key === lastStatus) return
  lastStatus = key
  const review = p.stages.find((s) => s.status === 'review')
  const running = p.stages.find((s) => s.status === 'running')
  if (running) setTimeout(() => snap('run_' + running.id), 2500)
  if (p.status === 'review' && review) {
    setTimeout(() => snap('review_' + review.id), 2500)
    setTimeout(() => void engine.approve(p.id, review.id, review.id === 'angles' ? 0 : undefined), 5000)
  }
  if (p.status === 'done') {
    setTimeout(() => snap('done'), 2000)
    // AGENT_STUDIO_AUTOTEST_AFTER="Russian": also make that language version and export the edit timeline, then quit.
    const after = process.env.AGENT_STUDIO_AUTOTEST_AFTER
    if (after && !afterDone) {
      afterDone = true
      setTimeout(async () => {
        try {
          await engine.makeVersions(p.id, after.split(','))
          await engine.exportEdit(p.id)
          await engine.exportEdit(p.id, after.split(',')[0])
        } catch (e) {
          fs.writeFileSync(path.join(process.env.AGENT_STUDIO_AUTOTEST_DIR || '.', 'error.txt'), String((e as Error).stack))
        }
        snap('after')
        setTimeout(() => app.quit(), 3000)
      }, 3000)
      return
    }
    if (!after) setTimeout(() => app.quit(), 5000)
  }
  if (p.status === 'error') {
    fs.writeFileSync(path.join(process.env.AGENT_STUDIO_AUTOTEST_DIR || '.', 'error.txt'), JSON.stringify(p.stages.filter((s) => s.error), null, 1))
    setTimeout(() => snap('error'), 1500)
    setTimeout(() => app.quit(), 4000)
  }
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1480, height: 920, minWidth: 1180, minHeight: 760, show: false, autoHideMenuBar: true, backgroundColor: '#14171b', title: 'The Smartest Cat AI',
    icon,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false },
  })
  win.on('ready-to-show', () => win?.show())
  win.webContents.setWindowOpenHandler((d) => {
    if (/^https:\/\//.test(d.url)) void shell.openExternal(d.url)
    return { action: 'deny' }
  })
  // The window only ever shows the app itself: links open in the browser, never inside the app.
  win.webContents.on('will-navigate', (e, url) => {
    if (url === win?.webContents.getURL()) return
    e.preventDefault()
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
  })
  win.webContents.on('render-process-gone', (_e, d) => log('error', 'renderer', d.reason))
  if (!DEBUG) win.webContents.on('devtools-opened', () => win?.webContents.closeDevTools())
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else void win.loadFile(join(__dirname, '../renderer/index.html'))

  // Debug: AGENT_STUDIO_SHOT=<file.png> saves a screenshot after load and quits (used for automated UI checks).
  const shot = DEBUG ? process.env.AGENT_STUDIO_SHOT : undefined
  if (shot) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        if (process.env.AGENT_STUDIO_JS) {
          await win!.webContents.executeJavaScript(process.env.AGENT_STUDIO_JS).catch(() => {})
          await new Promise((r) => setTimeout(r, 900))
        }
        const img = await win!.webContents.capturePage()
        fs.writeFileSync(shot, img.toPNG())
        if (!process.env.AGENT_STUDIO_KEEP) app.quit()
      }, Number(process.env.AGENT_STUDIO_SHOT_DELAY || 3500))
    })
  }
}

// Free trial: without a licence the buyer may make exactly one short video (max 3 min, watermarked).
const licensed = async (): Promise<boolean> => !licenseRequired() || (await recheck()) === 'valid'

function handlers(): void {
  const h = (ch: string, fn: (...a: any[]) => any): void => {
    ipcMain.handle(ch, async (_e, ...args) => {
      try {
        return { ok: true, data: await fn(...args) }
      } catch (e) {
        if (!(e instanceof FriendlyError)) log('warn', ch, e)
        return { ok: false, error: (e as Error).message || String(e) }
      }
    })
  }
  // Every call that names a project must name a real one: an id like ".." must never reach a file path.
  const pid = (id: unknown): string => {
    if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id) || !engine.get(id)) throw new FriendlyError('Project not found.')
    return id
  }
  h('meta', () => ({ agents: AGENTS, stages: STAGES, version: app.getVersion(), licenseRequired: licenseRequired(), purchaseUrl: purchaseUrl(), debug: DEBUG, logDir: logDir() }))
  h('settings:get', () => publicSettings())
  h('settings:set', async (patch) => {
    const moving = patch && typeof patch.projectsDir === 'string' && patch.projectsDir !== projectsDir()
    if (moving && engine.list().some((p) => engine.isRunning(p.id))) throw new FriendlyError('Stop the running project first, then change the folder.')
    const s = update(patch)
    if (moving) {
      // New folder: the list now shows the projects that live there; the old ones stay on disk untouched.
      await startServer({ p: projectsDir(), music: musicDir() })
      engine.reload()
    }
    return s
  })
  h('logs:open', () => shell.openPath(logDir()))
  // Channel logo: copied into userData/brand, so the video still renders when the original file moves.
  h('brand:logo', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] })
    if (r.canceled || !r.filePaths[0]) return publicSettings()
    const src = r.filePaths[0]
    if (fs.statSync(src).size > 8 * 1024 * 1024) throw new FriendlyError('The logo file is too big (over 8 MB).')
    const ext = path.extname(src).toLowerCase().replace('.jpeg', '.jpg')
    fs.mkdirSync(brandDir(), { recursive: true })
    for (const f of fs.readdirSync(brandDir())) if (/^logo\./.test(f)) fs.unlinkSync(path.join(brandDir(), f))
    fs.copyFileSync(src, path.join(brandDir(), 'logo' + ext))
    return update({ brand: { logo: 'logo' + ext } })
  })
  h('brand:logoUrl', async () => {
    const b = publicSettings().brand
    if (!b.logo) return ''
    await startServer({ brand: brandDir() })
    return fileUrl('brand', b.logo) + '?v=' + fs.statSync(path.join(brandDir(), b.logo)).mtimeMs
  })
  h('key:check', (key: string, provider?: string) => checkKey(key, provider))
  h('models', (provider?: string) => listModels(provider))
  h('providers', () => providerList())
  h('voices', (model: string) => voices(model))
  // Short sample of a voice, returned as a WAV data URL for the renderer to play.
  h('voice:preview', async (model: string, voice: string, text: string) => {
    const r = await speech(model, voice, text.slice(0, 200))
    return 'data:audio/wav;base64,' + writeWavBuffer(r.pcm).toString('base64')
  })
  // One provider for the whole team: picks a model per agent from that provider's list.
  h('provider:preset', async (provider: string) => {
    const models = await presetFor(provider, AGENTS)
    const patch: Parameters<typeof update>[0] = { models }
    if (models.narrator) {
      const v = await voices(models.narrator).catch(() => [])
      if (v.length) patch.voice = v[0].id
    } else if (provider === 'openrouter') patch.voice = 'bram'
    const s = update(patch)
    return { settings: s, changed: Object.keys(models).filter((k) => models[k]) }
  })
  // Cost and requests of a video before it starts, for the current team.
  h('estimate', async (b: { minutes?: number; makeShort?: boolean; shorts?: number }) => {
    const plan: Partial<Record<string, AgentPlan>> = {}
    for (const a of AGENTS.filter((x) => x.usesModel)) plan[a.id] = await agentPlan(modelFor(a.id, a.defaultModel))
    const m = (id: string): string => modelFor(id as never, AGENTS.find((a) => a.id === id)!.defaultModel)
    return estimateVideo({
      minutes: Math.min(30, Math.max(1, Number(b?.minutes) || 6)), shorts: b?.makeShort ? Number(b.shorts) || 1 : 0,
      webResearch: searchesWeb(m('researcher')), frugal: isFreeModel(m('producer')), localVoice: splitModel(m('narrator')).p.id === 'piper', plan,
    })
  })
  // Topic finder, step 1: YouTube search suggestions (free, about a second).
  h('topics:find', async (seed: string, language: string) => {
    const t0 = Date.now()
    log('info', 'topics', `find "${String(seed).slice(0, 40)}" ${language}`)
    const searches = await suggestions(String(seed ?? ''), String(language || 'English'))
    log('info', 'topics', `${searches.length} searches in ${Date.now() - t0} ms`)
    if (!searches.length) throw new FriendlyError('YouTube has no search suggestions for this word. Try a shorter or more common word.')
    return searches
  })
  // Step 2: the producer turns the most searched phrases into video topics (one request; free models can take a minute).
  h('topics:ideas', async (seed: string, language: string, searches: { q: string; score: number }[]) => {
    const missing = engine.preflight()
    if (missing) throw new FriendlyError(missing)
    const prod = AGENTS.find((a) => a.id === 'producer')!
    const m = modelFor('producer', prod.defaultModel)
    const list = (Array.isArray(searches) ? searches : []).slice(0, 40).map((x) => `${String(x.q).slice(0, 120)} (${Number(x.score) || 0})`).join(String.fromCharCode(10))
    send({ type: 'agent', agent: 'producer', state: 'thinking', label: 'Finding topics' })
    const t0 = Date.now()
    try {
      return await chatJson({ model: m, fallbacks: isFreeModel(m) ? FREE_FALLBACKS.text ?? [] : prod.fallbacks, system: PROMPTS.topics, user: `Narration language: ${String(language || 'English')}
Seed word: ${String(seed ?? '').slice(0, 80)}

SEARCHES (score):
${list}`, maxTokens: 2000, temperature: 0.6, retries: 3 },
        (v) => (Array.isArray(v.ideas) ? v.ideas : []).map((i: any) => ({ topic: String(i.topic ?? '').trim().slice(0, 200), why: String(i.why ?? ''), searches: (i.searches ?? []).map(String).slice(0, 3) })).filter((i: any) => i.topic.length >= 8),
        () => {})
    } finally {
      log('info', 'topics', `ideas from ${m} in ${Date.now() - t0} ms`)
      send({ type: 'agent', agent: 'producer', state: 'idle' })
    }
  })
  // Free voice on this computer (Piper): which voices are downloaded, and download one (engine + voice).
  h('piper:state', () => ({ ...piperState(), list: PIPER_VOICES.map(({ language, speaker, licence, bytes }) => ({ language, speaker, licence, mb: Math.round(bytes / 1e6) })) }))
  h('piper:install', async (language: string) => {
    // Progress as a toast every 25% (the download is 85-135 MB the first time).
    let last = -1
    await installPiper(String(language), (label, f) => {
      const step = Math.floor(f * 4)
      if (step === last) return
      last = step
      send({ type: 'toast', level: 'info', text: `Downloading ${label}: ${step * 25}%` })
    })
    return piperState()
  })
  h('balance', () => balance())
  h('freeQuota', () => freeQuota())
  // Ready-made teams (free / cheap / best quality).
  h('presets', () => {
    const cur = Object.fromEntries(AGENTS.map((a) => [a.id, modelFor(a.id, '')]))
    return { list: PRESETS.map(({ id, name, description }) => ({ id, name, description })), active: activePreset(cur, AGENTS) }
  })
  h('preset:apply', async (id: string) => {
    const r = await resolvePreset(String(id), AGENTS)
    return { settings: update({ models: r.models, voice: r.voice }), replaced: r.replaced }
  })
  h('license:activate', (key: string) => activate(key))
  h('license:check', () => recheck())
  h('projects', () => engine.list())
  // Queue of topics (autopilot). Needs a licence: the trial is one video.
  h('queue:get', () => queue.state())
  h('queue:add', (topics: string[], defaults) => queue.add(Array.isArray(topics) ? topics : [], defaults))
  h('queue:defaults', (d) => queue.setDefaults(d ?? {}))
  h('queue:remove', (id: string) => queue.remove(String(id)))
  h('queue:clear', () => queue.clearFinished())
  h('queue:start', () => queue.start())
  h('queue:pause', () => queue.pause())
  h('project:create', async (brief, budget) => {
    if (await licensed()) return engine.create(brief, budget)
    if (trialProjectId()) throw new Error('The free trial video is already made. Buy a licence to make more videos.')
    const p = engine.create({ ...brief, minutes: Math.min(3, Number(brief.minutes) || 2) }, budget, true)
    setTrialProject(p.id)
    return p
  })
  h('project:start', async (id) => {
    pid(id)
    if (!(await licensed()) && id !== trialProjectId()) throw new FriendlyError('Activate your licence first (Settings → Licence).')
    const missing = engine.preflight()
    if (missing) throw new FriendlyError(missing)
    void engine.start(id)
  })
  h('update:state', () => updateState())
  h('update:install', () => installUpdate())
  h('youtube:connect', () => ytConnect())
  h('youtube:disconnect', () => ytDisconnect())
  h('youtube:client', (id: string, secret: string) => setOwnClient(id, secret))
  h('youtube:defaults', (id: string, language?: string) => engine.youtubeDefaults(pid(id), language ? String(language) : undefined))
  // which: 'video', 'short', 'short2'…'short5'; language: a finished language version (or the original)
  h('youtube:upload', async (id: string, which: string, meta: UploadMeta, language?: string) => {
    pid(id)
    if (!/^(video|short[2-5]?)$/.test(String(which))) throw new FriendlyError('Unknown video.')
    const lang = language ? String(language) : undefined
    const file = engine.mediaFile(id, which, lang)
    const key = lang ? `${which}:${lang}` : which
    const ev = (e: Omit<Extract<EngineEvent, { type: 'youtube' }>, 'type' | 'projectId' | 'which'>): void => send({ type: 'youtube', projectId: id, which: key, ...e })
    try {
      ev({ stage: 'upload', progress: 0 })
      const vid = await uploadVideo(file, meta, (f) => ev({ stage: 'upload', progress: f }))
      const url = which === 'video' ? `https://youtu.be/${vid}` : `https://youtube.com/shorts/${vid}`
      let message: string | undefined
      if (which === 'video') {
        ev({ stage: 'thumbnail', progress: 1 })
        try { message = (await setThumbnail(vid, engine.mediaFile(id, 'thumb', lang))) ?? undefined } catch { /* no thumbnail */ }
      }
      engine.setYoutube(id, which, url, lang)
      ev({ stage: 'done', progress: 1, url, message })
      return { url, message }
    } catch (e) {
      ev({ stage: 'error', message: (e as Error).message })
      throw e
    }
  })
  const stageOk = (s: unknown): StageId => {
    if (!STAGES.some((x) => x.id === s)) throw new FriendlyError('Unknown stage.')
    return s as StageId
  }
  h('project:stop', (id) => engine.stop(pid(id)))
  // The skill file for AI agents (Claude Code and others): shown in Explorer so the buyer can copy it to their agent.
  h('agentSkill:show', () => {
    const f = app.isPackaged ? path.join(process.resourcesPath, 'agent-skill', 'SKILL.md') : path.join(app.getAppPath(), 'resources', 'agent-skill', 'SKILL.md')
    if (!fs.existsSync(f)) throw new FriendlyError('The agent skill file is missing. Reinstall the app.')
    shell.showItemInFolder(f)
  })
  // A Short to TikTok and/or Instagram Reels through Upload-Post. Progress comes as 'social' events.
  h('social:post', async (id: string, which: string, platforms: string[], caption?: string, language?: string) => {
    pid(id)
    if (!/^short[2-5]?$/.test(String(which))) throw new FriendlyError('Only Shorts can be posted to TikTok and Instagram.')
    const pls = (Array.isArray(platforms) ? platforms : []).filter((x): x is SocialPlatform => x === 'tiktok' || x === 'instagram')
    const lang = language ? String(language) : undefined
    const d = engine.youtubeDefaults(id, lang)
    const title = d.shorts.find((x) => x.which === which)?.title ?? d.titles[0] ?? ''
    const text = typeof caption === 'string' && caption.trim() ? caption.trim() : socialCaption(title, d.tags)
    const key = (lang ? `${which}:${lang}` : which)
    const ev = (state: string, extra: object = {}): void => send({ type: 'social', projectId: id, which: key, state, ...extra })
    const up = getUploadPost()
    try {
      const res = await postShort({ key: up.key, user: up.user, file: engine.mediaFile(id, which, lang), caption: text, platforms: pls, onState: (st) => ev(st) })
      for (const r of res) if (r.ok) engine.setSocial(id, which, r.platform, r.url || 'posted', lang)
      ev('done', { results: res })
      return res
    } catch (e) {
      ev('error', { message: (e as Error).message })
      throw e
    }
  })
  // The finished video in other narration languages (runs in the background; errors come as toasts).
  h('project:versions', (id, langs: string[]) => {
    engine.makeVersions(pid(id), Array.isArray(langs) ? langs : []).catch((e) => send({ type: 'toast', level: 'error', text: (e as Error).message }))
  })
  h('project:approve', (id, stage, payload) => engine.approve(pid(id), stageOk(stage), payload))
  h('project:redo', (id, stage) => engine.redo(pid(id), stageOk(stage)))
  h('project:budget', (id, usd) => engine.setBudget(pid(id), usd))
  h('project:delete', (id) => engine.remove(pid(id)))
  h('project:replaceAsset', (id, blockId, query, ai) => engine.replaceAsset(pid(id), String(blockId), String(query ?? ''), !!ai))
  h('project:open', (id) => shell.openPath(engine.dir(pid(id))))
  h('project:export', async (id, language?: string) => {
    const dir = await engine.exportEdit(pid(id), language ? String(language) : undefined)
    void shell.openPath(dir)
    return dir
  })
  h('project:fileUrl', async (id, rel) => {
    pid(id)
    const r = String(rel ?? '')
    if (!r || path.isAbsolute(r) || r.split(/[\\/]/).includes('..')) throw new FriendlyError('File not found.')
    await startServer({ p: projectsDir(), music: musicDir() })
    return fileUrl('p', `${id}/${r}`)
  })
  h('pickFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'] })
    return r.canceled ? null : r.filePaths[0]
  })
  h('openExternal', (url: string) => (/^https:\/\//.test(url) ? shell.openExternal(url) : null))
}

app.whenReady().then(async () => {
  if (!gotLock) return
  if (DEBUG && process.env.AGENT_STUDIO_PROBE) {
    const { chat } = await import('./ai')
    try {
      const r = await chat({ model: 'perplexity/sonar', fallbacks: ['perplexity/sonar-pro'], system: 'Answer with JSON only: {"sources":[{"title":"","url":""}]}', user: 'Six sources about Titanic lookout binoculars.', maxTokens: 6000, temperature: 0.2 })
      console.error('[probe ok]', r.text.length, r.usd)
    } catch (e) {
      console.error('[probe err]', (e as Error).message)
    }
    app.quit()
    return
  }
  electronApp.setAppUserModelId('ai.thesmartestcat.app')
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))
  // No application menu in the shipped app: its hidden View menu would open the developer tools (Ctrl+Shift+I).
  if (!DEBUG) Menu.setApplicationMenu(null)
  // The page never needs the camera, microphone, location or notifications.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'clipboard-sanitized-write'))
  await startServer({ p: projectsDir(), music: musicDir(), brand: brandDir() })
  engine = new Engine(send, musicDir())
  queue = new Queue(engine, (q) => {
    send({ type: 'queue', queue: q })
    keepAwake()
  }, licensed)
  engine.onSettled = (): void => {
    keepAwake()
    queue.tick().catch((e) => send({ type: 'toast', level: 'error', text: (e as Error).message }))
  }
  handlers()
  createWindow()
  initUpdater(send)
  // Command line topics (see runCli) once the window can show the toast.
  win!.webContents.once('did-finish-load', () => setTimeout(() => runCli(cliPending ?? process.argv), 1500))
  if (DEBUG && process.env.AGENT_STUDIO_AUTOTEST) {
    win!.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        const prev = process.env.AGENT_STUDIO_AUTOTEST_RESUME ? engine.list()[0] : undefined
        if (prev && process.env.AGENT_STUDIO_AUTOTEST_REDO) return void engine.redo(prev.id, process.env.AGENT_STUDIO_AUTOTEST_REDO as import('../shared/types').StageId)
        if (prev) return void engine.start(prev.id)
        // AGENT_STUDIO_AUTOTEST_QUEUE=1: the same test through the queue (autopilot, no review gates).
        if (process.env.AGENT_STUDIO_AUTOTEST_QUEUE) {
          queue.add([process.env.AGENT_STUDIO_AUTOTEST!], { minutes: Number(process.env.AGENT_STUDIO_AUTOTEST_MIN || 1), language: process.env.AGENT_STUDIO_AUTOTEST_LANG || 'English', makeShort: true, shorts: Number(process.env.AGENT_STUDIO_AUTOTEST_SHORTS || 1), budget: Number(process.env.AGENT_STUDIO_AUTOTEST_BUDGET || 0.25) })
          return void queue.start().catch((e) => fs.writeFileSync(path.join(process.env.AGENT_STUDIO_AUTOTEST_DIR || '.', 'error.txt'), String(e)))
        }
        const p = engine.create({ topic: process.env.AGENT_STUDIO_AUTOTEST!, minutes: Number(process.env.AGENT_STUDIO_AUTOTEST_MIN || 1), language: 'English', audience: 'Curious adults', tone: 'Calm documentary', format: 'documentary', makeShort: true, voice: 'bram' }, Number(process.env.AGENT_STUDIO_AUTOTEST_BUDGET || 0.25))
        void engine.start(p.id)
      }, 2500)
    })
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  for (const p of engine?.list() ?? []) engine.stop(p.id)
  app.quit()
})
```

---

## src/main/license.ts

```ts
import os from 'node:os'
import crypto from 'node:crypto'
import { execSync } from 'node:child_process'
import { getLicenseKey, licenseState, setLicenseState, update } from './settings'
import { LICENSE_ENDPOINT, PURCHASE_URL } from './config'

// Licence check against our own small server (license-server/worker.js), which talks to Whop.
// No licence endpoint configured = developer build: the licence screen is skipped.

export function hwid(): string {
  let id = ''
  try {
    id = execSync('reg query HKLM\\SOFTWARE\\Microsoft\\Cryptography /v MachineGuid', { encoding: 'utf8', windowsHide: true }).split('REG_SZ').pop()!.trim()
  } catch {
    id = os.hostname() + os.cpus()[0]?.model + os.totalmem()
  }
  return crypto.createHash('sha256').update('agent-studio:' + id).digest('hex').slice(0, 32)
}

const REASONS: Record<string, string> = {
  unknown_key: 'This licence key was not found. Copy it again from your Whop orders.',
  membership_inactive: 'This licence is not active (cancelled or expired).',
  bound_to_another_machine: 'This key is already used on another computer. Reset it in your Whop orders, then try again.',
  whop_unavailable: 'The licence service is busy. Try again in a minute.',
  bad_request: 'The licence key looks wrong.',
}

export function licenseRequired(): boolean {
  return !!LICENSE_ENDPOINT
}

// transient = no answer from the service (offline, timeout, Whop busy): the stored state is left as it was.
export async function activate(key: string): Promise<{ ok: boolean; message: string; transient?: boolean }> {
  if (!LICENSE_ENDPOINT) {
    setLicenseState('dev', '')
    return { ok: true, message: 'Developer build: no licence needed.' }
  }
  let j: { valid: boolean; reason?: string }
  try {
    const r = await fetch(LICENSE_ENDPOINT.replace(/\/$/, '') + '/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: key.trim(), hwid: hwid() }), signal: AbortSignal.timeout(20000) })
    j = (await r.json()) as { valid: boolean; reason?: string }
  } catch {
    return { ok: false, transient: true, message: 'No connection to the licence service. Check your internet.' }
  }
  if (j.valid) {
    update({ licenseKey: key })
    setLicenseState('valid', '…' + key.trim().slice(-4), hwid())
    return { ok: true, message: 'Licence activated. Thank you!' }
  }
  if (j.reason === 'whop_unavailable' || j.reason === 'not_configured') return { ok: false, transient: true, message: REASONS.whop_unavailable }
  setLicenseState('invalid', '…' + key.trim().slice(-4))
  return { ok: false, message: REASONS[j.reason ?? ''] ?? 'This licence key is not valid.' }
}

// Weekly re-check. Without an answer from the service the app keeps working for 14 days after the last good check
// (checkedAt changes only on a definite answer, so a failed check does not restart or end the 14 days).
export async function recheck(): Promise<'valid' | 'invalid' | 'dev' | 'none'> {
  if (!LICENSE_ENDPOINT) return 'dev'
  const st = licenseState()
  const key = getLicenseKey()
  if (!key) return 'none'
  const age = Date.now() - st.checkedAt
  if (st.status === 'valid' && age >= 0 && age < 7 * 864e5) return 'valid'
  const r = await activate(key)
  if (r.ok) return 'valid'
  if (r.transient && st.status === 'valid' && age >= 0 && age < 14 * 864e5) return 'valid'
  return 'invalid'
}

export const purchaseUrl = (): string => PURCHASE_URL
```

---

## src/main/log.ts

```ts
import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'

// Error log for support: userData/logs/app.log, one line per event, rotated at 2 MB (one old file kept).
// API keys never reach this file: messages pass through redact().
const MAX = 2 * 1024 * 1024
let dir = ''

export const logDir = (): string => {
  if (!dir) dir = path.join(app.getPath('userData'), 'logs')
  return dir
}

const redact = (s: string): string =>
  s.replace(/sk-[A-Za-z0-9_-]{16,}/g, 'sk-…').replace(/(Bearer|key=|token=)\s*[A-Za-z0-9._-]{12,}/gi, '$1 …').replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza…')

export function log(level: 'info' | 'warn' | 'error', where: string, msg: unknown): void {
  try {
    const d = logDir()
    fs.mkdirSync(d, { recursive: true })
    const f = path.join(d, 'app.log')
    if (fs.existsSync(f) && fs.statSync(f).size > MAX) fs.renameSync(f, path.join(d, 'app.old.log'))
    const text = msg instanceof Error ? msg.stack || msg.message : typeof msg === 'string' ? msg : JSON.stringify(msg)
    fs.appendFileSync(f, `${new Date().toISOString()} ${level.toUpperCase()} [${where}] ${redact(String(text)).slice(0, 4000)}\n`)
  } catch {
    /* logging must never break the app */
  }
}

export function installCrashLog(): void {
  log('info', 'app', `start ${app.getVersion()} ${process.platform} ${process.arch} electron ${process.versions.electron}`)
  process.on('uncaughtException', (e) => log('error', 'uncaught', e))
  process.on('unhandledRejection', (e) => log('error', 'unhandled', e))
}
```

---

## src/main/piper.ts

```ts
import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn, execFile } from 'node:child_process'

// Piper: a free voice that runs on this computer (no internet after the first download, no request limit).
// The engine (MIT licence, rhasspy/piper 2023.11.14-2, Windows build) and one voice per language are downloaded
// on first use into userData/piper and checked against their known size and checksum.
// Only voices whose recordings may be used commercially are offered (CC0, public domain, Apache 2.0); the other
// Piper voices are trained on non-commercial data and are left out on purpose.

export interface PiperVoice { language: string; id: string; path: string; bytes: number; md5: string; jsonMd5: string; licence: string; speaker: string }

const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/'
export const PIPER_VOICES: PiperVoice[] = [
  { language: 'English', id: 'en_US-john-medium', path: 'en/en_US/john/medium/', bytes: 63531379, md5: '70480857f21f2560f3a232722023b36d', jsonMd5: 'f2d04611b498e14d394385d1ec8a2d2d', licence: 'public domain', speaker: 'John (male, US)' },
  { language: 'Spanish', id: 'es_MX-claude-high', path: 'es/es_MX/claude/high/', bytes: 63122309, md5: 'cb1966e0ff20ca3aa010f6c9a0ce296a', jsonMd5: '36882201922fabb409f18d284af3eddd', licence: 'Apache 2.0', speaker: 'Claude (male, Mexico)' },
  { language: 'German', id: 'de_DE-thorsten-high', path: 'de/de_DE/thorsten/high/', bytes: 113895201, md5: '256505fe58fb8b9d6ed78b83f6b8a9d2', jsonMd5: 'e81686e00a9d825e2488ead660bec6fd', licence: 'CC0', speaker: 'Thorsten (male)' },
  { language: 'Russian', id: 'ru_RU-denis-medium', path: 'ru/ru_RU/denis/medium/', bytes: 63221984, md5: '0fdddcfaf23c01e9804bab8004e7d725', jsonMd5: 'f4932d114829349b68007cbf4ee5147e', licence: 'CC0', speaker: 'Denis (male)' },
  { language: 'Portuguese', id: 'pt_BR-faber-medium', path: 'pt/pt_BR/faber/medium/', bytes: 63221984, md5: '9bf6f0670e3651512a786434bd0a6efe', jsonMd5: 'ab7990a354da6eca95f2f259f8f6464a', licence: 'CC0', speaker: 'Faber (male, Brazil)' },
  { language: 'Italian', id: 'it_IT-paola-medium', path: 'it/it_IT/paola/medium/', bytes: 63221984, md5: 'a30ce2075673dad72e1b80847ba47543', jsonMd5: 'f1cd952cef30216fe657e162f3404512', licence: 'CC0', speaker: 'Paola (female)' },
]

const ENGINE = { url: 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip', bytes: 22477236, sha256: '' }

// espeak (inside the engine) cannot open its data under a path with non-ASCII characters, e.g. a Windows user
// named in Cyrillic. Then everything goes to C:\\ProgramData\\SmartestCatAI\\piper instead, and an earlier
// download under the user folder is moved there once.
const ascii = (x: string): boolean => /^[\x20-\x7e]*$/.test(x)
let rootDir = ''
function root(): string {
  if (rootDir) return rootDir
  const own = path.join(app.getPath('userData'), 'piper')
  rootDir = own
  if (!ascii(own)) {
    const shared = path.join(process.env.ProgramData || 'C:\\ProgramData', 'SmartestCatAI', 'piper')
    try {
      if (!ascii(shared)) throw new Error('non-ASCII')
      fs.mkdirSync(path.dirname(shared), { recursive: true })
      if (fs.existsSync(own) && !fs.existsSync(shared)) fs.renameSync(own, shared)
      fs.mkdirSync(shared, { recursive: true })
      rootDir = shared
    } catch {
      rootDir = own
    }
  }
  return rootDir
}
const exe = (): string => path.join(root(), 'piper', 'piper.exe')
const voiceFile = (v: PiperVoice): string => path.join(root(), 'voices', v.id + '.onnx')
export const piperVoice = (language: string): PiperVoice | undefined => PIPER_VOICES.find((v) => v.language === language)

export function piperState(): { engine: boolean; voices: Record<string, boolean> } {
  return { engine: fs.existsSync(exe()), voices: Object.fromEntries(PIPER_VOICES.map((v) => [v.language, fs.existsSync(voiceFile(v)) && fs.existsSync(voiceFile(v) + '.json')])) }
}

async function download(url: string, out: string, bytes: number, onProgress?: (f: number) => void, signal?: AbortSignal): Promise<void> {
  const r = await fetch(url, { signal, redirect: 'follow' })
  if (!r.ok || !r.body) throw new Error(`Download failed (${r.status}): ${url}`)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const tmp = out + '.part'
  const f = fs.createWriteStream(tmp)
  let got = 0
  try {
    for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
      got += chunk.length
      if (!f.write(chunk)) await new Promise<void>((res) => f.once('drain', () => res()))
      onProgress?.(Math.min(1, got / bytes))
    }
    await new Promise<void>((res, rej) => f.end((e?: Error | null) => (e ? rej(e) : res())))
  } catch (e) {
    f.destroy()
    fs.rmSync(tmp, { force: true })
    throw e
  }
  if (bytes && fs.statSync(tmp).size !== bytes) {
    fs.rmSync(tmp, { force: true })
    throw new Error('The download was incomplete. Try again.')
  }
  fs.renameSync(tmp, out)
}

const run = (file: string, args: string[]): Promise<void> =>
  new Promise((res, rej) => execFile(file, args, { windowsHide: true }, (e) => (e ? rej(e) : res())))

// Windows' own tar by full path: a plain 'tar' can resolve to the GNU tar that ships with Git, which reads 'C:' as a
// remote host and fails. PowerShell's Expand-Archive is the fallback on systems without tar.exe (before Windows 10 1803).
async function unzip(zip: string, dir: string): Promise<void> {
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
  if (fs.existsSync(tar)) {
    try {
      return await run(tar, ['-xf', zip, '-C', dir])
    } catch {
      /* fall through to PowerShell */
    }
  }
  const q = (x: string): string => "'" + x.replace(/'/g, "''") + "'"
  await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath ${q(zip)} -DestinationPath ${q(dir)} -Force`])
}

// Voices trained with Piper 1.5 list a few two-letter vowel clusters (aɪ, aʊ…) that the 2023 engine refuses to load.
// The engine never produces them (it reads one letter at a time) and the training statistics show the Russian,
// Portuguese and Italian recordings practically never used them, so they are dropped from the voice's settings.
function fitOldEngine(json: string): void {
  const d = JSON.parse(fs.readFileSync(json, 'utf8'))
  const map: Record<string, number[]> = d.phoneme_id_map ?? {}
  const long = Object.keys(map).filter((k) => Array.from(k).length > 1)
  if (!long.length && !d.vowel_clusters) return
  for (const k of long) delete map[k]
  delete d.vowel_clusters
  fs.writeFileSync(json, JSON.stringify(d))
}

const hash = (algo: 'md5' | 'sha256', f: string): string => crypto.createHash(algo).update(fs.readFileSync(f)).digest('hex')

// Engine plus the voice for one language. Safe to call before every line: it only downloads what is missing.
export async function installPiper(language: string, onProgress?: (label: string, f: number) => void, signal?: AbortSignal): Promise<PiperVoice> {
  const v = piperVoice(language)
  if (!v) throw new Error(`The free voice on this computer does not speak ${language} yet. Pick another narrator in Settings.`)
  if (!fs.existsSync(exe())) {
    const zip = path.join(root(), 'piper_windows_amd64.zip')
    await download(ENGINE.url, zip, ENGINE.bytes, (f) => onProgress?.('the voice engine', f), signal)
    if (ENGINE.sha256 && hash('sha256', zip) !== ENGINE.sha256) {
      fs.rmSync(zip, { force: true })
      throw new Error('The voice engine download did not match its checksum. Try again.')
    }
    await unzip(zip, root())
    fs.rmSync(zip, { force: true })
    if (!fs.existsSync(exe())) throw new Error('The voice engine could not be unpacked.')
  }
  const onnx = voiceFile(v)
  if (!fs.existsSync(onnx) || !fs.existsSync(onnx + '.json')) {
    await download(HF + v.path + v.id + '.onnx.json', onnx + '.json', 0, undefined, signal)
    await download(HF + v.path + v.id + '.onnx', onnx, v.bytes, (f) => onProgress?.(v.speaker, f), signal)
    if (hash('md5', onnx) !== v.md5 || hash('md5', onnx + '.json') !== v.jsonMd5) {
      fs.rmSync(onnx, { force: true })
      fs.rmSync(onnx + '.json', { force: true })
      throw new Error('The voice download did not match its checksum. Try again.')
    }
  }
  fitOldEngine(onnx + '.json')
  return v
}

// One line of narration: raw 16-bit mono PCM at the voice's own sample rate.
export async function piperSpeak(language: string, text: string, signal?: AbortSignal): Promise<{ pcm: Buffer; rate: number }> {
  const v = await installPiper(language, undefined, signal)
  const onnx = voiceFile(v)
  const rate = Number(JSON.parse(fs.readFileSync(onnx + '.json', 'utf8'))?.audio?.sample_rate) || 22050
  return new Promise((res, rej) => {
    const p = spawn(exe(), ['--model', onnx, '--espeak_data', path.join(path.dirname(exe()), 'espeak-ng-data'), '--output_raw', '--sentence_silence', '0.25'], { windowsHide: true, cwd: path.dirname(exe()) })
    const out: Buffer[] = []
    let err = ''
    const stop = (): void => {
      p.kill()
    }
    signal?.addEventListener('abort', stop, { once: true })
    p.stdout.on('data', (d: Buffer) => out.push(d))
    p.stderr.on('data', (d: Buffer) => (err = (err + d.toString()).slice(-2000)))
    p.on('error', rej)
    p.on('close', (code) => {
      signal?.removeEventListener('abort', stop)
      const pcm = Buffer.concat(out)
      if (signal?.aborted) return rej(new Error('Stopped.'))
      if (code !== 0 || pcm.length < 2000) return rej(new Error('The voice on this computer failed: ' + (err.trim().split('\n').pop() || `exit ${code}`)))
      res({ pcm, rate })
    })
    // One line of text in, one paragraph of audio out. Line breaks would split it into separate utterances.
    p.stdin.end(text.replace(/\s+/g, ' ').trim() + '\n', 'utf8')
  })
}
```

---

## src/main/presets.ts

```ts
import type { AgentId, AgentInfo, ModelInfo } from '../shared/types'
import { listModels } from './ai'

// Ready-made teams: one click sets a model for every agent. All three run on one OpenRouter key.
// Model ids checked against the live OpenRouter list on 28 Nov 2026; when OpenRouter renames or removes a model,
// applyPreset() swaps in another model of the same kind (and, for the free team, another free model).
export interface Preset {
  id: 'free' | 'cheap' | 'quality'
  name: string
  description: string
  models: Partial<Record<AgentId, string>>   // '' = the agent's default model
  voice: string
}

export const PRESETS: Preset[] = [
  {
    id: 'free', name: 'Free',
    description: 'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.',
    models: {
      producer: 'nvidia/nemotron-3-ultra-550b-a55b:free', researcher: 'baidu/ernie-5.5-flash-preview:free', writer: 'nvidia/nemotron-3-ultra-550b-a55b:free',
      factchecker: 'baidu/ernie-5.5-flash-preview:free', storyboarder: 'baidu/ernie-5.5-flash-preview:free', archivist: 'nvidia/nemotron-3.5-super-vl:free',
      artist: 'recraft/recraft-v4.1-flash-v2:free', narrator: 'heygen/heygen-voice-1-turbo:free', inspector: 'nvidia/nemotron-3.5-super-vl:free',
      packager: 'baidu/ernie-5.5-flash-preview:free',
    },
    voice: 'bram',
  },
  {
    id: 'cheap', name: 'Cheap',
    description: 'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.',
    models: { producer: '', researcher: '', writer: '', factchecker: '', storyboarder: '', archivist: '', artist: '', narrator: '', inspector: '', packager: '' },
    voice: 'bram',
  },
  {
    id: 'quality', name: 'Best quality',
    description: 'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.',
    models: {
      producer: 'anthropic/claude-sonnet-5.5', researcher: 'perplexity/sonar-pro', writer: 'anthropic/claude-sonnet-5.5',
      factchecker: 'google/gemini-3.8-flash', storyboarder: 'google/gemini-3.8-flash', archivist: 'google/gemini-3.8-flash',
      artist: 'google/gemini-3.1-flash-image', narrator: 'elevenlabs/eleven-v3', inspector: 'google/gemini-3.8-flash',
      packager: 'anthropic/claude-sonnet-5.5',
    },
    voice: 'george',
  },
]

// Fallbacks for free models: only free ones, so a busy free model never falls back to a paid one.
export const FREE_FALLBACKS: Record<string, string[]> = {
  text: ['baidu/ernie-5.5-flash-preview:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free'],
  search: ['baidu/ernie-5.5-flash-preview:free', 'openrouter/free'],
  vision: ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free', 'openrouter/free'],
}

const free = (m: ModelInfo): boolean => /:free$/.test(m.id) || (m.promptUsd === 0 && m.completionUsd === 0)
function fits(m: ModelInfo, kind: AgentInfo['kind']): boolean {
  if (kind === 'image') return m.outputs.includes('image')
  if (kind === 'speech') return m.outputs.includes('speech')
  return m.outputs.includes('text') && (kind !== 'vision' || m.vision)
}

// Models and voice to store for a preset; a model missing from today's list is replaced by one of the same kind.
export async function resolvePreset(id: string, agents: AgentInfo[]): Promise<{ models: Record<string, string>; voice: string; replaced: string[] }> {
  const p = PRESETS.find((x) => x.id === id)
  if (!p) throw new Error('Unknown preset.')
  const list = await listModels()
  const models: Record<string, string> = {}
  const replaced: string[] = []
  for (const a of agents.filter((x) => x.usesModel)) {
    const want = p.models[a.id] ?? ''
    if (!want || list.some((m) => m.id === want)) {
      models[a.id] = want
      continue
    }
    const alt = list.filter((m) => fits(m, a.kind) && (p.id !== 'free' || free(m)) && !/:batch$/.test(m.id) && (a.kind !== 'search' || p.id === 'free' || m.id.startsWith('perplexity/')))
    models[a.id] = alt[0]?.id ?? ''
    replaced.push(a.id)
  }
  // The narrator's voice must exist for the chosen voice model.
  const nm = list.find((m) => m.id === (models.narrator || agents.find((a) => a.id === 'narrator')!.defaultModel))
  const voice = nm?.voices?.length && !nm.voices.includes(p.voice) ? nm.voices[0] : p.voice
  return { models, voice, replaced }
}

// Which preset matches the current settings (null = the user picked models by hand).
export function activePreset(current: Partial<Record<AgentId, string>>, agents: AgentInfo[]): string | null {
  for (const p of PRESETS) {
    if (agents.filter((a) => a.usesModel).every((a) => (current[a.id] || '') === (p.models[a.id] || '') || (!(p.models[a.id] || '') && current[a.id] === a.defaultModel))) return p.id
  }
  return null
}
```

---

## src/main/queue.ts

```ts
import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { Project, QueueDefaults, QueueItem, QueueState } from '../shared/types'
import type { Engine } from './engine'
import { log } from './log'
import { publicSettings } from './settings'

// Queue of topics: the team makes them one after another on autopilot (it picks the first angle and accepts its
// own reviews). A project that hits the free daily limit waits for the reset; the queue waits with it.
// Saved in userData/queue.json, so a closed app picks the queue up again (paused) on the next start.

const file = (): string => path.join(app.getPath('userData'), 'queue.json')

const DEFAULTS: QueueDefaults = { minutes: 6, language: 'English', makeShort: true, shorts: 1, budget: 3, audience: 'Curious adults who like history and true stories', tone: 'Calm, serious documentary' }

export class Queue {
  private st: QueueState = { items: [], running: false, defaults: { ...DEFAULTS } }

  constructor(private engine: Engine, private emit: (q: QueueState) => void, private canRun: () => Promise<boolean>) {
    try {
      const saved = JSON.parse(fs.readFileSync(file(), 'utf8')) as QueueState
      this.st = { items: Array.isArray(saved.items) ? saved.items : [], running: false, defaults: { ...DEFAULTS, ...(saved.defaults ?? {}) } }
    } catch {
      /* first run */
    }
  }

  state(): QueueState {
    const working = this.st.items.find((i) => i.status === 'working')
    const p = working?.projectId ? this.engine.get(working.projectId) : undefined
    return { ...this.st, resumeAt: p?.resumeAt }
  }

  private save(): void {
    const tmp = file() + '.tmp'
    fs.writeFileSync(tmp, JSON.stringify(this.st, null, 1))
    fs.renameSync(tmp, file())
    this.emit(this.state())
  }

  add(topics: string[], defaults?: Partial<QueueDefaults>): QueueState {
    if (defaults) this.setDefaults(defaults, false)
    const clean = topics.map((t) => String(t).replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 8).slice(0, 100)
    for (const topic of clean) this.st.items.push({ id: crypto.randomBytes(4).toString('hex'), topic: topic.slice(0, 300), status: 'waiting' })
    this.save()
    return this.state()
  }

  setDefaults(d: Partial<QueueDefaults>, save = true): QueueState {
    const x = { ...this.st.defaults, ...d }
    x.minutes = Math.min(30, Math.max(1, Math.round(Number(x.minutes) || 6)))
    x.shorts = Math.min(5, Math.max(1, Math.round(Number(x.shorts) || 1)))
    x.budget = Math.min(1000, Math.max(0.1, Number(x.budget) || 3))
    x.makeShort = !!x.makeShort
    this.st.defaults = x
    if (save) this.save()
    return this.state()
  }

  remove(id: string): QueueState {
    this.st.items = this.st.items.filter((i) => i.id !== id || i.status === 'working')
    this.save()
    return this.state()
  }

  clearFinished(): QueueState {
    this.st.items = this.st.items.filter((i) => i.status === 'waiting' || i.status === 'working')
    this.save()
    return this.state()
  }

  async start(): Promise<QueueState> {
    this.st.running = true
    this.save()
    await this.tick()
    return this.state()
  }

  pause(): QueueState {
    this.st.running = false
    this.save()
    return this.state()
  }

  // Called after every run of any project, and by the start button.
  async tick(): Promise<void> {
    if (!this.st.running) return
    const working = this.st.items.find((i) => i.status === 'working')
    if (working) {
      const p = working.projectId ? this.engine.get(working.projectId) : undefined
      if (!p) return this.finish(working, 'error', 'The project was deleted.')
      if (this.engine.isRunning(p.id) || p.resumeAt) return // still working, or waiting for the free limit
      if (p.status === 'done') return this.finish(working, 'done')
      if (p.status === 'error') return this.finish(working, 'error', p.stages.find((s) => s.status === 'error')?.error ?? 'Error')
      if (p.status === 'paused') {
        // Stopped by the user: the queue stops too.
        this.st.running = false
        this.save()
        return
      }
      // review: a step left for the user (an older project without autopilot) - continue it on autopilot
      p.brief.auto = true
      const st = p.stages.find((s) => s.status === 'review')
      if (st) await this.engine.approve(p.id, st.id, st.id === 'angles' ? 0 : undefined)
      return
    }
    const next = this.st.items.find((i) => i.status === 'waiting')
    if (!next) {
      this.st.running = false
      this.save()
      return
    }
    if (!(await this.canRun())) {
      this.st.running = false
      this.save()
      throw new Error('The queue needs an active licence (Settings → Licence).')
    }
    const missing = this.engine.preflight()
    if (missing) {
      this.st.running = false
      this.save()
      throw new Error(missing)
    }
    const d = this.st.defaults
    let p: Project
    try {
      p = this.engine.create({ topic: next.topic, minutes: d.minutes, language: d.language, audience: d.audience, tone: d.tone, format: 'documentary', makeShort: d.makeShort, shorts: d.shorts, voice: publicSettings().voice, auto: true }, d.budget)
    } catch (e) {
      return this.finish(next, 'error', (e as Error).message)
    }
    next.status = 'working'
    next.projectId = p.id
    this.save()
    log('info', 'queue', `start ${p.id}: ${next.topic}`)
    void this.engine.start(p.id)
  }

  private async finish(i: QueueItem, status: 'done' | 'error', error?: string): Promise<void> {
    i.status = status
    i.error = error
    this.save()
    await this.tick()
  }

  // Something in the queue is running or waiting: the computer should stay awake.
  busy(): boolean {
    return this.st.running && this.st.items.some((i) => i.status === 'working' || i.status === 'waiting')
  }
}
```

---

## src/main/render.ts

```ts
import { app } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { renderMedia, renderStill, selectComposition, ensureBrowser } from '@remotion/renderer'

// Local rendering with the prebuilt Remotion bundle (resources/video, built by `npm run video:bundle`).
const res = (...p: string[]): string => (app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(app.getAppPath(), 'resources', ...p))
export const bundleDir = (): string => res('video')

export function browserExecutable(): string | undefined {
  const p = res('chrome-headless-shell', 'chrome-headless-shell.exe')
  return fs.existsSync(p) ? p : undefined
}

let browserReady = false
export async function prepareBrowser(onLabel: (s: string) => void): Promise<void> {
  if (browserReady || browserExecutable()) return
  onLabel('Preparing the renderer (first run only)…')
  await ensureBrowser()
  browserReady = true
}

// Packaged app: the compositor (ffmpeg + remotion.exe) cannot run from inside app.asar, so point Remotion at the unpacked copy.
const binariesDirectory = (): string | null =>
  app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@remotion', 'compositor-win32-x64-msvc') : null

// ffmpeg and ffprobe ship with Remotion's compositor; the app uses them for small jobs (picture conversion, lengths).
export const ffTool = (name: 'ffmpeg' | 'ffprobe'): string =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@remotion', 'compositor-win32-x64-msvc', name + '.exe')
    : path.join(app.getAppPath(), 'node_modules', '@remotion', 'compositor-win32-x64-msvc', name + '.exe')

// Each render thread is a browser tab (~0.5-1 GB): limit threads by memory as well as by CPU cores.
const concurrency = (): number => Math.max(1, Math.min(8, Math.floor(os.cpus().length / 2), Math.floor(os.totalmem() / 2 ** 30 / 2.5)))

export async function renderVideo(comp: 'doc' | 'short', props: object, out: string, onProgress: (p: number) => void, signal?: { cancel?: () => void; cancelled?: boolean }): Promise<void> {
  const serveUrl = bundleDir()
  const browser = browserExecutable()
  const composition = await selectComposition({ serveUrl, id: comp, inputProps: props as Record<string, unknown>, browserExecutable: browser, binariesDirectory: binariesDirectory(), logLevel: 'error' })
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const tmp = out + '.part.mp4'
  let cancelFn: (() => void) | null = null
  const { makeCancelSignal } = await import('@remotion/renderer')
  const cs = makeCancelSignal()
  cancelFn = cs.cancel
  if (signal) signal.cancel = (): void => cancelFn?.()
  try {
    await renderMedia({
      serveUrl, composition, codec: 'h264', outputLocation: tmp, inputProps: props as Record<string, unknown>,
      browserExecutable: browser, binariesDirectory: binariesDirectory(), concurrency: concurrency(), crf: 20, audioCodec: 'aac', audioBitrate: '192k',
      cancelSignal: cs.cancelSignal, logLevel: 'error', timeoutInMilliseconds: 120000,
      onProgress: ({ progress }) => onProgress(progress),
    })
  } catch (e) {
    // A stopped or failed render leaves no half-written video behind.
    fs.promises.unlink(tmp).catch(() => {})
    throw e
  }
  fs.renameSync(tmp, out)
}

export async function renderStillImage(comp: 'doc' | 'short' | 'thumb', props: object, frame: number, out: string, scale = 1): Promise<void> {
  const serveUrl = bundleDir()
  const browser = browserExecutable()
  const composition = await selectComposition({ serveUrl, id: comp, inputProps: props as Record<string, unknown>, browserExecutable: browser, binariesDirectory: binariesDirectory(), logLevel: 'error' })
  fs.mkdirSync(path.dirname(out), { recursive: true })
  await renderStill({ serveUrl, composition, frame, output: out, inputProps: props as Record<string, unknown>, browserExecutable: browser, binariesDirectory: binariesDirectory(), imageFormat: out.endsWith('.png') ? 'png' : 'jpeg', scale, logLevel: 'error' })
}
```

---

## src/main/research.ts

```ts
// Free research for models that cannot search the web (free models, local models, most direct providers):
// the app itself finds Wikipedia articles on the topic and gives their text to the researcher, who may quote only
// from that text. Wikipedia's API is free and needs no key. Articles come from the narration language edition and
// from the English one (usually the most detailed).

const UA = { 'User-Agent': 'SmartestCatAI/1.0 (desktop documentary tool)' }
const WIKI: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }

export interface FoundText { id: string; title: string; url: string; publisher: string; text: string }

async function getJson(url: string, stop?: AbortSignal): Promise<any> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: UA, signal: stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal })
    return r.ok ? await r.json() : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

async function search(lang: string, q: string, n: number, stop?: AbortSignal): Promise<string[]> {
  const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', list: 'search', srsearch: q, srlimit: String(n), format: 'json', origin: '*' }), stop)
  return (j?.query?.search ?? []).map((x: any) => String(x.title))
}

async function article(lang: string, title: string, stop?: AbortSignal): Promise<{ title: string; text: string } | null> {
  const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', titles: title, format: 'json', origin: '*' }), stop)
  const page: any = Object.values(j?.query?.pages ?? {})[0]
  const text = String(page?.extract ?? '')
    .replace(/\n==+\s*(See also|References|Notes|Further reading|External links|Bibliography|Sources|Литература|Примечания|Ссылки|См\. также)\s*==+[\s\S]*$/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.length > 400 ? { title: String(page.title), text } : null
}

// Up to `max` articles, most relevant first; each text is cut to `chars` characters.
export async function wikiSources(queries: string[], language: string, stop?: AbortSignal, max = 6, chars = 6000): Promise<FoundText[]> {
  const langs = [...new Set([WIKI[language] ?? 'en', 'en'])]
  const titles: { lang: string; title: string }[] = []
  for (const lang of langs) {
    for (const q of queries.filter(Boolean)) {
      for (const t of await search(lang, q, 4, stop)) if (!titles.some((x) => x.lang === lang && x.title === t)) titles.push({ lang, title: t })
    }
  }
  const out: FoundText[] = []
  for (const { lang, title } of titles) {
    if (out.length >= max) break
    const a = await article(lang, title, stop)
    if (!a || out.some((o) => o.title === a.title)) continue
    out.push({ id: 'S' + (out.length + 1), title: a.title, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(a.title.replace(/ /g, '_'))}`, publisher: `Wikipedia (${lang})`, text: a.text.slice(0, chars) })
  }
  return out
}
```

---

## src/main/server.ts

```ts
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

// Tiny read-only static server on 127.0.0.1 so the headless browser used for rendering (and the app window) can
// load project files. Every URL starts with a random token made at launch: a web page open in the user's browser
// cannot guess it, so it cannot read project files even though the server listens on localhost.
// Only files inside the allowed roots are served.
let srv: http.Server | null = null
let port = 0
const token = crypto.randomBytes(18).toString('hex')
const roots: Record<string, string> = {}

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.json': 'application/json' }

// true when f is base itself or inside it ("…/The Smartest Cat AI_backup" is not inside "…/The Smartest Cat AI")
function inside(base: string, f: string): boolean {
  const rel = path.relative(base, f)
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel)
}

export async function startServer(r: Record<string, string>): Promise<number> {
  Object.assign(roots, r)
  if (srv) return port
  srv = http.createServer((req, res) => {
    try {
      const u = new URL(req.url || '/', 'http://x')
      const [, tok, root, ...rest] = decodeURIComponent(u.pathname).split('/')
      const base = roots[root]
      if (tok !== token || !base || (req.method !== 'GET' && req.method !== 'HEAD')) return void res.writeHead(404).end()
      const f = path.resolve(base, ...rest)
      if (!inside(path.resolve(base), f) || !fs.existsSync(f)) return void res.writeHead(404).end()
      const st = fs.statSync(f)
      if (st.isDirectory()) return void res.writeHead(404).end()
      const type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream'
      // The renderer page is served from another local port, so it needs CORS; the token keeps other pages out.
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Accept-Ranges', 'bytes')
      res.setHeader('Cache-Control', 'no-store')
      const send = (opts?: { start: number; end: number }): void => {
        if (req.method === 'HEAD') return void res.end()
        const s = fs.createReadStream(f, opts)
        // The file can disappear mid-stream (project deleted, file replaced): end this response, never crash.
        s.on('error', () => res.destroy())
        s.pipe(res)
      }
      const range = req.headers.range
      if (range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
        let s = m && m[1] ? Number(m[1]) : NaN
        let e = m && m[2] ? Number(m[2]) : NaN
        if (m && !m[1] && m[2]) {
          s = Math.max(0, st.size - Number(m[2])) // suffix range: the last N bytes
          e = st.size - 1
        }
        if (Number.isNaN(s)) s = 0
        if (Number.isNaN(e) || e >= st.size) e = st.size - 1
        if (!m || s > e || s >= st.size) return void res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end()
        res.writeHead(206, { 'Content-Type': type, 'Content-Length': e - s + 1, 'Content-Range': `bytes ${s}-${e}/${st.size}` })
        send({ start: s, end: e })
      } else {
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size })
        send()
      }
    } catch {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  })
  srv.on('clientError', (_e, sock) => sock.destroy())
  await new Promise<void>((ok) => srv!.listen(0, '127.0.0.1', () => ok()))
  port = (srv.address() as any).port
  return port
}

export const fileUrl = (root: string, rel: string): string => `http://127.0.0.1:${port}/${token}/${root}/${rel.split(/[\\/]/).map(encodeURIComponent).join('/')}`
```

---

## src/main/settings.ts

```ts
import { app, safeStorage } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { AgentId, Brand, Settings } from '../shared/types'
import { LICENSE_ENDPOINT, YT_CLIENT_ID, YT_VERIFIED } from './config'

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
  uiLang?: string
  providerKeys?: Record<string, string>   // encrypted API keys of other providers (OpenRouter keeps keyEnc)
  customBase?: string
  yt?: { refreshEnc?: string; channel?: string; clientId?: string; clientSecretEnc?: string }
  brand?: Partial<Brand>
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
export const getPixabayKey = (): string => dec(load().pixabayEnc)
export const getUploadPost = (): { key: string; user: string } => ({ key: dec(load().uploadPostEnc), user: load().uploadPostUser || '' })
export const stockVideoOn = (): boolean => load().stockVideo !== false
export const getLicenseKey = (): string => dec(load().licenseEnc)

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
    pixabayKeySet: !!s.pixabayEnc,
    stockVideo: s.stockVideo !== false,
    projectsDir: projectsDir(),
    onboarded: s.onboarded,
    license: { status: licenseState().status, keyHint: s.license.keyHint, checkedAt: licenseState().checkedAt },
    trial: { available: !!LICENSE_ENDPOINT && licenseState().status !== 'valid' && !s.trialProjectId, projectId: s.trialProjectId },
    uiLang: s.uiLang ?? installLang(),
    youtube: { connected: !!s.yt?.refreshEnc, channel: s.yt?.channel, ownClient: !!s.yt?.clientId, builtInClient: !!YT_CLIENT_ID, verified: YT_VERIFIED },
    brand: getBrand(),
    social: { keySet: !!s.uploadPostEnc, user: s.uploadPostUser || '' },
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

export const trialProjectId = (): string | undefined => load().trialProjectId
export function setTrialProject(id: string): void {
  save({ ...load(), trialProjectId: id })
}

// YouTube: refresh token and the buyer's own OAuth client (optional) are stored encrypted
export function ytGet(): { refresh: string; channel?: string; clientId?: string; clientSecret?: string } {
  const y = load().yt ?? {}
  return { refresh: dec(y.refreshEnc), channel: y.channel, clientId: y.clientId, clientSecret: dec(y.clientSecretEnc) }
}
export function ytSet(patch: { refresh?: string | null; channel?: string | null; clientId?: string | null; clientSecret?: string | null }): void {
  const s = { ...load() }
  const y = { ...(s.yt ?? {}) }
  if (patch.refresh !== undefined) y.refreshEnc = patch.refresh ? enc(patch.refresh) : undefined
  if (patch.channel !== undefined) y.channel = patch.channel ?? undefined
  if (patch.clientId !== undefined) y.clientId = patch.clientId?.trim() || undefined
  if (patch.clientSecret !== undefined) y.clientSecretEnc = patch.clientSecret ? enc(patch.clientSecret.trim()) : undefined
  s.yt = y
  save(s)
}

export function update(patch: Partial<{ key: string; pexelsKey: string; pixabayKey: string; stockVideo: boolean; uploadPostKey: string; uploadPostUser: string; licenseKey: string; models: Partial<Record<AgentId, string>>; budgetDefault: number; voice: string; language: string; projectsDir: string; onboarded: boolean; uiLang: string; providerKey: { id: string; key: string }; customBase: string; brand: Partial<Brand> }>): Settings {
  const s = { ...load() }
  if (patch.key !== undefined) s.keyEnc = patch.key ? enc(patch.key.trim()) : undefined
  if (patch.pexelsKey !== undefined) s.pexelsEnc = patch.pexelsKey ? enc(patch.pexelsKey.trim()) : undefined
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
```

---

## src/main/social.ts

```ts
/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed JSON answers of outside APIs, read field by field */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { FriendlyError } from './ai'

// TikTok and Instagram Reels through Upload-Post (upload-post.com): the buyer connects the accounts once in the
// Upload-Post dashboard and pastes an API key plus the profile name here. TikTok's and Instagram's own APIs need an
// app review per developer, so a desktop app cannot post to them directly. Free plan: Instagram, 10 uploads a month;
// TikTok needs a paid plan. Docs: https://docs.upload-post.com/api/upload-video
const API = 'https://api.upload-post.com'

export type SocialPlatform = 'tiktok' | 'instagram'
export interface SocialResult { platform: SocialPlatform; ok: boolean; url?: string; message?: string }

const auth = (key: string): Record<string, string> => ({ Authorization: 'Apikey ' + key })

// One Short to the chosen platforms. The upload runs in the background on Upload-Post's side; the status is polled
// every 10 seconds for up to 20 minutes. onState reports progress for the UI.
export async function postShort(o: { key: string; user: string; file: string; caption: string; platforms: SocialPlatform[]; onState?: (s: string) => void; signal?: AbortSignal }): Promise<SocialResult[]> {
  if (!o.key || !o.user) throw new FriendlyError('Add your Upload-Post API key and profile name in Settings first.')
  if (!o.platforms.length) throw new FriendlyError('Pick TikTok, Instagram or both.')
  if (!fs.existsSync(o.file)) throw new FriendlyError('The Short is not rendered yet.')
  const requestId = crypto.randomUUID()
  const form = new FormData()
  form.append('user', o.user)
  form.append('request_id', requestId)
  form.append('async_upload', 'true')
  for (const pl of o.platforms) form.append('platform[]', pl)
  // TikTok and Instagram show the title as the caption (hashtags included); TikTok allows 2200 characters.
  form.append('title', o.caption.slice(0, 2200))
  form.append('tiktok_title', o.caption.slice(0, 2200))
  form.append('instagram_title', o.caption.slice(0, 2200))
  form.append('media_type', 'REELS')
  form.append('video', await fs.openAsBlob(o.file, { type: 'video/mp4' }), path.basename(o.file))
  o.onState?.('upload')
  const r = await fetch(API + '/api/upload', { method: 'POST', headers: auth(o.key), body: form, signal: o.signal, redirect: 'error' })
  const j: any = await r.json().catch(() => null)
  if (r.status === 401 || r.status === 403) throw new FriendlyError('Upload-Post did not accept the API key. Check it in Settings.')
  if (!r.ok || !j || j.success === false) throw new FriendlyError('Upload-Post: ' + String(j?.message || j?.error || `error ${r.status}`).slice(0, 300))
  // A quick upload may already carry the results; otherwise wait for the background job.
  let results = j.results
  const id = String(j.request_id || requestId)
  for (let k = 0; !results && k < 120; k++) {
    o.onState?.('processing')
    await new Promise((res) => setTimeout(res, 10000))
    if (o.signal?.aborted) throw new FriendlyError('Stopped.')
    const s = await fetch(API + '/api/uploadposts/status?' + new URLSearchParams({ request_id: id }), { headers: auth(o.key), signal: o.signal })
    const st: any = await s.json().catch(() => null)
    if (st?.status === 'completed') results = st.results ?? {}
    else if (st?.status === 'failed') throw new FriendlyError('Upload-Post: ' + String(st.message || st.error || 'the upload failed').slice(0, 300))
  }
  if (!results) throw new FriendlyError(`Upload-Post is still working on it. Check the Upload-Post dashboard (request ${id}) before posting again.`)
  return o.platforms.map((pl) => readResult(pl, results))
}

// Results come keyed by platform ({ tiktok: {...} }) or as a list ([{ platform: 'tiktok', ... }]).
function readResult(pl: SocialPlatform, results: any): SocialResult {
  const e = Array.isArray(results) ? results.find((x: any) => x?.platform === pl) : results?.[pl]
  if (!e) return { platform: pl, ok: false, message: 'No answer from ' + pl }
  const ok = e.success === true || e.status === 'completed'
  const url = [e.url, e.post_url, e.permalink, e.share_url].find((x) => typeof x === 'string' && /^https:\/\//.test(x))
  return { platform: pl, ok, url, message: ok ? undefined : String(e.error || e.message || e.status || 'failed').slice(0, 200) }
}
```

---

## src/main/sources.ts

```ts
/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed JSON answers of outside APIs, read field by field */
import fs from 'node:fs'
import { getPexelsKey, getPixabayKey, stockVideoOn } from './settings'

// Free image archives. Every candidate carries its licence and author so the credit line can be printed.
export interface Candidate {
  thumb: string
  full: string
  pageUrl: string
  title: string
  license: string
  author: string
  source: 'wikimedia' | 'openverse' | 'nasa' | 'pexels' | 'pixabay'
  rank: number // licence preference: 0 best
  video?: { url: string; seconds: number } // a stock video clip; thumb/full are then its still frame
}

const UA = { 'User-Agent': 'SmartestCatAI/1.0 (desktop video tool)' }
const ENT: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }
const strip = (h: string): string =>
  String(h || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
      e[0] === '#' ? codePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10), m) : ENT[e.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()

// A broken numeric entity in archive HTML (&#1114112;) must not throw and stop the image stage.
function codePoint(n: number, raw: string): string {
  return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : raw
}

// "Unknown authorUnknown author" and "Anonymous Unknown author" -> "Unknown author"
const dedupe = (t: string): string => t.replace(/^(.{4,}?)\s*\1+$/i, '$1').replace(/^(anonymous|unknown)\s*(?=unknown author)/i, '').trim()

function licRank(l: string): number {
  const s = l.toLowerCase()
  if (s.includes('public domain') || s.includes('pd') || s.includes('cc0') || s.includes('no restrictions')) return 0
  if (/cc[ -]?by(?![ -]?(sa|nc|nd))/.test(s) || s === 'by') return 1
  if (s.includes('sa')) return 2
  return 9
}

// Each request has its own timeout and also stops when the project is stopped.
const both = (ctl: AbortController, stop?: AbortSignal): AbortSignal => (stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal)

async function getJson(url: string, headers: Record<string, string> = {}, stop?: AbortSignal): Promise<any> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: { ...UA, ...headers }, signal: both(ctl, stop) })
    if (!r.ok) return null
    return await r.json()
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

export async function wikimedia(q: string, n = 8, stop?: AbortSignal): Promise<Candidate[]> {
  const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: q + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: String(n),
    prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '1920', origin: '*',
  })
  const j = await getJson(u, {}, stop)
  const pages = Object.values(j?.query?.pages ?? {}) as any[]
  return pages
    .map((p): Candidate | null => {
      const ii = p.imageinfo?.[0]
      if (!ii || !/image\/(jpeg|png)/.test(ii.mime) || (ii.width ?? 0) < 500) return null
      const md = ii.extmetadata ?? {}
      const license = strip(md.LicenseShortName?.value) || 'see source'
      return { thumb: ii.thumburl || ii.url, full: ii.thumburl || ii.url, pageUrl: ii.descriptionurl, title: strip(p.title).replace(/^File:/, ''), license, author: dedupe(strip(md.Artist?.value)).slice(0, 80) || 'Wikimedia Commons', source: 'wikimedia', rank: licRank(license) }
    })
    .filter((x): x is Candidate => !!x && x.rank < 9)
}

export async function openverse(q: string, n = 6, stop?: AbortSignal): Promise<Candidate[]> {
  const u = 'https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, page_size: String(n), license_type: 'commercial,modification', mature: 'false' })
  const j = await getJson(u, {}, stop)
  return (j?.results ?? [])
    .map((r: any) => {
      const license = (r.license === 'pdm' || r.license === 'cc0' ? 'Public domain' : 'CC ' + String(r.license).toUpperCase() + ' ' + (r.license_version ?? '')).trim()
      return { thumb: r.thumbnail || r.url, full: r.url, pageUrl: r.foreign_landing_url || r.url, title: r.title || q, license, author: r.creator || 'Unknown', source: 'openverse' as const, rank: licRank(license) }
    })
    .filter((x: Candidate) => x.rank < 9 && !/nd|nc/i.test(x.license))
}

export async function nasa(q: string, n = 4, stop?: AbortSignal): Promise<Candidate[]> {
  const j = await getJson('https://images-api.nasa.gov/search?' + new URLSearchParams({ q, media_type: 'image', page_size: String(n) }), {}, stop)
  return (j?.collection?.items ?? []).slice(0, n).map((it: any) => {
    const d = it.data?.[0] ?? {}
    const id = d.nasa_id
    return { thumb: it.links?.[0]?.href, full: `https://images-assets.nasa.gov/image/${id}/${id}~large.jpg`, pageUrl: `https://images.nasa.gov/details/${id}`, title: d.title || q, license: 'Public domain (NASA)', author: d.center ? 'NASA ' + d.center : 'NASA', source: 'nasa' as const, rank: 0 }
  }).filter((c: Candidate) => c.thumb)
}

export async function pexels(q: string, n = 4, stop?: AbortSignal): Promise<Candidate[]> {
  const key = getPexelsKey()
  if (!key) return []
  const j = await getJson('https://api.pexels.com/v1/search?' + new URLSearchParams({ query: q, per_page: String(n) }), { Authorization: key }, stop)
  return (j?.photos ?? []).map((p: any) => ({ thumb: p.src?.medium, full: p.src?.large2x || p.src?.original, pageUrl: p.url, title: p.alt || q, license: 'Pexels License', author: p.photographer || 'Pexels', source: 'pexels' as const, rank: 1 }))
}

// Stock video (Pexels and Pixabay, both free for commercial use, no credit required). Modern footage: the archivist
// is told to use it only for timeless things (sea, ice, fog, fire, sky, landscapes), never for a specific person or event.
// Clips come in HD (up to 1920 px wide) to keep downloads and rendering light.
const slugTitle = (u: string): string => decodeURIComponent((u.match(/\/video\/([^/]+?)(?:-\d+)?\/?$/) ?? [])[1] ?? '').replace(/-/g, ' ')
export async function pexelsVideos(q: string, n = 3, stop?: AbortSignal): Promise<Candidate[]> {
  const key = getPexelsKey()
  if (!key) return []
  const j = await getJson('https://api.pexels.com/v1/videos/search?' + new URLSearchParams({ query: q, per_page: String(n), size: 'medium' }), { Authorization: key }, stop)
  return (j?.videos ?? []).flatMap((v: any) => {
    const files = (v.video_files ?? []).filter((f: any) => f.file_type === 'video/mp4' && f.width >= 1000 && f.width <= 1920 && f.link)
    const best = files.sort((a: any, b: any) => b.width - a.width)[0]
    if (!best || !v.image) return []
    return [{ thumb: v.image, full: v.image, pageUrl: v.url, title: slugTitle(v.url || '') || q, license: 'Pexels License', author: v.user?.name || 'Pexels', source: 'pexels' as const, rank: 3, video: { url: best.link, seconds: Number(v.duration) || 10 } }]
  })
}
export async function pixabayVideos(q: string, n = 3, stop?: AbortSignal): Promise<Candidate[]> {
  const key = getPixabayKey()
  if (!key) return []
  const j = await getJson('https://pixabay.com/api/videos/?' + new URLSearchParams({ key, q: q.slice(0, 100), per_page: String(Math.max(3, n)), safesearch: 'true' }), {}, stop)
  return (j?.hits ?? []).slice(0, n).flatMap((h: any) => {
    const f = [h.videos?.large, h.videos?.medium].find((x: any) => x?.url && x.width >= 1000 && x.width <= 1920)
    if (!f || !f.thumbnail) return []
    return [{ thumb: f.thumbnail, full: f.thumbnail, pageUrl: h.pageURL, title: h.tags || q, license: 'Pixabay Content License', author: h.user || 'Pixabay', source: 'pixabay' as const, rank: 3, video: { url: f.url, seconds: Number(h.duration) || 10 } }]
  })
}

export async function searchAll(q: string, spaceish: boolean, stop?: AbortSignal): Promise<Candidate[]> {
  const vid = stockVideoOn()
  const [a, b, c, d, e, g] = await Promise.all([wikimedia(q, 8, stop), openverse(q, 6, stop), spaceish ? nasa(q, 4, stop) : Promise.resolve([]), pexels(q, 4, stop), vid ? pexelsVideos(q, 2, stop) : Promise.resolve([]), vid ? pixabayVideos(q, 2, stop) : Promise.resolve([])])
  const seen = new Set<string>()
  return [...a, ...c, ...b, ...d, ...e, ...g].filter((x) => (seen.has(x.full) ? false : (seen.add(x.full), true))).sort((x, y) => x.rank - y.rank)
}

export async function download(url: string, file: string, stop?: AbortSignal): Promise<boolean> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 45000)
  try {
    const r = await fetch(url, { headers: UA, signal: both(ctl, stop) })
    if (!r.ok) return false
    const type = r.headers.get('content-type') || ''
    if (!/image\/(jpeg|png|webp)/.test(type)) return false
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 10_000 || buf.length > 40_000_000) return false
    fs.writeFileSync(file, buf)
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

// A stock video clip: MP4 only, at most 150 MB, two minutes to arrive.
export async function downloadVideo(url: string, file: string, stop?: AbortSignal): Promise<boolean> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 120000)
  try {
    const r = await fetch(url, { headers: UA, signal: both(ctl, stop), redirect: 'follow' })
    if (!r.ok || !/video\/mp4|octet-stream/.test(r.headers.get('content-type') || '')) return false
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 50_000 || buf.length > 150_000_000) return false
    fs.writeFileSync(file, buf)
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

export const isSpacey = (topic: string): boolean => /space|nasa|apollo|moon|mars|rocket|orbit|planet|astronaut|satellite|galaxy|telescope/i.test(topic)
```

---

## src/main/text.ts

```ts
// Pure text helpers (no Electron): YouTube limits, quote matching, on-screen labels. Covered by scripts/test-text.mjs.
// Quote check text: lower case, letters and digits of any alphabet, single spaces.
export function norm(t: string): string {
  return t.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\s]+/gu, '').replace(/\s+/g, ' ').trim()
}

// YouTube forbids < and > in titles, descriptions and tags.
export const noAngles = (t: string): string => t.replace(/</g, '‹').replace(/>/g, '›')
export const YT_DESC_BYTES = 5000
const bytes = (t: string): number => Buffer.byteLength(t, 'utf8')
function cutBytes(t: string, max: number): string {
  if (max <= 0) return ''
  let out = ''
  let n = 0
  for (const ch of t) {
    n += bytes(ch)
    if (n > max) break
    out += ch
  }
  return out
}
// The description limit is 5000 bytes, not characters: Cyrillic, Hindi or Japanese text uses 2-3 bytes per letter.
// Required credits stay whole; the source list is shortened first, then the description text, then the chapters.
export function fitDescription(desc: string, chapters: string, sources: string[], required: string[]): string {
  const NL = '\n'
  const build = (d: string, ch: string, src: string[]): string =>
    [d, ch ? 'Chapters' + NL + ch : '', src.length ? 'Sources' + NL + src.join(NL) : '', ...required].filter(Boolean).map(noAngles).join(NL + NL)
  let src = [...sources]
  let d = desc
  const ch = chapters
  let out = build(d, ch, src)
  while (bytes(out) > YT_DESC_BYTES && src.length > 3) out = build(d, ch, (src = src.slice(0, -1)))
  if (bytes(out) > YT_DESC_BYTES) {
    const room = YT_DESC_BYTES - bytes(build('', ch, src)) - 4
    d = room > 40 ? cutBytes(d, room - 4).replace(/\s+\S*$/, '') + '…' : ''
    out = build(d, ch, src)
  }
  if (bytes(out) > YT_DESC_BYTES) out = build(d, ch, (src = []))
  if (bytes(out) > YT_DESC_BYTES) out = build(d, '', src)
  return bytes(out) > YT_DESC_BYTES ? cutBytes(out, YT_DESC_BYTES) : out
}

// On-screen words in the narration language.
export type Labels = { chapter: string; ai: string; cta: string; sub: string }
const LABELS: Record<string, Labels> = {
  English: { chapter: 'CHAPTER', ai: 'AI ILLUSTRATION', cta: 'Full story on YouTube', sub: 'SUBSCRIBE' },
  Spanish: { chapter: 'CAPÍTULO', ai: 'ILUSTRACIÓN IA', cta: 'Historia completa en YouTube', sub: 'SUSCRÍBETE' },
  Portuguese: { chapter: 'CAPÍTULO', ai: 'ILUSTRAÇÃO IA', cta: 'História completa no YouTube', sub: 'INSCREVA-SE' },
  German: { chapter: 'KAPITEL', ai: 'KI-ILLUSTRATION', cta: 'Die ganze Geschichte auf YouTube', sub: 'ABONNIEREN' },
  French: { chapter: 'CHAPITRE', ai: 'ILLUSTRATION IA', cta: 'L’histoire complète sur YouTube', sub: 'ABONNEZ-VOUS' },
  Italian: { chapter: 'CAPITOLO', ai: 'ILLUSTRAZIONE IA', cta: 'La storia completa su YouTube', sub: 'ISCRIVITI' },
  Russian: { chapter: 'ГЛАВА', ai: 'ИИ-ИЛЛЮСТРАЦИЯ', cta: 'Полная история на YouTube', sub: 'ПОДПИШИТЕСЬ' },
  Turkish: { chapter: 'BÖLÜM', ai: 'YAPAY ZEKA ÇİZİMİ', cta: 'Hikayenin tamamı YouTube’da', sub: 'ABONE OL' },
  Hindi: { chapter: 'अध्याय', ai: 'AI चित्र', cta: 'पूरी कहानी YouTube पर', sub: 'सब्सक्राइब करें' },
  Indonesian: { chapter: 'BAB', ai: 'ILUSTRASI AI', cta: 'Kisah lengkap di YouTube', sub: 'SUBSCRIBE' },
  Japanese: { chapter: 'チャプター', ai: 'AIイラスト', cta: '続きはYouTubeで', sub: 'チャンネル登録' },
  Korean: { chapter: '챕터', ai: 'AI 일러스트', cta: '전체 이야기는 YouTube에서', sub: '구독하기' },
}
export const labelsFor = (lang: string): Labels => LABELS[lang] ?? LABELS.English

// OpenRouter resets the free daily request counter at midnight UTC; the team starts again a few minutes after it.
export function nextFreeReset(now = Date.now()): number {
  const d = new Date(now)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 5)
}

// Word-by-word captions for Shorts. The voice gives one clip per line, not per word, so each word gets a share of the
// line's time by its length, plus a small pause after commas and full stops. Words come from Intl.Segmenter, which
// also splits Japanese (no spaces). Chunks of up to 3 words / 18 letters are shown together, the spoken word lit.
export interface WordChunk { at: number; end: number; words: { w: string; at: number }[] }
export function wordChunks(text: string, lang: string, at: number, dur: number): WordChunk[] {
  const seg = new Intl.Segmenter(lang || 'en', { granularity: 'word' })
  const words: { w: string; weight: number; stop: boolean }[] = []
  for (const s of seg.segment(text.replace(/\s+/g, ' ').trim())) {
    const piece = s.segment
    if (s.isWordLike) words.push({ w: piece, weight: [...piece].length + 2, stop: false })
    else if (words.length && piece.trim()) {
      // Punctuation sticks to the word before it and adds a pause; brackets and quotes opening the next word wait for it.
      const last = words[words.length - 1]
      const p = piece.trim()
      // Quotes and brackets are left out of the big captions: a lone » or ) at the end of a word looks broken.
      const kept = p.replace(/[«»“”„"'()[\]¿¡]/g, '')
      if (!kept) continue
      last.w += kept
      if (/[.!?…。！？]/.test(p)) { last.weight += 6; last.stop = true } else if (/[,;:—–、，]/.test(p)) { last.weight += 3; last.stop = true }
    }
  }
  if (!words.length || dur <= 0) return []
  const total = words.reduce((n, x) => n + x.weight, 0)
  const chunks: WordChunk[] = []
  let t = at
  let cur: WordChunk | null = null
  let letters = 0
  for (const x of words) {
    const d = (dur * x.weight) / total
    if (!cur || cur.words.length >= 3 || letters + [...x.w].length > 18) {
      if (cur) chunks.push(cur)
      cur = { at: t, end: t, words: [] }
      letters = 0
    }
    cur.words.push({ w: x.w, at: t })
    letters += [...x.w].length
    t += d
    cur.end = t
    if (x.stop) {
      chunks.push(cur)
      cur = null
    }
  }
  if (cur) chunks.push(cur)
  return chunks.map((c) => ({ ...c, at: Math.round(c.at * 100) / 100, end: Math.round(c.end * 100) / 100, words: c.words.map((w) => ({ w: w.w, at: Math.round(w.at * 100) / 100 })) }))
}

// Caption for TikTok / Instagram: the Short's title, then up to five hashtags from the video's tags.
export function socialCaption(title: string, tags: string[]): string {
  const hash = [...new Set(tags.map((t) => '#' + t.replace(/[^\p{L}\p{N}]+/gu, '')).filter((t) => t.length > 2))].slice(0, 5)
  return [title.trim(), hash.join(' ')].filter(Boolean).join('\n\n')
}

// Command line for scripts and AI agents: SmartestCatAI.exe --make "topic" [--make "another"] [--minutes 6]
// [--language Russian] [--shorts 2] [--budget 3]. The topics go to the queue (autopilot) of the running app.
export const CLI_LANGUAGES = ['English', 'Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Russian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean']
export function parseCli(argv: string[]): { topics: string[]; defaults: { minutes?: number; language?: string; shorts?: number; budget?: number; makeShort?: boolean } } | null {
  const topics: string[] = []
  const d: { minutes?: number; language?: string; shorts?: number; budget?: number; makeShort?: boolean } = {}
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].startsWith('--') && argv[i].includes('=') ? [argv[i].slice(0, argv[i].indexOf('=')), argv[i].slice(argv[i].indexOf('=') + 1)] : [argv[i], undefined]
    const val = (): string => (inline !== undefined ? inline : String(argv[++i] ?? ''))
    if (flag === '--make') topics.push(val())
    else if (flag === '--minutes') d.minutes = Number(val()) || undefined
    else if (flag === '--shorts') {
      const n = Number(val())
      if (n === 0) d.makeShort = false
      else if (n > 0) { d.shorts = n; d.makeShort = true }
    } else if (flag === '--budget') d.budget = Number(val()) || undefined
    else if (flag === '--language') {
      const v = val().toLowerCase()
      d.language = CLI_LANGUAGES.find((l) => l.toLowerCase() === v)
    }
  }
  const clean = topics.map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 8)
  return clean.length ? { topics: clean, defaults: d } : null
}
```

---

## src/main/topics.ts

```ts
// Topic finder: what people really type into YouTube search, from YouTube's own search suggestions
// (free, no key). A seed word is asked as it is, with question words in front and with letters after it;
// a suggestion that comes back for many of these and near the top of the lists is searched more often.

const HL: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }
const ASK: Record<string, string[]> = {
  English: ['why', 'how', 'what happened to', 'the truth about'],
  Russian: ['почему', 'как', 'что случилось с', 'правда о'],
  Spanish: ['por qué', 'cómo', 'qué pasó con', 'la verdad sobre'],
  Portuguese: ['por que', 'como', 'o que aconteceu com', 'a verdade sobre'],
  German: ['warum', 'wie', 'was geschah mit', 'die wahrheit über'],
  French: ['pourquoi', 'comment', 'que s’est-il passé', 'la vérité sur'],
  Italian: ['perché', 'come', 'cosa è successo a', 'la verità su'],
  Turkish: ['neden', 'nasıl', 'gerçek'],
  Indonesian: ['kenapa', 'bagaimana', 'apa yang terjadi'],
}
const LETTERS: Record<string, string> = { Russian: 'абвгдкмпс', English: 'abcdhmstw' }

export interface Search { q: string; score: number }

export async function suggestions(seed: string, language: string, signal?: AbortSignal): Promise<Search[]> {
  const s = seed.replace(/\s+/g, ' ').trim().slice(0, 80)
  if (s.length < 2) return []
  const hl = HL[language] ?? 'en'
  const letters = LETTERS[language] ?? (/^[\p{Script=Latin}\s\d'-]+$/u.test(s) ? LETTERS.English : '')
  const queries = [s, ...(ASK[language] ?? []).map((w) => `${w} ${s}`), ...[...letters].map((l) => `${s} ${l}`)]
  const score = new Map<string, number>()
  const one = async (q: string): Promise<void> => {
    const ctl = new AbortController()
    const tm = setTimeout(() => ctl.abort(), 8000)
    try {
      const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${hl}&q=${encodeURIComponent(q)}`, { signal: signal ? AbortSignal.any([ctl.signal, signal]) : ctl.signal })
      if (!r.ok) return
      const j = (await r.json()) as [string, string[]]
      ;(Array.isArray(j?.[1]) ? j[1] : []).slice(0, 10).forEach((x, i) => {
        const k = String(x).toLowerCase().trim()
        if (k && k !== s.toLowerCase()) score.set(k, (score.get(k) ?? 0) + (10 - i))
      })
    } catch {
      /* one query failed: the others still count */
    } finally {
      clearTimeout(tm)
    }
  }
  // A few at a time: the suggestion service is fast but does not like bursts.
  for (let i = 0; i < queries.length; i += 4) await Promise.all(queries.slice(i, i + 4).map(one))
  return [...score.entries()].map(([q, sc]) => ({ q, score: sc })).sort((a, b) => b.score - a.score).slice(0, 60)
}
```

---

## src/main/updater.ts

```ts
import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { EngineEvent } from '../shared/types'
import { UPDATE_URL } from './config'

// Auto-update from a plain web folder (any static host: Cloudflare R2/Pages, your own site).
// The folder holds what `npm run build:win` writes to dist/: latest.yml, SmartestCatAI-Setup-x.y.z.exe and its
// .blockmap. Empty updateUrl in resources/release.json = updates off (developer builds).
let state: { status: 'off' | 'idle' | 'checking' | 'downloading' | 'ready' | 'error'; version?: string; progress?: number } = { status: 'off' }
let emit: (e: EngineEvent) => void = () => {}

const push = (s: typeof state): void => {
  state = s
  emit({ type: 'update', ...s })
}

export function updateState(): typeof state {
  return state
}

export function initUpdater(send: (e: EngineEvent) => void): void {
  emit = send
  if (!app.isPackaged || !UPDATE_URL) return
  autoUpdater.setFeedURL({ provider: 'generic', url: UPDATE_URL.replace(/\/$/, '') })
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => state.status !== 'downloading' && state.status !== 'ready' && push({ status: 'checking' }))
  autoUpdater.on('update-not-available', () => push({ status: 'idle' }))
  autoUpdater.on('update-available', (i) => push({ status: 'downloading', version: i.version, progress: 0 }))
  autoUpdater.on('download-progress', (p) => push({ status: 'downloading', version: state.version, progress: p.percent / 100 }))
  autoUpdater.on('update-downloaded', (i) => push({ status: 'ready', version: i.version }))
  autoUpdater.on('error', () => state.status !== 'ready' && push({ status: 'idle' }))
  push({ status: 'idle' })
  const check = (): void => void autoUpdater.checkForUpdates().catch(() => {})
  setTimeout(check, 8000)
  setInterval(check, 6 * 3600 * 1000)
}

export function installUpdate(): void {
  if (state.status === 'ready') autoUpdater.quitAndInstall(false, true)
}
```

---

## src/main/xmeml.ts

```ts
// Edit timeline for DaVinci Resolve and Adobe Premiere Pro: Final Cut Pro 7 XML ("xmeml" version 5), which both
// import (Resolve: File → Import → Timeline; Premiere: File → Import). Pure function, tested in scripts/test-text.mjs.

export interface XClip {
  file: string          // absolute path on this computer
  start: number         // seconds on the timeline
  dur: number           // seconds
  kind: 'video' | 'audio'
  track: number         // 1-based within its kind
  still?: boolean       // a picture (any length)
  offset?: number       // seconds into the source (audio loops)
  srcDur?: number       // length of the source file in seconds (audio, video)
  level?: number        // audio gain, 1 = unchanged
  enabled?: boolean     // false = on the timeline but switched off (the rendered video for reference)
  name?: string
}

export interface XSequence { name: string; fps: number; width: number; height: number; total: number; clips: XClip[] }

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// file://localhost/C:/Users/%D0%90…/a%20b.png: every part percent-encoded, Windows backslashes turned around.
export function pathUrl(p: string): string {
  const parts = p.replace(/\\/g, '/').split('/')
  return 'file://localhost/' + parts.map((x, i) => (i === 0 && /^[A-Za-z]:$/.test(x) ? x : encodeURIComponent(x))).join('/').replace(/^\//, '')
}

export function buildXmeml(seq: XSequence): string {
  const fr = (s: number): number => Math.max(0, Math.round(s * seq.fps))
  const rate = `<rate><timebase>${seq.fps}</timebase><ntsc>FALSE</ntsc></rate>`
  const ids = new Map<string, string>()
  let clipN = 0
  const clip = (c: XClip): string => {
    const name = esc(c.name ?? c.file.split(/[\\/]/).pop() ?? 'clip')
    const start = fr(c.start)
    const len = Math.max(1, fr(c.dur))
    const inF = fr(c.offset ?? 0)
    const srcLen = c.still ? 108000 : Math.max(inF + len, fr(c.srcDur ?? (c.offset ?? 0) + c.dur))
    let fileXml: string
    const known = ids.get(c.file)
    if (known) fileXml = `<file id="${known}"/>`
    else {
      const id = `file-${ids.size + 1}`
      ids.set(c.file, id)
      const media = c.kind === 'video'
        ? `<media><video><samplecharacteristics><width>${seq.width}</width><height>${seq.height}</height></samplecharacteristics></video></media>`
        : `<media><audio><channelcount>1</channelcount></audio></media>`
      fileXml = `<file id="${id}"><name>${name}</name><pathurl>${esc(pathUrl(c.file))}</pathurl>${rate}<duration>${srcLen}</duration>${media}</file>`
    }
    const level = c.kind === 'audio' && c.level !== undefined && c.level !== 1
      ? `<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype><mediatype>audio</mediatype><parameter><parameterid>level</parameterid><name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax><value>${c.level}</value></parameter></effect></filter>`
      : ''
    const src = c.kind === 'audio' ? `<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>` : ''
    return `<clipitem id="clip-${++clipN}"><name>${name}</name>${c.enabled === false ? '<enabled>FALSE</enabled>' : ''}<duration>${srcLen}</duration>${rate}<start>${start}</start><end>${start + len}</end><in>${inF}</in><out>${inF + len}</out>${fileXml}${src}${level}</clipitem>`
  }
  const tracks = (kind: 'video' | 'audio'): string => {
    const n = Math.max(0, ...seq.clips.filter((c) => c.kind === kind).map((c) => c.track))
    let out = ''
    for (let t = 1; t <= n; t++) {
      const cs = seq.clips.filter((c) => c.kind === kind && c.track === t).sort((a, b) => a.start - b.start)
      out += `<track>${cs.map(clip).join('')}</track>`
    }
    return out
  }
  const video = `<video><format><samplecharacteristics>${rate}<width>${seq.width}</width><height>${seq.height}</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></format>${tracks('video')}</video>`
  const audio = `<audio>${tracks('audio')}</audio>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="sequence-1"><name>${esc(seq.name)}</name><duration>${fr(seq.total)}</duration>${rate}<timecode>${rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode><media>${video}${audio}</media></sequence></xmeml>\n`
}
```

---

## src/main/youtube.ts

```ts
import { shell, nativeImage } from 'electron'
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import type { EngineEvent } from '../shared/types'
import { YT_CLIENT_ID, YT_CLIENT_SECRET } from './config'
import { ytGet, ytSet } from './settings'

// Upload to the buyer's YouTube channel with the YouTube Data API v3.
// Sign-in: OAuth 2.0 for desktop apps (browser + loopback redirect + PKCE). Only the refresh token is kept, encrypted.
// The OAuth client is the seller's (resources/release.json) or the buyer's own (Settings), the latter for buyers who
// want their own quota. Scopes: upload + read the channel name.
const SCOPES = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly'
const CHUNK = 8 * 1024 * 1024

export class YtError extends Error {}

function client(): { id: string; secret: string } {
  const y = ytGet()
  if (y.clientId) return { id: y.clientId, secret: y.clientSecret || '' }
  if (YT_CLIENT_ID) return { id: YT_CLIENT_ID, secret: YT_CLIENT_SECRET }
  throw new YtError('YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.')
}

const b64url = (b: Buffer): string => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function tokenRequest(params: Record<string, string>): Promise<any> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString(),
  })
  const j = (await r.json().catch(() => ({}))) as any
  if (!r.ok) throw new YtError(j.error === 'invalid_grant' ? 'YouTube access expired. Connect your channel again.' : `Google sign-in failed: ${j.error_description || j.error || r.status}`)
  return j
}

let access: { token: string; until: number } | null = null

async function accessToken(): Promise<string> {
  if (access && access.until > Date.now() + 60_000) return access.token
  const { refresh } = ytGet()
  if (!refresh) throw new YtError('Connect your YouTube channel first.')
  const c = client()
  const j = await tokenRequest({ client_id: c.id, ...(c.secret ? { client_secret: c.secret } : {}), refresh_token: refresh, grant_type: 'refresh_token' })
  access = { token: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 }
  return access.token
}

async function channelName(): Promise<string> {
  const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + (await accessToken()) } })
  const j = (await r.json().catch(() => ({}))) as any
  return j.items?.[0]?.snippet?.title || 'your channel'
}

// Opens the browser for Google sign-in and waits for the redirect to a one-shot local server.
export async function connect(): Promise<{ channel: string }> {
  const c = client()
  const verifier = b64url(crypto.randomBytes(48))
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest())
  const state = b64url(crypto.randomBytes(16))
  const { code, redirect } = await new Promise<{ code: string; redirect: string }>((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url || '/', 'http://127.0.0.1')
      if (u.pathname !== '/') return void res.writeHead(404).end()
      const ok = u.searchParams.get('state') === state && u.searchParams.get('code')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(`<!doctype html><meta charset="utf-8"><body style="font:16px Segoe UI,sans-serif;background:#0a0d16;color:#ece7de;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>${ok ? 'YouTube connected' : 'Sign-in was cancelled'}</h2><p>You can close this tab and go back to The Smartest Cat AI.</p></div>`)
      clearTimeout(timer)
      srv.close()
      if (ok) resolve({ code: u.searchParams.get('code')!, redirect: `http://127.0.0.1:${port}` })
      else reject(new YtError('Google sign-in was cancelled.'))
    })
    let port = 0
    const timer = setTimeout(() => (srv.close(), reject(new YtError('Google sign-in timed out. Try again.'))), 5 * 60_000)
    srv.listen(0, '127.0.0.1', () => {
      port = (srv.address() as any).port
      const q = new URLSearchParams({
        client_id: c.id, redirect_uri: `http://127.0.0.1:${port}`, response_type: 'code', scope: SCOPES, state,
        code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent',
      })
      void shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + q.toString())
    })
  })
  const j = await tokenRequest({ client_id: c.id, ...(c.secret ? { client_secret: c.secret } : {}), code, code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' })
  if (!j.refresh_token) throw new YtError('Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.')
  ytSet({ refresh: j.refresh_token })
  access = { token: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 }
  const channel = await channelName().catch(() => 'your channel')
  ytSet({ channel })
  return { channel }
}

export function disconnect(): void {
  const { refresh } = ytGet()
  if (refresh) void fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(refresh), { method: 'POST' }).catch(() => {})
  ytSet({ refresh: null, channel: null })
  access = null
}

export function setOwnClient(id: string, secret: string): void {
  ytSet({ clientId: id || null, clientSecret: secret || null, refresh: null, channel: null })
  access = null
}

function apiError(status: number, body: any): YtError {
  const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || ''
  if (status === 401) return new YtError('YouTube access expired. Connect your channel again.')
  if (/quotaExceeded|rateLimitExceeded/.test(reason)) return new YtError('YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.')
  if (/uploadLimitExceeded/.test(reason)) return new YtError('Your channel reached its daily upload limit on YouTube. Try again tomorrow.')
  if (/youtubeSignupRequired/.test(reason)) return new YtError('This Google account has no YouTube channel yet. Create one at youtube.com, then try again.')
  return new YtError(`YouTube refused the upload (${status}${reason ? ': ' + reason : ''}).`)
}

export interface UploadMeta {
  title: string
  description: string
  tags: string[]
  privacy: 'private' | 'unlisted' | 'public'
  publishAt?: string          // ISO time; YouTube requires privacy "private" for a scheduled video
  aiUse: boolean
  categoryId?: string
  language?: string           // BCP-47 code of the narration ("en", "ru")
  localizations?: Record<string, { title: string; description: string }>   // titles and descriptions in other languages
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

// Resumable upload in 8 MB chunks; a dropped connection resumes from the byte YouTube confirms.
export async function uploadVideo(file: string, meta: UploadMeta, onProgress: (f: number) => void): Promise<string> {
  const size = fs.statSync(file).size
  // YouTube rules: no < or > anywhere, title up to 100 characters, description up to 5000 bytes (not characters).
  const clean = (t: string): string => String(t ?? '').replace(/</g, '‹').replace(/>/g, '›')
  const title = [...clean(meta.title).trim()].slice(0, 100).join('')
  if (!title) throw new YtError('Write a title first.')
  const description = clean(meta.description)
  const bytes = Buffer.byteLength(description, 'utf8')
  if (bytes > 5000) throw new YtError(`The description is too long for YouTube: ${bytes} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.`)
  let tags = meta.tags.map((t) => t.replace(/[<>"]/g, '').trim()).filter(Boolean)
  while (tags.join(',').length > 480) tags = tags.slice(0, -1)
  // Other languages: YouTube shows the translated title and description to viewers who use those languages.
  const locs: Record<string, { title: string; description: string }> = {}
  for (const [code, v] of Object.entries(meta.localizations ?? {})) {
    if (!/^[a-z]{2}$/.test(code) || code === meta.language) continue
    const lt = [...clean(v.title).trim()].slice(0, 100).join('')
    const ld = clean(v.description)
    if (lt && Buffer.byteLength(ld, "utf8") <= 5000) locs[code] = { title: lt, description: ld }
  }
  const hasLoc = !!meta.language && Object.keys(locs).length > 0
  const body = {
    snippet: { title, description, tags, categoryId: meta.categoryId || '27', ...(meta.language ? { defaultLanguage: meta.language, defaultAudioLanguage: meta.language } : {}) },
    ...(hasLoc ? { localizations: locs } : {}),
    status: {
      privacyStatus: meta.publishAt ? 'private' : meta.privacy,
      ...(meta.publishAt ? { publishAt: meta.publishAt } : {}),
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: meta.aiUse,
    },
  }
  const init = await fetch(`https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status${hasLoc ? ',localizations' : ''}`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(size), 'X-Upload-Content-Type': 'video/mp4' },
    body: JSON.stringify(body),
  })
  if (!init.ok) throw apiError(init.status, await init.json().catch(() => ({})))
  const loc = init.headers.get('location')
  if (!loc) throw new YtError('YouTube did not start the upload. Try again.')
  const fd = fs.openSync(file, 'r')
  try {
    let pos = 0
    let fails = 0
    while (pos < size) {
      const len = Math.min(CHUNK, size - pos)
      const buf = Buffer.alloc(len)
      fs.readSync(fd, buf, 0, len, pos)
      let r: Response
      try {
        r = await fetch(loc, { method: 'PUT', headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Length': String(len), 'Content-Range': `bytes ${pos}-${pos + len - 1}/${size}` }, body: buf })
      } catch {
        if (++fails > 6) throw new YtError('The connection to YouTube kept dropping. Check your internet and press Upload again.')
        await sleep(2000 * fails)
        pos = await resumeOffset(loc, size)
        continue
      }
      if (r.status === 308) {
        const range = r.headers.get('range')
        pos = range ? Number(range.split('-')[1]) + 1 : pos + len
        fails = 0
        onProgress(pos / size)
        continue
      }
      if (r.ok) {
        const j = (await r.json()) as any
        onProgress(1)
        return j.id as string
      }
      if (r.status >= 500 && ++fails <= 6) {
        await sleep(2000 * fails)
        pos = await resumeOffset(loc, size)
        continue
      }
      throw apiError(r.status, await r.json().catch(() => ({})))
    }
    throw new YtError('YouTube did not confirm the upload.')
  } finally {
    fs.closeSync(fd)
  }
}

async function resumeOffset(loc: string, size: number): Promise<number> {
  try {
    const r = await fetch(loc, { method: 'PUT', headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Length': '0', 'Content-Range': `bytes */${size}` } })
    const range = r.headers.get('range')
    return range ? Number(range.split('-')[1]) + 1 : 0
  } catch {
    return 0
  }
}

// Custom thumbnails need a phone-verified channel; a refusal is reported, not fatal.
export async function setThumbnail(videoId: string, png: string): Promise<string | null> {
  try {
    let img = nativeImage.createFromPath(png)
    if (img.isEmpty()) return 'Thumbnail file is missing.'
    if (img.getSize().width > 1280) img = img.resize({ width: 1280 })
    const jpg = img.toJPEG(88)
    const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'image/jpeg' }, body: new Uint8Array(jpg),
    })
    if (r.ok) return null
    const j = (await r.json().catch(() => ({}))) as any
    const reason = j?.error?.errors?.[0]?.reason || ''
    return /forbidden|insufficientPermissions/i.test(reason) || r.status === 403
      ? 'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.'
      : 'The thumbnail was not uploaded (' + r.status + '). Set it in YouTube Studio.'
  } catch {
    return 'The thumbnail was not uploaded. Set it in YouTube Studio.'
  }
}

export type Emit = (e: EngineEvent) => void
```

---

## src/preload/index.d.ts

```ts
declare global {
  interface Window {
    api: {
      call: (ch: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: any; error?: string }>
      on: (fn: (e: any) => void) => () => void
    }
  }
}
export {}
```

---

## src/preload/index.ts

```ts
import { contextBridge, ipcRenderer } from 'electron'

// The renderer talks to the engine only through this small API. Calls return { ok, data } or { ok:false, error }.
const call = (ch: string, ...args: unknown[]): Promise<{ ok: boolean; data?: any; error?: string }> => ipcRenderer.invoke(ch, ...args)

const api = {
  call,
  on: (fn: (e: any) => void): (() => void) => {
    const l = (_: unknown, e: any): void => fn(e)
    ipcRenderer.on('engine', l)
    return () => ipcRenderer.removeListener('engine', l)
  },
}

contextBridge.exposeInMainWorld('api', api)
export type Api = typeof api
```

---

## src/shared/types.ts

```ts
// Types shared by the main process (engine) and the renderer (UI).

export type AgentId =
  | 'producer' | 'researcher' | 'writer' | 'factchecker' | 'storyboarder' | 'archivist'
  | 'artist' | 'narrator' | 'sound' | 'editor' | 'inspector' | 'packager'

export type AgentState = 'idle' | 'thinking' | 'waiting' | 'done' | 'error'

export interface AgentInfo {
  id: AgentId
  name: string          // character name shown on the desk
  role: string          // job title
  description: string
  usesModel: boolean    // false = local code (sound, editor)
  defaultModel: string
  fallbacks: string[]
  kind: 'text' | 'search' | 'vision' | 'image' | 'speech' | 'local'
  look: { skin: string; hair: string; shirt: string; accent: string; hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'curly'; glasses?: boolean }
}

export type StageId =
  | 'angles' | 'research' | 'script' | 'factcheck' | 'shotlist' | 'assets'
  | 'voice' | 'render' | 'inspect' | 'package'

export type StageStatus = 'pending' | 'running' | 'review' | 'done' | 'error' | 'stale'

export interface StageState {
  id: StageId
  status: StageStatus
  agent: AgentId
  attempt: number
  error?: string
  startedAt?: number
  finishedAt?: number
}

export interface Brief {
  topic: string
  minutes: number          // target length of the long video
  language: string         // narration language, e.g. "English"
  audience: string
  tone: string
  format: 'documentary'
  makeShort: boolean
  shorts?: number          // how many Shorts to cut (1-5), when makeShort
  voice: string
  auto?: boolean           // autopilot (queue): the team approves its own reviews
}

export interface Angle { title: string; angle: string; why: string }

export interface Source { id: string; title: string; url: string; publisher: string; quotes: string[]; notes: string }

export interface Research { summary: string; sources: Source[]; facts: { fact: string; sourceId: string }[] }

export interface ScriptBlock { id: string; text: string }
export interface Chapter { title: string; blocks: ScriptBlock[] }
export interface Script { title: string; hook: ScriptBlock[]; chapters: Chapter[]; outro: ScriptBlock[] }

export interface FactIssue { blockId: string; claim: string; problem: string; fix: string }

export type SceneType = 'photo' | 'document' | 'quote' | 'map' | 'stat' | 'chapter' | 'title' | 'illustration'

export interface Shot {
  blockId: string
  type: SceneType
  query: string           // what to search for (photo/document/map) or prompt (illustration)
  caption: string         // small text on screen
  overlay: string         // big words on screen (quote text, stat number, chapter title)
  sub?: string            // secondary line (who said it, unit, date)
}

export interface Asset {
  blockId: string
  file: string            // relative to project dir, e.g. assets/b03.jpg
  source: 'wikimedia' | 'openverse' | 'nasa' | 'pexels' | 'pixabay' | 'ai' | 'none'
  pageUrl: string
  license: string
  author: string
  credit: string          // ready-to-print credit line
  ai: boolean
  video?: string          // stock video clip (assets/b03.mp4); `file` is then its still frame, used for thumbnails and checks
  seconds?: number        // length of the clip
}

export interface VoiceClip { blockId: string; file: string; duration: number }

export interface Packaging {
  titles: string[]
  description: string
  tags: string[]
  thumbText: string[]
  chapters: string        // YouTube chapters text
  aiUse: boolean
}

export interface CostEntry { agent: AgentId; model: string; usd: number; tokensIn: number; tokensOut: number; at: number; stage: StageId }

export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  brief: Brief
  stages: StageState[]
  budgetUsd: number
  spentUsd: number
  costs: CostEntry[]
  angles?: Angle[]
  chosenAngle?: Angle
  research?: Research
  script?: Script
  factIssues?: FactIssue[]
  shots?: Shot[]
  assets?: Asset[]
  voice?: VoiceClip[]
  music?: { file: string; credit: string }
  video?: { file: string; duration: number }
  short?: { file: string; duration: number }
  shorts?: { file: string; duration: number; title: string }[]   // every Short; shorts[0] is the same as short
  versions?: Record<string, LangVersion>   // the same video in other narration languages, key = language name
  resumeAt?: number        // free daily limit used up: the team continues by itself at this time
  thumbs?: string[]
  packaging?: Packaging
  inspectNotes?: string[]
  status: 'running' | 'paused' | 'review' | 'done' | 'error' | 'idle'
  trial?: boolean          // made in the free trial: short, with a watermark
  youtube?: Record<string, string>   // watch URLs after upload: video, short, short2…, video:Spanish…
  social?: Record<string, string>    // TikTok / Instagram posts: 'short:tiktok', 'short2:instagram:Spanish' -> URL or 'posted'
  log: { at: number; agent: AgentId | 'system'; text: string }[]
}

export interface LangVersion {
  language: string
  status: 'running' | 'done' | 'error'
  error?: string
  script?: Script
  shots?: Shot[]
  packaging?: Packaging
  voice?: VoiceClip[]
  video?: { file: string; duration: number }
  shorts?: { file: string; duration: number; title: string }[]
}

export interface QueueItem { id: string; topic: string; projectId?: string; status: 'waiting' | 'working' | 'done' | 'error'; error?: string }
export interface QueueDefaults { minutes: number; language: string; makeShort: boolean; shorts: number; budget: number; audience: string; tone: string }
export interface QueueState { items: QueueItem[]; running: boolean; defaults: QueueDefaults; resumeAt?: number }

export interface Estimate {
  usd: number              // paid models, rough
  requests: number         // model requests in total
  freeRequests: number     // requests to free models (they count against the free daily limit)
  lines: { agent: AgentId; requests: number; usd: number }[]
}

export interface Brand {
  channel: string          // channel name for the end card
  logo: string             // file name in userData/brand ('' = none)
  accent: string           // colour of captions, chapter numbers, the thumbnail word
  font: 'Anton' | 'Playfair'
  intro: boolean           // 2-second logo sting at the start
  outro: boolean           // 5-second end card
  corner: boolean          // small logo in the corner of every frame
  words: boolean           // word-by-word captions burned into the Shorts
}

export interface ModelInfo { id: string; name: string; promptUsd: number; completionUsd: number; context: number; vision: boolean; outputs: string[]; voices?: string[] }
export type Cap = 'text' | 'vision' | 'search' | 'image' | 'speech'
export interface ProviderInfo { id: string; name: string; keyUrl: string; noKey?: boolean; caps: Cap[] }
export interface VoiceInfo { id: string; name: string }

export interface Settings {
  hasKey: boolean                 // at least one AI provider is usable
  keyHint: string                 // last 4 chars only (OpenRouter)
  providers: Record<string, { hasKey: boolean; hint: string }>
  customBase: string
  models: Partial<Record<AgentId, string>>
  budgetDefault: number
  voice: string
  language: string
  pexelsKeySet: boolean
  pixabayKeySet: boolean
  stockVideo: boolean             // stock video clips from Pexels / Pixabay for timeless shots
  projectsDir: string
  onboarded: boolean
  license: { status: 'dev' | 'valid' | 'invalid' | 'none'; keyHint: string; checkedAt: number }
  trial: { available: boolean; projectId?: string }   // free trial: one short video with a watermark
  uiLang: string                  // 'en', 'ru', 'es', ... (default 'en')
  youtube: { connected: boolean; channel?: string; ownClient: boolean; builtInClient: boolean; verified: boolean }
  brand: Brand
  social: { keySet: boolean; user: string }   // Upload-Post (TikTok, Instagram)
}

export type EngineEvent =
  | { type: 'agent'; agent: AgentId; state: AgentState; label?: string; projectId?: string }
  | { type: 'stream'; agent: AgentId; delta: string; reset?: boolean }
  | { type: 'handoff'; from: AgentId; to: AgentId; label: string }
  | { type: 'project'; project: Project }
  | { type: 'render'; progress: number; label: string; projectId?: string }
  | { type: 'toast'; level: 'info' | 'error' | 'success'; text: string }
  | { type: 'update'; status: 'off' | 'idle' | 'checking' | 'downloading' | 'ready' | 'error'; version?: string; progress?: number }
  | { type: 'youtube'; projectId: string; stage: 'upload' | 'thumbnail' | 'done' | 'error'; progress?: number; url?: string; message?: string; which?: string }
  | { type: 'social'; projectId: string; which: string; state: string; message?: string; results?: { platform: string; ok: boolean; url?: string; message?: string }[] }
  | { type: 'queue'; queue: QueueState }
```

---

## src/renderer/src/App.tsx

```tsx
import { useEffect } from 'react'
import { useBoot, useStore, refreshBalance } from './store'
import { Office } from './office/Office'
import { Sidebar, ProjectBar, RightPanel, Wizard, Toasts } from './panels/Panels'
import { setLang, t } from './i18n'

export default function App(): React.JSX.Element {
  const { ready, error } = useBoot()
  const settings = useStore((s) => s.settings)
  const meta = useStore((s) => s.meta)
  useEffect(() => {
    const t = setInterval(refreshBalance, 60000)
    return () => clearInterval(t)
  }, [])
  setLang(settings?.uiLang)
  if (error)
    return (
      <div className="boot-err">
        <h2>{t('The app could not start')}</h2>
        <pre>{error}</pre>
        <button className="btn btn-acc" onClick={() => location.reload()}>{t('Try again')}</button>{' '}
        <button className="btn" onClick={() => void window.api.call('logs:open')}>{t('Open the error log')}</button>
      </div>
    )
  if (!ready || !settings) return <div className="loading">The Smartest Cat AI</div>
  if (!settings.onboarded) return (<><Wizard /><Toasts /></>)
  // no licence: the app still opens (free trial video, or to look at it); the main process enforces the limits
  void meta
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <ProjectBar />
        <Office />
      </main>
      <RightPanel />
      <Toasts />
    </div>
  )
}
```

---

## src/renderer/src/assets/app.css

```css
:root {
  --bg: #0a0d16; --panel: #121725; --panel2: #1a2033; --line: #262e45; --ink: #ece7de; --muted: #9aa3b8;
  --acc: #ff7a4d; --acc2: #ffbd72; --ok: #3fc98a; --bad: #ff6464; --wait: #f0c95c;
  --floor: #2a2621; --floor2: #322d27; --wall: #0d111c;
  font-family: 'Segoe UI', system-ui, sans-serif; color: var(--ink); background: var(--bg);
}
* { box-sizing: border-box; }
html, body, #root { height: 100%; margin: 0; }
body { overflow: hidden; font-size: 14px; }
button { font: inherit; }
input, select, textarea { font: inherit; color: var(--ink); background: #0c101b; border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; width: 100%; outline: none; }
input:focus, select:focus, textarea:focus { border-color: var(--acc); }
textarea { resize: vertical; line-height: 1.45; }
a { color: var(--acc2); cursor: pointer; text-decoration: underline; }
h1, h2, h3, h4 { margin: 0 0 10px; font-weight: 700; }
h2 { font-size: 22px; } h3 { font-size: 15px; margin-top: 18px; color: var(--acc2); text-transform: uppercase; letter-spacing: 1px; } h4 { margin: 16px 0 6px; font-size: 14px; color: var(--muted); }
.muted { color: var(--muted); } .small { font-size: 12.5px; }
.loading { height: 100%; display: grid; place-items: center; font-size: 22px; letter-spacing: 6px; color: var(--muted); }

.app { display: grid; grid-template-columns: 250px 1fr auto; height: 100%; }
.main { display: flex; flex-direction: column; min-width: 0; }

/* buttons */
.btn { border: 1px solid var(--line); background: var(--panel2); color: var(--ink); padding: 8px 14px; border-radius: 9px; cursor: pointer; transition: .15s; white-space: nowrap; }
.btn:hover { border-color: #3d4866; background: #232b44; }
.btn:disabled { opacity: .4; cursor: default; }
.btn-acc { background: linear-gradient(180deg, #ff8a5c, #f26a3c); border-color: #ff7a4d; color: #1f0d06; font-weight: 700; box-shadow: 0 6px 18px rgba(255, 110, 60, .25); }
.btn-acc:hover { background: linear-gradient(180deg, #ff9a70, #ff7a4d); border-color: #ff9a70; }
.btn-ghost { background: transparent; }
.btn-big { padding: 12px 20px; font-size: 15px; width: 100%; margin-top: 14px; }
.btn-s { padding: 5px 8px; font-size: 12px; }

/* sidebar */
.sidebar { background: var(--panel); border-right: 1px solid var(--line); display: flex; flex-direction: column; gap: 12px; padding: 16px; min-height: 0; }
.brand { display: flex; gap: 10px; align-items: center; margin-bottom: 4px; }
.brand b { display: block; font-size: 16px; } .brand small { color: var(--muted); }
.logo { width: 42px; height: 42px; border-radius: 12px; object-fit: cover; background: radial-gradient(circle at 40% 35%, #26304a, #0b0e17); border: 1px solid var(--line); }
.plist { flex: 1; overflow: auto; display: flex; flex-direction: column; gap: 6px; }
.pitem { padding: 10px; border-radius: 10px; cursor: pointer; border: 1px solid transparent; }
.pitem:hover { background: var(--panel2); }
.pitem-on { background: var(--panel2); border-color: var(--line); }
.pitem b { display: block; font-size: 13px; line-height: 1.3; }
.pitem small { color: var(--muted); font-size: 11.5px; }
.dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--muted); margin-right: 3px; }
.dot-running { background: var(--acc); animation: pulse 1s infinite; } .dot-review { background: var(--wait); } .dot-done { background: var(--ok); } .dot-error { background: var(--bad); }

/* project bar */
.pbar { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 12px 18px; border-bottom: 1px solid var(--line); background: var(--panel); }
.pbar-title { flex: 1 1 200px; min-width: 0; } .pbar-title b { display: block; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pbar-title small { color: var(--muted); }
/* The error and the wait note wrap onto their own line instead of squeezing into a sliver next to the buttons. */
.pbar-err { color: var(--bad); font-size: 12.5px; flex: 1 1 260px; min-width: 220px; }
.pbar-actions { display: flex; gap: 8px; }

/* office */
.office { position: relative; flex: 1; display: flex; flex-direction: column; min-height: 0; overflow: hidden; background: var(--wall); }
.office-head { display: flex; flex-wrap: wrap; gap: 14px; padding: 12px 18px; align-items: stretch; }
.board { flex: 1; display: flex; flex-wrap: wrap; gap: 6px; background: #0f1320; border: 1px solid var(--line); border-radius: 12px; padding: 8px; }
.board-empty { color: var(--muted); align-items: center; padding-left: 14px; }
.chip { flex: 1 1 70px; min-width: 64px; border-radius: 8px; padding: 8px 6px; text-align: center; font-size: 11.5px; background: #182036; color: var(--muted); border: 1px solid transparent; position: relative; }
.chip em { position: absolute; top: 2px; right: 5px; font-size: 8px; color: var(--wait); font-style: normal; }
.chip-running { background: #3a2a20; color: #ffd0b8; border-color: var(--acc); animation: glow 1.4s infinite; }
.chip-review { background: #3a3420; color: #ffe9a8; border-color: var(--wait); cursor: pointer; }
.chip-done { background: #1f3329; color: #a9e9c8; }
.chip-error { background: #3a2022; color: #ffb3b3; border-color: var(--bad); }
.meters { display: flex; gap: 8px; }
.meter { background: #0f1320; border: 1px solid var(--line); border-radius: 12px; padding: 6px 12px; min-width: 100px; }
.meter span { display: block; font-size: 10.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 1px; }
.meter b { font-size: 18px; } .meter small { color: var(--muted); margin-left: 4px; font-size: 11px; }

.floor { position: relative; flex: 1; margin: 0 18px 18px; border-radius: 18px; overflow: hidden; border: 1px solid var(--line);
  background: #06070c center 0 / cover no-repeat; container-type: size; display: flex; flex-direction: column; justify-content: flex-end; }
/* four desks a row, three rows; sized so all three rows fit the height of the room */
.desks { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); gap: 0 4px; padding: 14px 14px 26px;
  width: min(100%, calc((100cqh - 44px) * 1.56)); margin: 0 auto; }
.desk { position: relative; cursor: pointer; margin-bottom: -1.5%; transition: transform .18s ease, filter .18s; }
.desk:nth-child(n+5) { z-index: 2; } .desk:nth-child(n+9) { z-index: 3; }
.desk:hover { transform: translateY(-3px); filter: brightness(1.08); }
.desk-sel .rig { filter: drop-shadow(0 0 10px rgba(255, 122, 89, .55)); }
.desk-sel .plate { border-color: var(--acc); }
.plate { position: absolute; left: 50%; bottom: -1%; transform: translateX(-50%); background: rgba(14, 16, 22, .88); border: 1px solid var(--line);
  border-radius: 9px; padding: 3px 10px; text-align: center; font-size: 11.5px; white-space: nowrap; z-index: 5; }
.plate b { color: #fff; } .plate small { display: block; color: var(--muted); font-size: 10px; max-width: 190px; overflow: hidden; text-overflow: ellipsis; }
.badge { position: absolute; top: 8%; left: 64%; width: 9%; aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 15px; z-index: 6; animation: popin .35s ease-out; box-shadow: 0 4px 12px rgba(0,0,0,.4); }
.badge-ok { background: var(--ok); color: #0c2a1b; } .badge-err { background: var(--bad); color: #2a0c0c; } .badge-wait { background: var(--wait); color: #2a240c; font-size: 12px; }
.bubble { position: absolute; top: -2%; left: 50%; transform: translateX(-50%); width: 92%; max-height: 74px; overflow: hidden; background: #f4f1ea; color: #1d1d1d; border-radius: 12px; padding: 7px 10px; font-size: 11.5px; line-height: 1.35; z-index: 8; box-shadow: 0 8px 22px rgba(0,0,0,.45); display: flex; flex-direction: column; justify-content: flex-end; animation: pop .25s ease-out; }
.bubble::after { content: ""; position: absolute; bottom: -8px; left: 50%; margin-left: -8px; border: 8px solid transparent; border-bottom: 0; border-top-color: #f4f1ea; }
.bubble-err { background: #ffe1e1; } .bubble-err::after { border-top-color: #ffe1e1; }

/* painted cat rig: layers are 1200x900 paintings; pivots in % of that canvas */
.rig { position: relative; width: 100%; aspect-ratio: 1020 / 840; }
/* the painting is 1200x900 with empty margins: show x 90..1110, y 60..900 */
.rig-in { position: absolute; width: 117.65%; height: 107.14%; left: -8.82%; top: -7.14%; }
.rl { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; user-select: none; }
.r-eyes { -webkit-mask-size: 100% 100%; mask-size: 100% 100%; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
.r-body { transform-origin: 43.75% 73.33%; animation: breathe 3.6s ease-in-out infinite; animation-delay: var(--d); }
.r-head { transform-origin: 43.75% 48.89%; }
.r-earL { transform-origin: 37.08% 22.22%; animation: twitchL 8.4s infinite; animation-delay: calc(var(--d) * 1.3); }
.r-earR { transform-origin: 50.42% 22.22%; animation: twitchR 6.2s infinite; animation-delay: var(--d); }
.r-tail { transform-origin: 57% 72.22%; animation: tailsway 3.8s ease-in-out infinite; animation-delay: var(--d); }
.r-pawL { transform-origin: 36.67% 57.78%; } .r-pawR { transform-origin: 50.83% 57.78%; }
.r-lids { opacity: 0; animation: blink 4.8s infinite; animation-delay: calc(var(--d) * 1.7); }
.r-glow { animation: scrglow 3.2s ease-in-out infinite; animation-delay: var(--d); }
.r-steam { animation: steam 3.4s ease-in-out infinite; animation-delay: var(--d); }
.r-scan { position: absolute; left: 67.5%; top: 44%; width: 20%; height: 2px; background: linear-gradient(90deg, transparent, #7fe8d8, transparent); opacity: .7; animation: scan 2.2s linear infinite; }
.rig-working .r-head { animation: headwork 7s ease-in-out infinite; animation-delay: var(--d); }
.rig-working .r-iris { animation: lookwork 7s ease-in-out infinite; animation-delay: var(--d); }
.rig-working .r-pawL { animation: typeA 1.8s infinite; animation-delay: var(--d); }
.rig-working .r-pawR { animation: typeB 1.8s infinite; animation-delay: var(--d); }
.rig-working .r-tail { animation-duration: 2.4s; }
.rig-idle .r-head { animation: headidle 9s ease-in-out infinite; animation-delay: var(--d); }
.rig-idle .r-iris { animation: lookidle 9s ease-in-out infinite; animation-delay: var(--d); }
.rig-done .r-head { animation: headdone 1.8s ease-in-out infinite; }
.rig-done .r-lids { animation: none; opacity: 1; }
.rig-error .r-earL { animation: none; transform: rotate(-26deg) translateY(3%); }
.rig-error .r-earR { animation: none; transform: rotate(26deg) translateY(3%); }
.rig-error .r-tail { animation: tailsway .5s ease-in-out infinite; }
@keyframes breathe { 50% { transform: scale(1.006, 1.012); } }
@keyframes twitchR { 0%,86%,100% { transform: none; } 88% { transform: rotate(9deg); } 90% { transform: rotate(-3deg); } 92% { transform: none; } }
@keyframes twitchL { 0%,86%,100% { transform: none; } 88% { transform: rotate(-9deg); } 90% { transform: rotate(3deg); } 92% { transform: none; } }
@keyframes tailsway { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(6deg); } }
@keyframes blink { 0%,91%,97%,100% { opacity: 0; } 93%,95% { opacity: 1; } }
@keyframes scrglow { 50% { opacity: .72; } }
@keyframes steam { 0% { opacity: 0; transform: translateY(1.5%); } 35% { opacity: .9; } 100% { opacity: 0; transform: translateY(-3%); } }
@keyframes scan { from { transform: translateY(0); } to { transform: translateY(1400%); } }
@keyframes headwork { 0%,36%,100% { transform: none; } 42%,62% { transform: translate(.6%, .2%) rotate(4deg); } 68% { transform: none; } 82% { transform: rotate(-1.2deg); } }
@keyframes lookwork { 0%,36%,100% { transform: translate(0, .5%); } 42%,62% { transform: translate(.9%, 0); } 68% { transform: translate(0, .5%); } }
@keyframes headidle { 0%,18%,100% { transform: none; } 26%,40% { transform: translateX(-.5%) rotate(-5deg); } 50%,62% { transform: translateX(.5%) rotate(4deg); } 72% { transform: none; } }
@keyframes lookidle { 0%,18%,100% { transform: none; } 26%,40% { transform: translateX(-1%); } 50%,62% { transform: translateX(1%); } 72% { transform: none; } }
@keyframes headdone { 0%,100% { transform: rotate(-6deg); } 50% { transform: rotate(-8deg) translateY(-.6%); } }
@keyframes typeA { 0%,8%,16%,24%,52%,60%,100% { transform: none; } 4%,12%,20%,56% { transform: translateY(-1.1%) rotate(-1.5deg); } }
@keyframes typeB { 0%,30%,38%,46%,70%,78%,86%,100% { transform: none; } 34%,42%,74%,82% { transform: translateY(-1.1%) rotate(1.5deg); } }

/* flights */
.flight { position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; animation: fly 1.6s cubic-bezier(.45,.05,.3,1) forwards; display: flex; align-items: center; gap: 6px; }
.flight .doc { font-size: 26px; filter: drop-shadow(0 6px 6px rgba(0,0,0,.4)); }
.flight span { background: var(--acc); color: #1a0f0a; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 6px; }
.render-bar { position: absolute; left: 50%; bottom: 30px; transform: translateX(-50%); background: #1a1d22ee; border: 1px solid var(--acc); border-radius: 12px; padding: 10px 16px; display: flex; gap: 12px; align-items: center; z-index: 15; min-width: 420px; }
.render-bar div { flex: 1; height: 8px; background: #2a2f38; border-radius: 4px; } .render-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--acc), var(--acc2)); border-radius: 4px; transition: width .3s; }

/* right panel */
.rpanel { width: 380px; background: var(--panel); border-left: 1px solid var(--line); padding: 18px; overflow: auto; position: relative; }
.rpanel-wide { width: min(720px, 52vw); }
.rpanel-log { width: 320px; }
.close { position: absolute; right: 12px; top: 10px; background: none; border: 0; color: var(--muted); font-size: 24px; cursor: pointer; }
.log { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; } .log small { color: var(--muted); } .log b { color: var(--acc2); }
.agentp-head { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; } .agentp-head h2 { margin: 0; }
.avatar { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; background: radial-gradient(circle at 40% 35%, #26304a, #0b0e17); border: 2px solid var(--line); }
.kv { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; font-size: 12.5px; margin: 10px 0; } .kv span { color: var(--muted); }
.kv-row { display: contents; } .kv-row b { font-weight: 500; font-size: 12px; }
.live { background: #0f1216; border: 1px solid var(--line); border-radius: 10px; padding: 10px; white-space: pre-wrap; word-break: break-word; font-size: 12px; max-height: 46vh; overflow: auto; color: #cfd6df; }
.form { display: flex; flex-direction: column; gap: 12px; padding-bottom: 70px; }
.field { display: flex; flex-direction: column; gap: 6px; } .field > span { font-size: 12.5px; color: var(--muted); font-weight: 600; }
.field em { font-style: normal; font-size: 11px; margin-left: 6px; } .ok { color: var(--ok); } .bad { color: var(--bad); }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
.row-tight { display: flex; gap: 8px; }
.row-end { display: flex; justify-content: flex-end; gap: 8px; }
.sticky { position: sticky; bottom: -18px; background: var(--panel); padding: 12px 0; border-top: 1px solid var(--line); margin-top: 8px; }
.check { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; } .check input { width: auto; margin-top: 3px; }
.estimate { background: #11141a; border: 1px dashed var(--line); border-radius: 10px; padding: 10px; } .estimate span { display: block; font-size: 12px; color: var(--muted); } .estimate b { font-size: 22px; color: var(--acc2); } .estimate small { display: block; color: var(--muted); font-size: 11px; }
.angles { display: flex; flex-direction: column; gap: 10px; }
.angle { border: 1px solid var(--line); border-radius: 12px; padding: 12px; cursor: pointer; background: #181c21; } .angle:hover { border-color: #4a5260; }
.angle-on { border-color: var(--acc); background: #2a1f1a; } .angle b { font-size: 15px; } .angle p { margin: 6px 0; }
.sblock { display: grid; grid-template-columns: 46px 1fr; gap: 8px; margin-bottom: 6px; } .sblock small { color: var(--muted); padding-top: 9px; }
.sblock-fixed textarea { border-color: var(--ok); }
.issues { background: #11141a; border-radius: 10px; padding: 8px 12px; font-size: 12.5px; } .issues em { color: var(--ok); font-style: normal; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.tile { background: #181c21; border: 1px solid var(--line); border-radius: 12px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
.tile-img { position: relative; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; background: #0f1216; }
.tile-img img { width: 100%; height: 100%; object-fit: cover; }
.tile-busy { position: absolute; inset: 0; background: rgba(0,0,0,.6); display: grid; place-items: center; }
.tile-line { font-size: 11.5px; margin: 0; color: #c9ced6; max-height: 48px; overflow: hidden; }
.tile-actions { display: flex; gap: 4px; } .tile-actions input { padding: 4px 6px; font-size: 11.5px; }
.noimg { width: 100%; height: 100%; display: grid; place-items: center; color: var(--muted); font-size: 12px; }
.card-prev { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px; text-align: center; background: radial-gradient(ellipse at 30% 20%, #23303b, #0c0e10 70%); }
.card-prev b { font-size: 13px; } .card-prev small { color: var(--muted); }
.player video { width: 100%; border-radius: 10px; background: #000; }
.player-v video { width: 100%; max-height: 360px; }
.thumbs { display: flex; flex-direction: column; gap: 8px; } .thumbs img { width: 100%; border-radius: 8px; }
.notes { background: #11141a; border-radius: 10px; padding: 10px; font-size: 12.5px; } .notes p { margin: 4px 0; }

/* wizard */
.wizard { height: 100%; display: grid; place-items: center; background: #06070c center / cover no-repeat; position: relative; }
.wizard::before { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 40%, rgba(6, 8, 14, .35), rgba(6, 8, 14, .85)); }
.wiz-card { position: relative; width: min(680px, 92vw); background: rgba(22, 25, 32, .92); border: 1px solid var(--line); border-radius: 20px; padding: 30px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 30px 80px rgba(0, 0, 0, .55); backdrop-filter: blur(6px); }
.wiz-team { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px 6px; margin: 4px 0 6px; }
.wiz-team figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; animation: popin .4s ease-out backwards; }
.wiz-team figure:nth-child(n) { animation-delay: calc(var(--i, 0) * 40ms); }
.wiz-team img { width: 62px; height: 62px; border-radius: 50%; object-fit: cover; background: radial-gradient(circle at 40% 35%, #26304a, #0b0e17); border: 2px solid #2c3242; transition: transform .2s; }
.wiz-team img:hover { transform: scale(1.12) rotate(-3deg); border-color: var(--acc); }
.wiz-team figcaption { font-size: 11px; color: var(--muted); }
.wiz-card h1 { font-size: 26px; }
.wiz-steps { display: flex; gap: 6px; } .wiz-steps span { flex: 1; text-align: center; font-size: 11px; padding: 5px; border-radius: 6px; background: #22262d; color: var(--muted); }
.wiz-steps .on { background: var(--acc); color: #1a0f0a; font-weight: 700; } .wiz-steps .done { background: #1f3329; color: #a9e9c8; }

/* toasts */
.toasts { position: fixed; right: 18px; bottom: 18px; display: flex; flex-direction: column; gap: 8px; z-index: 100; }
.toast { background: #22262d; border: 1px solid var(--line); border-left: 4px solid var(--acc2); padding: 10px 14px; border-radius: 10px; max-width: 420px; font-size: 13px; box-shadow: 0 10px 30px rgba(0,0,0,.4); animation: popin .25s; }
.toast-error { border-left-color: var(--bad); } .toast-success { border-left-color: var(--ok); }

@keyframes pop { from { transform: translateX(-50%) scale(.85); opacity: 0; } to { opacity: 1; } }
@keyframes glow { 0%,100% { box-shadow: 0 0 0 rgba(255,106,61,0); } 50% { box-shadow: 0 0 14px rgba(255,106,61,.45); } }
@keyframes pulse { 50% { opacity: .35; } }
@keyframes fly { 0% { transform: translate(var(--x0), var(--y0)) scale(.6); opacity: 0; } 15% { opacity: 1; transform: translate(var(--x0), calc(var(--y0) - 40px)) scale(1); } 85% { opacity: 1; } 100% { transform: translate(var(--x1), var(--y1)) scale(.7); opacity: 0; } }
@keyframes popin { from { transform: scale(.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }

/* update, trial, YouTube */
.side-note { border: 1px solid var(--line); background: var(--panel2); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; }
.side-note b { font-size: 13px; }
.side-note-ok { border-color: rgba(63, 201, 138, .45); background: linear-gradient(180deg, rgba(63, 201, 138, .12), rgba(63, 201, 138, .03)); }
.side-note-trial { border-color: rgba(255, 189, 114, .4); background: linear-gradient(180deg, rgba(255, 122, 77, .13), rgba(255, 122, 77, .03)); }
.side-note .row-tight { flex-direction: column; gap: 6px; }
.side-note .row-tight .btn { width: 100%; }
.mini-bar { height: 5px; border-radius: 3px; background: #0c101b; overflow: hidden; }
.mini-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--acc), var(--acc2)); transition: width .3s; }
.btn-yt { background: linear-gradient(180deg, #ff3b3b, #d91f1f); border-color: #ff4a4a; color: #fff; font-weight: 700; box-shadow: 0 6px 18px rgba(230, 30, 30, .25); }
.btn-yt:hover { background: linear-gradient(180deg, #ff5555, #e52b2b); border-color: #ff6a6a; }
.trial-note { border: 1px solid rgba(255, 189, 114, .4); background: rgba(255, 122, 77, .08); color: #ffd9b8; border-radius: 10px; padding: 10px 12px; font-size: 13px; margin: 0; }
.yt-account { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: #0f1320; }
.yt-account .btn { flex: none; }
.yt-status { font-size: 12.5px; padding: 8px 12px; border-radius: 9px; background: #0f1320; border: 1px solid var(--line); display: flex; flex-direction: column; gap: 6px; word-break: break-all; }
.yt-ok { border-color: rgba(63, 201, 138, .45); color: #a9e9c8; } .yt-err { border-color: rgba(255, 100, 100, .5); color: #ffb3b3; }
.wiz-top { display: flex; gap: 10px; align-items: center; }
.wiz-top .wiz-steps { flex: 1; }
.wiz-lang { width: auto; padding: 4px 8px; font-size: 12px; }
.wiz-trial { border-top: 1px dashed var(--line); margin-top: 6px; padding-top: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.wiz-trial p { margin: 0; }

/* AI providers */
.provs { display: flex; flex-direction: column; gap: 6px; }
.prov { border: 1px solid var(--line); border-radius: 10px; background: #0f1320; }
.prov-open { border-color: #3d4866; }
.prov-head { display: grid; grid-template-columns: minmax(150px, auto) 1fr auto; gap: 10px; align-items: baseline; padding: 9px 12px; cursor: pointer; }
.prov-head:hover { background: #141a2b; border-radius: 10px; }
.prov-head small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.prov-head em { font-style: normal; font-size: 12px; }
.prov-body { display: flex; flex-direction: column; gap: 8px; padding: 0 12px 12px; }
.prov-body .row-tight { align-items: center; flex-wrap: wrap; }
.block { display: block; margin-top: 2px; }
/* project bar: budget editor and delete */
.budget-edit { display: inline-flex; align-items: center; gap: 6px; }
.budget-edit input { width: 80px; }
.btn-danger:hover:not(:disabled) { color: #ffb3b3; border-color: rgba(255, 100, 100, .5); }
/* boot error */
.boot-err { max-width: 560px; margin: 18vh auto; text-align: center; }
.boot-err pre { white-space: pre-wrap; text-align: left; background: rgba(255,255,255,.05); padding: 12px; border-radius: 8px; font-size: 12px; max-height: 30vh; overflow: auto; }
/* ready-made teams */
.presets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 8px; }
.preset { border: 1px solid rgba(255,255,255,.12); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.preset p { margin: 0; flex: 1; }
.preset-on { border-color: rgba(232,145,58,.8); background: rgba(232,145,58,.08); }
.wiz-teams { display: flex; flex-direction: column; gap: 6px; margin: 6px 0 10px; }
.wiz-team-opt { padding: 8px 10px; border: 1px solid rgba(255,255,255,.12); border-radius: 8px; }
.wiz-team-opt.on { border-color: rgba(232,145,58,.8); }

/* ---- queue, estimate, topics, versions, channel look, Piper (28 Nov 2026) ---- */
.pbar-wait { color: var(--wait); font-size: 12.5px; flex: 1 1 260px; min-width: 220px; }
.estimate small.ok { color: var(--ok); } .estimate small.warn { color: var(--wait); }
.btn-on { border-color: var(--acc); color: var(--acc2); }
.field-inline { flex: 0 0 auto; min-width: 90px; }
.qlist { display: flex; flex-direction: column; gap: 6px; margin: 10px 0; max-height: 340px; overflow: auto; }
.qitem { flex-shrink: 0; display: grid; grid-template-columns: 12px 1fr auto auto; gap: 8px; align-items: center; background: #11141a; border: 1px solid var(--line); border-radius: 9px; padding: 7px 10px; }
.qitem b { display: block; font-size: 13px; font-weight: 500; } .qitem small { color: var(--muted); font-size: 11.5px; }
.qitem-done { opacity: .75; } .qitem-error { border-color: rgba(255,100,100,.45); }
.ideas { display: flex; flex-direction: column; gap: 8px; margin: 10px 0; }
.idea { display: flex; flex-direction: column; gap: 4px; background: #11141a; border: 1px solid var(--line); border-radius: 10px; padding: 9px 11px; }
.idea .btn { align-self: flex-start; margin-top: 2px; } .idea-on { border-color: rgba(232,145,58,.7); }
.idea .searches { color: var(--acc2); font-size: 11.5px; }
.search-list { display: flex; flex-direction: column; gap: 3px; margin-top: 8px; max-height: 300px; overflow: auto; }
.search-row { position: relative; flex-shrink: 0; padding: 3px 8px; border-radius: 6px; cursor: pointer; font-size: 12.5px; overflow: hidden; }
.search-row i { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(255,122,77,.16); }
.search-row span { position: relative; } .search-row:hover { background: #1a1f28; }
.langs { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 8px 0; }
.lang-opt.on { color: var(--ok); }
.shorts-up { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.brand-box { display: flex; flex-direction: column; gap: 8px; }
.field-color input { height: 36px; padding: 2px; cursor: pointer; }
.brand-logo { display: flex; gap: 12px; align-items: center; }
.brand-logo img, .brand-logo .noimg { width: 72px; height: 72px; object-fit: contain; background: #0c101b; border: 1px solid var(--line); border-radius: 10px; font-size: 11px; display: flex; align-items: center; justify-content: center; }
.brand-logo > div { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .brand-logo small { flex-basis: 100%; }

/* TikTok and Instagram box */
.social-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 6px 0; flex-shrink: 0; }
.social-row a { cursor: pointer; }
```

---

## src/renderer/src/env.d.ts

```ts
/// <reference types="vite/client" />
```

---

## src/renderer/src/i18n.ts

```ts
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
```

---

## src/renderer/src/main.tsx

```tsx
import './assets/app.css'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')!).render(<App />)
```

---

## src/renderer/src/office/CatRig.tsx

```tsx
import type { AgentId, AgentState } from '../../../shared/types'
import { CAT_LAYERS } from './cats'

// A painted cat at its desk, built from transparent layers (see scratch/catrig/paint_cats.py).
// Every cat shares one rig: the same pivots, so one set of CSS animations drives all twelve.
const STATE: Record<AgentState, string> = {
  idle: 'rig-idle',
  waiting: 'rig-idle',
  thinking: 'rig-working',
  done: 'rig-done',
  error: 'rig-error',
}

export function CatRig({ id, state, seed = 0 }: { id: AgentId; state: AgentState; seed?: number }): React.JSX.Element {
  const has = new Set(CAT_LAYERS[id] ?? [])
  const src = (n: string): string => `./cats/${id}/${n}.webp`
  const L = (n: string, cls = ''): React.JSX.Element | null =>
    has.has(n) ? <img className={`rl ${cls}`} src={src(n)} alt="" draggable={false} /> : null
  // desync the cats: each one breathes, blinks and twitches on its own clock
  const style = { '--d': `${-(seed * 0.73) % 7}s` } as React.CSSProperties
  // the eye mask must be an inline url (a url inside a CSS variable resolves against the stylesheet in the build)
  const mask = `url(${src('eyemask')})`
  const eyes = { WebkitMaskImage: mask, maskImage: mask } as React.CSSProperties
  return (
    <div className={`rig ${STATE[state]}`} style={style}>
      <div className="rig-in">
      {L('back')}
      {L('glow', 'r-glow')}
      {state === 'thinking' ? <div className="r-scan" /> : null}
      {L('tail', 'r-tail')}
      <div className="rl r-body">
        {L('body')}
        {L('neck')}
      </div>
      <div className="rl r-head">
        {L('earL', 'r-earL')}
        {L('earR', 'r-earR')}
        {L('head')}
        {L('socket')}
        <div className="rl r-eyes" style={eyes}>{L('iris', 'r-iris')}</div>
        {L('lids', 'r-lids')}
        {L('acc')}
      </div>
      {L('desk')}
      {L('pawL', 'r-pawL')}
      {L('pawR', 'r-pawR')}
      {L('steam', 'r-steam')}
      </div>
    </div>
  )
}
```

---

## src/renderer/src/office/Office.tsx

```tsx
import { useLayoutEffect, useRef, useState } from 'react'
import type { AgentId, AgentInfo, Project } from '../../../shared/types'
import { CatRig } from './CatRig'
import { set, useStore, money, currentProject } from '../store'
import { t, tr, roleOf, descOf, stageTitle } from '../i18n'

const shortModel = (m: string): string => (m === 'local' ? t('runs on this PC') : m.split('/').pop()!.replace(/:free$/, ' ' + t('(free)')))

function Desk({ a, seed, onRef }: { a: AgentInfo; seed: number; onRef: (el: HTMLDivElement | null) => void }): React.JSX.Element {
  const st = useStore((s) => s.agents[a.id]?.state ?? 'idle')
  const label = useStore((s) => s.agents[a.id]?.label)
  const text = useStore((s) => s.stream[a.id] ?? '')
  const model = useStore((s) => s.settings?.models[a.id] || a.defaultModel)
  const selected = useStore((s) => s.panel.kind === 'agent' && s.panel.agent === a.id)
  const bubble = st === 'thinking' ? (text ? text.replace(/\s+/g, ' ').slice(-150) : tr(label) || '…') : st === 'error' ? tr(label) || t('Error') : ''
  return (
    <div ref={onRef} className={`desk desk-${st} ${selected ? 'desk-sel' : ''}`} onClick={() => set({ panel: { kind: 'agent', agent: a.id } })} title={descOf(a.id, a.description)}>
      {bubble ? <div className={`bubble ${st === 'error' ? 'bubble-err' : ''}`}><span>{bubble}</span></div> : null}
      <CatRig id={a.id} state={st} seed={seed} />
      {st === 'done' ? <div className="badge badge-ok">✓</div> : null}
      {st === 'error' ? <div className="badge badge-err">!</div> : null}
      {st === 'waiting' ? <div className="badge badge-wait">⌛</div> : null}
      <div className="plate">
        <b>{a.name}</b> · {roleOf(a.id, a.role)}
        <small>{label && st === 'thinking' ? tr(label) : shortModel(model)}</small>
      </div>
    </div>
  )
}

function StageBoard({ p }: { p: Project }): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  return (
    <div className="board">
      {meta?.stages.map((s) => {
        const st = p.stages.find((x) => x.id === s.id)!
        return (
          <div key={s.id} className={`chip chip-${st.status}`} onClick={() => st.status === 'review' && set({ panel: { kind: 'review' } })}>
            <span>{stageTitle(s.id, s.title)}</span>
            {s.gate ? <em title={t('You approve this step')}>●</em> : null}
          </div>
        )
      })}
    </div>
  )
}

export function Office(): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const p = useStore(currentProject)
  const flights = useStore((s) => s.flights)
  const render = useStore((s) => s.render)
  const balance = useStore((s) => s.balance)
  const refs = useRef<Record<string, HTMLDivElement | null>>({})
  const box = useRef<HTMLDivElement | null>(null)
  const [, force] = useState(0)
  useLayoutEffect(() => {
    const r = (): void => force((x) => x + 1)
    window.addEventListener('resize', r)
    return () => window.removeEventListener('resize', r)
  }, [])
  const center = (id: AgentId): { x: number; y: number } => {
    const el = refs.current[id], b = box.current
    if (!el || !b) return { x: 0, y: 0 }
    const r = el.getBoundingClientRect(), bb = b.getBoundingClientRect()
    return { x: r.left - bb.left + r.width / 2, y: r.top - bb.top + r.height * 0.55 }
  }
  return (
    <div className="office" ref={box}>
      <div className="office-head">
        {p ? <StageBoard p={p} /> : <div className="board board-empty">{t('Create a project to put the team to work')}</div>}
        <div className="meters">
          {p ? (
            <div className="meter" title={t('Spent on this project / budget')}>
              <span>{t('Project')}</span>
              <b>{money(p.spentUsd)}</b>
              <small>{t('of {m}', { m: money(p.budgetUsd) })}</small>
            </div>
          ) : null}
          <div className="meter" title={t('OpenRouter balance')}>
            <span>{t('Balance')}</span>
            <b>{balance ? money(balance.total - balance.used) : '—'}</b>
            <small>OpenRouter</small>
          </div>
        </div>
      </div>
      <div className="floor" style={{ backgroundImage: 'url(./office/bg.webp)' }}>
        <div className="desks">
          {meta?.agents.map((a, i) => <Desk key={a.id} a={a} seed={i} onRef={(el) => (refs.current[a.id] = el)} />)}
        </div>
      </div>
      {flights.map((f) => {
        const a = center(f.from), b = center(f.to)
        return (
          <div key={f.id} className="flight" style={{ '--x0': `${a.x}px`, '--y0': `${a.y}px`, '--x1': `${b.x}px`, '--y1': `${b.y}px` } as React.CSSProperties}>
            <div className="doc">📄</div>
            <span>{tr(f.label)}</span>
          </div>
        )
      })}
      {render ? (
        <div className="render-bar">
          <span>{tr(render.label)}</span>
          <div><i style={{ width: `${Math.round(render.progress * 100)}%` }} /></div>
          <b>{Math.round(render.progress * 100)}%</b>
        </div>
      ) : null}
    </div>
  )
}
```

---

## src/renderer/src/office/cats.ts

```ts
// generated by scratch/catrig/pack_cats.py: which painted layers each cat has
export const CAT_LAYERS: Record<string, string[]> = {
 "artist": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "narrator": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "researcher": [
  "back",
  "glow",
  "tail",
  "body",
  "neck",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "producer": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "storyboarder": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR"
 ],
 "editor": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "archivist": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR"
 ],
 "writer": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "inspector": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR"
 ],
 "factchecker": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR"
 ],
 "sound": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR"
 ],
 "packager": [
  "back",
  "glow",
  "tail",
  "body",
  "neck",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR"
 ]
}
```

---

## src/renderer/src/panels/Panels.tsx

```tsx
import { useEffect, useMemo, useState } from 'react'
import type { AgentId, AgentInfo, Brief, Cap, Estimate, ModelInfo, Project, ProviderInfo, QueueDefaults, QueueState, Script, Packaging, Settings, VoiceInfo } from '../../../shared/types'
import { call, get, set, useStore, currentProject, money, toast, refreshBalance } from '../store'
import { t, tr, roleOf, descOf, stageTitle, LANGS } from '../i18n'

// ---------------- Sidebar ----------------
export function Sidebar(): React.JSX.Element {
  const projects = useStore((s) => s.projects)
  const current = useStore((s) => s.current)
  return (
    <aside className="sidebar">
      <div className="brand">
        <img className="logo" src="./cats/producer/portrait.webp" alt="" />
        <div>
          <b>The Smartest Cat AI</b>
          <small>{t('AI video team')}</small>
        </div>
      </div>
      <button className="btn btn-acc" onClick={() => set({ panel: { kind: 'new' } })}>{t('+ New video')}</button>
      <QueueButton />
      <div className="plist">
        {projects.length === 0 ? <p className="muted small">{t('No projects yet.')}</p> : null}
        {projects.map((p) => (
          <div key={p.id} className={`pitem ${p.id === current ? 'pitem-on' : ''}`} onClick={() => set({ current: p.id, panel: { kind: p.status === 'review' ? 'review' : 'none' } })}>
            <b>{p.name}</b>
            <small>
              <span className={`dot dot-${p.status}`} /> {statusText(p)} · {money(p.spentUsd)}
            </small>
          </div>
        ))}
      </div>
      <UpdateBanner />
      <TrialBanner />
      <button className="btn btn-ghost" onClick={() => set({ panel: { kind: 'settings' } })}>{t('⚙ Settings')}</button>
    </aside>
  )
}

function UpdateBanner(): React.JSX.Element | null {
  const u = useStore((s) => s.update)
  if (u.status === 'downloading') return <div className="side-note"><span>{t('Updating to {v}… {p}%', { v: u.version ?? '', p: Math.round((u.progress ?? 0) * 100) })}</span><div className="mini-bar"><i style={{ width: `${Math.round((u.progress ?? 0) * 100)}%` }} /></div></div>
  if (u.status === 'ready') return (
    <div className="side-note side-note-ok">
      <b>{t('Version {v} is ready', { v: u.version ?? '' })}</b>
      <button className="btn btn-acc btn-s" onClick={() => void call('update:install')}>{t('Restart to update')}</button>
    </div>
  )
  return null
}

function TrialBanner(): React.JSX.Element | null {
  const s = useStore((x) => x.settings)
  const meta = useStore((x) => x.meta)
  if (!meta?.licenseRequired || s?.license.status === 'valid') return null
  return (
    <div className="side-note side-note-trial">
      <b>{s?.trial.available ? t('Free trial: 1 video') : t('Free trial used')}</b>
      <div className="row-tight">
        <button className="btn btn-acc btn-s" onClick={() => void call('openExternal', meta.purchaseUrl)}>{t('Buy a licence')}</button>
        <button className="btn btn-s" onClick={() => set({ panel: { kind: 'settings' } })}>{t('Enter licence key')}</button>
      </div>
    </div>
  )
}

export function statusText(p: Project): string {
  if (p.status === 'review') {
    const st = p.stages.find((s) => s.status === 'review')
    return st ? t('Waiting for you: {s}', { s: titleOf(st.id) }) : t('Waiting for you')
  }
  return t(({ idle: 'Not started', running: 'Working', paused: 'Paused', done: 'Finished', error: 'Needs attention' } as Record<string, string>)[p.status] ?? p.status)
}
const TITLES: Record<string, string> = { angles: 'Angle', research: 'Research', script: 'Script', factcheck: 'Script review', shotlist: 'Storyboard', assets: 'Images', voice: 'Voice', render: 'Render', inspect: 'Quality check', package: 'Final review' }
const titleOf = (id: string): string => stageTitle(id, TITLES[id] ?? id)

// ---------------- Project bar ----------------
export function ProjectBar(): React.JSX.Element | null {
  const p = useStore(currentProject)
  const [editBudget, setEditBudget] = useState<string | null>(null)
  if (!p) return null
  const running = p.status === 'running'
  const errStage = p.stages.find((s) => s.status === 'error')
  const saveBudget = async (): Promise<void> => {
    const v = Number(editBudget)
    if (!Number.isFinite(v) || v <= 0) return toast('error', t('Enter a budget in dollars, for example 5'))
    await call('project:budget', p.id, v)
    setEditBudget(null)
  }
  const remove = async (): Promise<void> => {
    if (!window.confirm(t('Delete the project "{n}" and all its files? This cannot be undone.', { n: p.name }))) return
    await call('project:delete', p.id)
    set((s) => {
      const projects = s.projects.filter((x) => x.id !== p.id)
      return { projects, current: projects[0]?.id ?? null, panel: { kind: 'none' } }
    })
  }
  return (
    <div className="pbar">
      <div className="pbar-title">
        <b>{p.name}</b>
        <small>{statusText(p)}</small>
      </div>
      {errStage ? <div className="pbar-err">⚠ {tr(errStage.error)}</div> : null}
      {p.resumeAt ? <div className="pbar-wait">⏰ {t('Free limit used up. Continues by itself at {time}', { time: whenText(p.resumeAt) })}</div> : null}
      <div className="pbar-actions">
        {p.status === 'review' ? <button className="btn btn-acc" onClick={() => set({ panel: { kind: 'review' } })}>{t('Review now')}</button> : null}
        {running ? <button className="btn" onClick={() => call('project:stop', p.id)}>{t('■ Stop')}</button> : null}
        {!running && p.status !== 'review' && p.status !== 'done' ? <button className="btn btn-acc" onClick={() => call('project:start', p.id)}>{p.status === 'idle' ? t('▶ Start') : errStage ? t('↻ Retry') : t('▶ Continue')}</button> : null}
        {p.status === 'done' ? <button className="btn btn-yt" onClick={() => set({ panel: { kind: 'youtube' } })}>▶ {t('Upload to YouTube')}</button> : null}
        {p.status === 'done' ? <ExportButton id={p.id} /> : null}
        {editBudget === null ? (
          <button className="btn btn-ghost" title={t('Budget limit for this video (USD)')} onClick={() => setEditBudget(String(p.budgetUsd))}>{money(p.spentUsd)} / {money(p.budgetUsd)}</button>
        ) : (
          <span className="budget-edit">
            $<input type="number" min={0.1} step={0.5} value={editBudget} autoFocus onChange={(e) => setEditBudget(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void saveBudget(); if (e.key === 'Escape') setEditBudget(null) }} />
            <button className="btn btn-s" onClick={() => void saveBudget()}>{t('Save')}</button>
          </span>
        )}
        <button className="btn btn-ghost" onClick={() => call('project:open', p.id)}>{t('Open folder')}</button>
        <button className="btn btn-ghost btn-danger" disabled={running} title={running ? t('Stop the project first') : ''} onClick={() => void remove()}>{t('Delete')}</button>
      </div>
    </div>
  )
}

// Edit timeline for DaVinci Resolve / Premiere Pro (the folder opens when it is ready).
function ExportButton({ id, language, small }: { id: string; language?: string; small?: boolean }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const go = async (): Promise<void> => {
    setBusy(true)
    try {
      await call('project:export', id, language)
      toast('success', t('Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.'))
    } finally {
      setBusy(false)
    }
  }
  return <button className={`btn btn-ghost ${small ? 'btn-s' : ''}`} disabled={busy} title={t('Timeline for DaVinci Resolve or Premiere Pro')} onClick={() => void go()}>{busy ? t('working…') : t('Export for editing')}</button>
}

// ---------------- Right panel host ----------------
export function RightPanel(): React.JSX.Element | null {
  const panel = useStore((s) => s.panel)
  const p = useStore(currentProject)
  if (panel.kind === 'none') return p ? <LogPanel p={p} /> : null
  return (
    <div className={`rpanel ${panel.kind === 'review' || panel.kind === 'new' || panel.kind === 'settings' || panel.kind === 'youtube' || panel.kind === 'queue' || panel.kind === 'topics' ? 'rpanel-wide' : ''}`}>
      <button className="close" onClick={() => set({ panel: { kind: 'none' } })}>×</button>
      {panel.kind === 'agent' && panel.agent ? <AgentPanel id={panel.agent} /> : null}
      {panel.kind === 'settings' ? <SettingsPanel /> : null}
      {panel.kind === 'new' ? <NewProject /> : null}
      {panel.kind === 'review' && p ? <Review p={p} /> : null}
      {panel.kind === 'youtube' && p ? <YoutubePanel p={p} /> : null}
      {panel.kind === 'queue' ? <QueuePanel /> : null}
      {panel.kind === 'topics' ? <TopicsPanel /> : null}
    </div>
  )
}

function LogPanel({ p }: { p: Project }): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const name = (a: string): string => meta?.agents.find((x) => x.id === a)?.name ?? t('Studio')
  return (
    <div className="rpanel rpanel-log">
      <h3>{t('Team log')}</h3>
      <div className="log">
        {[...p.log].reverse().slice(0, 80).map((l, i) => (
          <div key={i}>
            <small>{new Date(l.at).toLocaleTimeString()}</small> <b>{name(l.agent)}</b> {tr(l.text)}
          </div>
        ))}
        {p.log.length === 0 ? <p className="muted">{t('Press Start and watch the team work.')}</p> : null}
      </div>
      {p.inspectNotes?.length ? (
        <>
          <h3>{t('Quality check')}</h3>
          <ul className="small">{p.inspectNotes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </>
      ) : null}
    </div>
  )
}

// ---------------- Agent panel ----------------
let providersCache: ProviderInfo[] | null = null
function useProviders(): ProviderInfo[] {
  const [p, setP] = useState<ProviderInfo[]>(providersCache ?? [])
  useEffect(() => {
    if (!providersCache) void call<ProviderInfo[]>('providers').then((x) => ((providersCache = x), setP(x))).catch(() => {})
  }, [])
  return p
}
const modelsCache: Record<string, ModelInfo[]> = {}
function useModels(provider: string): { list: ModelInfo[]; err: string } {
  const [st, setSt] = useState<{ list: ModelInfo[]; err: string }>({ list: modelsCache[provider] ?? [], err: '' })
  useEffect(() => {
    if (modelsCache[provider]) return setSt({ list: modelsCache[provider], err: '' })
    setSt({ list: [], err: '' })
    void call<ModelInfo[]>('models', provider)
      .then((x) => ((modelsCache[provider] = x), setSt({ list: x, err: '' })))
      .catch((e) => setSt({ list: [], err: tr((e as Error).message) }))
  }, [provider])
  return st
}
const providerOf = (m: string, provs: ProviderInfo[]): string => {
  const i = m.indexOf(':')
  const id = i > 0 ? m.slice(0, i) : ''
  return provs.some((p) => p.id === id) ? id : 'openrouter'
}
const usable = (p: ProviderInfo, s: Settings): boolean => p.id === 'openrouter' || !!s.providers[p.id]?.hasKey || (!!p.noKey && (p.id !== 'custom' || !!s.customBase))
const OUT: Record<string, string> = { text: 'text', vision: 'text', search: 'text', image: 'image', speech: 'speech' }

// Provider + model for one agent. Model ids of other providers are stored as "provider:model".
function ModelPicker({ a }: { a: AgentInfo }): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const value = s.models[a.id] || a.defaultModel
  const provs = useProviders()
  const [prov, setProv] = useState(() => providerOf(value, provs))
  useEffect(() => setProv(providerOf(value, provs)), [value, provs.length])
  const { list, err } = useModels(prov)
  const fit = useMemo(() => list.filter((m) => {
    if (prov !== 'openrouter') return m.outputs.includes(OUT[a.kind])
    if (a.kind === 'speech') return m.outputs.includes('speech')
    if (a.kind === 'image') return m.outputs.includes('image')
    return m.outputs.includes('text') && (a.kind !== 'vision' || m.vision) && (a.kind !== 'search' || m.id.startsWith('perplexity/'))
  }).sort((x, y) => x.promptUsd + x.completionUsd - (y.promptUsd + y.completionUsd)), [list, prov, a.kind])
  const choices = provs.filter((p) => p.caps.includes(a.kind as Cap) && (usable(p, s) || p.id === prov))
  const pick = (m: string): void => void call<Settings>('settings:set', { models: { [a.id]: m } }).then((x) => set({ settings: x }))
  const label = (id: string): string => (prov === 'openrouter' ? id : id.slice(prov.length + 1))
  const info = fit.find((m) => m.id === value)
  const mine = providerOf(value, provs) === prov
  return (
    <>
      <div className="row">
        <label className="field">
          <span>{t('Provider')}</span>
          <select value={prov} onChange={(e) => setProv(e.target.value)}>
            {choices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t('Model')}</span>
          {fit.length ? (
            <select value={fit.some((m) => m.id === value) ? value : ''} onChange={(e) => e.target.value && pick(e.target.value)}>
              {!fit.some((m) => m.id === value) ? <option value="">{mine ? label(value) : t('Choose a model')}</option> : null}
              {fit.slice(0, 200).map((m) => (
                <option key={m.id} value={m.id}>{label(m.id)}{m.promptUsd || m.completionUsd ? ` · $${m.promptUsd.toFixed(2)} / $${m.completionUsd.toFixed(2)}` : ''}</option>
              ))}
            </select>
          ) : (
            <input key={prov} placeholder={t('Model name')} defaultValue={mine ? label(value) : ''} onBlur={(e) => { const v = e.target.value.trim(); if (v) pick(prov === 'openrouter' ? v : prov + ':' + v) }} />
          )}
        </label>
      </div>
      {err ? <small className="bad">{err}</small> : (
        <small className="muted">{info && a.kind !== 'speech' && (info.promptUsd || info.completionUsd) ? t('${a} in / ${b} out per 1M tokens', { a: info.promptUsd.toFixed(2), b: info.completionUsd.toFixed(2) }) : t('Default: {m}', { m: a.defaultModel })}</small>
      )}
      {choices.length <= 1 ? <small className="muted block">{t('Connect more providers in Settings to see them here.')}</small> : null}
    </>
  )
}

// Voice of the narrator model, with a short preview.
function VoicePicker(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const meta = useStore((x) => x.meta)
  const model = s.models.narrator || meta?.agents.find((a) => a.id === 'narrator')?.defaultModel || ''
  const [list, setList] = useState<VoiceInfo[]>([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const save = (v: string): void => void call<Settings>('settings:set', { voice: v }).then((x) => set({ settings: x }))
  useEffect(() => {
    setErr('')
    void call<VoiceInfo[]>('voices', model)
      .then((v) => {
        setList(v)
        if (v.length && !v.some((x) => x.id === get().settings?.voice)) save(v[0].id)
      })
      .catch((e) => (setList([]), setErr(tr((e as Error).message))))
  }, [model])
  const preview = async (): Promise<void> => {
    setBusy(true)
    try {
      const url = await call<string>('voice:preview', model, s.voice, t('Hello! This is how I will narrate your video.'))
      void new Audio(url).play()
    } catch (e) {
      toast('error', tr((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <label className="field">
      <span>{t('Voice')}</span>
      <div className="row-tight">
        {list.length ? (
          <select value={list.some((v) => v.id === s.voice) ? s.voice : ''} onChange={(e) => save(e.target.value)}>
            {!list.some((v) => v.id === s.voice) ? <option value="">{s.voice || t('Choose a voice')}</option> : null}
            {list.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        ) : (
          <input key={model} defaultValue={s.voice} onBlur={(e) => save(e.target.value.trim() || 'bram')} />
        )}
        <button className="btn" disabled={busy || !s.voice} onClick={() => void preview()}>{busy ? t('working…') : '▶ ' + t('Listen')}</button>
      </div>
      {err ? <small className="bad">{err}</small> : <small className="muted">{t('{n} voices. A preview costs a fraction of a cent.', { n: list.length })}</small>}
    </label>
  )
}

function AgentPanel({ id }: { id: AgentId }): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const a = meta!.agents.find((x) => x.id === id)!
  const text = useStore((s) => s.stream[id] ?? '')
  const st = useStore((s) => s.agents[id])
  const p = useStore(currentProject)
  const spent = (p?.costs ?? []).filter((c) => c.agent === id).reduce((n, c) => n + c.usd, 0)
  return (
    <div className="agentp">
      <div className="agentp-head">
        <img className="avatar" src={`./cats/${a.id}/portrait.webp`} alt={a.name} />
        <div>
          <h2>{a.name}</h2>
          <p className="muted">{roleOf(a.id, a.role)}</p>
        </div>
      </div>
      <p>{descOf(a.id, a.description)}</p>
      <div className="kv">
        <span>{t('Status')}</span>
        <b>{t(st?.state ?? 'idle')}{st?.label ? ` · ${tr(st.label)}` : ''}</b>
        <span>{t('Spent on this project')}</span>
        <b>{money(spent)}</b>
      </div>
      {a.usesModel ? <ModelPicker a={a} /> : <p className="muted small">{t('Works on this computer, no model costs.')}</p>}
      {a.kind === 'speech' ? <VoicePicker /> : null}
      {a.kind === 'search' ? <p className="small muted">{t('Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.')}</p> : null}
      <h3>{t('Live output')}</h3>
      <pre className="live">{text || t('Nothing yet.')}</pre>
    </div>
  )
}

// Every AI provider: connect a key (or check a local server) and optionally give the whole team to it.
// ---------------- Ready-made teams ----------------
type PresetInfo = { id: string; name: string; description: string }
function PresetsBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [d, setD] = useState<{ list: PresetInfo[]; active: string | null } | null>(null)
  const [busy, setBusy] = useState('')
  const [quota, setQuota] = useState<{ used: number; limit: number; remaining: number } | null>(null)
  const orKey = !!s.providers.openrouter?.hasKey
  useEffect(() => {
    void window.api.call('presets').then((r) => r.ok && setD(r.data))
  }, [s.models])
  useEffect(() => {
    if (orKey) void window.api.call('freeQuota').then((r) => r.ok && setQuota(r.data))
  }, [orKey, d?.active])
  const apply = async (p: PresetInfo): Promise<void> => {
    setBusy(p.id)
    try {
      const r = await call<{ settings: Settings }>('preset:apply', p.id)
      set({ settings: r.settings })
      toast('success', t('Team preset applied: {p}', { p: tr(p.name) }))
    } finally {
      setBusy('')
    }
  }
  return (
    <div className="presets">
      {(d?.list ?? []).map((p) => (
        <div key={p.id} className={`preset ${d?.active === p.id ? 'preset-on' : ''}`}>
          <b>{tr(p.name)} {p.id === 'free' ? <em className="ok">$0</em> : null}</b>
          <p className="small">{tr(p.description)}</p>
          {p.id === 'free' && quota ? <small className="muted">{t('Free requests left today: {r} of {l}', { r: quota.remaining, l: quota.limit })}</small> : null}
          {!orKey ? <small className="muted">{t('Needs an OpenRouter key (sign-up is free).')}</small> : null}
          <button className={`btn btn-s ${d?.active === p.id ? '' : 'btn-acc'}`} disabled={!!busy || d?.active === p.id} onClick={() => void apply(p)}>
            {busy === p.id ? t('working…') : d?.active === p.id ? t('In use') : t('Use this team')}
          </button>
        </div>
      ))}
    </div>
  )
}

function ProvidersBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const provs = useProviders()
  const [open, setOpen] = useState<string | null>(null)
  const [key, setKey] = useState('')
  const [baseUrl, setBase] = useState(s.customBase)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const CAP: Record<string, string> = { text: 'Text', vision: 'Vision', search: 'Web search', image: 'Images', speech: 'Voice' }
  const connect = async (p: ProviderInfo): Promise<void> => {
    setBusy(true)
    setMsg('')
    try {
      if (p.id === 'custom') set({ settings: await call<Settings>('settings:set', { customBase: baseUrl }) })
      const r = await call<{ ok: boolean; message: string }>('key:check', key, p.id)
      setMsg(tr(r.message))
      if (r.ok) {
        if (key) set({ settings: await call<Settings>('settings:set', { providerKey: { id: p.id, key } }) })
        delete modelsCache[p.id]
        setKey('')
        refreshBalance()
      }
    } finally {
      setBusy(false)
    }
  }
  const team = async (p: ProviderInfo): Promise<void> => {
    setBusy(true)
    try {
      const r = await call<{ settings: Settings; changed: string[] }>('provider:preset', p.id)
      set({ settings: r.settings })
      toast('success', p.id === 'openrouter' ? t('Team models reset to defaults') : t('{n} agents now use {p}.', { n: r.changed.length, p: p.name }))
    } catch (e) {
      toast('error', tr((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="provs">
      {provs.map((p) => {
        const st = s.providers[p.id]
        const ok = usable(p, s) && (p.id !== 'openrouter' || !!st?.hasKey)
        return (
          <div key={p.id} className={`prov ${open === p.id ? 'prov-open' : ''}`}>
            <div className="prov-head" onClick={() => (setOpen(open === p.id ? null : p.id), setMsg(''), setKey(''))}>
              <b>{p.name}</b>
              <small className="muted">{p.caps.map((c) => t(CAP[c])).join(' · ')}</small>
              {p.noKey ? <em className="muted">{p.id === 'custom' && !s.customBase ? t('not set') : t('on this computer')}</em> : st?.hasKey ? <em className="ok">{t('saved {h}', { h: st.hint })}</em> : <em className="muted">{t('not connected')}</em>}
            </div>
            {open === p.id ? (
              <div className="prov-body">
                {p.id === 'custom' ? <input placeholder="http://localhost:8000/v1" value={baseUrl} onChange={(e) => setBase(e.target.value)} /> : null}
                {!p.noKey || p.id === 'custom' ? (
                  <input type="password" placeholder={p.id === 'custom' ? t('API key (if the server needs one)') : t('API key')} value={key} onChange={(e) => setKey(e.target.value)} />
                ) : (
                  <p className="small muted">{t('Runs on this computer, no key needed. Install it, download a model in it and keep it running.')}</p>
                )}
                {msg ? <p className="small">{msg}</p> : null}
                <div className="row-tight">
                  {p.keyUrl ? <a className="small" onClick={() => void call('openExternal', p.keyUrl)}>{p.noKey ? t('Download') : t('Get a key')}</a> : null}
                  <span style={{ flex: 1 }} />
                  {st?.hasKey && !p.noKey ? <button className="btn btn-s" onClick={() => void call<Settings>('settings:set', { providerKey: { id: p.id, key: '' } }).then((x) => set({ settings: x }))}>{t('Remove key')}</button> : null}
                  <button className="btn btn-s" disabled={busy || (!p.noKey && !key)} onClick={() => void connect(p)}>{p.noKey && p.id !== 'custom' ? t('Check') : t('Check and save')}</button>
                  {ok ? <button className="btn btn-s btn-acc" disabled={busy} onClick={() => void team(p)}>{t('Use for the whole team')}</button> : null}
                </div>
              </div>
            ) : null}
          </div>
        )
      })}
      <p className="small muted">{t('Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.')}</p>
    </div>
  )
}


// ---------------- New project ----------------
function NewProject(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const meta = useStore((s) => s.meta)
  const trial = !!meta?.licenseRequired && settings?.license.status !== 'valid'
  const maxMin = trial ? 3 : 15
  const [b, setB] = useState<Brief>({ topic: get().draftTopic, minutes: trial ? 2 : 6, language: settings?.language || 'English', audience: t('Curious adults who like history and true stories'), tone: t('Calm, serious documentary'), format: 'documentary', makeShort: true, voice: settings?.voice || 'bram' })
  const [budget, setBudget] = useState(settings?.budgetDefault ?? 3)
  const est = useEstimate(b.minutes, b.makeShort, b.shorts ?? 1)
  const go = async (): Promise<void> => {
    if (b.topic.trim().length < 8) return toast('error', t('Describe the topic in a few words.'))
    if (!settings?.hasKey) return toast('error', t('Connect an AI provider in Settings first.'))
    const p = await call<Project>('project:create', b, budget)
    set({ current: p.id, panel: { kind: 'none' }, draftTopic: '' })
    await call('project:start', p.id)
    if (trial) set({ settings: await call<Settings>('settings:get') })
  }
  return (
    <div className="form">
      <h2>{t('New video')}</h2>
      {trial ? <div className="trial-note">{settings?.trial.available ? t('Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.') : tr('The free trial video is already made. Buy a licence to make more videos.')}</div> : null}
      <label className="field">
        <span>{t('Topic')}</span>
        <textarea rows={3} placeholder={t("e.g. Why the Titanic's lookouts had no binoculars")} value={b.topic} onChange={(e) => setB({ ...b, topic: e.target.value })} />
        <small className="muted">{t('Any niche: history, science, business, nature, technology. The team will propose 3 angles.')} <a onClick={() => set({ panel: { kind: 'topics' } })}>{t('Find topics people search for')}</a></small>
      </label>
      <div className="row">
        <label className="field">
          <span>{t('Length: {n} min', { n: b.minutes })}</span>
          <input type="range" min={2} max={maxMin} value={Math.min(b.minutes, maxMin)} onChange={(e) => setB({ ...b, minutes: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t('Narration language')}</span>
          <select value={b.language} onChange={(e) => setB({ ...b, language: e.target.value })}>
            {['English', 'Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Russian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean'].map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>{t('Audience')}</span>
        <input value={b.audience} onChange={(e) => setB({ ...b, audience: e.target.value })} />
      </label>
      <label className="field">
        <span>{t('Tone')}</span>
        <input value={b.tone} onChange={(e) => setB({ ...b, tone: e.target.value })} />
      </label>
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={b.makeShort} onChange={(e) => setB({ ...b, makeShort: e.target.checked })} /> {t('Also make vertical Shorts')}
        </label>
        {b.makeShort ? (
          <label className="field field-inline">
            <span>{t('How many')}</span>
            <select value={b.shorts ?? 1} onChange={(e) => setB({ ...b, shorts: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        ) : null}
      </div>
      {b.makeShort && (b.shorts ?? 1) > 1 ? <small className="muted">{t('The first Short is cut from the opening, the others from the chapters.')}</small> : null}
      <div className="row">
        <label className="field">
          <span>{t('Budget limit for this video (USD)')}</span>
          <input type="number" min={0.5} step={0.5} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
        </label>
        <EstimateBox est={est} />
      </div>
      <button className="btn btn-acc btn-big" disabled={trial && !settings?.trial.available} onClick={() => void go()}>{t('Start the team')}</button>
    </div>
  )
}

// ---------------- Estimate ----------------
function whenText(at: number): string {
  const d = new Date(at)
  const today = new Date()
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === today.toDateString() ? time : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`
}

function useEstimate(minutes: number, makeShort: boolean, shorts: number): (Estimate & { quota?: { remaining: number; limit: number } | null }) | null {
  const models = useStore((s) => s.settings?.models)
  const [e, setE] = useState<(Estimate & { quota?: { remaining: number; limit: number } | null }) | null>(null)
  useEffect(() => {
    let live = true
    const tm = setTimeout(() => {
      void window.api.call('estimate', { minutes, makeShort, shorts }).then(async (r) => {
        if (!r.ok || !live) return
        const est = r.data as Estimate
        const q = est.freeRequests ? await window.api.call('freeQuota') : null
        if (live) setE({ ...est, quota: q?.ok ? q.data : null })
      })
    }, 250)
    return () => {
      live = false
      clearTimeout(tm)
    }
  }, [minutes, makeShort, shorts, models])
  return e
}

function EstimateBox({ est, count = 1 }: { est: ReturnType<typeof useEstimate>; count?: number }): React.JSX.Element {
  if (!est) return <div className="estimate"><span>{t('Estimated cost')}</span><b>…</b></div>
  const free = est.freeRequests * count
  const left = est.quota?.remaining
  const limit = est.quota?.limit
  const days = limit ? Math.max(1, Math.ceil((free - (left ?? limit)) / limit) + 1) : 0
  return (
    <div className="estimate">
      <span>{count > 1 ? t('Estimated cost of {n} videos', { n: count }) : t('Estimated cost')}</span>
      <b>{est.usd * count < 0.005 ? '$0' : '≈ ' + money(est.usd * count)}</b>
      <small>{t('{r} model requests', { r: est.requests * count })}{free ? ' · ' + t('{f} of them to free models', { f: free }) : ''}</small>
      {free && left !== undefined && limit ? (
        free <= left ? <small className="ok">{t('Fits in today\'s free limit ({l} left).', { l: left })}</small>
          : <small className="warn">{t('Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.', { l: left, d: days })}</small>
      ) : null}
      <small className="muted">{t('Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.')}</small>
    </div>
  )
}

// ---------------- Queue ----------------
function QueueButton(): React.JSX.Element {
  const q = useStore((s) => s.queue)
  const waiting = q?.items.filter((i) => i.status === 'waiting' || i.status === 'working').length ?? 0
  return (
    <button className={`btn ${q?.running ? 'btn-on' : ''}`} onClick={() => set({ panel: { kind: 'queue' } })}>
      {t('Queue')}{waiting ? ` · ${waiting}` : ''}{q?.running ? ' ▶' : ''}
    </button>
  )
}

const LANG_NAMES = ['English', 'Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Russian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean']

function QueuePanel(): React.JSX.Element {
  const q = useStore((s) => s.queue)
  const projects = useStore((s) => s.projects)
  const meta = useStore((s) => s.meta)
  const [text, setText] = useState('')
  const d: QueueDefaults = q?.defaults ?? { minutes: 6, language: 'English', makeShort: true, shorts: 1, budget: 3, audience: '', tone: '' }
  const waiting = q?.items.filter((i) => i.status === 'waiting').length ?? 0
  const est = useEstimate(d.minutes, d.makeShort, d.shorts)
  const setD = async (patch: Partial<QueueDefaults>): Promise<void> => {
    set({ queue: await call<QueueState>('queue:defaults', patch) })
  }
  const add = async (): Promise<void> => {
    const topics = text.split('\n').map((x) => x.trim()).filter((x) => x.length >= 8)
    if (!topics.length) return toast('error', t('Write at least one topic (one per line).'))
    set({ queue: await call<QueueState>('queue:add', topics) })
    setText('')
  }
  const status = (s: string): string => t(({ waiting: 'Waiting', working: 'Working', done: 'Finished', error: 'Needs attention' } as Record<string, string>)[s] ?? s)
  return (
    <div className="form">
      <h2>{t('Queue')}</h2>
      <p className="muted small">{t('Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.')}</p>
      {meta?.licenseRequired ? <p className="small muted">{t('The queue needs an active licence.')}</p> : null}
      <label className="field">
        <span>{t('Topics, one per line')}</span>
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("e.g. Why the Titanic's lookouts had no binoculars")} />
      </label>
      <div className="row">
        <label className="field">
          <span>{t('Length: {n} min', { n: d.minutes })}</span>
          <input type="range" min={2} max={15} value={d.minutes} onChange={(e) => void setD({ minutes: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t('Narration language')}</span>
          <select value={d.language} onChange={(e) => void setD({ language: e.target.value })}>{LANG_NAMES.map((l) => <option key={l}>{l}</option>)}</select>
        </label>
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={d.makeShort} onChange={(e) => void setD({ makeShort: e.target.checked })} /> {t('Also make vertical Shorts')}</label>
        {d.makeShort ? (
          <label className="field field-inline">
            <span>{t('How many')}</span>
            <select value={d.shorts} onChange={(e) => void setD({ shorts: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
        ) : null}
        <label className="field">
          <span>{t('Budget limit for this video (USD)')}</span>
          <input type="number" min={0.5} step={0.5} defaultValue={d.budget} onBlur={(e) => void setD({ budget: Number(e.target.value) })} />
        </label>
      </div>
      <div className="row-end">
        <button className="btn" onClick={() => void add()}>{t('Add to the queue')}</button>
      </div>
      {waiting ? <EstimateBox est={est} count={waiting} /> : null}
      <div className="qlist">
        {(q?.items ?? []).map((i) => {
          const p = projects.find((x) => x.id === i.projectId)
          return (
            <div key={i.id} className={`qitem qitem-${i.status}`}>
              <span className={`dot dot-${i.status === 'working' ? 'running' : i.status === 'error' ? 'error' : i.status === 'done' ? 'done' : 'idle'}`} />
              <div>
                <b>{p?.name ?? i.topic}</b>
                <small>{status(i.status)}{p && i.status === 'working' ? ' · ' + statusText(p) : ''}{i.error ? ' · ' + tr(i.error) : ''}</small>
              </div>
              {p ? <button className="btn btn-s" onClick={() => set({ current: p.id, panel: { kind: 'none' } })}>{t('Open')}</button> : null}
              {i.status === 'waiting' ? <button className="btn btn-s btn-ghost" onClick={() => void call<QueueState>('queue:remove', i.id).then((x) => set({ queue: x }))}>×</button> : null}
            </div>
          )
        })}
        {!q?.items.length ? <p className="muted small">{t('The queue is empty.')}</p> : null}
      </div>
      {q?.resumeAt ? <p className="small">⏰ {t('Free limit used up. Continues by itself at {time}', { time: whenText(q.resumeAt) })}</p> : null}
      <div className="row-end sticky">
        {q?.items.some((i) => i.status === 'done' || i.status === 'error') ? <button className="btn btn-ghost" onClick={() => void call<QueueState>('queue:clear').then((x) => set({ queue: x }))}>{t('Remove finished')}</button> : null}
        {q?.running ? <button className="btn" onClick={() => void call<QueueState>('queue:pause').then((x) => set({ queue: x }))}>{t('Pause after this video')}</button>
          : <button className="btn btn-acc" disabled={!waiting && !q?.items.some((i) => i.status === 'working')} onClick={() => void call<QueueState>('queue:start').then((x) => set({ queue: x }))}>{t('▶ Start the queue')}</button>}
      </div>
    </div>
  )
}

// ---------------- Topic finder ----------------
type Idea = { topic: string; why: string; searches: string[] }
function TopicsPanel(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const [seed, setSeed] = useState('')
  const [language, setLanguage] = useState(settings?.language || 'English')
  const [busy, setBusy] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [res, setRes] = useState<{ searches: { q: string; score: number }[]; ideas: Idea[]; error: string } | null>(null)
  const [pick, setPick] = useState<string[]>([])
  const find = async (): Promise<void> => {
    if (seed.trim().length < 2) return toast('error', t('Write a word or a name first.'))
    setBusy(true)
    setPick([])
    setRes(null)
    try {
      // The searches show at once; the producer's ideas come a little later.
      const searches = await call<{ q: string; score: number }[]>('topics:find', seed, language)
      setRes({ searches, ideas: [], error: '' })
      setThinking(true)
      const r = await window.api.call('topics:ideas', seed, language, searches)
      setRes({ searches, ideas: r.ok ? r.data : [], error: r.ok ? '' : r.error ?? '' })
    } finally {
      setBusy(false)
      setThinking(false)
    }
  }
  const use = (topic: string): void => set({ draftTopic: topic, panel: { kind: 'new' } })
  const queueThem = async (): Promise<void> => {
    set({ queue: await call<QueueState>('queue:add', pick, { language }) })
    toast('success', t('Added to the queue: {n}', { n: pick.length }))
    set({ panel: { kind: 'queue' } })
  }
  const max = res?.searches[0]?.score || 1
  return (
    <div className="form">
      <h2>{t('Find topics')}</h2>
      <p className="muted small">{t('What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).')}</p>
      <div className="row">
        <label className="field">
          <span>{t('Word or name')}</span>
          <input value={seed} onChange={(e) => setSeed(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void find()} placeholder={t('e.g. Titanic, Napoleon, Chernobyl')} />
        </label>
        <label className="field">
          <span>{t('Narration language')}</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANG_NAMES.map((l) => <option key={l}>{l}</option>)}</select>
        </label>
      </div>
      <div className="row-end"><button className="btn btn-acc" disabled={busy} onClick={() => void find()}>{busy ? t('working…') : t('Find topics')}</button></div>
      {res?.error ? <p className="small yt-err">{tr(res.error)}</p> : null}
      {thinking ? <p className="small muted">{t('Maya is turning the searches into video topics. Free models can take a minute.')}</p> : null}
      {res?.ideas.length ? (
        <div className="ideas">
          {res.ideas.map((i) => (
            <div key={i.topic} className={`idea ${pick.includes(i.topic) ? 'idea-on' : ''}`}>
              <label className="check"><input type="checkbox" checked={pick.includes(i.topic)} onChange={(e) => setPick(e.target.checked ? [...pick, i.topic] : pick.filter((x) => x !== i.topic))} /> <b>{i.topic}</b></label>
              <small className="muted">{i.why}</small>
              {i.searches.length ? <small className="searches">🔎 {i.searches.join(' · ')}</small> : null}
              <button className="btn btn-s" onClick={() => use(i.topic)}>{t('Make this video')}</button>
            </div>
          ))}
        </div>
      ) : null}
      {res?.searches.length ? (
        <details className="issues" open={!res.ideas.length}>
          <summary>{t('What people search ({n})', { n: res.searches.length })}</summary>
          <div className="search-list">
            {res.searches.map((x) => (
              <div key={x.q} className="search-row" onClick={() => use(x.q)} title={t('Make this video')}>
                <i style={{ width: `${Math.round((x.score / max) * 100)}%` }} /><span>{x.q}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}
      {pick.length ? <div className="row-end sticky"><button className="btn btn-acc" onClick={() => void queueThem()}>{t('Add {n} to the queue', { n: pick.length })}</button></div> : null}
    </div>
  )
}

// ---------------- Review gates ----------------
function Review({ p }: { p: Project }): React.JSX.Element {
  const st = p.stages.find((s) => s.status === 'review')
  if (!st) return <div className="form"><h2>{t('Nothing to review')}</h2><p className="muted">{t('The team will ask you when a step needs your decision.')}</p></div>
  if (st.id === 'angles') return <AnglesGate p={p} />
  if (st.id === 'factcheck') return <ScriptGate p={p} />
  if (st.id === 'assets') return <AssetsGate p={p} />
  return <FinalGate p={p} />
}

function AnglesGate({ p }: { p: Project }): React.JSX.Element {
  const [sel, setSel] = useState(0)
  const [custom, setCustom] = useState('')
  return (
    <div className="form">
      <h2>{t('Choose the angle')}</h2>
      <p className="muted">{t('Maya the producer suggests three ways to tell this story.')}</p>
      <div className="angles">
        {(p.angles ?? []).map((a, i) => (
          <div key={i} className={`angle ${sel === i ? 'angle-on' : ''}`} onClick={() => setSel(i)}>
            <b>{a.title}</b>
            <p>{a.angle}</p>
            <small className="muted">{a.why}</small>
          </div>
        ))}
      </div>
      <label className="field">
        <span>{t('Or write your own title (optional)')}</span>
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('Your own title and angle')} />
      </label>
      <div className="row-end">
        <button className="btn" onClick={() => call('project:redo', p.id, 'angles')}>{t('New ideas')}</button>
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'angles', custom.trim() ? { title: custom.trim(), angle: custom.trim(), why: '' } : sel).then(() => set({ panel: { kind: 'none' } }))}>{t('Use this angle')}</button>
      </div>
    </div>
  )
}

function ScriptGate({ p }: { p: Project }): React.JSX.Element {
  const [sc, setSc] = useState<Script>(() => JSON.parse(JSON.stringify(p.script)))
  const words = [...sc.hook, ...sc.chapters.flatMap((c) => c.blocks), ...sc.outro].reduce((n, b) => n + b.text.split(/\s+/).length, 0)
  const edit = (id: string, text: string): void => {
    const f = (arr: { id: string; text: string }[]): { id: string; text: string }[] => arr.map((b) => (b.id === id ? { ...b, text } : b))
    setSc({ ...sc, hook: f(sc.hook), chapters: sc.chapters.map((c) => ({ ...c, blocks: f(c.blocks) })), outro: f(sc.outro) })
  }
  const issues = p.factIssues ?? []
  const Block = ({ id, text }: { id: string; text: string }): React.JSX.Element => (
    <div className={`sblock ${issues.some((i) => i.blockId === id) ? 'sblock-fixed' : ''}`}>
      <small>{id}</small>
      <textarea defaultValue={text} rows={Math.max(2, Math.ceil(text.length / 90))} onBlur={(e) => edit(id, e.target.value)} />
    </div>
  )
  return (
    <div className="form">
      <h2>{t('Review the script')}</h2>
      <p className="muted">{t('{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.', { w: words, m: Math.round(words / 150), n: issues.length })}</p>
      {issues.length ? (
        <details className="issues">
          <summary>{t('What was fixed')}</summary>
          {issues.map((i, k) => <p key={k}><b>{i.blockId}</b>: {i.problem} <em>{t('Fix: {f}', { f: i.fix })}</em></p>)}
        </details>
      ) : null}
      <h3>{sc.title}</h3>
      <h4>{t('Hook')}</h4>
      {sc.hook.map((b) => <Block key={b.id} {...b} />)}
      {sc.chapters.map((c, ci) => (
        <div key={ci}>
          <h4>{t('Chapter {n}: {t}', { n: ci + 1, t: c.title })}</h4>
          {c.blocks.map((b) => <Block key={b.id} {...b} />)}
        </div>
      ))}
      <h4>{t('Ending')}</h4>
      {sc.outro.map((b) => <Block key={b.id} {...b} />)}
      <div className="row-end sticky">
        <button className="btn" onClick={() => call('project:redo', p.id, 'script')}>{t('Rewrite from scratch')}</button>
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'factcheck', sc).then(() => set({ panel: { kind: 'none' } }))}>{t('Approve script')}</button>
      </div>
    </div>
  )
}

function Img({ id, file }: { id: string; file: string }): React.JSX.Element {
  const [u, setU] = useState('')
  useEffect(() => {
    if (file) void call<string>('project:fileUrl', id, file).then((x) => setU(x + '?t=' + Date.now()))
  }, [id, file])
  return u ? <img src={u} /> : <div className="noimg">{t('no image')}</div>
}

function AssetsGate({ p }: { p: Project }): React.JSX.Element {
  const [busy, setBusy] = useState<string | null>(null)
  const blocks = [...(p.script?.hook ?? []), ...(p.script?.chapters.flatMap((c) => c.blocks) ?? []), ...(p.script?.outro ?? [])]
  const replace = async (blockId: string, query: string, ai: boolean): Promise<void> => {
    setBusy(blockId)
    try {
      await call('project:replaceAsset', p.id, blockId, query, ai)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="form">
      <h2>{t('Review the images')}</h2>
      <p className="muted">{t('Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).')}</p>
      <div className="grid">
        {(p.shots ?? []).map((s) => {
          const a = p.assets?.find((x) => x.blockId === s.blockId)
          const line = blocks.find((b) => b.id === s.blockId)?.text ?? ''
          return (
            <div key={s.blockId} className="tile">
              <div className="tile-img">
                {s.type === 'quote' || s.type === 'stat' ? <div className="card-prev"><b>{s.overlay}</b><small>{s.sub}</small></div> : a?.file ? <Img id={p.id} file={a.file} /> : <div className="noimg">{t('text card')}</div>}
                {busy === s.blockId ? <div className="tile-busy">{t('working…')}</div> : null}
              </div>
              <small className="muted">{s.type} · {a?.license || '—'}</small>
              <p className="tile-line">{line}</p>
              {s.type !== 'quote' && s.type !== 'stat' ? (
                <div className="tile-actions">
                  <input defaultValue={s.query} id={'q-' + s.blockId} />
                  <button className="btn btn-s" onClick={() => void replace(s.blockId, (document.getElementById('q-' + s.blockId) as HTMLInputElement).value, false)}>{t('Search')}</button>
                  <button className="btn btn-s" onClick={() => void replace(s.blockId, (document.getElementById('q-' + s.blockId) as HTMLInputElement).value, true)}>{t('AI')}</button>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      <div className="row-end sticky">
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'assets').then(() => set({ panel: { kind: 'none' } }))}>{t('Approve images and record the voice')}</button>
      </div>
    </div>
  )
}

function Video({ id, file }: { id: string; file: string }): React.JSX.Element {
  const [u, setU] = useState('')
  useEffect(() => {
    void call<string>('project:fileUrl', id, file).then(setU)
  }, [id, file])
  return u ? <video src={u} controls /> : <div className="noimg">{t('loading…')}</div>
}

function FinalGate({ p }: { p: Project }): React.JSX.Element {
  const [k, setK] = useState<Packaging>(() => JSON.parse(JSON.stringify(p.packaging)))
  return (
    <div className="form">
      <h2>{t('Final review')}</h2>
      <p className="muted">{t('Watch the video before you publish. Everything is saved in the project folder.')}</p>
      {p.video ? <div className="player"><Video id={p.id} file={p.video.file} /></div> : null}
      <div className="row">
        {(p.shorts?.length ? p.shorts : p.short ? [p.short] : []).map((x) => <div key={x.file} className="player player-v"><Video id={p.id} file={x.file} /></div>)}
        <div className="thumbs">{(p.thumbs ?? []).map((th) => <Img key={th} id={p.id} file={th} />)}</div>
      </div>
      {p.inspectNotes?.length ? <div className="notes"><b>{t('Quality check')}</b>{p.inspectNotes.map((n, i) => <p key={i}>{n}</p>)}</div> : null}
      <label className="field">
        <span>{t('Title options')}</span>
        {k.titles.map((x, i) => <input key={i} value={x} onChange={(e) => setK({ ...k, titles: k.titles.map((y, j) => (j === i ? e.target.value : y)) })} />)}
      </label>
      <label className="field">
        <span>{t('Description')}</span>
        <textarea rows={6} value={k.description} onChange={(e) => setK({ ...k, description: e.target.value })} />
      </label>
      <label className="field">
        <span>{t('Chapters')}</span>
        <textarea rows={4} value={k.chapters} onChange={(e) => setK({ ...k, chapters: e.target.value })} />
      </label>
      <p className="small muted">{t('YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.', { v: k.aiUse ? t('Yes (AI illustrations are in the video)') : t('No') })}</p>
      <div className="row-end sticky">
        <button className="btn" onClick={() => call('project:open', p.id)}>{t('Open folder')}</button>
        <button className="btn" onClick={() => call('project:redo', p.id, 'render')}>{t('Render again')}</button>
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'package', k).then(() => set({ panel: { kind: 'youtube' } }))}>{t('Approve and finish')}</button>
      </div>
    </div>
  )
}

// ---------------- YouTube upload ----------------
function YoutubePanel({ p }: { p: Project }): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const yt = useStore((x) => x.yt)
  const [d, setD] = useState<YtDefaults | null>(null)
  const [lang, setLang] = useState('')   // '' = the original language
  const [loc, setLoc] = useState(true)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [tags, setTags] = useState('')
  const [privacy, setPrivacy] = useState<'private' | 'unlisted' | 'public'>('private')
  const [when, setWhen] = useState('')
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const vdone = Object.values(p.versions ?? {}).filter((v) => v.status === 'done').length
  useEffect(() => {
    void call<YtDefaults>('youtube:defaults', p.id, lang || undefined).then((x) => {
      setD(x); setTitle(x.titles[0] ?? p.name); setDesc(x.description); setTags(x.tags.join(', ')); setAi(x.aiUse)
    })
  }, [p.id, lang, vdone])
  const canUpload = s.youtube.builtInClient || s.youtube.ownClient
  // YouTube counts the description in bytes: Cyrillic, Hindi or Japanese letters take 2-3 bytes each.
  const descBytes = new TextEncoder().encode(desc).length
  const connect = async (): Promise<void> => {
    setBusy(true)
    try {
      await call('youtube:connect')
      set({ settings: await call<Settings>('settings:get') })
    } finally {
      setBusy(false)
    }
  }
  const key = (which: string): string => (lang ? `${which}:${lang}` : which)
  const upload = async (which: string, shortTitle?: string): Promise<void> => {
    const base = which === 'video' ? title : shortTitle || title
    const meta = {
      title: which === 'video' ? title : (base.length > 90 ? base.slice(0, 90) : base) + ' #Shorts',
      description: desc, tags: tags.split(',').map((x) => x.trim()).filter(Boolean), privacy,
      publishAt: when ? new Date(when).toISOString() : undefined, aiUse: ai,
      language: d ? LANG_CODE[d.language] : undefined,
      localizations: which === 'video' && loc && !lang ? d?.localizations : undefined,
    }
    await call('youtube:upload', p.id, which, meta, lang || undefined)
    setD(await call<YtDefaults>('youtube:defaults', p.id, lang || undefined))
  }
  const Status = ({ which, label }: { which: string; label: string }): React.JSX.Element | null => {
    const st = yt[`${p.id}:${key(which)}`]
    const url = d?.done[which]
    if (st?.stage === 'upload') return <div className="yt-status"><span>{t('Uploading… {p}%', { p: Math.round((st.progress ?? 0) * 100) })}</span><div className="mini-bar"><i style={{ width: `${Math.round((st.progress ?? 0) * 100)}%` }} /></div></div>
    if (st?.stage === 'thumbnail') return <div className="yt-status">{t('Setting the thumbnail…')}</div>
    if (st?.stage === 'error') return <div className="yt-status yt-err">{tr(st.message)}</div>
    if (url) return <div className="yt-status yt-ok">{label} · {t('Uploaded: {u}', { u: url })} <a onClick={() => void call('openExternal', url)}>{t('Open on YouTube')}</a>{st?.message ? <small className="muted"> {tr(st.message)}</small> : null}</div>
    return null
  }
  const running = (which: string): boolean => ['upload', 'thumbnail'].includes(yt[`${p.id}:${key(which)}`]?.stage ?? '')
  return (
    <div className="form">
      <h2>▶ {t('Upload to YouTube')}</h2>
      {!canUpload ? <p className="trial-note">{t('YouTube upload needs a Google client: add one below.')}</p> : null}
      <div className="yt-account">
        {s.youtube.connected ? (
          <>
            <span>{t('Connected: {c}', { c: s.youtube.channel || 'YouTube' })}</span>
            <button className="btn btn-s" onClick={() => void call('youtube:disconnect').then(async () => set({ settings: await call<Settings>('settings:get') }))}>{t('Disconnect')}</button>
          </>
        ) : (
          <>
            <span className="muted small">{t('Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.')}</span>
            <button className="btn btn-yt" disabled={!canUpload || busy} onClick={() => void connect()}>{t('Connect YouTube')}</button>
          </>
        )}
      </div>
      {!s.youtube.verified || s.youtube.ownClient ? <p className="small muted">{t('Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.')}</p> : null}
      <VersionsBox p={p} />
      {d && d.versions.length ? (
        <label className="field">
          <span>{t('Which version to upload')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="">{t('Original')} · {p.brief.language}</option>
            {d.versions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      ) : null}
      {d ? (
        <>
          <label className="field">
            <span>{t('Title')}</span>
            <input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} list="yt-titles" />
            <datalist id="yt-titles">{d.titles.map((x) => <option key={x} value={x} />)}</datalist>
          </label>
          <label className="field">
            <span>{t('Description')} <em className={descBytes > 5000 ? 'yt-err' : 'muted'}>{t('{n} of 5000 bytes', { n: descBytes })}</em></span>
            <textarea rows={8} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>
          <label className="field">
            <span>{t('Tags')} <em className="muted">{t('comma separated')}</em></span>
            <input value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <div className="row">
            <label className="field">
              <span>{t('Visibility')}</span>
              <select value={privacy} onChange={(e) => setPrivacy(e.target.value as typeof privacy)}>
                <option value="private">{t('Private')}</option>
                <option value="unlisted">{t('Unlisted')}</option>
                <option value="public">{t('Public')}</option>
              </select>
            </label>
            <label className="field">
              <span>{t('Schedule (optional)')}</span>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </label>
          </div>
          <label className="check"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> {t('AI disclosure')}: {t('Tell YouTube the video contains realistic AI-generated content')}</label>
          {!lang && Object.keys(d.localizations).length ? (
            <label className="check"><input type="checkbox" checked={loc} onChange={(e) => setLoc(e.target.checked)} /> {t('Add the translated titles and descriptions ({l})', { l: Object.keys(d.localizations).join(', ') })}</label>
          ) : null}
          <Status which="video" label={t('Video')} />
          {d.shorts.map((x, i) => <Status key={x.which} which={x.which} label={d.shorts.length > 1 ? `Short ${i + 1}` : 'Short'} />)}
          {d.shorts.length ? (
            <div className="shorts-up">
              {d.shorts.map((x, i) => (
                <button key={x.which} className="btn btn-s" disabled={!s.youtube.connected || running(x.which)} onClick={() => void upload(x.which, i === 0 ? title : x.title)} title={t('Short: title gets #Shorts')}>
                  {d.done[x.which] ? '✓ ' : ''}{t('Upload Short')}{d.shorts.length > 1 ? ` ${i + 1}: ${x.title.slice(0, 40)}` : ''}
                </button>
              ))}
            </div>
          ) : null}
          {d.shorts.length ? <SocialBox p={p} d={d} lang={lang} /> : null}
          <div className="row-end sticky">
            <button className="btn btn-yt" disabled={!s.youtube.connected || running('video')} onClick={() => void upload('video')}>{d.done.video ? t('Already uploaded') + ' · ' : ''}{t('Upload video')}</button>
          </div>
        </>
      ) : <p className="muted">{t('loading…')}</p>}
      <YoutubeClientBox />
    </div>
  )
}

type YtDefaults = { social: Record<string, string>; titles: string[]; description: string; tags: string[]; aiUse: boolean; hasShort: boolean; shorts: { which: string; title: string }[]; versions: string[]; language: string; localizations: Record<string, { title: string; description: string }>; done: Record<string, string> }
const LANG_CODE: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }

// ---------------- TikTok and Instagram ----------------
// Shorts to TikTok and Instagram Reels through Upload-Post (the buyer's own account and key, Settings → Other).
function SocialBox({ p, d, lang }: { p: Project; d: YtDefaults; lang: string }): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [tt, setTt] = useState(true)
  const [ig, setIg] = useState(true)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<Record<string, string>>({})
  const [posted, setPosted] = useState<Record<string, string>>(d.social)
  useEffect(() => setPosted(d.social), [d])
  const ready = s.social.keySet && !!s.social.user
  const post = async (which: string): Promise<void> => {
    setBusy(which)
    setMsg({ ...msg, [which]: t('Posting… TikTok and Instagram can take a few minutes.') })
    try {
      const res = await call<{ platform: string; ok: boolean; url?: string; message?: string }[]>('social:post', p.id, which, [tt ? 'tiktok' : '', ig ? 'instagram' : ''].filter(Boolean), undefined, lang || undefined)
      const next = { ...posted }
      for (const r of res) if (r.ok) next[`${which}:${r.platform}`] = r.url || 'posted'
      setPosted(next)
      setMsg({ ...msg, [which]: res.map((r) => `${r.platform === 'tiktok' ? 'TikTok' : 'Instagram'}: ${r.ok ? t('posted') : tr(r.message)}`).join(' · ') })
    } catch (e) {
      setMsg({ ...msg, [which]: tr((e as Error).message) })
    } finally {
      setBusy('')
    }
  }
  return (
    <details className="issues">
      <summary>{t('TikTok and Instagram')}{Object.keys(posted).length ? ` · ${Object.keys(posted).length} ✓` : ''}</summary>
      <p className="small muted">{t('Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.')}</p>
      {!ready ? <p className="small trial-note">{t('Add your Upload-Post API key and profile name in Settings first.')}</p> : null}
      <div className="row-tight">
        <label className="check"><input type="checkbox" checked={tt} onChange={(e) => setTt(e.target.checked)} /> TikTok</label>
        <label className="check"><input type="checkbox" checked={ig} onChange={(e) => setIg(e.target.checked)} /> Instagram Reels</label>
      </div>
      {d.shorts.map((x, i) => {
        const done = ['tiktok', 'instagram'].filter((pl) => posted[`${x.which}:${pl}`])
        return (
          <div key={x.which} className="social-row">
            <button className="btn btn-s" disabled={!ready || !!busy || (!tt && !ig)} onClick={() => void post(x.which)}>
              {busy === x.which ? '… ' : done.length ? '✓ ' : ''}{t('Post Short')}{d.shorts.length > 1 ? ` ${i + 1}: ${x.title.slice(0, 36)}` : ''}
            </button>
            {done.map((pl) => posted[`${x.which}:${pl}`].startsWith('http') ? <a key={pl} className="small" onClick={() => void call('openExternal', posted[`${x.which}:${pl}`])}>{pl === 'tiktok' ? 'TikTok' : 'Instagram'}</a> : <span key={pl} className="small muted">{pl === 'tiktok' ? 'TikTok' : 'Instagram'} ✓</span>)}
            {msg[x.which] ? <small className="muted">{msg[x.which]}</small> : null}
          </div>
        )
      })}
    </details>
  )
}

// ---------------- Other languages ----------------
function VersionsBox({ p }: { p: Project }): React.JSX.Element {
  const [pick, setPick] = useState<string[]>([])
  const est = useEstimate(p.brief.minutes, false, 1)
  const busy = Object.values(p.versions ?? {}).some((v) => v.status === 'running')
  const lines = (p.script ? [...p.script.hook, ...p.script.chapters.flatMap((c) => c.blocks), ...p.script.outro].length : 0)
  const vers = p.versions ?? {}
  const others = LANG_NAMES.filter((l) => l !== p.brief.language)
  const free = (est?.freeRequests ?? 0) > 0
  return (
    <details className="issues" open={!!Object.keys(vers).length}>
      <summary>{t('Other languages')}{Object.keys(vers).length ? ` · ${Object.values(vers).filter((v) => v.status === 'done').length}/${Object.keys(vers).length}` : ''}</summary>
      <p className="small muted">{t('The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.')}</p>
      <div className="langs">
        {others.map((l) => {
          const v = vers[l]
          return (
            <label key={l} className={`check lang-opt ${v?.status === 'done' ? 'on' : ''}`}>
              <input type="checkbox" disabled={v?.status === 'done' || busy} checked={v?.status === 'done' || pick.includes(l)} onChange={(e) => setPick(e.target.checked ? [...pick, l] : pick.filter((x) => x !== l))} />
              {l}{v?.status === 'done' ? ' ✓' : v?.status === 'running' && busy ? ' …' : v?.status === 'error' ? ' ⚠' : ''}
            </label>
          )
        })}
      </div>
      {Object.values(vers).filter((v) => v.status === 'error').map((v) => <p key={v.language} className="small yt-err">{v.language}: {tr(v.error)}</p>)}
      {Object.values(vers).filter((v) => v.status === 'done').length && !busy ? (
        <div className="row-tight">{Object.values(vers).filter((v) => v.status === 'done').map((v) => <span key={v.language} className="small">{v.language}: <ExportButton id={p.id} language={v.language} small /></span>)}</div>
      ) : null}
      {pick.length ? <p className="small muted">{t('About {r} model requests per language ({l} voice lines and 1 translation).', { r: lines + 1, l: lines })}{free ? ' ' + t('They count against the free daily limit.') : ''}</p> : null}
      <div className="row-end">
        <button className="btn btn-s" disabled={busy} onClick={() => void call('project:open', p.id)}>{t('Open folder')}</button>
        <button className="btn btn-acc btn-s" disabled={busy || !pick.length} onClick={() => void call('project:versions', p.id, pick).then(() => setPick([]))}>{busy ? t('working…') : t('Make {n} versions', { n: pick.length })}</button>
      </div>
    </details>
  )
}

function YoutubeClientBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [id, setId] = useState('')
  const [sec, setSec] = useState('')
  const save = async (a: string, b: string): Promise<void> => {
    await call('youtube:client', a, b)
    set({ settings: await call<Settings>('settings:get') })
    toast('success', t('Saved'))
  }
  return (
    <details className="issues" open={!s.youtube.builtInClient && !s.youtube.ownClient}>
      <summary>{t('Own Google client (optional)')}{s.youtube.ownClient ? ' ✓' : ''}</summary>
      <p className="small muted">{t('For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.')}</p>
      <div className="row">
        <input placeholder={t('Client ID')} value={id} onChange={(e) => setId(e.target.value)} />
        <input type="password" placeholder={t('Client secret')} value={sec} onChange={(e) => setSec(e.target.value)} />
      </div>
      <div className="row-end">
        {s.youtube.ownClient && s.youtube.builtInClient ? <button className="btn btn-s" onClick={() => void save('', '')}>{t('Use built-in client')}</button> : null}
        <button className="btn btn-s" disabled={!id.trim()} onClick={() => void save(id, sec)}>{t('Save')}</button>
      </div>
    </details>
  )
}

// ---------------- Settings ----------------
export function SettingsPanel(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const meta = useStore((x) => x.meta)
  const [pex, setPex] = useState('')
  const [pix, setPix] = useState('')
  const [upk, setUpk] = useState('')
  const [lic, setLic] = useState('')
  const [licMsg, setLicMsg] = useState('')
  const save = async (patch: object, quiet = false): Promise<void> => {
    const r = await call<Settings>('settings:set', patch)
    set({ settings: r })
    if (!quiet) toast('success', t('Saved'))
    refreshBalance()
  }
  return (
    <div className="form">
      <h2>{t('Settings')}</h2>
      <label className="field">
        <span>{t('Interface language')}</span>
        <select value={s.uiLang} onChange={(e) => void save({ uiLang: e.target.value }, true)}>
          {LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
      </label>
      <h3>{t('Ready-made teams')}</h3>
      <PresetsBox />
      <h3>{t('AI providers')}</h3>
      <ProvidersBox />
      <h3>{t('Narrator')}</h3>
      {meta ? <ModelPicker a={meta.agents.find((a) => a.id === 'narrator')!} /> : null}
      <VoicePicker />
      <PiperBox />
      <h3>{t('Channel look')}</h3>
      <BrandBox />
      <h3>{t('Other')}</h3>
      <label className="field">
        <span>{t('Default budget per video (USD)')}</span>
        <input type="number" min={0.5} step={0.5} defaultValue={s.budgetDefault} onBlur={(e) => void save({ budgetDefault: Number(e.target.value) })} />
      </label>
      <label className="field">
        <span>{t('Pexels key (optional, more stock photos)')} {s.pexelsKeySet ? <em className="ok">{t('saved')}</em> : null}</span>
        <div className="row-tight">
          <input type="password" value={pex} onChange={(e) => setPex(e.target.value)} placeholder={t('from pexels.com/api')} />
          <button className="btn" onClick={() => void save({ pexelsKey: pex })}>{t('Save')}</button>
        </div>
      </label>
      <label className="field">
        <span>{t('Pixabay key (optional, more stock video)')} {s.pixabayKeySet ? <em className="ok">{t('saved')}</em> : null}</span>
        <div className="row-tight">
          <input type="password" value={pix} onChange={(e) => setPix(e.target.value)} placeholder={t('from pixabay.com/api/docs')} />
          <button className="btn" onClick={() => void save({ pixabayKey: pix })}>{t('Save')}</button>
        </div>
      </label>
      <label className="field">
        <span>{t('Upload-Post key (optional, posts Shorts to TikTok and Instagram)')} {s.social.keySet ? <em className="ok">{t('saved')}</em> : null}</span>
        <div className="row-tight">
          <input type="password" value={upk} onChange={(e) => setUpk(e.target.value)} placeholder={t('from app.upload-post.com → API Keys')} />
          <input defaultValue={s.social.user} placeholder={t('profile name')} onBlur={(e) => e.target.value !== s.social.user && void save({ uploadPostUser: e.target.value })} style={{ maxWidth: 180 }} />
          <button className="btn" onClick={() => void save({ uploadPostKey: upk })}>{t('Save')}</button>
        </div>
      </label>
      <div className="field">
        <span>{t('AI agents (Claude Code and others)')}</span>
        <p className="small muted">{t('Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.')}</p>
        <div className="row-tight"><button className="btn btn-s" onClick={() => void call('agentSkill:show')}>{t('Show the skill file')}</button></div>
      </div>
      <label className="check"><input type="checkbox" checked={s.stockVideo} onChange={(e) => void save({ stockVideo: e.target.checked })} /> {t('Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.')}</label>
      <label className="field">
        <span>{t('Projects folder')}</span>
        <div className="row-tight">
          <input readOnly value={s.projectsDir} />
          <button className="btn" onClick={() => void call<string | null>('pickFolder').then(async (d) => {
            if (!d) return
            await save({ projectsDir: d })
            const projects = await call<Project[]>('projects')
            set({ projects, current: projects[0]?.id ?? null })
          })}>{t('Change')}</button>
        </div>
      </label>
      <h3>YouTube</h3>
      <div className="yt-account">
        {s.youtube.connected ? (
          <>
            <span>{t('Connected: {c}', { c: s.youtube.channel || 'YouTube' })}</span>
            <button className="btn btn-s" onClick={() => void call('youtube:disconnect').then(async () => set({ settings: await call<Settings>('settings:get') }))}>{t('Disconnect')}</button>
          </>
        ) : (
          <>
            <span className="muted small">{t('Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.')}</span>
            <button className="btn btn-yt btn-s" disabled={!s.youtube.builtInClient && !s.youtube.ownClient} onClick={() => void call('youtube:connect').then(async () => set({ settings: await call<Settings>('settings:get') }))}>{t('Connect YouTube')}</button>
          </>
        )}
      </div>
      <YoutubeClientBox />
      <h3>{t('Team models')}</h3>
      <p className="muted small">{t("Click any desk in the office to change that agent's provider and model.")}</p>
      <div className="kv">
        {meta?.agents.filter((a) => a.usesModel).map((a) => (
          <div key={a.id} className="kv-row">
            <span>{a.name} · {roleOf(a.id, a.role)}</span>
            <b>{(s.models[a.id] || a.defaultModel).replace(/^(\w+):/, (_, x: string) => x + ' · ')}</b>
          </div>
        ))}
      </div>
      <button className="btn btn-ghost" onClick={() => void save({ models: Object.fromEntries((meta?.agents ?? []).map((a) => [a.id, ''])) })}>{t('Reset all models to defaults')}</button>
      <h3>{t('Licence')}</h3>
      <p className="small">{s.license.status === 'valid' ? t('Active ({h})', { h: s.license.keyHint }) : meta?.licenseRequired ? t('Not activated') : t('Developer build')}</p>
      {meta?.licenseRequired && s.license.status !== 'valid' ? (
        <>
          <div className="row-tight">
            <input value={lic} onChange={(e) => setLic(e.target.value)} placeholder={t('Licence key')} />
            <button className="btn btn-acc" onClick={() => void call<{ ok: boolean; message: string }>('license:activate', lic).then(async (r) => { setLicMsg(tr(r.message)); if (r.ok) set({ settings: await call<Settings>('settings:get') }) })}>{t('Activate')}</button>
          </div>
          {licMsg ? <p className="small">{licMsg}</p> : null}
          <button className="btn btn-ghost" onClick={() => void call('openExternal', meta.purchaseUrl)}>{t('Buy a licence')}</button>
        </>
      ) : null}
      <p className="small muted">{t('Version {v}', { v: meta?.version ?? '' })}</p>
    </div>
  )
}

// ---------------- Free voice on this computer (Piper) ----------------
type PiperInfo = { engine: boolean; voices: Record<string, boolean>; list: { language: string; speaker: string; licence: string; mb: number }[] }
function PiperBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [st, setSt] = useState<PiperInfo | null>(null)
  const [busy, setBusy] = useState('')
  const on = (s.models.narrator ?? '').startsWith('piper:')
  useEffect(() => {
    void window.api.call('piper:state').then((r) => r.ok && setSt(r.data))
  }, [])
  const install = async (language: string): Promise<void> => {
    setBusy(language)
    try {
      await call('piper:install', language)
      setSt(await call<PiperInfo>('piper:state'))
      toast('success', t('Voice ready: {l}', { l: language }))
    } finally {
      setBusy('')
    }
  }
  const use = async (yes: boolean): Promise<void> => {
    set({ settings: await call<Settings>('settings:set', { models: { narrator: yes ? 'piper:local' : '' } }) })
  }
  return (
    <details className="issues" open={on}>
      <summary>{t('Free voice on this computer (Piper)')}{on ? ' ✓' : ''}</summary>
      <p className="small muted">{t('Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.')}</p>
      <div className="kv">
        {(st?.list ?? []).map((v) => (
          <div key={v.language} className="kv-row">
            <span>{v.language} · {v.speaker} <small className="muted">({v.licence})</small></span>
            {st?.voices[v.language] ? <b className="ok">{t('downloaded')}</b>
              : <button className="btn btn-s" disabled={!!busy} onClick={() => void install(v.language)}>{busy === v.language ? t('working…') : t('Download {mb} MB', { mb: v.mb + (st?.engine ? 0 : 22) })}</button>}
          </div>
        ))}
      </div>
      <p className="small muted">{t('Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.')}</p>
      <div className="row-end">
        {on ? <button className="btn btn-s" onClick={() => void use(false)}>{t('Back to the default narrator')}</button>
          : <button className="btn btn-acc btn-s" onClick={() => void use(true)}>{t('Use the free voice on this computer')}</button>}
      </div>
    </details>
  )
}

// ---------------- Channel look ----------------
function BrandBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const b = s.brand
  const [logo, setLogo] = useState('')
  useEffect(() => {
    void window.api.call('brand:logoUrl').then((r) => r.ok && setLogo(r.data))
  }, [b.logo])
  const save = async (patch: Partial<Settings['brand']>): Promise<void> => {
    set({ settings: await call<Settings>('settings:set', { brand: patch }) })
  }
  return (
    <div className="brand-box">
      <p className="muted small">{t('Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.')}</p>
      <div className="row">
        <label className="field">
          <span>{t('Channel name')}</span>
          <input defaultValue={b.channel} maxLength={60} placeholder={t('shown in the intro and on the end card')} onBlur={(e) => e.target.value !== b.channel && void save({ channel: e.target.value })} />
        </label>
        <label className="field field-color">
          <span>{t('Accent colour')}</span>
          <input type="color" value={b.accent} onChange={(e) => void save({ accent: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('Headline font')}</span>
          <select value={b.font} onChange={(e) => void save({ font: e.target.value as 'Anton' | 'Playfair' })}>
            <option value="Anton">{t('Bold poster (Anton)')}</option>
            <option value="Playfair">{t('Classic serif (Playfair)')}</option>
          </select>
        </label>
      </div>
      <div className="brand-logo">
        {logo ? <img src={logo} alt="" /> : <div className="noimg">{t('No logo')}</div>}
        <div>
          <button className="btn btn-s" onClick={() => void call<Settings>('brand:logo').then((x) => set({ settings: x }))}>{b.logo ? t('Change logo') : t('Choose logo')}</button>
          {b.logo ? <button className="btn btn-s btn-ghost" onClick={() => void save({ logo: '' })}>{t('Remove')}</button> : null}
          <small className="muted">{t('PNG with a transparent background looks best.')}</small>
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={b.intro} onChange={(e) => void save({ intro: e.target.checked })} /> {t('Intro: 2 seconds with the logo and channel name before the video')}</label>
      <label className="check"><input type="checkbox" checked={b.outro} onChange={(e) => void save({ outro: e.target.checked })} /> {t('End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)')}</label>
      <label className="check"><input type="checkbox" checked={b.corner} disabled={!b.logo} onChange={(e) => void save({ corner: e.target.checked })} /> {t('Small logo in the corner of the video and the thumbnail')}</label>
      <label className="check"><input type="checkbox" checked={b.words} onChange={(e) => void save({ words: e.target.checked })} /> {t('Shorts: big captions word by word, the spoken word lit in the accent colour')}</label>
    </div>
  )
}

// ---------------- Wizard ----------------
export function Wizard(): React.JSX.Element {
  const meta = useStore((s) => s.meta)!
  const settings = useStore((s) => s.settings)
  const [step, setStep] = useState(0)
  const [agree, setAgree] = useState(false)
  const [lic, setLic] = useState('')
  const [msg, setMsg] = useState('')
  const steps = ['Welcome', ...(meta.licenseRequired ? ['Licence'] : []), 'AI provider', 'Ready']
  const name = steps[step]
  const next = (): void => {
    setMsg('')
    setStep((x) => x + 1)
  }
  const finish = async (): Promise<void> => {
    const s = await call<Settings>('settings:set', { onboarded: true })
    set({ settings: s, panel: { kind: 'new' } })
  }
  const pickLang = async (v: string): Promise<void> => set({ settings: await call<Settings>('settings:set', { uiLang: v }) })
  return (
    <div className="wizard" style={{ backgroundImage: 'url(./office/bg.webp)' }}>
      <div className="wiz-card">
        <div className="wiz-top">
          <div className="wiz-steps">{steps.map((s, i) => <span key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>{t(s)}</span>)}</div>
          <select className="wiz-lang" value={settings?.uiLang ?? 'en'} onChange={(e) => void pickLang(e.target.value)}>
            {LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </div>
        {name === 'Welcome' ? (
          <>
            <div className="wiz-team">
              {meta.agents.map((a, i) => (
                <figure key={a.id} title={`${a.name} · ${roleOf(a.id, a.role)}`} style={{ '--i': i } as React.CSSProperties}>
                  <img src={`./cats/${a.id}/portrait.webp`} alt={a.name} />
                  <figcaption>{a.name}</figcaption>
                </figure>
              ))}
            </div>
            <h1>{t('Meet your cat video team')}</h1>
            <p>{t('Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.')}</p>
            <ul className="small">
              <li>{t('You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).')}</li>
              <li>{t('Images come from free archives with their licences; AI illustrations are always labelled.')}</li>
              <li>{t('The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.')}</li>
            </ul>
            <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> {t('I accept the licence agreement and understand that I am responsible for the content I publish.')}</label>
            <button className="btn btn-acc btn-big" disabled={!agree} onClick={next}>{t('Continue')}</button>
          </>
        ) : null}
        {name === 'Licence' ? (
          <>
            <h1>{t('Activate your licence')}</h1>
            <p>{t('Paste the licence key from your Whop orders.')}</p>
            <input value={lic} onChange={(e) => setLic(e.target.value)} placeholder={t('Licence key')} />
            {msg ? <p className="small">{msg}</p> : null}
            <div className="row-end">
              <button className="btn" onClick={() => void call('openExternal', meta.purchaseUrl)}>{t('Buy a licence')}</button>
              <button className="btn btn-acc" onClick={() => void call<{ ok: boolean; message: string }>('license:activate', lic).then(async (r) => { setMsg(tr(r.message)); if (r.ok) { set({ settings: await call<Settings>('settings:get') }); next() } })}>{t('Activate')}</button>
            </div>
            {settings?.trial.available ? (
              <div className="wiz-trial">
                <p className="small muted">{t('Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.')}</p>
                <button className="btn btn-ghost" onClick={next}>{t('Try free: 1 video')}</button>
              </div>
            ) : null}
          </>
        ) : null}
        {name === 'AI provider' ? <WizardAI onDone={next} /> : null}
        {name === 'Ready' ? (
          <>
            <h1>{t('The team is at their desks')}</h1>
            <p>{t('Start your first video: give a topic, choose the length, and watch the office work.')}</p>
            <button className="btn btn-acc btn-big" onClick={() => void finish()}>{t('Create my first video')}</button>
          </>
        ) : null}
      </div>
    </div>
  )
}

function WizardAI({ onDone }: { onDone: () => void }): React.JSX.Element {
  const provs = useProviders()
  const [pid, setPid] = useState('openrouter')
  const [team, setTeam] = useState<'free' | 'cheap' | 'quality'>('cheap')
  const [key, setKey] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const p = provs.find((x) => x.id === pid)
  const check = async (): Promise<void> => {
    if (!p) return
    setBusy(true)
    setMsg('')
    try {
      const r = await call<{ ok: boolean; message: string }>('key:check', key, p.id)
      setMsg(tr(r.message))
      if (!r.ok) return
      if (key) set({ settings: await call<Settings>('settings:set', { providerKey: { id: p.id, key } }) })
      if (p.id === 'openrouter') set({ settings: (await call<{ settings: Settings }>('preset:apply', team)).settings })
      else {
        const x = await call<{ settings: Settings; changed: string[] }>('provider:preset', p.id)
        set({ settings: x.settings })
        toast('success', t('{n} agents now use {p}.', { n: x.changed.length, p: p.name }))
      }
      refreshBalance()
      onDone()
    } catch (e) {
      setMsg(tr((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1>{t('Connect an AI provider')}</h1>
      <label className="field">
        <span>{t('Provider')}</span>
        <select value={pid} onChange={(e) => (setPid(e.target.value), setMsg(''), setKey(''))}>
          {provs.filter((x) => x.id !== 'custom').map((x) => <option key={x.id} value={x.id}>{x.name}{x.id === 'openrouter' ? ' · ' + t('recommended') : ''}</option>)}
        </select>
      </label>
      {pid === 'openrouter' ? (
        <div className="wiz-teams">
          {([['free', 'Free', 'Every agent on a free model, $0 per video'], ['cheap', 'Cheap', 'Cheapest paid models, usually under $1 per video'], ['quality', 'Best quality', 'Strongest models, several times the cost']] as const).map(([id, n, d]) => (
            <label key={id} className={`check wiz-team-opt ${team === id ? 'on' : ''}`}>
              <input type="radio" name="team" checked={team === id} onChange={() => setTeam(id)} /> <b>{t(n)}</b> <span className="muted small">{t(d)}</span>
            </label>
          ))}
        </div>
      ) : null}
      {pid === 'openrouter' ? (
        <ol className="small">
          <li>{t('Create a free account at')} <a onClick={() => void call('openExternal', 'https://openrouter.ai')}>openrouter.ai</a>.</li>
          <li>{team === 'free' ? t('No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.') : t('Add credits (start with $5; AI illustrations need at least $1 on the balance).')}</li>
          <li>{t('Create a key at')} <a onClick={() => void call('openExternal', 'https://openrouter.ai/keys')}>openrouter.ai/keys</a> {t('and paste it here.')}</li>
        </ol>
      ) : p?.noKey ? (
        <p className="small">{t('Runs on this computer, no key needed. Install it, download a model in it and keep it running.')} <a onClick={() => void call('openExternal', p.keyUrl)}>{t('Download')}</a></p>
      ) : (
        <p className="small">{t('Create a key at')} <a onClick={() => p && void call('openExternal', p.keyUrl)}>{p?.keyUrl.replace(/^https:\/\//, '')}</a> {t('and paste it here.')}</p>
      )}
      {pid !== 'openrouter' ? <p className="small muted">{t('One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.', { p: p?.name ?? '' })}</p> : null}
      {!p?.noKey ? <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={pid === 'openrouter' ? 'sk-or-…' : t('API key')} /> : null}
      {msg ? <p className="small">{msg}</p> : null}
      <button className="btn btn-acc btn-big" disabled={busy || (!p?.noKey && !key)} onClick={() => void check()}>{busy ? t('working…') : p?.noKey ? t('Check') : t('Check key')}</button>
    </>
  )
}

// ---------------- Toasts ----------------
export function Toasts(): React.JSX.Element {
  const toasts = useStore((s) => s.toasts)
  return <div className="toasts">{toasts.map((x) => <div key={x.id} className={`toast toast-${x.level}`}>{x.text}</div>)}</div>
}
```

---

## src/renderer/src/store.ts

```ts
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { AgentId, AgentInfo, AgentState, EngineEvent, Project, QueueState, Settings, StageId } from '../../shared/types'
import { tr } from './i18n'

// One small global store fed by engine events. Components subscribe with useStore().
export interface Meta { agents: AgentInfo[]; stages: { id: StageId; agent: AgentId; title: string; gate: boolean }[]; version: string; licenseRequired: boolean; purchaseUrl: string; debug?: boolean; logDir?: string }
export interface Toast { id: number; level: 'info' | 'error' | 'success'; text: string }
export interface Flight { id: number; from: AgentId; to: AgentId; label: string }

interface State {
  meta: Meta | null
  settings: Settings | null
  projects: Project[]
  current: string | null
  agents: Record<string, { state: AgentState; label?: string }>
  stream: Record<string, string>
  flights: Flight[]
  render: { progress: number; label: string } | null
  toasts: Toast[]
  panel: { kind: 'none' | 'agent' | 'settings' | 'new' | 'review' | 'youtube' | 'queue' | 'topics'; agent?: AgentId }
  balance: { total: number; used: number } | null
  update: { status: string; version?: string; progress?: number }
  yt: Record<string, { stage: string; progress?: number; url?: string; message?: string }>   // key: projectId:which
  queue: QueueState | null
  draftTopic: string   // a topic picked in the topic finder, for the New video form
}

let state: State = { meta: null, settings: null, projects: [], current: null, agents: {}, stream: {}, flights: [], render: null, toasts: [], panel: { kind: 'none' }, balance: null, update: { status: 'off' }, yt: {}, queue: null, draftTopic: '' }
const subs = new Set<() => void>()
export const set = (patch: Partial<State> | ((s: State) => Partial<State>)): void => {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  subs.forEach((f) => f())
}
export const get = (): State => state
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => sel(state))
}

export async function call<T = any>(ch: string, ...args: unknown[]): Promise<T> {
  const r = await window.api.call(ch, ...args)
  if (!r.ok) {
    toast('error', tr(r.error) || tr('Something went wrong'))
    throw new Error(r.error)
  }
  return r.data as T
}

let tid = 1
export function toast(level: Toast['level'], text: string): void {
  const t = { id: tid++, level, text }
  set((s) => ({ toasts: [...s.toasts, t].slice(-4) }))
  setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })), level === 'error' ? 9000 : 5000)
}

let fid = 1
function onEvent(e: EngineEvent): void {
  if (e.type === 'agent') {
    if (e.projectId && state.current && e.projectId !== state.current) return
    set((s) => ({ agents: { ...s.agents, [e.agent]: { state: e.state, label: e.label } } }))
  } else if (e.type === 'stream') {
    set((s) => ({ stream: { ...s.stream, [e.agent]: e.reset ? e.delta : ((s.stream[e.agent] ?? '') + e.delta).slice(-2400) } }))
  } else if (e.type === 'handoff') {
    const f = { id: fid++, from: e.from, to: e.to, label: e.label }
    set((s) => ({ flights: [...s.flights, f] }))
    setTimeout(() => set((s) => ({ flights: s.flights.filter((x) => x.id !== f.id) })), 1800)
  } else if (e.type === 'project') {
    set((s) => {
      const prev = s.projects.find((p) => p.id === e.project.id)
      const list = prev ? s.projects.map((p) => (p.id === e.project.id ? e.project : p)) : [e.project, ...s.projects]
      const current = s.current ?? e.project.id
      // Open the review panel automatically when the current project starts waiting for the user.
      let panel = current === e.project.id && e.project.status === 'review' && prev?.status !== 'review' ? { kind: 'review' as const } : s.panel
      if (panel.kind === 'review' && current === e.project.id && e.project.status !== 'review') panel = { kind: 'none' }
      return { projects: list, current, panel }
    })
  } else if (e.type === 'render') {
    if (e.projectId && state.current && e.projectId !== state.current) return
    set({ render: e.progress >= 1 ? null : { progress: e.progress, label: e.label } })
  } else if (e.type === 'toast') {
    toast(e.level, tr(e.text))
  } else if (e.type === 'update') {
    set({ update: { status: e.status, version: e.version, progress: e.progress } })
  } else if (e.type === 'queue') {
    set({ queue: e.queue })
  } else if (e.type === 'youtube') {
    set((s) => ({ yt: { ...s.yt, [`${e.projectId}:${e.which}`]: { stage: e.stage, progress: e.progress, url: e.url, message: e.message } } }))
  }
}

let booted = false
// Start-up: a failure shows an error screen with the reason instead of an endless loading screen.
export function useBoot(): { ready: boolean; error: string } {
  const [st, setSt] = useState({ ready: false, error: '' })
  useEffect(() => {
    if (booted) return setSt({ ready: true, error: '' })
    booted = true
    window.api.on(onEvent)
    void (async () => {
      try {
        const [meta, settings, projects, update, queue] = await Promise.all([call<Meta>('meta'), call<Settings>('settings:get'), call<Project[]>('projects'), call<State['update']>('update:state'), call<QueueState>('queue:get')])
        set({ meta, settings, projects, update, queue, current: projects[0]?.id ?? null })
        if (meta.debug) (window as unknown as { __studio: unknown }).__studio = { set } // screenshot hook, developer builds only
        setSt({ ready: true, error: '' })
        refreshBalance()
      } catch (e) {
        booted = false
        setSt({ ready: false, error: (e as Error).message || String(e) })
      }
    })()
  }, [])
  return st
}

export function refreshBalance(): void {
  void window.api.call('balance').then((r) => r.ok && set({ balance: r.data }))
}

export const currentProject = (s: State): Project | undefined => s.projects.find((p) => p.id === s.current)
export const money = (v: number): string => '$' + (v < 0.1 ? v.toFixed(3) : v.toFixed(2))
```

---

## src/renderer/index.html

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>The Smartest Cat AI</title>
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: http://127.0.0.1:*; media-src 'self' http://127.0.0.1:*; font-src 'self' data:"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

---

## src/renderer/public/cats/cats.json

```json
{
 "artist": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "narrator": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "researcher": [
  "back",
  "glow",
  "tail",
  "body",
  "neck",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "producer": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "storyboarder": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR"
 ],
 "editor": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "archivist": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR"
 ],
 "writer": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR",
  "steam"
 ],
 "inspector": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR"
 ],
 "factchecker": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR"
 ],
 "sound": [
  "back",
  "glow",
  "tail",
  "body",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "acc",
  "desk",
  "pawL",
  "pawR"
 ],
 "packager": [
  "back",
  "glow",
  "tail",
  "body",
  "neck",
  "earL",
  "earR",
  "head",
  "socket",
  "iris",
  "lids",
  "desk",
  "pawL",
  "pawR"
 ]
}
```

---

## video/src/Doc.tsx

```tsx
// The Smartest Cat AI video templates: "doc" (16:9 documentary), "short" (9:16) and "thumb" (1280x720 still).
// Everything comes from props built by the engine (src/main/render.ts). Audio is mixed here: voice clips + music ducked under the voice.
import React from 'react'
import { AbsoluteFill, Audio, Img, Loop, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, CalculateMetadataFunction, staticFile } from 'remotion'

export type Scene = { at: number; dur: number; type: string; img?: string; video?: string; seconds?: number; caption?: string; overlay?: string; sub?: string; credit?: string; ai?: boolean; num?: number; label?: string; aiLabel?: string }
export type Brand = { accent: string; font: string; channel: string; logo?: string; corner: boolean }
export type WordChunk = { at: number; end: number; words: { w: string; at: number }[] }
export type VideoProps = { title: string; total: number; scenes: Scene[]; voice: { src: string; at: number; dur: number }[]; words?: WordChunk[]; music?: { src: string; vol: number }; channel?: string; cta?: string; watermark?: string; brand?: Brand }
export type ThumbProps = { img?: string; text: string; accent?: string; font?: string; logo?: string }

const FPS = 30
const f = (s: number): number => Math.round(s * FPS)
const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const }
const C = { bg: '#0C0E10', paper: '#ECE6D6', ink: '#121820', acc: '#E8913A', red: '#D2452A', mute: '#A9ADB3' }
const D = 'Anton, Impact, sans-serif', B = '"Segoe UI", Arial, sans-serif', M = 'Mono, Consolas, monospace', S = '"Playfair", Georgia, serif'

// Channel look: accent colour and headline font for every scene (default: the orange accent and Anton).
const Look = React.createContext({ acc: C.acc, head: D })
const useLook = (): { acc: string; head: string } => React.useContext(Look)
const AccBar: React.FC = () => <div style={{ width: 8, height: 44, background: useLook().acc }} />
const headFont = (f?: string): string => (f === 'Playfair' ? S : D)

export const calcVideo: CalculateMetadataFunction<VideoProps> = ({ props }) => ({ durationInFrames: Math.max(30, Math.ceil(props.total * FPS)) })

const Fonts: React.FC = () => (
  <style>{`@font-face{font-family:Anton;src:url(${staticFile('fonts/anton.woff2')}) format('woff2');}
@font-face{font-family:Mono;src:url(${staticFile('fonts/mono.woff2')}) format('woff2');}
@font-face{font-family:Playfair;src:url(${staticFile('fonts/playfair.woff2')}) format('woff2');font-weight:700;}`}</style>
)

const Grain: React.FC = () => {
  const fr = useCurrentFrame()
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55) 100%)' }} />
      <AbsoluteFill style={{ opacity: 0.06, backgroundImage: 'repeating-radial-gradient(circle at 17% 32%, #fff 0, #000 1px, transparent 2px)', backgroundSize: '3px 3px', transform: `translate(${(fr * 7) % 5}px, ${(fr * 3) % 4}px)` }} />
    </AbsoluteFill>
  )
}

const useLocal = (s: Scene): { fr: number; p: number; inP: number; outP: number } => {
  const fr = useCurrentFrame() - f(s.at)
  const len = f(s.dur)
  return { fr, p: Math.min(1, Math.max(0, fr / Math.max(1, len))), inP: interpolate(fr, [0, 10], [0, 1], clamp), outP: interpolate(fr, [len - 8, len], [0, 1], clamp) }
}
const Rise: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const fr = useCurrentFrame(), { fps } = useVideoConfig()
  const p = spring({ frame: fr - at, fps, config: { damping: 16, mass: 0.7 } })
  return <div style={{ opacity: Math.min(1, p * 1.3), transform: `translateY(${(1 - p) * 30}px)`, ...style }}>{children}</div>
}

const Caption: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => (
  <>
    {s.caption ? (
      <div style={{ position: 'absolute', left: vertical ? 60 : 80, bottom: vertical ? 520 : 90, display: 'flex', alignItems: 'center', gap: 14 }}>
        <AccBar />
        <div style={{ background: 'rgba(12,14,16,.78)', color: '#fff', fontFamily: B, fontWeight: 700, fontSize: vertical ? 40 : 34, letterSpacing: 1.5, padding: '8px 18px', textTransform: 'uppercase', maxWidth: vertical ? 900 : 1300 }}>{s.caption}</div>
      </div>
    ) : null}
    {s.credit ? <div style={{ position: 'absolute', right: vertical ? 40 : 60, top: vertical ? 60 : 40, fontFamily: M, fontSize: vertical ? 20 : 17, color: 'rgba(255,255,255,.72)', textTransform: 'uppercase', letterSpacing: 1, maxWidth: vertical ? 700 : 900, textAlign: 'right' }}>{s.credit}</div> : null}
    {s.ai ? <div style={{ position: 'absolute', left: vertical ? 40 : 60, top: vertical ? 60 : 40, background: C.red, color: '#fff', fontFamily: M, fontSize: vertical ? 24 : 20, padding: '6px 12px', letterSpacing: 2 }}>{s.aiLabel || 'AI ILLUSTRATION'}</div> : null}
  </>
)

const PhotoScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { p } = useLocal(s)
  // A stock clip already moves: only a slight push-in, no sideways drift.
  const z = s.video ? interpolate(p, [0, 1], [1.0, 1.05]) : interpolate(p, [0, 1], [1.04, 1.12])
  const dir = (s.num ?? 0) % 2 === 0 ? 1 : -1
  const doc = s.type === 'document' || s.type === 'map'
  if (!s.img) return <CardScene s={{ ...s, overlay: s.overlay || s.caption || '' }} vertical={vertical} />
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ filter: 'blur(28px) brightness(.45)', transform: 'scale(1.15)' }}>
        <Img src={s.img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: doc ? (vertical ? '86%' : '70%') : '100%', height: doc ? (vertical ? '62%' : '84%') : '100%', transform: `scale(${z}) translateX(${s.video ? 0 : dir * interpolate(p, [0, 1], [-14, 14])}px)`, boxShadow: doc ? '0 30px 80px rgba(0,0,0,.6)' : undefined, background: doc ? C.paper : undefined, padding: doc ? 18 : 0 }}>
          {s.video && !doc ? (
            // Clips shorter than the line loop; the sound of stock footage is never used.
            <Loop durationInFrames={Math.max(15, f((s.seconds ?? 10) - 0.15))}>
              <OffthreadVideo src={s.video} muted style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(.85) contrast(1.05)' }} />
            </Loop>
          ) : (
            <Img src={s.img} style={{ width: '100%', height: '100%', objectFit: doc ? 'contain' : 'cover', filter: s.ai ? undefined : 'saturate(.85) contrast(1.05)' }} />
          )}
        </div>
      </AbsoluteFill>
      <Grain />
      <Caption s={s} vertical={vertical} />
    </AbsoluteFill>
  )
}

const CardScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { acc, head } = useLook()
  const st = f(s.at)
  const quote = s.type === 'quote'
  const stat = s.type === 'stat'
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 30% 20%, #23303b, ${C.bg} 70%)`, alignItems: 'center', justifyContent: 'center', padding: vertical ? 70 : 160 }}>
      {quote ? <Rise at={st + 4}><div style={{ fontFamily: S, fontSize: vertical ? 160 : 140, color: acc, lineHeight: 0.6, textAlign: 'center' }}>“</div></Rise> : null}
      <Rise at={st + 8}>
        <div style={{ fontFamily: quote ? S : head, fontWeight: quote || head === S ? 700 : 400, fontSize: stat ? (vertical ? 210 : 230) : quote ? (vertical ? 66 : 64) : vertical ? 92 : 96, color: stat ? acc : '#fff', textAlign: 'center', lineHeight: quote ? 1.25 : 1.05, textTransform: quote ? 'none' : 'uppercase', letterSpacing: quote ? 0 : 2 }}>{s.overlay}</div>
      </Rise>
      {s.sub ? <Rise at={st + 18}><div style={{ fontFamily: M, fontSize: vertical ? 30 : 28, color: C.mute, marginTop: 34, letterSpacing: 3, textTransform: 'uppercase', textAlign: 'center' }}>{s.sub}</div></Rise> : null}
      <Grain />
    </AbsoluteFill>
  )
}

const ChapterScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { acc, head } = useLook()
  const st = f(s.at)
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {s.img ? <AbsoluteFill style={{ opacity: 0.35 }}><Img src={s.img} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1)' }} /></AbsoluteFill> : null}
      <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? 80 : 160 }}>
        <Rise at={st + 4}><div style={{ fontFamily: M, fontSize: vertical ? 34 : 30, letterSpacing: 6, color: acc }}>{s.label || 'CHAPTER'} {s.num}</div></Rise>
        <Rise at={st + 10}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 120 : 150, color: '#fff', textTransform: 'uppercase', lineHeight: 1, marginTop: 18 }}>{s.overlay}</div></Rise>
      </AbsoluteFill>
      <Grain />
    </AbsoluteFill>
  )
}

const TitleScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { head } = useLook()
  const st = f(s.at)
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {s.img ? <PhotoScene s={{ ...s, caption: '', credit: s.credit }} vertical={vertical} /> : null}
      <AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(0,0,0,.75), transparent 60%)' }} />
      <AbsoluteFill style={{ justifyContent: 'flex-end', padding: vertical ? '0 70px 560px' : '0 120px 130px' }}>
        <Rise at={st + 6}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 104 : 110, color: '#fff', textTransform: 'uppercase', lineHeight: 1.02, maxWidth: vertical ? 950 : 1500 }}>{s.overlay}</div></Rise>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// Logo sting before the video: the logo grows in, the channel name rises under it.
const IntroScene: React.FC<{ s: Scene; vertical: boolean; logo?: string }> = ({ s, vertical, logo }) => {
  const { acc, head } = useLook()
  const fr = useCurrentFrame(), { fps } = useVideoConfig()
  const sc = spring({ frame: fr, fps, config: { damping: 13, mass: 0.8 } })
  const out = interpolate(fr, [f(s.dur) - 10, f(s.dur)], [1, 0], clamp)
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, #1d2630, ${C.bg} 70%)`, alignItems: 'center', justifyContent: 'center', opacity: out }}>
      {logo ? <Img src={logo} style={{ width: vertical ? 360 : 300, height: vertical ? 360 : 300, objectFit: 'contain', transform: `scale(${0.6 + sc * 0.4})`, opacity: Math.min(1, sc * 1.4) }} /> : <div style={{ width: 220 * sc, height: 10, background: acc }} />}
      {s.overlay ? <Rise at={12}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 80 : 72, color: '#fff', textTransform: 'uppercase', letterSpacing: 3, marginTop: 34, textAlign: 'center' }}>{s.overlay}</div></Rise> : null}
      <Grain />
    </AbsoluteFill>
  )
}

// End card: channel name, logo and a subscribe plate (YouTube end-screen elements can be placed on top in Studio).
const EndCard: React.FC<{ s: Scene; vertical: boolean; logo?: string }> = ({ s, vertical, logo }) => {
  const { acc, head } = useLook()
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #1d2630, ${C.bg} 75%)`, alignItems: 'center', justifyContent: 'center' }}>
      {logo ? <Rise at={2}><Img src={logo} style={{ width: vertical ? 280 : 220, height: vertical ? 280 : 220, objectFit: 'contain' }} /></Rise> : null}
      {s.overlay ? <Rise at={8}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 96 : 88, color: '#fff', textTransform: 'uppercase', letterSpacing: 2, marginTop: 26, textAlign: 'center' }}>{s.overlay}</div></Rise> : null}
      <Rise at={16}><div style={{ background: acc, color: C.ink, fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 56 : 46, padding: '14px 34px', marginTop: 30, textTransform: 'uppercase', letterSpacing: 2 }}>{s.sub || 'SUBSCRIBE'}</div></Rise>
      <Grain />
    </AbsoluteFill>
  )
}

const pick = (s: Scene, vertical: boolean, logo?: string): React.ReactNode => {
  if (s.type === 'intro') return <IntroScene s={s} vertical={vertical} logo={logo} />
  if (s.type === 'endcard') return <EndCard s={s} vertical={vertical} logo={logo} />
  if (s.type === 'chapter') return <ChapterScene s={s} vertical={vertical} />
  if (s.type === 'title') return <TitleScene s={s} vertical={vertical} />
  if (s.type === 'quote' || s.type === 'stat' || s.type === 'card') return <CardScene s={s} vertical={vertical} />
  return <PhotoScene s={s} vertical={vertical} />
}

const SceneShell: React.FC<{ s: Scene; vertical: boolean; first: boolean; last: boolean; logo?: string }> = ({ s, vertical, first, last, logo }) => {
  const { inP, outP } = useLocal(s)
  void outP; void last
  return <AbsoluteFill style={{ opacity: first ? 1 : inP }}>{pick(s, vertical, logo)}</AbsoluteFill>
}

// Music fade in and out; a very short video (under 4.5 s) gets a shorter fade instead of a broken curve.
const fade = (fr: number, end: number): number => {
  const ramp = Math.max(1, Math.min(45, Math.floor(end / 3)))
  return interpolate(fr, [0, ramp, Math.max(ramp + 1, end - ramp * 2), Math.max(ramp + 2, end)], [0, 1, 1, 0], clamp)
}

// Music volume: quiet bed, ducked further while someone speaks, smooth ramps.
const musicVolume = (fr: number, voice: VideoProps['voice'], base: number): number => {
  const t = fr / FPS
  let m = 1
  for (const v of voice) {
    const a = v.at, b = v.at + v.dur
    const dist = t < a ? a - t : t > b ? t - b : 0
    m = Math.min(m, 0.35 + 0.65 * Math.min(1, dist / 0.4))
  }
  return base * m
}

// Word-by-word captions (Shorts): 1-3 words at a time in the lower middle, the spoken word in the accent colour and a
// little bigger; each chunk pops in. Heavy outline so it reads over any picture.
const WordCaptions: React.FC<{ chunks: WordChunk[]; scenes: Scene[] }> = ({ chunks, scenes }) => {
  const fr = useCurrentFrame(), { fps } = useVideoConfig()
  const { acc, head } = useLook()
  const t = fr / FPS
  const c = chunks.find((x) => t >= x.at && t < x.end + 0.12)
  if (!c) return null
  const pop = spring({ frame: fr - f(c.at), fps, config: { damping: 14, mass: 0.5 } })
  const serif = head === S
  // Out of the way of the big text: high on the title (its headline sits low), low on quote and number cards (centred).
  const sc = scenes.find((x) => t >= x.at && t < x.at + x.dur)
  const bottom = sc?.type === 'title' || sc?.type === 'chapter' ? 1240 : sc && ['quote', 'stat', 'card'].includes(sc.type) ? 300 : 640
  // A long single word (German, Russian) shrinks so it stays inside the 960 px caption width.
  const longest = Math.max(...c.words.map((w) => [...w.w].length))
  const k = Math.min(1, 15 / Math.max(1, longest))
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-end', paddingBottom: bottom, pointerEvents: 'none' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 22px', maxWidth: 960, transform: `scale(${0.82 + 0.18 * pop})`, opacity: Math.min(1, pop * 1.6) }}>
        {c.words.map((w, i) => {
          const on = t >= w.at && (i === c.words.length - 1 || t < c.words[i + 1].at)
          return (
            <span key={i} style={{ fontFamily: head, fontWeight: serif ? 700 : 400, fontSize: (on ? 104 : 92) * k, lineHeight: 1.08, textTransform: 'uppercase', color: on ? acc : '#fff', WebkitTextStroke: '10px #000', paintOrder: 'stroke fill', textShadow: '0 6px 18px rgba(0,0,0,.55)', letterSpacing: 1 }}>{w.w}</span>
          )
        })}
      </div>
    </AbsoluteFill>
  )
}

export const VideoComp: React.FC<VideoProps & { vertical: boolean }> = (props) => {
  const { scenes, voice, music, vertical, total, cta, watermark, brand, words } = props
  const look = { acc: brand?.accent || C.acc, head: headFont(brand?.font) }
  const fr = useCurrentFrame()
  // The corner logo stays off the intro and the end card, which show the logo big.
  const t = fr / FPS
  const onCard = scenes.some((s) => (s.type === 'intro' || s.type === 'endcard') && t >= s.at && t < s.at + s.dur)
  return (
    <Look.Provider value={look}>
    <AbsoluteFill style={{ background: C.bg }}>
      <Fonts />
      {scenes.map((s, i) => (
        <Sequence key={i} from={f(s.at)} durationInFrames={Math.max(1, f(s.dur) + 1)} layout="none">
          <SceneShell s={{ ...s, at: 0 }} vertical={vertical} first={i === 0} last={i === scenes.length - 1} logo={brand?.logo} />
        </Sequence>
      ))}
      {brand?.corner && brand.logo && !onCard ? (
        <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: 'flex-end', padding: watermark ? (vertical ? '0 40px 220px 0' : '0 36px 110px 0') : vertical ? '0 40px 120px 0' : '0 36px 34px 0', pointerEvents: 'none' }}>
          <Img src={brand.logo} style={{ width: vertical ? 120 : 96, height: vertical ? 120 : 96, objectFit: 'contain', opacity: 0.82 }} />
        </AbsoluteFill>
      ) : null}
      {vertical && words?.length ? <WordCaptions chunks={words} scenes={scenes} /> : null}
      {cta ? (
        <Sequence from={Math.max(0, f(total - 3.2))} layout="none">
          <AbsoluteFill style={{ alignItems: 'center', justifyContent: vertical ? 'flex-end' : 'center', paddingBottom: vertical ? 520 : 0 }}>
            <Rise at={0}><div style={{ background: look.acc, color: C.ink, fontFamily: look.head, fontWeight: look.head === S ? 700 : 400, fontSize: vertical ? 64 : 56, padding: '18px 36px', textTransform: 'uppercase' }}>{cta}</div></Rise>
          </AbsoluteFill>
        </Sequence>
      ) : null}
      {watermark ? (
        <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: vertical ? 'flex-start' : 'flex-end', padding: vertical ? '120px 40px' : '0 36px 30px 0' }}>
          <div style={{ background: 'rgba(12,14,16,.62)', color: '#fff', fontFamily: B, fontWeight: 700, fontSize: vertical ? 34 : 26, padding: '10px 18px', borderRadius: 14, border: '2px solid rgba(232,145,58,.8)', letterSpacing: 0.5 }}>{watermark}</div>
        </AbsoluteFill>
      ) : null}
      {voice.map((v, i) => (
        <Sequence key={'v' + i} from={f(v.at)} layout="none">
          <Audio src={v.src} />
        </Sequence>
      ))}
      {music ? <Audio src={music.src} loop volume={(fr) => musicVolume(fr, voice, music.vol) * fade(fr, f(total))} /> : null}
    </AbsoluteFill>
    </Look.Provider>
  )
}

export const Thumb: React.FC<ThumbProps> = ({ img, text, accent, font, logo }) => {
  const head = headFont(font)
  const words = text.split(' ').filter(Boolean)
  // Font size from the longest word, so a long word (BINOCULARS) still fits the 560 px text column.
  const longest = Math.max(1, ...words.map((w) => [...w].length))
  // Width of one capital letter in em: Playfair Bold is much wider than Anton, Cyrillic capitals a little wider again.
  const em = (head === S ? 0.74 : 0.52) * (/[Ѐ-ӿ]/.test(text) ? 1.08 : 1)
  const size = Math.round(Math.min(words.length > 1 ? 150 : 190, 560 / (longest * em)))
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Fonts />
      {img ? <Img src={img} style={{ position: 'absolute', left: 0, top: 0, width: '62%', height: '100%', objectFit: 'cover', filter: 'contrast(1.1) saturate(.9)' }} /> : null}
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, transparent 35%, rgba(12,14,16,.95) 62%)' }} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'flex-end', paddingRight: 60 }}>
        {words.map((w, i) => (
          <div key={i} style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: size, lineHeight: 0.95, color: i === words.length - 1 ? accent || C.acc : '#fff', textTransform: 'uppercase', textShadow: '0 6px 30px rgba(0,0,0,.6)', maxWidth: 560, textAlign: 'right' }}>{w}</div>
        ))}
      </AbsoluteFill>
      {logo ? <Img src={logo} style={{ position: 'absolute', right: 28, bottom: 24, width: 84, height: 84, objectFit: 'contain', opacity: 0.9 }} /> : null}
    </AbsoluteFill>
  )
}
```

---

## video/src/index.ts

```ts
import React from 'react'
import { registerRoot, Composition, Still } from 'remotion'
import { VideoComp, Thumb, calcVideo, VideoProps, ThumbProps } from './Doc'

const demo: VideoProps = { title: 'Preview', total: 4, scenes: [{ at: 0, dur: 4, type: 'card', overlay: 'The Smartest Cat AI' }], voice: [] }

const Doc: React.FC<VideoProps> = (p) => React.createElement(VideoComp, { ...p, vertical: false })
const Short: React.FC<VideoProps> = (p) => React.createElement(VideoComp, { ...p, vertical: true })

const Root: React.FC = () =>
  React.createElement(React.Fragment, null,
    React.createElement(Composition as any, { id: 'doc', component: Doc, fps: 30, width: 1920, height: 1080, durationInFrames: 120, defaultProps: demo, calculateMetadata: calcVideo }),
    React.createElement(Composition as any, { id: 'short', component: Short, fps: 30, width: 1080, height: 1920, durationInFrames: 120, defaultProps: demo, calculateMetadata: calcVideo }),
    React.createElement(Still as any, { id: 'thumb', component: Thumb, width: 1280, height: 720, defaultProps: { text: 'The Smartest Cat AI' } as ThumbProps }),
  )

registerRoot(Root)
```

---

## scripts/build-store.mjs

```js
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
```

---

## scripts/prepare-release.mjs

```js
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
```

---

## scripts/test-text.mjs

```js
// Quick checks for the pure main-process modules: node scripts/test-text.mjs  (add --net for the Wikipedia check)
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import http from 'node:http'

const tmp = mkdtempSync(path.join(tmpdir(), 'cat-test-'))
async function load(file) {
  const out = path.join(tmp, path.basename(file).replace('.ts', '.mjs'))
  await build({ entryPoints: [file], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error' })
  return import(pathToFileURL(out).href)
}
let n = 0
const ok = (name) => console.log('ok', ++n, name)

// ---------- text.ts ----------
const T = await load('src/main/text.ts')
assert.equal(T.noAngles('a <b> c'), 'a ‹b› c'); ok('no angle brackets')
assert.equal(T.norm('«Вперёд, — сказал он!»'), 'вперёд сказал он'); ok('quote normalisation keeps Cyrillic')
assert.ok(T.norm('Il a dit: « Nous partons »').includes('nous partons')); ok('French quotes')
const credits = ['Image credits\n' + Array.from({ length: 20 }, (_, i) => `Автор ${i}, CC BY 4.0 (https://commons.wikimedia.org/wiki/File:${i}.jpg)`).join('\n'), 'Music\n"Inspired" Kevin MacLeod']
const longRu = 'Это очень длинное описание видео на русском языке. '.repeat(120)
const src = Array.from({ length: 30 }, (_, i) => `- Источник номер ${i}: https://example.org/${i}`)
const d = T.fitDescription(longRu, '00:00 Начало\n01:10 Глава', src, credits)
assert.ok(Buffer.byteLength(d, 'utf8') <= 5000, 'fits 5000 bytes'); ok('Russian description fits 5000 bytes: ' + Buffer.byteLength(d, 'utf8'))
assert.ok(d.includes('Автор 19') && d.includes('Kevin MacLeod'), 'credits kept'); ok('licence credits are never cut')
assert.ok(d.includes('00:00 Начало'), 'chapters kept'); ok('chapters kept while there is room')
const short = T.fitDescription('Short text', '', ['- a: https://a'], ['Music\nx'])
assert.equal(short, 'Short text\n\nSources\n- a: https://a\n\nMusic\nx'); ok('short description unchanged')
assert.equal(T.labelsFor('Russian').chapter, 'ГЛАВА'); assert.equal(T.labelsFor('Klingon').chapter, 'CHAPTER'); ok('video labels by language')
assert.equal(T.nextFreeReset(Date.UTC(2026, 10, 28, 18, 30)), Date.UTC(2026, 10, 29, 0, 5)); ok('free limit resumes at 00:05 UTC (05:05 in Astana)')
assert.equal(T.nextFreeReset(Date.UTC(2026, 11, 31, 23, 59)), Date.UTC(2027, 0, 1, 0, 5)); ok('resume time crosses the new year')
{
  const ch = T.wordChunks('В апреле 1912 года, впередсмотрящие «Титаника» остались без биноклей.', 'ru', 10, 6)
  const all = ch.flatMap((c) => c.words.map((w) => w.w))
  assert.deepEqual(all, ['В', 'апреле', '1912', 'года,', 'впередсмотрящие', 'Титаника', 'остались', 'без', 'биноклей.'])
  assert.equal(ch[0].at, 10); assert.ok(Math.abs(ch.at(-1).end - 16) < 0.02)
  assert.ok(ch.every((c) => c.words.length <= 3)); assert.equal(ch.find((c) => c.words.some((w) => w.w === 'года,')).words.at(-1).w, 'года,')
  for (let i = 1; i < all.length; i++) assert.ok(ch.flatMap((c) => c.words)[i].at > ch.flatMap((c) => c.words)[i - 1].at)
  ok('Shorts captions: words in order, commas end a chunk, timing fills the line')
  const ja = T.wordChunks('タイタニック号の見張りは双眼鏡を持っていなかった。', 'ja', 0, 4)
  assert.ok(ja.flatMap((c) => c.words).length >= 5); ok('Shorts captions split Japanese without spaces')
  const cap = T.socialCaption('Почему у них не было биноклей', ['Титаник', 'Titanic history', '1912', 'Титаник', 'a', 'ice', 'sea', 'ships'])
  assert.equal(cap, 'Почему у них не было биноклей' + String.fromCharCode(10, 10) + '#Титаник #Titanichistory #1912 #ice #sea'); ok('TikTok caption: title plus five clean hashtags')
  const cli = T.parseCli(['--make', 'Почему у Титаника не было биноклей', '--make=Short', '--minutes', '4', '--language', 'russian', '--shorts', '2'])
  assert.deepEqual(cli, { topics: ['Почему у Титаника не было биноклей'], defaults: { minutes: 4, language: 'Russian', shorts: 2, makeShort: true } })
  assert.equal(T.parseCli(['--inspect', 'x']), null); ok('command line: topics to the queue, short topics and unknown flags ignored')
}

// ---------- server.ts: token, path escape, ranges, deleted file ----------
const S = await load('src/main/server.ts')
const root = path.join(tmp, 'Projects'), sibling = path.join(tmp, 'Projects_backup')
mkdirSync(path.join(root, 'p1'), { recursive: true }); mkdirSync(sibling, { recursive: true })
writeFileSync(path.join(root, 'p1', 'a.json'), '0123456789')
writeFileSync(path.join(sibling, 'secret.json'), 'secret')
await S.startServer({ p: root })
const url = S.fileUrl('p', 'p1/a.json')
const get = (u, headers = {}) => new Promise((res) => http.get(u, { headers }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => res({ s: r.statusCode, b, h: r.headers })) }).on('error', () => res({ s: 0 })))
assert.equal((await get(url)).b, '0123456789'); ok('serves a project file with the token')
const noTok = url.replace(/\/[0-9a-f]{36}\//, '/')
assert.equal((await get(noTok)).s, 404); ok('no token: 404')
assert.equal((await get(url.replace('p1/a.json', '..%2FProjects_backup%2Fsecret.json'))).s, 404); ok('sibling folder with the same prefix: 404')
const r1 = await get(url, { Range: 'bytes=2-4' }); assert.equal(r1.s, 206); assert.equal(r1.b, '234'); ok('range 2-4')
const r2 = await get(url, { Range: 'bytes=-3' }); assert.equal(r2.b, '789'); ok('suffix range')
assert.equal((await get(url, { Range: 'bytes=50-60' })).s, 416); ok('range past the end: 416')
rmSync(path.join(root, 'p1', 'a.json'))
assert.equal((await get(url)).s, 404); ok('deleted file: 404, no crash')

// ---------- estimate.ts ----------
const E = await load('src/main/estimate.ts')
const free = { model: 'x:free', free: true, local: false, priceIn: 0, priceOut: 0 }
const freePlan = Object.fromEntries(['producer', 'researcher', 'writer', 'factchecker', 'storyboarder', 'archivist', 'artist', 'narrator', 'inspector', 'packager'].map((a) => [a, free]))
const ef = E.estimateVideo({ minutes: 6, shorts: 1, webResearch: false, frugal: true, localVoice: false, plan: freePlan })
assert.equal(ef.usd, 0); assert.ok(ef.freeRequests > 50 && ef.freeRequests < 90, String(ef.freeRequests)); ok(`free team, 6 min: $0, ${ef.freeRequests} free requests`)
const el = E.estimateVideo({ minutes: 6, shorts: 1, webResearch: false, frugal: true, localVoice: true, plan: freePlan })
assert.ok(el.freeRequests < 30, String(el.freeRequests)); ok(`free team with a local voice: ${el.freeRequests} free requests`)
const paid = (i, o) => ({ model: 'm', free: false, local: false, priceIn: i, priceOut: o })
const cheapPlan = { ...Object.fromEntries(Object.keys(freePlan).map((a) => [a, paid(0.3, 1.2)])), researcher: { ...paid(1, 1), perRequest: 0.006 }, artist: { ...paid(0, 0), perImage: 0.035 }, narrator: paid(4, 0) }
const ec = E.estimateVideo({ minutes: 6, shorts: 1, webResearch: true, frugal: false, localVoice: false, plan: cheapPlan })
// real cheap-team run, 6 minutes, 13 AI pictures: $0.49
assert.ok(ec.usd > 0.25 && ec.usd < 0.9, String(ec.usd)); assert.equal(ec.freeRequests, 0); ok(`cheap team, 6 min: $${ec.usd}`)

// ---------- xmeml.ts ----------
const X = await load('src/main/xmeml.ts')
assert.equal(X.pathUrl('C:\\Users\\Админ\\a b.png'), 'file://localhost/C:/Users/%D0%90%D0%B4%D0%BC%D0%B8%D0%BD/a%20b.png'); ok('file URLs for Cyrillic folders and spaces')
const xml = X.buildXmeml({ name: 'Test & <1>', fps: 30, width: 1920, height: 1080, total: 10, clips: [
  { kind: 'video', track: 1, file: 'C:\\p\\a.jpg', start: 0, dur: 4, still: true },
  { kind: 'video', track: 1, file: 'C:\\p\\a.jpg', start: 4, dur: 6, still: true },
  { kind: 'audio', track: 1, file: 'C:\\p\\v.wav', start: 0.4, dur: 3.2, srcDur: 3.2 },
  { kind: 'audio', track: 2, file: 'C:\\p\\m.mp3', start: 0, dur: 10, srcDur: 120, level: 0.16 },
] })
const opens = (xml.match(/<clipitem /g) || []).length, closes = (xml.match(/<\/clipitem>/g) || []).length
assert.equal(opens, 4); assert.equal(closes, 4); ok('four clips, every one closed')
assert.ok(xml.includes('<file id="file-1"/>'), 'second use of a picture refers to the first'); ok('a repeated picture is referenced, not repeated')
assert.ok(xml.includes('<start>12</start><end>108</end>'), 'voice at 0.4 s for 3.2 s = frames 12-108'); ok('voice clip frames')
assert.ok(xml.includes('Test &amp; &lt;1&gt;') && xml.includes('<value>0.16</value>')); ok('names escaped, music level kept')

// ---------- research.ts (network, optional) ----------
if (process.argv.includes('--net')) {
  const R = await load('src/main/research.ts')
  const f = await R.wikiSources(['Titanic lookouts binoculars', 'RMS Titanic'], 'Russian')
  assert.ok(f.length >= 2, 'found articles'); ok(`Wikipedia: ${f.length} articles: ` + f.map((x) => x.publisher + ' ' + x.title).join('; '))
  assert.ok(f.every((x) => x.url.startsWith('https://') && x.text.length > 400)); ok('articles have URLs and text')
}
console.log('ALL', n, 'CHECKS PASSED')
process.exit(0)
```

---

## .prettierrc.yaml

```yaml
singleQuote: true
semi: false
printWidth: 100
trailingComma: none
```

---

## README.md

````markdown
# The Smartest Cat AI

A visual office of AI agents that make documentary videos for YouTube. Twelve agents research, write, fact-check, storyboard, find images, illustrate, narrate, edit, check and package a video. You approve the angle, the script, the images and the final cut. Videos are rendered on your own computer.

## What you get from one project

- `out/video.mp4`: 16:9 documentary, 1080p, voice + music, about -14 LUFS
- `out/short.mp4`: vertical Short cut from the opening (optional)
- `out/thumb_A.png`, `out/thumb_B.png`: two thumbnails for an A/B test
- `out/upload.txt`: three titles, description, chapters, sources, image and music credits, tags, and the YouTube "AI use" answer
- `out/captions.srt`: captions
- `sources.md`: every source with exact quotes and links

## The team and default models

Every agent uses the cheapest model that holds its job, each from a different provider, all through one OpenRouter key. Click a desk to change its model; prices load live from OpenRouter.

| Agent | Job | Default model |
|---|---|---|
| Maya, Producer | Plans, checks every result, sends work back | anthropic/claude-haiku-5.5 |
| Theo, Researcher | Primary sources with exact quotes | perplexity/sonar |
| Lena, Scriptwriter | Narration from the research only | moonshotai/kimi-k2.5 |
| Omar, Fact-checker | Names, dates, numbers, quotes | z-ai/glm-5.3-flash |
| Ivy, Storyboarder | What the viewer sees on every line | mistralai/mistral-small-2603 |
| Sam, Archivist | Free-licence images, checked by eye and licence | xiaomi/mimo-v2.6-flash |
| Kai, Illustrator | Labelled illustrations when no real image exists | google/gemini-3.1-flash-lite-image |
| Bram, Narrator | Voice-over | heygen/heygen-voice-1-turbo |
| Nia, Sound mixer | Music bed, ducking under the voice | runs locally |
| Rui, Video editor | Edit and render | runs locally (Remotion) |
| Ada, Quality check | Looks at stills for problems | nvidia/nemotron-3.5-super-vl:free |
| Leo, Packaging | Titles, description, chapters, thumbnails | deepseek/deepseek-v4.1-flash |

Typical model cost for an 8-minute video: well under $1 when archives provide the images. AI illustrations need at least $1 on your OpenRouter balance.

## Requirements

- Windows 10 or 11, 64-bit, 8 GB RAM or more, 3 GB free disk
- An OpenRouter account with credits (openrouter.ai)
- Internet connection for the models and image archives (rendering itself runs offline)

## Developing

```
npm install
npm run video:bundle      # bundle the Remotion templates into resources/video
npm run dev               # run the app
npm run release:prepare   # bundle templates + copy Chrome Headless Shell for packaging
npm run build:win         # installer in dist/
```

Automated end-to-end check (uses real models, costs a few cents):

```
set AGENT_STUDIO_KEY=sk-or-...
set AGENT_STUDIO_AUTOTEST=Why the Titanic's lookouts had no binoculars
set AGENT_STUDIO_AUTOTEST_DIR=C:\temp\e2e
npx electron .
```

## Project layout

- `src/main`: engine (stages, agents, OpenRouter client, image archives, rendering, licence)
- `src/renderer`: the office UI
- `video/src`: Remotion templates (documentary, Short, thumbnail)
- `../license-server`: Cloudflare Worker that checks Whop licence keys
````

---

## build/entitlements.mac.plist

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>com.apple.security.cs.allow-jit</key>
    <true/>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
    <true/>
    <key>com.apple.security.cs.allow-dyld-environment-variables</key>
    <true/>
  </dict>
</plist>
```

---

## build/installer.nsh

```nsis
; Remember the language picked in the installer, so the app opens in it on first run.
; Silent runs (auto-updates) keep the file from the first install.
!macro customInstall
  ${IfNot} ${Silent}
    FileOpen $0 "$INSTDIR\install-lang.txt" w
    FileWrite $0 "$LANGUAGE"
    FileClose $0
  ${EndIf}
!macroend
```

---

## electron-builder.store.yml

```yaml
# Microsoft Store (MSIX/APPX) build. Copy the three identity values from Partner Center → your app → Product identity.
extends: electron-builder.yml
win:
  target:
    - target: appx
      arch: [x64]
appx:
  identityName: COPY_FROM_PARTNER_CENTER_Package_Identity_Name
  publisher: CN=COPY_FROM_PARTNER_CENTER_Package_Identity_Publisher
  publisherDisplayName: COPY_FROM_PARTNER_CENTER_PublisherDisplayName
  displayName: The Smartest Cat AI
  applicationId: SmartestCatAI
  backgroundColor: '#14171b'
  languages: [en-US]
```

---

## electron-builder.yml

```yaml
appId: ai.thesmartestcat.app
productName: The Smartest Cat AI
copyright: Copyright © 2026 The Smartest Cat AI
directories:
  buildResources: build
  output: dist
files:
  - out/**
  - package.json
  - '!**/*.map'
asar: true
asarUnpack:
  - node_modules/@remotion/**
extraResources:
  - from: resources/video
    to: video
  - from: resources/music
    to: music
  - from: resources/release.json
    to: release.json
  - from: resources/chrome-headless-shell
    to: chrome-headless-shell
  - from: resources/icon.png
    to: icon.png
  - from: resources/agent-skill
    to: agent-skill
win:
  executableName: SmartestCatAI
  icon: build/icon.ico
  target:
    - target: nsis
      arch: [x64]
nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  artifactName: SmartestCatAI-Setup-${version}.${ext}
  shortcutName: The Smartest Cat AI
  uninstallDisplayName: The Smartest Cat AI
  createDesktopShortcut: always
  license: build/EULA.txt
  installerIcon: build/icon.ico
  uninstallerIcon: build/icon.ico
  installerHeaderIcon: build/icon.ico
  installerSidebar: build/installerSidebar.bmp
  uninstallerSidebar: build/uninstallerSidebar.bmp
  installerHeader: build/installerHeader.bmp
  runAfterFinish: true
  include: build/installer.nsh
  multiLanguageInstaller: true
  displayLanguageSelector: true
  installerLanguages: [en_US, ru_RU, es_ES, pt_BR, de_DE, fr_FR, it_IT, tr_TR, id_ID, ja_JP, ko_KR]
  deleteAppDataOnUninstall: false
npmRebuild: false
# latest.yml for auto-update is written to dist/ (upload it with the installer to the folder in release.json -> updateUrl)
publish:
  provider: generic
  url: https://updates.invalid/the-smartest-cat-ai
```

---

## electron.vite.config.ts

```ts
import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react()]
  }
})
```

---

## eslint.config.mjs

```js
import { defineConfig } from 'eslint/config'
import tseslint from '@electron-toolkit/eslint-config-ts'
import eslintConfigPrettier from '@electron-toolkit/eslint-config-prettier'
import eslintPluginReact from 'eslint-plugin-react'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'
import eslintPluginReactRefresh from 'eslint-plugin-react-refresh'

export default defineConfig(
  { ignores: ['**/node_modules', '**/dist', '**/out'] },
  tseslint.configs.recommended,
  eslintPluginReact.configs.flat.recommended,
  eslintPluginReact.configs.flat['jsx-runtime'],
  {
    settings: {
      react: {
        version: 'detect'
      }
    }
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': eslintPluginReactHooks,
      'react-refresh': eslintPluginReactRefresh
    },
    rules: {
      ...eslintPluginReactHooks.configs.recommended.rules,
      ...eslintPluginReactRefresh.configs.vite.rules
    }
  },
  eslintConfigPrettier
)
```

---

## package.json

```json
{
  "name": "the-smartest-cat-ai",
  "version": "1.0.0",
  "description": "A visual office of AI agents that research, write, narrate and render documentary videos for YouTube.",
  "main": "./out/main/index.js",
  "author": "The Smartest Cat AI",
  "homepage": "https://electron-vite.org",
  "scripts": {
    "format": "prettier --write .",
    "lint": "eslint --cache .",
    "typecheck:node": "tsc --noEmit -p tsconfig.node.json --composite false",
    "typecheck:web": "tsc --noEmit -p tsconfig.web.json --composite false",
    "typecheck": "npm run typecheck:node && npm run typecheck:web",
    "start": "electron-vite preview",
    "dev": "electron-vite dev",
    "build": "npm run typecheck && electron-vite build",
    "postinstall": "install-electron && electron-builder install-app-deps",
    "build:unpack": "npm run build && electron-builder --dir",
    "build:win": "npm run build && electron-builder --win",
    "build:mac": "electron-vite build && electron-builder --mac",
    "build:linux": "electron-vite build && electron-builder --linux",
    "video:bundle": "remotion bundle video/src/index.ts --out-dir resources/video --public-dir video/public --log=error",
    "release:prepare": "node scripts/prepare-release.mjs",
    "build:store": "node scripts/build-store.mjs",
    "test": "node scripts/test-text.mjs"
  },
  "dependencies": {
    "@electron-toolkit/preload": "^3.0.2",
    "@electron-toolkit/utils": "^4.0.0",
    "@remotion/renderer": "4.0.538",
    "electron-updater": "^6.8.11",
    "react": "19.3.0",
    "react-dom": "19.3.0",
    "remotion": "4.0.538",
    "zod": "4.5.4"
  },
  "devDependencies": {
    "@electron-toolkit/eslint-config-prettier": "^3.0.1",
    "@electron-toolkit/eslint-config-ts": "^4.0.0",
    "@electron-toolkit/tsconfig": "^2.0.0",
    "@remotion/bundler": "4.0.538",
    "@remotion/cli": "4.0.538",
    "@types/node": "^24.19.2",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.1.2",
    "electron": "^44.7.2",
    "electron-builder": "^26.15.3",
    "electron-vite": "^6.0.0",
    "eslint": "^9.39.5",
    "eslint-plugin-react": "^7.37.5",
    "eslint-plugin-react-hooks": "^7.1.1",
    "eslint-plugin-react-refresh": "^0.5.7",
    "prettier": "^3.9.10",
    "typescript": "^5.9.3",
    "vite": "^8.3.4"
  },
  "productName": "The Smartest Cat AI"
}
```

---

## tsconfig.json

```json
{
  "files": [],
  "references": [{ "path": "./tsconfig.node.json" }, { "path": "./tsconfig.web.json" }]
}
```

---

## tsconfig.node.json

```json
{
  "extends": "@electron-toolkit/tsconfig/tsconfig.node.json",
  "include": [
    "electron.vite.config.*",
    "src/main/**/*",
    "src/preload/**/*",
    "src/shared/**/*"
  ],
  "compilerOptions": {
    "composite": true,
    "types": [
      "electron-vite/node"
    ]
  }
}
```

---

## tsconfig.web.json

```json
{
  "extends": "@electron-toolkit/tsconfig/tsconfig.web.json",
  "include": [
    "src/renderer/src/env.d.ts",
    "src/renderer/src/**/*",
    "src/renderer/src/**/*.tsx",
    "src/preload/*.d.ts",
    "src/shared/**/*"
  ],
  "compilerOptions": {
    "composite": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@renderer/*": [
        "src/renderer/src/*"
      ]
    }
  }
}
```
