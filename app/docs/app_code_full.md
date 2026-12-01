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

Включены все файлы, в том числе переводы интерфейса на все языки.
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
- src/renderer/src/locales/de.ts
- src/renderer/src/locales/es.ts
- src/renderer/src/locales/fr.ts
- src/renderer/src/locales/hi.ts
- src/renderer/src/locales/id.ts
- src/renderer/src/locales/it.ts
- src/renderer/src/locales/ja.ts
- src/renderer/src/locales/ko.ts
- src/renderer/src/locales/pt.ts
- src/renderer/src/locales/ru.ts
- src/renderer/src/locales/tr.ts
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

## src/renderer/src/locales/de.ts

```ts
import type { Locale } from '../i18n'

const de: Locale = {
  roles: {
    producer: ['Produzentin', 'Plant das Video, prüft jedes Ergebnis und schickt Arbeit zurück, wenn sie nicht gut genug ist.'],
    researcher: ['Rechercheur', 'Sucht im Web nach Primärquellen und sammelt genaue Zitate mit Links.'],
    writer: ['Drehbuchautorin', 'Schreibt den Sprechertext Kapitel für Kapitel, nur aus der Recherche.'],
    factchecker: ['Faktenprüfer', 'Prüft jeden Namen, jedes Datum, jede Zahl und jedes Zitat an den Quellen.'],
    storyboarder: ['Storyboarderin', 'Entscheidet, was man bei jedem Satz sieht: Foto, Dokument, Zitat, Karte oder Zahl.'],
    archivist: ['Archivar', 'Findet frei lizenzierte Bilder in öffentlichen Archiven, sieht sie sich an und prüft die Lizenz.'],
    artist: ['Illustrator', 'Zeichnet klar stilisierte Illustrationen, wo es kein echtes Bild gibt, und die Thumbnail-Grafik.'],
    narrator: ['Sprecher', 'Spricht das Skript Zeile für Zeile ein.'],
    sound: ['Tonmischerin', 'Wählt die Musik und stellt die Pegel ein: Stimme oben, Musik leise darunter.'],
    editor: ['Cutter', 'Schneidet das Video und rendert es auf diesem Computer.'],
    inspector: ['Qualitätskontrolle', 'Sieht sich Standbilder des fertigen Videos an und meldet leere Bilder, Tippfehler und Unstimmigkeiten.'],
    packager: ['Verpackung', 'Schreibt Titel, Beschreibung mit Quellen, Kapitel, Tags und den Thumbnail-Text.'],
  },
  stages: {
    angles: 'Ansatz', research: 'Recherche', script: 'Skript', factcheck: 'Faktencheck', shotlist: 'Storyboard',
    assets: 'Bilder', voice: 'Sprache', render: 'Schnitt und Rendern', inspect: 'Qualitätskontrolle', package: 'Verpackung',
  },
  dict: {
    'Thinking of angles': 'Überlege Ansätze', 'Searching sources': 'Suche Quellen', 'Checking the research': 'Prüfe die Recherche',
    'Writing the script': 'Schreibe das Skript', 'Reading the script': 'Lese das Skript', 'Checking facts': 'Prüfe Fakten',
    'Fixing the script': 'Korrigiere das Skript', 'Drawing the storyboard': 'Zeichne das Storyboard', 'Choosing the music': 'Wähle die Musik',
    'Rendering the video': 'Rendere das Video', 'Rendering the Short': 'Rendere den Short', Done: 'Fertig', 'Checking the stills': 'Prüfe die Standbilder',
    'Writing title and description': 'Schreibe Titel und Beschreibung', 'Looking at candidates': 'Sehe mir Kandidaten an', 'Searching again': 'Suche erneut',
    'Searching archives': 'Suche in Archiven', 'Drawing an illustration': 'Zeichne eine Illustration', 'Stopped by you': 'Von dir gestoppt',
    'Your video is finished.': 'Dein Video ist fertig.', 'sources.md': 'Quellen', research: 'Recherche', script: 'Skript',
    'music + levels': 'Musik und Pegel', report: 'Bericht',
    '{s} is ready for your review.': '{s}: bereit für deine Prüfung.', '{s}: finished': '{s}: fertig', 'You approved: {s}': 'Du hast freigegeben: {s}',
    'Error: {e}': 'Fehler: {e}', 'Research sent back: {r}': 'Recherche zurückgeschickt: {r}', 'Script sent back: {r}': 'Skript zurückgeschickt: {r}',
    'No illustration: {r}': 'Keine Illustration: {r}', 'Uploaded to YouTube: {u}': 'Auf YouTube hochgeladen: {u}', 'Images {a}/{b}': 'Bilder {a}/{b}',
    'Recording line {a}/{b}': 'Nehme Zeile {a}/{b} auf', 'Looking at frame {a}/{b}': 'Sehe Bild {a}/{b} an', 'Thumbnail {n}': 'Thumbnail {n}',
    '{n} fixes': '{n} Korrekturen', '{n} shots': '{n} Einstellungen',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Dieses Projekt hat sein Budget erreicht (${b}). Erhöhe das Budget im Projektfenster, um weiterzumachen.',
    'Choose an angle first.': 'Wähle zuerst einen Ansatz.', 'Finish the video first.': 'Stelle zuerst das Video fertig.',
    'Project not found.': 'Projekt nicht gefunden.', 'This project has no Short.': 'Dieses Projekt hat keinen Short.', 'The video file is missing.': 'Die Videodatei fehlt.',
    'Activate your licence first (Settings → Licence).': 'Aktiviere zuerst deine Lizenz (Einstellungen → Lizenz).',
    'The free trial video is already made. Buy a licence to make more videos.': 'Das kostenlose Testvideo ist schon erstellt. Kaufe eine Lizenz, um weitere Videos zu machen.',
    'Add your {name} key in Settings first.': 'Füge zuerst deinen {name}-Schlüssel in den Einstellungen hinzu.',
    'Add the address of your custom server in Settings first.': 'Trage zuerst die Adresse deines Servers in den Einstellungen ein.',
    '{name} rejected the API key. Check it in Settings.': '{name} hat den API-Schlüssel abgelehnt. Prüfe ihn in den Einstellungen.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'Nicht genug OpenRouter-Guthaben für dieses Modell (Bildmodelle brauchen mindestens $1). Lade unter openrouter.ai/settings/credits auf und klicke auf Erneut versuchen.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'Nicht genug Guthaben bei {name} für dieses Modell. Lade auf und klicke auf Erneut versuchen.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} hat die Anfrage abgelehnt (Moderation, Region oder Tarif). Versuche ein anderes Modell für diesen Agenten.',
    'This model is not available on {name}. Pick another model for this agent.': 'Dieses Modell gibt es bei {name} nicht. Wähle ein anderes Modell für diesen Agenten.',
    '{name} error {status}: {body}': '{name}-Fehler {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} läuft nicht auf diesem Computer. Starte es und klicke auf Erneut versuchen.',
    'No connection to {name}. Check your internet. Retrying…': 'Keine Verbindung zu {name}. Prüfe deine Internetverbindung. Versuche erneut…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} hat die Einstellungen für dieses Modell abgelehnt. Wähle ein anderes Modell für diesen Agenten.',
    'The connection to {name} dropped. Retrying…': 'Die Verbindung zu {name} ist abgebrochen. Versuche erneut…',
    '{name} rejected this key.': '{name} hat diesen Schlüssel abgelehnt.', '{name} answered with error {status}.': '{name} hat mit Fehler {status} geantwortet.',
    '{name} is running.': '{name} läuft.', 'No connection to {name}.': 'Keine Verbindung zu {name}.', 'Key works.': 'Schlüssel funktioniert.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} kann keine Sprache erzeugen. Wähle ein Sprachmodell von OpenRouter, OpenAI oder ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} kann keine Bilder zeichnen. Wähle ein Bildmodell von OpenRouter, OpenAI, Google oder xAI.',
    'The model provider is busy. Retrying…': 'Der Modellanbieter ist ausgelastet. Versuche erneut…', 'The model provider had an error. Retrying…': 'Beim Modellanbieter ist ein Fehler aufgetreten. Versuche erneut…',
    'Stopped.': 'Gestoppt.', 'The model did not answer in time. Retrying…': 'Das Modell hat nicht rechtzeitig geantwortet. Versuche erneut…',
    'The model stopped answering. Retrying…': 'Das Modell antwortet nicht mehr. Versuche erneut…', 'The model returned an empty answer. Retrying…': 'Das Modell hat eine leere Antwort geliefert. Versuche erneut…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'Das Modell hat zweimal keine brauchbaren Daten geliefert. Versuche es erneut oder wähle ein anderes Modell für diesen Agenten.',
    'Could not load the model list from OpenRouter.': 'Die Modellliste von OpenRouter konnte nicht geladen werden.',
    'The voice service did not answer. Press Retry in a minute.': 'Der Sprachdienst hat nicht geantwortet. Klicke in einer Minute auf Erneut versuchen.',
    'The illustrator model did not return an image.': 'Das Illustrationsmodell hat kein Bild geliefert.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Dieser Lizenzschlüssel wurde nicht gefunden. Kopiere ihn erneut aus deinen Whop-Bestellungen.',
    'This licence is not active (cancelled or expired).': 'Diese Lizenz ist nicht aktiv (gekündigt oder abgelaufen).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Dieser Schlüssel wird schon auf einem anderen Computer genutzt. Setze ihn in deinen Whop-Bestellungen zurück und versuche es erneut.',
    'The licence service is busy. Try again in a minute.': 'Der Lizenzdienst ist ausgelastet. Versuche es in einer Minute erneut.', 'The licence key looks wrong.': 'Der Lizenzschlüssel sieht falsch aus.',
    'This licence key is not valid.': 'Dieser Lizenzschlüssel ist ungültig.', 'No connection to the licence service. Check your internet.': 'Keine Verbindung zum Lizenzdienst. Prüfe deine Internetverbindung.',
    'Licence activated. Thank you!': 'Lizenz aktiviert. Danke!', 'Developer build: no licence needed.': 'Entwicklerversion: keine Lizenz nötig.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'Der YouTube-Upload ist nicht eingerichtet: Füge einen Google-OAuth-Client unter Einstellungen → YouTube hinzu.',
    'YouTube access expired. Connect your channel again.': 'Der YouTube-Zugang ist abgelaufen. Verbinde deinen Kanal erneut.', 'Connect your YouTube channel first.': 'Verbinde zuerst deinen YouTube-Kanal.',
    'Google sign-in was cancelled.': 'Die Google-Anmeldung wurde abgebrochen.', 'Google sign-in timed out. Try again.': 'Die Google-Anmeldung ist abgelaufen. Versuche es erneut.',
    'Google sign-in failed: {e}': 'Google-Anmeldung fehlgeschlagen: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google hat keinen dauerhaften Zugang gewährt. Entferne die App unter myaccount.google.com/permissions und verbinde erneut.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'Das tägliche YouTube-Uploadkontingent ist aufgebraucht. Versuche es morgen oder füge unter Einstellungen → YouTube einen eigenen Google-Client hinzu.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Dein Kanal hat sein tägliches Uploadlimit auf YouTube erreicht. Versuche es morgen.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Dieses Google-Konto hat noch keinen YouTube-Kanal. Erstelle einen auf youtube.com und versuche es erneut.',
    'YouTube refused the upload ({r}).': 'YouTube hat den Upload abgelehnt ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube hat den Upload nicht gestartet. Versuche es erneut.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'Die Verbindung zu YouTube ist immer wieder abgebrochen. Prüfe deine Internetverbindung und klicke erneut auf Hochladen.',
    'YouTube did not confirm the upload.': 'YouTube hat den Upload nicht bestätigt.', 'Thumbnail file is missing.': 'Die Thumbnail-Datei fehlt.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube hat das eigene Thumbnail nicht angenommen: Bestätige deinen Kanal per Telefon unter youtube.com/verify und setze es in YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'Das Thumbnail wurde nicht hochgeladen ({n}). Setze es in YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'Das Thumbnail wurde nicht hochgeladen. Setze es in YouTube Studio.',
    'Something went wrong': 'Etwas ist schiefgelaufen', 'AI video team': 'KI-Videoteam', '+ New video': '+ Neues Video', 'No projects yet.': 'Noch keine Projekte.',
    '⚙ Settings': '⚙ Einstellungen', 'Waiting for you: {s}': 'Wartet auf dich: {s}', 'Waiting for you': 'Wartet auf dich', 'Not started': 'Nicht gestartet', Working: 'In Arbeit',
    Paused: 'Pausiert', Finished: 'Fertig', 'Needs attention': 'Braucht Aufmerksamkeit', 'Review now': 'Jetzt prüfen', '■ Stop': '■ Stopp', '▶ Start': '▶ Start',
    '↻ Retry': '↻ Erneut versuchen', '▶ Continue': '▶ Weiter', 'Open folder': 'Ordner öffnen', 'Team log': 'Teamprotokoll',
    'Press Start and watch the team work.': 'Klicke auf Start und sieh dem Team bei der Arbeit zu.', 'Quality check': 'Qualitätskontrolle', Studio: 'Studio',
    Status: 'Status', 'Spent on this project': 'In diesem Projekt ausgegeben', 'Default: {m}': 'Standard: {m}',
    '${a} in / ${b} out per 1M tokens': '${a} Eingabe / ${b} Ausgabe pro 1 Mio. Tokens',
    'Works on this computer, no model costs.': 'Arbeitet auf diesem Computer, ohne Modellkosten.',
    'Live output': 'Live-Ausgabe', 'Nothing yet.': 'Noch nichts.', idle: 'bereit', thinking: 'arbeitet', waiting: 'wartet', done: 'fertig', error: 'Fehler',
    'Create a project to put the team to work': 'Erstelle ein Projekt, damit das Team loslegt', Project: 'Projekt', 'of {m}': 'von {m}', Balance: 'Guthaben',
    'Spent on this project / budget': 'In diesem Projekt ausgegeben / Budget', 'OpenRouter balance': 'OpenRouter-Guthaben', 'You approve this step': 'Diesen Schritt gibst du frei',
    'runs on this PC': 'läuft auf diesem PC', '(free)': '(kostenlos)', Error: 'Fehler', Video: 'Video',
    'Updating to {v}… {p}%': 'Aktualisiere auf {v}… {p}%', 'Version {v} is ready': 'Version {v} ist bereit', 'Restart to update': 'Neu starten und aktualisieren',
    'Free trial: 1 video': 'Kostenlos testen: 1 Video', 'Free trial used': 'Testversion genutzt', 'Buy a licence': 'Lizenz kaufen', 'Enter licence key': 'Lizenzschlüssel eingeben',
    Provider: 'Anbieter', Model: 'Modell', 'Choose a model': 'Modell wählen', 'Model name': 'Modellname',
    'Connect more providers in Settings to see them here.': 'Verbinde weitere Anbieter in den Einstellungen, um sie hier zu sehen.',
    Voice: 'Stimme', 'Choose a voice': 'Stimme wählen', Listen: 'Anhören', '{n} voices. A preview costs a fraction of a cent.': '{n} Stimmen. Eine Hörprobe kostet einen Bruchteil eines Cents.',
    'Hello! This is how I will narrate your video.': 'Hallo! So werde ich dein Video sprechen.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo braucht ein Modell, das im Web sucht: Perplexity, direkt oder über OpenRouter.',
    'AI providers': 'KI-Anbieter', Narrator: 'Sprecher', Other: 'Sonstiges', Text: 'Text', Vision: 'Bilderkennung', 'Web search': 'Websuche', Images: 'Bilder',
    'not connected': 'nicht verbunden', 'not set': 'nicht eingerichtet', 'on this computer': 'auf diesem Computer', 'API key': 'API-Schlüssel',
    'API key (if the server needs one)': 'API-Schlüssel (falls der Server einen braucht)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Läuft auf diesem Computer, kein Schlüssel nötig. Installiere es, lade darin ein Modell herunter und lass es laufen.',
    Download: 'Herunterladen', 'Get a key': 'Schlüssel holen', 'Remove key': 'Schlüssel entfernen', Check: 'Prüfen', 'Use for the whole team': 'Für das ganze Team nutzen',
    '{n} agents now use {p}.': '{n} Agenten nutzen jetzt {p}.', 'Team models reset to defaults': 'Teammodelle auf Standard zurückgesetzt',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Schlüssel werden verschlüsselt auf diesem Computer gespeichert. Du bezahlst jeden Anbieter direkt. OpenRouter allein deckt alle Agenten ab; andere Anbieter decken einen Teil des Teams ab, und du kannst sie pro Agent mischen.',
    'Connect an AI provider in Settings first.': 'Verbinde zuerst einen KI-Anbieter in den Einstellungen.',
    'New video': 'Neues Video', Topic: 'Thema', "e.g. Why the Titanic's lookouts had no binoculars": 'z. B. Warum die Ausguckposten der Titanic kein Fernglas hatten',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Jede Nische: Geschichte, Wissenschaft, Wirtschaft, Natur, Technik. Das Team schlägt 3 Ansätze vor.',
    'Length: {n} min': 'Länge: {n} Min.', 'Narration language': 'Sprache des Sprechers', Audience: 'Zielgruppe', Tone: 'Ton',
    'Also make a vertical Short from the opening': 'Auch einen vertikalen Short aus dem Anfang machen', 'Budget limit for this video (USD)': 'Budgetgrenze für dieses Video (USD)',
    'Estimated model cost': 'Geschätzte Modellkosten', 'plus voice. AI illustrations only if archives have no picture.': 'plus Sprache. KI-Illustrationen nur, wenn die Archive kein Bild haben.',
    'Start the team': 'Team starten', 'Describe the topic in a few words.': 'Beschreibe das Thema in ein paar Worten.',
    'Curious adults who like history and true stories': 'Neugierige Erwachsene, die Geschichte und wahre Geschichten mögen', 'Calm, serious documentary': 'Ruhige, ernsthafte Dokumentation',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Kostenloser Test: ein Video bis 3 Minuten mit einem kleinen Hinweis „Made with The Smartest Cat AI“.',
    'Nothing to review': 'Nichts zu prüfen', 'The team will ask you when a step needs your decision.': 'Das Team fragt dich, wenn ein Schritt deine Entscheidung braucht.',
    'Choose the angle': 'Wähle den Ansatz', 'Maya the producer suggests three ways to tell this story.': 'Produzentin Maya schlägt drei Wege vor, diese Geschichte zu erzählen.',
    'Or write your own title (optional)': 'Oder schreibe deinen eigenen Titel (optional)', 'Your own title and angle': 'Dein Titel und Ansatz', 'New ideas': 'Neue Ideen',
    'Use this angle': 'Diesen Ansatz nehmen', 'Review the script': 'Prüfe das Skript',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} Wörter, etwa {m} Min. Faktenprüfer Omar hat {n} Probleme gefunden; Lena hat sie korrigiert (grün markiert). Bearbeite, was du willst, und gib frei.',
    'What was fixed': 'Was korrigiert wurde', 'Fix: {f}': 'Korrektur: {f}', Hook: 'Einstieg', 'Chapter {n}: {t}': 'Kapitel {n}: {t}', Ending: 'Schluss',
    'Rewrite from scratch': 'Komplett neu schreiben', 'Approve script': 'Skript freigeben', 'Review the images': 'Prüfe die Bilder',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam hat sie in freien Archiven gefunden, jedes mit seiner Lizenz. Ersetze ein Bild mit einer neuen Suche oder bitte Kai um eine Illustration (im Bild als KI gekennzeichnet).',
    'no image': 'kein Bild', 'text card': 'Texttafel', 'working…': 'arbeite…', Search: 'Suchen', AI: 'KI',
    'Approve images and record the voice': 'Bilder freigeben und Sprache aufnehmen', 'loading…': 'lädt…', 'Final review': 'Endabnahme',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Sieh dir das Video vor dem Veröffentlichen an. Alles ist im Projektordner gespeichert.',
    'Title options': 'Titelvorschläge', Description: 'Beschreibung', Chapters: 'Kapitel',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: KI-Nutzung = {v}. Quellen, Bild- und Musiknachweise stehen in out/upload.txt. Untertitel: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Ja (das Video enthält KI-Illustrationen)', No: 'Nein', 'Render again': 'Erneut rendern', 'Approve and finish': 'Freigeben und abschließen',
    Settings: 'Einstellungen', Saved: 'Gespeichert', 'saved {h}': 'gespeichert {h}', 'Check and save': 'Prüfen und speichern',
    'Default budget per video (USD)': 'Standardbudget pro Video (USD)',
    'Pexels key (optional, more stock photos)': 'Pexels-Schlüssel (optional, mehr Stockfotos)', saved: 'gespeichert', Save: 'Speichern', 'from pexels.com/api': 'von pexels.com/api',
    'Projects folder': 'Projektordner', Change: 'Ändern', 'Team models': 'Teammodelle',
    "Click any desk in the office to change that agent's provider and model.": 'Klicke auf einen Schreibtisch im Büro, um Anbieter und Modell dieses Agenten zu ändern.',
    'Reset all models to defaults': 'Alle Modelle zurücksetzen', Licence: 'Lizenz', 'Active ({h})': 'Aktiv ({h})', 'Not activated': 'Nicht aktiviert',
    'Developer build': 'Entwicklerversion', 'Version {v}': 'Version {v}', 'Interface language': 'Sprache der Oberfläche',
    Welcome: 'Willkommen', 'AI provider': 'KI-Anbieter', Ready: 'Bereit', 'Meet your cat video team': 'Lerne dein Katzen-Videoteam kennen',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Zwölf Katzen recherchieren, schreiben, prüfen Fakten, finden Bilder, sprechen, schneiden und verpacken ein Dokumentarvideo für YouTube. Du gibst Ansatz, Skript, Bilder und den finalen Schnitt frei. Das Video wird auf diesem Computer gerendert.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Du nutzt deinen eigenen Schlüssel eines KI-Anbieters (OpenRouter, OpenAI, Claude, Gemini und andere) und zahlst nur, was du nutzt (meist unter $1 pro Video, plus Sprache).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Bilder kommen aus freien Archiven mit ihren Lizenzen; KI-Illustrationen sind immer gekennzeichnet.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'Das Team erfindet nie absichtlich Fakten, aber du bist für das verantwortlich, was du veröffentlichst. Prüfe Skript und Quellen.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Ich akzeptiere die Lizenzvereinbarung und verstehe, dass ich für veröffentlichte Inhalte verantwortlich bin.',
    Continue: 'Weiter', 'Activate your licence': 'Lizenz aktivieren', 'Paste the licence key from your Whop orders.': 'Füge den Lizenzschlüssel aus deinen Whop-Bestellungen ein.',
    'Licence key': 'Lizenzschlüssel', Activate: 'Aktivieren', 'Try free: 1 video': 'Kostenlos testen: 1 Video',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Noch nicht bereit zu kaufen? Mach kostenlos ein Video bis 3 Minuten. Es bekommt ein kleines Wasserzeichen.',
    'Connect an AI provider': 'KI-Anbieter verbinden', recommended: 'empfohlen', 'Create a free account at': 'Erstelle ein kostenloses Konto bei',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Lade Guthaben auf (starte mit $5; KI-Illustrationen brauchen mindestens $1).',
    'Create a key at': 'Erstelle einen Schlüssel bei', 'and paste it here.': 'und füge ihn hier ein.', 'Check key': 'Schlüssel prüfen',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Ein OpenRouter-Schlüssel deckt alle Agenten ab: Text, Websuche, Bilder und Stimme. {p} deckt einen Teil des Teams ab; der Rest bleibt bei OpenRouter, und weitere Anbieter kannst du in den Einstellungen hinzufügen.',
    'The team is at their desks': 'Das Team sitzt an den Schreibtischen', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Starte dein erstes Video: Gib ein Thema vor, wähle die Länge und sieh dem Büro bei der Arbeit zu.',
    'Create my first video': 'Mein erstes Video erstellen',
    'Upload to YouTube': 'Auf YouTube hochladen', 'Connect YouTube': 'YouTube verbinden', 'Connected: {c}': 'Verbunden: {c}', Disconnect: 'Trennen',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Melde dich im Browser bei Google an und erlaube Uploads. Die App speichert nur ein Zugriffstoken, verschlüsselt auf diesem Computer.',
    Title: 'Titel', Tags: 'Tags', 'comma separated': 'durch Kommas getrennt', Visibility: 'Sichtbarkeit', Private: 'Privat', Unlisted: 'Nicht gelistet', Public: 'Öffentlich',
    'Schedule (optional)': 'Planen (optional)', 'Upload video': 'Video hochladen', 'Upload Short': 'Short hochladen', 'Uploading… {p}%': 'Lade hoch… {p}%',
    'Setting the thumbnail…': 'Setze das Thumbnail…', 'Uploaded: {u}': 'Hochgeladen: {u}', 'Open on YouTube': 'Auf YouTube öffnen', 'Already uploaded': 'Schon hochgeladen',
    'AI disclosure': 'KI-Hinweis', 'Tell YouTube the video contains realistic AI-generated content': 'YouTube mitteilen, dass das Video realistische KI-generierte Inhalte enthält',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Solange Google die App nicht geprüft hat, bleibt jedes hochgeladene Video bei YouTube privat. Öffne YouTube Studio und stelle es dort auf öffentlich.',
    'Own Google client (optional)': 'Eigener Google-Client (optional)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Für ein eigenes Uploadkontingent: Erstelle in der Google Cloud Console einen OAuth-Client vom Typ „Desktop app“ mit aktivierter YouTube Data API und füge hier ID und Secret ein.',
    'Client ID': 'Client-ID', 'Client secret': 'Client-Secret', 'Use built-in client': 'Integrierten Client nutzen',
    'YouTube upload needs a Google client: add one below.': 'Für den YouTube-Upload wird ein Google-Client gebraucht: Füge unten einen hinzu.',
    'Short: title gets #Shorts': 'Short: Der Titel bekommt #Shorts',
    'Enter a budget in dollars, for example 5': 'Gib ein Budget in Dollar ein, zum Beispiel 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'Projekt „{n}“ und alle Dateien löschen? Das lässt sich nicht rückgängig machen.',
    'Stop the project first': 'Stoppe zuerst das Projekt',
    'Delete': 'Löschen',
    'Team preset applied: {p}': 'Team übernommen: {p}',
    'Free requests left today: {r} of {l}': 'Heute noch freie Anfragen: {r} von {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Braucht einen OpenRouter-Schlüssel (Anmeldung kostenlos).',
    'In use': 'Aktiv',
    'Use this team': 'Dieses Team nutzen',
    '{n} of 5000 bytes': '{n} von 5000 Bytes',
    'Ready-made teams': 'Fertige Teams',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'Das kostenlose Team braucht kein Guthaben. Kostenlose Modelle erlauben 50 Anfragen pro Tag; eine einmalige Aufladung von 10 $ erhöht auf 1000.',
    'The app could not start': 'Die App konnte nicht starten',
    'Try again': 'Erneut versuchen',
    'Open the error log': 'Fehlerprotokoll öffnen',
    'Free': 'Kostenlos',
    'Cheap': 'Günstig',
    'Best quality': 'Beste Qualität',
    'Every agent on a free model, $0 per video': 'Alle Agenten auf kostenlosen Modellen, 0 $ pro Video',
    'Cheapest paid models, usually under $1 per video': 'Die günstigsten bezahlten Modelle, meist unter 1 $ pro Video',
    'Strongest models, several times the cost': 'Die stärksten Modelle, ein Mehrfaches der Kosten',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Alle Agenten auf kostenlosen Modellen: 0 $ pro Video. Braucht einen kostenlosen OpenRouter-Schlüssel. Kostenlose Modelle erlauben 50 Anfragen pro Tag, ein 6-Minuten-Video braucht etwa 45, ein längeres Video wird also eventuell erst am nächsten Tag fertig (Weiter drücken). Eine einmalige Aufladung von 10 $ bei OpenRouter erhöht das Limit auf 1000 pro Tag. Quellen kommen aus Wikipedia.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'Das Standard-Team: für jede Aufgabe das günstigste bezahlte Modell, das sie gut erledigt, Websuche mit Perplexity. Meist unter 1 $ pro Video.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Die stärksten Modelle zum Schreiben und Prüfen, gründlichere Websuche, eine natürlichere Stimme. Ein Mehrfaches der Kosten des günstigen Teams.',
    'Reading Wikipedia': 'Lese Wikipedia',
    'Reading the articles': 'Lese die Artikel',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'Das Tageslimit für kostenlose Modelle ist aufgebraucht (OpenRouter gibt 50 kostenlose Anfragen pro Tag, oder 1000 nach einer einmaligen Aufladung von 10 $). Drücke morgen Weiter: das Team macht dort weiter, wo es aufgehört hat.',
    'Write a topic first.': 'Schreib zuerst ein Thema.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'Wikipedia hat zu wenig zu diesem Thema. Nenne eine bestimmte Person, einen Ort oder ein Ereignis, oder gib Theo in den Einstellungen ein Modell mit Websuche (Perplexity).',
    'Stop the running project first, then change the folder.': 'Stoppe zuerst das laufende Projekt, dann ändere den Ordner.',
    'Unknown video.': 'Unbekanntes Video.',
    'Unknown stage.': 'Unbekannte Phase.',
    'File not found.': 'Datei nicht gefunden.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'Das Projekt hat sein Budget erreicht (${b}). Erhöhe das Budget (die $-Schaltfläche neben Stopp) und drücke Weiter.',
    'Budget: ${b}': 'Budget: ${b}',
    'Write a title first.': 'Schreib zuerst einen Titel.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Einige Agenten nutzen einen Anbieter ohne Schlüssel: {list}. Füge den Schlüssel unter Einstellungen → KI-Anbieter hinzu oder wähle ein fertiges Team.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'Die Beschreibung ist zu lang für YouTube: {n} von 5000 Bytes (Buchstaben außerhalb des lateinischen Alphabets zählen 2-3 Bytes). Kürze den Text über den Credits.',
    'Pick a folder on this computer.': 'Wähle einen Ordner auf diesem Computer.',
    'The server address must start with http:// or https://': 'Die Serveradresse muss mit http:// oder https:// beginnen',
    'Free limit used up. Continues by itself at {time}': 'Gratis-Limit aufgebraucht. Geht um {time} von selbst weiter',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Timeline fertig: öffne die .xml in DaVinci Resolve oder Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Timeline für DaVinci Resolve oder Premiere Pro',
    'Export for editing': 'Für Schnitt exportieren',
    'Find topics people search for': 'Themen finden, nach denen gesucht wird',
    'Also make vertical Shorts': 'Auch vertikale Shorts machen',
    'How many': 'Wie viele',
    'The first Short is cut from the opening, the others from the chapters.': 'Der erste Short kommt aus dem Anfang, die anderen aus den Kapiteln.',
    'Estimated cost': 'Geschätzte Kosten',
    'Estimated cost of {n} videos': 'Geschätzte Kosten für {n} Videos',
    '{r} model requests': '{r} Modellanfragen',
    '{f} of them to free models': 'davon {f} an kostenlose Modelle',
    'Fits in today\'s free limit ({l} left).': 'Passt ins heutige Gratis-Limit (noch {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'Das heutige Gratis-Limit reicht nicht (noch {l}): das Team pausiert und macht nach dem Zurücksetzen von selbst weiter, insgesamt etwa {d} Tage.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Grob geschätzt: die echten Kosten hängen vom Thema ab. KI-Bilder nur, wo die Archive nichts haben.',
    'Queue': 'Warteschlange',
    'Write at least one topic (one per line).': 'Schreibe mindestens ein Thema (eins pro Zeile).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Schreibe mehrere Themen und lass das Team arbeiten, auch nachts. Im Autopilot nimmt die Produzentin den ersten Ansatz und das Team nimmt seine eigenen Prüfungen ab; du schaust die fertigen Videos vor dem Veröffentlichen an. Die App muss offen bleiben; der Computer geht nicht in den Ruhezustand, solange die Warteschlange läuft.',
    'The queue needs an active licence.': 'Die Warteschlange braucht eine aktive Lizenz.',
    'Topics, one per line': 'Themen, eins pro Zeile',
    'Add to the queue': 'Zur Warteschlange hinzufügen',
    'Open': 'Öffnen',
    'The queue is empty.': 'Die Warteschlange ist leer.',
    'Remove finished': 'Fertige entfernen',
    'Pause after this video': 'Nach diesem Video pausieren',
    '▶ Start the queue': '▶ Warteschlange starten',
    'Write a word or a name first.': 'Schreibe zuerst ein Wort oder einen Namen.',
    'Added to the queue: {n}': 'Zur Warteschlange hinzugefügt: {n}',
    'Find topics': 'Themen finden',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'Was Leute wirklich in die YouTube-Suche tippen, aus YouTubes eigenen Suchvorschlägen. Schreibe eine Person, ein Ereignis, einen Ort oder ein Thema; die Produzentin macht aus den meistgesuchten Phrasen Videothemen (eine Modellanfrage).',
    'Word or name': 'Wort oder Name',
    'e.g. Titanic, Napoleon, Chernobyl': 'z. B. Titanic, Napoleon, Tschernobyl',
    'Make this video': 'Dieses Video machen',
    'What people search ({n})': 'Wonach gesucht wird ({n})',
    'Add {n} to the queue': '{n} zur Warteschlange hinzufügen',
    'Which version to upload': 'Welche Version hochladen',
    'Original': 'Original',
    'Add the translated titles and descriptions ({l})': 'Übersetzte Titel und Beschreibungen hinzufügen ({l})',
    'Other languages': 'Andere Sprachen',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'Dasselbe Video für Zuschauer anderer Sprachen: die Autorin übersetzt Skript und Bildschirmtexte, der Sprecher nimmt auf, der Cutter rendert ein eigenes Video mit eigenen Shorts, Untertiteln, Thumbnail, Titel und Beschreibung. Die Bilder bleiben gleich.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Etwa {r} Anfragen pro Sprache ({l} Sprechzeilen und 1 Übersetzung).',
    'They count against the free daily limit.': 'Sie zählen zum täglichen Gratis-Limit.',
    'Make {n} versions': '{n} Versionen machen',
    'Channel look': 'Kanal-Look',
    'Voice ready: {l}': 'Stimme bereit: {l}',
    'Free voice on this computer (Piper)': 'Kostenlose Stimme auf diesem Computer (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Sprecherstimme auf deinem Computer: kostenlos, ohne Tageslimit, nach dem ersten Download ohne Internet. Klingt schlichter als die Online-Stimmen. Mit dem kostenlosen Team spart sie pro Video etwa 50 der freien Tagesanfragen. Angeboten werden nur Stimmen, deren Lizenz monetarisierte Videos erlaubt.',
    'downloaded': 'geladen',
    'Download {mb} MB': '{mb} MB laden',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Andere Sprachen haben noch keine kostenlose Stimme mit kommerzieller Lizenz: Videos in diesen Sprachen nutzen den Online-Sprecher.',
    'Back to the default narrator': 'Zurück zum Standard-Sprecher',
    'Use the free voice on this computer': 'Die kostenlose Stimme auf diesem Computer nutzen',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'Der Look deines Kanals in jedem neuen Video und Thumbnail: Logo, Farbe, Titelschrift, ein kurzes Intro und ein Abspann. Fertige Videos ändern sich erst, wenn du sie neu renderst.',
    'Channel name': 'Kanalname',
    'shown in the intro and on the end card': 'erscheint im Intro und im Abspann',
    'Accent colour': 'Akzentfarbe',
    'Headline font': 'Titelschrift',
    'Bold poster (Anton)': 'Fettes Plakat (Anton)',
    'Classic serif (Playfair)': 'Klassische Serifenschrift (Playfair)',
    'No logo': 'Kein Logo',
    'Change logo': 'Logo ändern',
    'Choose logo': 'Logo wählen',
    'Remove': 'Entfernen',
    'PNG with a transparent background looks best.': 'Am besten ein PNG mit transparentem Hintergrund.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Intro: 2 Sekunden mit Logo und Kanalname vor dem Video',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Abspann: 5 Sekunden mit Kanalname und Abonnieren (die Endbildschirm-Buttons von YouTube in Studio darüberlegen)',
    'Small logo in the corner of the video and the thumbnail': 'Kleines Logo in der Ecke von Video und Thumbnail',
    'The free limit has reset: continuing': 'Das Gratis-Limit ist zurückgesetzt: weiter geht’s',
    'This language version is not finished yet.': 'Diese Sprachversion ist noch nicht fertig.',
    'Autopilot approved: {s}': 'Autopilot hat freigegeben: {s}',
    'No voice on this computer for {l}: using {m}': 'Keine Stimme auf diesem Computer für {l}: nutze {m}',
    'Other languages need a licence.': 'Andere Sprachen brauchen eine Lizenz.',
    'Version ready: {l}': 'Version fertig: {l}',
    'Translating into {l}': 'Übersetze ins {l}',
    'Rendering Short {k}/{n}': 'Rendere Short {k}/{n}',
    'Wait until the team has finished.': 'Warte, bis das Team fertig ist.',
    'Export: scene {k}/{n}': 'Export: Szene {k}/{n}',
    'Edit timeline exported: {f}': 'Timeline exportiert: {f}',
    'The queue needs an active licence (Settings → Licence).': 'Die Warteschlange braucht eine aktive Lizenz (Einstellungen → Lizenz).',
    'The logo file is too big (over 8 MB).': 'Die Logodatei ist zu groß (über 8 MB).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube hat für dieses Wort keine Vorschläge. Versuche ein kürzeres oder häufigeres Wort.',
    'Downloading {l}: {p}%': 'Lade {l}: {p}%',
    'the voice engine': 'die Sprach-Engine',
    'The download was incomplete. Try again.': 'Der Download war unvollständig. Versuche es erneut.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'Die kostenlose Stimme auf diesem Computer spricht noch kein {l}. Wähle in den Einstellungen einen anderen Sprecher.',
    'The voice engine download did not match its checksum. Try again.': 'Der Download der Sprach-Engine passt nicht zur Prüfsumme. Versuche es erneut.',
    'The voice engine could not be unpacked.': 'Die Sprach-Engine ließ sich nicht entpacken.',
    'The voice download did not match its checksum. Try again.': 'Der Download der Stimme passt nicht zur Prüfsumme. Versuche es erneut.',
    'The voice on this computer failed: {e}': 'Die Stimme auf diesem Computer ist fehlgeschlagen: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'Das Tageslimit für kostenlose Modelle ist aufgebraucht (OpenRouter gibt 50 kostenlose Anfragen pro Tag, oder 1000 nach einer einmaligen Aufladung von 10 $). Das Team macht von selbst weiter, wenn das Limit zurückgesetzt wird und die App offen ist.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Alle Agenten auf kostenlosen Modellen: 0 $ pro Video. Braucht einen kostenlosen OpenRouter-Schlüssel. Kostenlose Modelle erlauben 50 Anfragen pro Tag (1000 pro Tag nach einer einmaligen Aufladung von 10 $ bei OpenRouter). Ein 6-Minuten-Video braucht etwa 80, bei 50 pro Tag pausiert es also und wird am nächsten Tag von selbst fertig; mit der kostenlosen Stimme auf diesem Computer (Piper) braucht es etwa 30. Quellen kommen aus Wikipedia.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya macht aus den Suchanfragen Videothemen. Kostenlose Modelle brauchen bis zu einer Minute.',
    'Finding topics': 'Suche Themen',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: große Untertitel Wort für Wort, das gesprochene Wort in der Akzentfarbe',
    'Pixabay key (optional, more stock video)': 'Pixabay-Schlüssel (optional, mehr Stockvideos)',
    'from pixabay.com/api/docs': 'von pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Stockvideos von Pexels und Pixabay für zeitlose Einstellungen (Meer, Himmel, Feuer, Landschaften); nie für bestimmte Personen oder Ereignisse. Braucht einen Pexels- oder Pixabay-Schlüssel und ein Team, das Bilder sieht.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Upload-Post-Schlüssel (optional, postet Shorts auf TikTok und Instagram)',
    'from app.upload-post.com → API Keys': 'von app.upload-post.com → API Keys',
    'profile name': 'Profilname',
    'AI agents (Claude Code and others)': 'KI-Agenten (Claude Code und andere)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Skripte und KI-Agenten können Videos einreihen: SmartestCatAI.exe --make "Thema" --minutes 6 --language English --shorts 2. Gib deinem Agenten die Skill-Datei, damit er weiß, wie er die App startet und wo die fertigen Dateien liegen.',
    'Show the skill file': 'Skill-Datei zeigen',
    'TikTok and Instagram': 'TikTok und Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Shorts gehen über Upload-Post an TikTok und Instagram Reels: Verbinde deine Konten einmal auf upload-post.com und füge dann den API-Schlüssel und den Profilnamen in den Einstellungen ein. Gratis-Tarif: Instagram, 10 Beiträge im Monat; TikTok braucht einen bezahlten Upload-Post-Tarif. Der Text ist der Titel des Shorts mit Hashtags aus den Tags.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Füge zuerst deinen Upload-Post-API-Schlüssel und den Profilnamen in den Einstellungen hinzu.',
    'Post Short': 'Short posten',
    'posted': 'gepostet',
    'Posting… TikTok and Instagram can take a few minutes.': 'Wird gepostet… TikTok und Instagram können ein paar Minuten brauchen.',
    'Pick TikTok, Instagram or both.': 'Wähle TikTok, Instagram oder beide.',
    'The Short is not rendered yet.': 'Der Short ist noch nicht gerendert.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post hat den API-Schlüssel nicht akzeptiert. Prüfe ihn in den Einstellungen.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post arbeitet noch daran. Prüfe das Upload-Post-Dashboard (Anfrage {r}), bevor du erneut postest.',
    'Only Shorts can be posted to TikTok and Instagram.': 'Nur Shorts können auf TikTok und Instagram gepostet werden.',
    'The agent skill file is missing. Reinstall the app.': 'Die Skill-Datei fehlt. Installiere die App neu.',
    'Downloading a video clip': 'Lade einen Videoclip herunter',
    'Posted to {p}: {u}': 'Auf {p} gepostet: {u}',
    'Posted to {p}': 'Auf {p} gepostet',
    'No connection to {name}. Check your internet.': 'Keine Verbindung zu {name}. Prüfe deine Internetverbindung.',
    'The connection to {name} dropped.': 'Die Verbindung zu {name} ist abgebrochen.',
    'The model provider is busy.': 'Der Modellanbieter ist ausgelastet.',
    'The model provider had an error.': 'Beim Modellanbieter ist ein Fehler aufgetreten.',
    'The model did not answer in time.': 'Das Modell hat nicht rechtzeitig geantwortet.',
    'The model stopped answering.': 'Das Modell antwortet nicht mehr.',
    'The model returned an empty answer.': 'Das Modell hat eine leere Antwort geliefert.',
    '{m} Press Retry to try again.': '{m} Klicke auf „Erneut versuchen“, um es noch einmal zu versuchen.',
  },
}
export default de
```

---

## src/renderer/src/locales/es.ts

```ts
import type { Locale } from '../i18n'

const es: Locale = {
  roles: {
    producer: ['Productora', 'Planifica el vídeo, revisa cada resultado y devuelve el trabajo si no es lo bastante bueno.'],
    researcher: ['Investigador', 'Busca fuentes primarias en la web y reúne citas exactas con enlaces.'],
    writer: ['Guionista', 'Escribe la narración capítulo a capítulo, solo con la investigación.'],
    factchecker: ['Verificador', 'Comprueba cada nombre, fecha, cifra y cita con las fuentes.'],
    storyboarder: ['Storyboarder', 'Decide qué ve el espectador en cada frase: foto, documento, cita, mapa o cifra.'],
    archivist: ['Archivero', 'Encuentra imágenes con licencia libre en archivos públicos, las revisa y comprueba la licencia.'],
    artist: ['Ilustrador', 'Dibuja ilustraciones claramente estilizadas donde no hay imagen real, y el arte de la miniatura.'],
    narrator: ['Narrador', 'Pone voz al guion línea a línea.'],
    sound: ['Mezcladora de sonido', 'Elige la música y ajusta los niveles: la voz arriba, la música suave debajo.'],
    editor: ['Editor de vídeo', 'Monta el vídeo y lo renderiza en este ordenador.'],
    inspector: ['Control de calidad', 'Revisa fotogramas del vídeo terminado y señala fotogramas vacíos, erratas y desajustes.'],
    packager: ['Empaquetado', 'Escribe títulos, descripción con fuentes, capítulos, etiquetas y el texto de la miniatura.'],
  },
  stages: {
    angles: 'Enfoque', research: 'Investigación', script: 'Guion', factcheck: 'Verificación', shotlist: 'Storyboard',
    assets: 'Imágenes', voice: 'Voz', render: 'Montaje y render', inspect: 'Control de calidad', package: 'Empaquetado',
  },
  dict: {
    'Thinking of angles': 'Pensando enfoques', 'Searching sources': 'Buscando fuentes', 'Checking the research': 'Revisando la investigación',
    'Writing the script': 'Escribiendo el guion', 'Reading the script': 'Leyendo el guion', 'Checking facts': 'Verificando datos',
    'Fixing the script': 'Corrigiendo el guion', 'Drawing the storyboard': 'Dibujando el storyboard', 'Choosing the music': 'Eligiendo la música',
    'Rendering the video': 'Renderizando el vídeo', 'Rendering the Short': 'Renderizando el Short', Done: 'Hecho', 'Checking the stills': 'Revisando fotogramas',
    'Writing title and description': 'Escribiendo título y descripción', 'Looking at candidates': 'Mirando candidatas', 'Searching again': 'Buscando de nuevo',
    'Searching archives': 'Buscando en archivos', 'Drawing an illustration': 'Dibujando una ilustración', 'Stopped by you': 'Detenido por ti',
    'Your video is finished.': 'Tu vídeo está terminado.', 'sources.md': 'fuentes', research: 'investigación', script: 'guion',
    'music + levels': 'música y niveles', report: 'informe',
    '{s} is ready for your review.': '{s}: listo para tu revisión.', '{s}: finished': '{s}: terminado', 'You approved: {s}': 'Aprobaste: {s}',
    'Error: {e}': 'Error: {e}', 'Research sent back: {r}': 'Investigación devuelta: {r}', 'Script sent back: {r}': 'Guion devuelto: {r}',
    'No illustration: {r}': 'Sin ilustración: {r}', 'Uploaded to YouTube: {u}': 'Subido a YouTube: {u}', 'Images {a}/{b}': 'Imágenes {a}/{b}',
    'Recording line {a}/{b}': 'Grabando línea {a}/{b}', 'Looking at frame {a}/{b}': 'Mirando fotograma {a}/{b}', 'Thumbnail {n}': 'Miniatura {n}',
    '{n} fixes': '{n} correcciones', '{n} shots': '{n} planos',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Este proyecto alcanzó su presupuesto (${b}). Súbelo en el panel del proyecto para continuar.',
    'Choose an angle first.': 'Elige primero un enfoque.', 'Finish the video first.': 'Termina primero el vídeo.',
    'Project not found.': 'Proyecto no encontrado.', 'This project has no Short.': 'Este proyecto no tiene Short.', 'The video file is missing.': 'Falta el archivo de vídeo.',
    'Activate your licence first (Settings → Licence).': 'Activa primero tu licencia (Ajustes → Licencia).',
    'The free trial video is already made. Buy a licence to make more videos.': 'El vídeo de prueba gratuito ya está hecho. Compra una licencia para hacer más vídeos.',
    'Add your {name} key in Settings first.': 'Añade primero tu clave de {name} en Ajustes.',
    'Add the address of your custom server in Settings first.': 'Añade primero la dirección de tu servidor en Ajustes.',
    '{name} rejected the API key. Check it in Settings.': '{name} rechazó la clave API. Revísala en Ajustes.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'No hay saldo suficiente en OpenRouter para este modelo (los modelos de imagen necesitan al menos $1). Recarga en openrouter.ai/settings/credits y pulsa Reintentar.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'No hay saldo suficiente en {name} para este modelo. Recarga y pulsa Reintentar.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} rechazó la solicitud (moderación, región o plan). Prueba otro modelo para este agente.',
    'This model is not available on {name}. Pick another model for this agent.': 'Este modelo no está disponible en {name}. Elige otro modelo para este agente.',
    '{name} error {status}: {body}': 'Error de {name} {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} no se está ejecutando en este ordenador. Ábrelo y pulsa Reintentar.',
    'No connection to {name}. Check your internet. Retrying…': 'Sin conexión con {name}. Revisa tu internet. Reintentando…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} no aceptó los parámetros para este modelo. Elige otro modelo para este agente.',
    'The connection to {name} dropped. Retrying…': 'Se cortó la conexión con {name}. Reintentando…',
    '{name} rejected this key.': '{name} rechazó esta clave.', '{name} answered with error {status}.': '{name} respondió con el error {status}.',
    '{name} is running.': '{name} está en marcha.', 'No connection to {name}.': 'Sin conexión con {name}.', 'Key works.': 'La clave funciona.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} no puede generar voz. Elige un modelo de voz de OpenRouter, OpenAI o ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} no puede dibujar imágenes. Elige un modelo de imagen de OpenRouter, OpenAI, Google o xAI.',
    'The model provider is busy. Retrying…': 'El proveedor del modelo está ocupado. Reintentando…', 'The model provider had an error. Retrying…': 'El proveedor del modelo tuvo un error. Reintentando…',
    'Stopped.': 'Detenido.', 'The model did not answer in time. Retrying…': 'El modelo no respondió a tiempo. Reintentando…',
    'The model stopped answering. Retrying…': 'El modelo dejó de responder. Reintentando…', 'The model returned an empty answer. Retrying…': 'El modelo devolvió una respuesta vacía. Reintentando…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'El modelo no devolvió datos útiles dos veces. Inténtalo de nuevo o elige otro modelo para este agente.',
    'Could not load the model list from OpenRouter.': 'No se pudo cargar la lista de modelos de OpenRouter.',
    'The voice service did not answer. Press Retry in a minute.': 'El servicio de voz no respondió. Pulsa Reintentar en un minuto.',
    'The illustrator model did not return an image.': 'El modelo del ilustrador no devolvió ninguna imagen.',
    'This licence key was not found. Copy it again from your Whop orders.': 'No se encontró esta clave de licencia. Cópiala de nuevo desde tus pedidos de Whop.',
    'This licence is not active (cancelled or expired).': 'Esta licencia no está activa (cancelada o caducada).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Esta clave ya se usa en otro ordenador. Restablécela en tus pedidos de Whop e inténtalo de nuevo.',
    'The licence service is busy. Try again in a minute.': 'El servicio de licencias está ocupado. Inténtalo en un minuto.', 'The licence key looks wrong.': 'La clave de licencia parece incorrecta.',
    'This licence key is not valid.': 'Esta clave de licencia no es válida.', 'No connection to the licence service. Check your internet.': 'Sin conexión con el servicio de licencias. Revisa tu internet.',
    'Licence activated. Thank you!': '¡Licencia activada. Gracias!', 'Developer build: no licence needed.': 'Versión de desarrollo: no hace falta licencia.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'La subida a YouTube no está configurada: añade un cliente OAuth de Google en Ajustes → YouTube.',
    'YouTube access expired. Connect your channel again.': 'El acceso a YouTube caducó. Vuelve a conectar tu canal.', 'Connect your YouTube channel first.': 'Conecta primero tu canal de YouTube.',
    'Google sign-in was cancelled.': 'Se canceló el inicio de sesión con Google.', 'Google sign-in timed out. Try again.': 'El inicio de sesión con Google caducó. Inténtalo de nuevo.',
    'Google sign-in failed: {e}': 'Falló el inicio de sesión con Google: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google no dio acceso permanente. Quita la app en myaccount.google.com/permissions y vuelve a conectar.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'Se agotó la cuota diaria de subidas de YouTube. Inténtalo mañana o añade tu propio cliente de Google en Ajustes → YouTube.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Tu canal alcanzó su límite diario de subidas en YouTube. Inténtalo mañana.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Esta cuenta de Google aún no tiene canal de YouTube. Crea uno en youtube.com e inténtalo de nuevo.',
    'YouTube refused the upload ({r}).': 'YouTube rechazó la subida ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube no inició la subida. Inténtalo de nuevo.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'La conexión con YouTube se cortaba una y otra vez. Revisa tu internet y pulsa Subir de nuevo.',
    'YouTube did not confirm the upload.': 'YouTube no confirmó la subida.', 'Thumbnail file is missing.': 'Falta el archivo de la miniatura.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube no aceptó la miniatura personalizada: verifica tu canal por teléfono en youtube.com/verify y ponla en YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'La miniatura no se subió ({n}). Ponla en YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'La miniatura no se subió. Ponla en YouTube Studio.',
    'Something went wrong': 'Algo salió mal', 'AI video team': 'Equipo de vídeo con IA', '+ New video': '+ Nuevo vídeo', 'No projects yet.': 'Aún no hay proyectos.',
    '⚙ Settings': '⚙ Ajustes', 'Waiting for you: {s}': 'Te espera: {s}', 'Waiting for you': 'Te espera', 'Not started': 'Sin empezar', Working: 'Trabajando',
    Paused: 'En pausa', Finished: 'Terminado', 'Needs attention': 'Requiere atención', 'Review now': 'Revisar ahora', '■ Stop': '■ Detener', '▶ Start': '▶ Empezar',
    '↻ Retry': '↻ Reintentar', '▶ Continue': '▶ Continuar', 'Open folder': 'Abrir carpeta', 'Team log': 'Registro del equipo',
    'Press Start and watch the team work.': 'Pulsa Empezar y mira cómo trabaja el equipo.', 'Quality check': 'Control de calidad', Studio: 'Estudio',
    Status: 'Estado', 'Spent on this project': 'Gastado en este proyecto', 'Default: {m}': 'Por defecto: {m}',
    '${a} in / ${b} out per 1M tokens': '${a} entrada / ${b} salida por 1M de tokens',
    'Works on this computer, no model costs.': 'Funciona en este ordenador, sin coste de modelos.',
    'Live output': 'Salida en directo', 'Nothing yet.': 'Nada todavía.', idle: 'en espera', thinking: 'trabajando', waiting: 'esperando', done: 'hecho', error: 'error',
    'Create a project to put the team to work': 'Crea un proyecto para poner al equipo a trabajar', Project: 'Proyecto', 'of {m}': 'de {m}', Balance: 'Saldo',
    'Spent on this project / budget': 'Gastado en este proyecto / presupuesto', 'OpenRouter balance': 'Saldo de OpenRouter', 'You approve this step': 'Este paso lo apruebas tú',
    'runs on this PC': 'funciona en este PC', '(free)': '(gratis)', Error: 'Error', Video: 'Vídeo',
    'Updating to {v}… {p}%': 'Actualizando a {v}… {p}%', 'Version {v} is ready': 'La versión {v} está lista', 'Restart to update': 'Reiniciar para actualizar',
    'Free trial: 1 video': 'Prueba gratis: 1 vídeo', 'Free trial used': 'Prueba gratis usada', 'Buy a licence': 'Comprar licencia', 'Enter licence key': 'Introducir clave',
    Provider: 'Proveedor', Model: 'Modelo', 'Choose a model': 'Elige un modelo', 'Model name': 'Nombre del modelo',
    'Connect more providers in Settings to see them here.': 'Conecta más proveedores en Ajustes para verlos aquí.',
    Voice: 'Voz', 'Choose a voice': 'Elige una voz', Listen: 'Escuchar', '{n} voices. A preview costs a fraction of a cent.': '{n} voces. Una prueba cuesta una fracción de céntimo.',
    'Hello! This is how I will narrate your video.': '¡Hola! Así narraré tu vídeo.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo necesita un modelo que busque en la web: Perplexity, directamente o a través de OpenRouter.',
    'AI providers': 'Proveedores de IA', Narrator: 'Narrador', Other: 'Otros', Text: 'Texto', Vision: 'Visión', 'Web search': 'Búsqueda web', Images: 'Imágenes',
    'not connected': 'no conectado', 'not set': 'sin configurar', 'on this computer': 'en este ordenador', 'API key': 'Clave API',
    'API key (if the server needs one)': 'Clave API (si el servidor la pide)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Funciona en este ordenador, sin clave. Instálalo, descarga un modelo y mantenlo abierto.',
    Download: 'Descargar', 'Get a key': 'Obtener clave', 'Remove key': 'Quitar clave', Check: 'Comprobar', 'Use for the whole team': 'Usar para todo el equipo',
    '{n} agents now use {p}.': '{n} agentes usan ahora {p}.', 'Team models reset to defaults': 'Modelos del equipo restablecidos',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Las claves se guardan cifradas en este ordenador. Pagas a cada proveedor directamente. Solo con OpenRouter cubres a todos los agentes; otros proveedores cubren parte del equipo y puedes combinarlos por agente.',
    'Connect an AI provider in Settings first.': 'Conecta primero un proveedor de IA en Ajustes.',
    'New video': 'Nuevo vídeo', Topic: 'Tema', "e.g. Why the Titanic's lookouts had no binoculars": 'p. ej.: Por qué los vigías del Titanic no tenían prismáticos',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Cualquier nicho: historia, ciencia, negocios, naturaleza, tecnología. El equipo propondrá 3 enfoques.',
    'Length: {n} min': 'Duración: {n} min', 'Narration language': 'Idioma de la narración', Audience: 'Público', Tone: 'Tono',
    'Also make a vertical Short from the opening': 'Hacer también un Short vertical con el inicio', 'Budget limit for this video (USD)': 'Presupuesto máximo para este vídeo (USD)',
    'Estimated model cost': 'Coste estimado de modelos', 'plus voice. AI illustrations only if archives have no picture.': 'más la voz. Ilustraciones con IA solo si los archivos no tienen imagen.',
    'Start the team': 'Poner al equipo a trabajar', 'Describe the topic in a few words.': 'Describe el tema en pocas palabras.',
    'Curious adults who like history and true stories': 'Adultos curiosos a los que les gusta la historia y las historias reales', 'Calm, serious documentary': 'Documental tranquilo y serio',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Prueba gratis: un vídeo de hasta 3 minutos, con una pequeña marca «Made with The Smartest Cat AI».',
    'Nothing to review': 'Nada que revisar', 'The team will ask you when a step needs your decision.': 'El equipo te avisará cuando un paso necesite tu decisión.',
    'Choose the angle': 'Elige el enfoque', 'Maya the producer suggests three ways to tell this story.': 'Maya, la productora, propone tres formas de contar esta historia.',
    'Or write your own title (optional)': 'O escribe tu propio título (opcional)', 'Your own title and angle': 'Tu título y enfoque', 'New ideas': 'Otras ideas',
    'Use this angle': 'Usar este enfoque', 'Review the script': 'Revisa el guion',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} palabras, unos {m} min. Omar, el verificador, encontró {n} problemas; Lena los corrigió (en verde). Edita lo que quieras y aprueba.',
    'What was fixed': 'Qué se corrigió', 'Fix: {f}': 'Corrección: {f}', Hook: 'Gancho', 'Chapter {n}: {t}': 'Capítulo {n}: {t}', Ending: 'Final',
    'Rewrite from scratch': 'Reescribir desde cero', 'Approve script': 'Aprobar guion', 'Review the images': 'Revisa las imágenes',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam las encontró en archivos gratuitos, cada una con su licencia. Sustituye cualquier imagen con una nueva búsqueda o pide a Kai una ilustración (se marca en pantalla como IA).',
    'no image': 'sin imagen', 'text card': 'tarjeta de texto', 'working…': 'trabajando…', Search: 'Buscar', AI: 'IA',
    'Approve images and record the voice': 'Aprobar imágenes y grabar la voz', 'loading…': 'cargando…', 'Final review': 'Revisión final',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Mira el vídeo antes de publicarlo. Todo está guardado en la carpeta del proyecto.',
    'Title options': 'Opciones de título', Description: 'Descripción', Chapters: 'Capítulos',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: uso de IA = {v}. Fuentes, créditos de imágenes y música en out/upload.txt. Subtítulos: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Sí (el vídeo tiene ilustraciones con IA)', No: 'No', 'Render again': 'Renderizar de nuevo', 'Approve and finish': 'Aprobar y terminar',
    Settings: 'Ajustes', Saved: 'Guardado', 'saved {h}': 'guardada {h}', 'Check and save': 'Comprobar y guardar',
    'Default budget per video (USD)': 'Presupuesto por defecto por vídeo (USD)',
    'Pexels key (optional, more stock photos)': 'Clave de Pexels (opcional, más fotos de stock)', saved: 'guardada', Save: 'Guardar', 'from pexels.com/api': 'de pexels.com/api',
    'Projects folder': 'Carpeta de proyectos', Change: 'Cambiar', 'Team models': 'Modelos del equipo',
    "Click any desk in the office to change that agent's provider and model.": 'Haz clic en cualquier mesa de la oficina para cambiar el proveedor y el modelo de ese agente.',
    'Reset all models to defaults': 'Restablecer todos los modelos', Licence: 'Licencia', 'Active ({h})': 'Activa ({h})', 'Not activated': 'Sin activar',
    'Developer build': 'Versión de desarrollo', 'Version {v}': 'Versión {v}', 'Interface language': 'Idioma de la interfaz',
    Welcome: 'Bienvenida', 'AI provider': 'Proveedor de IA', Ready: 'Listo', 'Meet your cat video team': 'Conoce a tu equipo de gatos para vídeo',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Doce gatos investigan, escriben, verifican datos, buscan imágenes, narran, montan y empaquetan un vídeo documental para YouTube. Tú apruebas el enfoque, el guion, las imágenes y el montaje final. El vídeo se renderiza en este ordenador.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Usas tu propia clave de un proveedor de IA (OpenRouter, OpenAI, Claude, Gemini y otros) y pagas solo lo que usas (normalmente menos de $1 por vídeo, más la voz).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Las imágenes vienen de archivos gratuitos con sus licencias; las ilustraciones con IA siempre van marcadas.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'El equipo nunca inventa datos a propósito, pero tú respondes de lo que publicas. Revisa el guion y las fuentes.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Acepto el acuerdo de licencia y entiendo que soy responsable del contenido que publico.',
    Continue: 'Continuar', 'Activate your licence': 'Activa tu licencia', 'Paste the licence key from your Whop orders.': 'Pega la clave de licencia de tus pedidos de Whop.',
    'Licence key': 'Clave de licencia', Activate: 'Activar', 'Try free: 1 video': 'Probar gratis: 1 vídeo',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': '¿Aún no quieres comprar? Haz gratis un vídeo de hasta 3 minutos. Llevará una pequeña marca de agua.',
    'Connect an AI provider': 'Conecta un proveedor de IA', recommended: 'recomendado', 'Create a free account at': 'Crea una cuenta gratuita en',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Añade saldo (empieza con $5; las ilustraciones con IA necesitan al menos $1).',
    'Create a key at': 'Crea una clave en', 'and paste it here.': 'y pégala aquí.', 'Check key': 'Comprobar clave',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Una sola clave de OpenRouter cubre a todos los agentes: texto, búsqueda web, imágenes y voz. {p} cubre parte del equipo; el resto sigue en OpenRouter y puedes añadir más proveedores en Ajustes.',
    'The team is at their desks': 'El equipo está en sus mesas', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Empieza tu primer vídeo: da un tema, elige la duración y mira cómo trabaja la oficina.',
    'Create my first video': 'Crear mi primer vídeo',
    'Upload to YouTube': 'Subir a YouTube', 'Connect YouTube': 'Conectar YouTube', 'Connected: {c}': 'Conectado: {c}', Disconnect: 'Desconectar',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Inicia sesión con Google en tu navegador y permite las subidas. La app solo guarda un token de acceso, cifrado en este ordenador.',
    Title: 'Título', Tags: 'Etiquetas', 'comma separated': 'separadas por comas', Visibility: 'Visibilidad', Private: 'Privado', Unlisted: 'Oculto', Public: 'Público',
    'Schedule (optional)': 'Programar (opcional)', 'Upload video': 'Subir vídeo', 'Upload Short': 'Subir Short', 'Uploading… {p}%': 'Subiendo… {p}%',
    'Setting the thumbnail…': 'Poniendo la miniatura…', 'Uploaded: {u}': 'Subido: {u}', 'Open on YouTube': 'Abrir en YouTube', 'Already uploaded': 'Ya subido',
    'AI disclosure': 'Aviso de IA', 'Tell YouTube the video contains realistic AI-generated content': 'Indicar a YouTube que el vídeo contiene contenido realista generado con IA',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Hasta que Google verifique la app, YouTube deja privado cada vídeo subido. Abre YouTube Studio y hazlo público allí.',
    'Own Google client (optional)': 'Cliente de Google propio (opcional)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Para tener tu propia cuota de subidas: crea un cliente OAuth de tipo «Desktop app» en Google Cloud Console con YouTube Data API activada y pega aquí su ID y secreto.',
    'Client ID': 'ID de cliente', 'Client secret': 'Secreto de cliente', 'Use built-in client': 'Usar el cliente integrado',
    'YouTube upload needs a Google client: add one below.': 'Para subir a YouTube hace falta un cliente de Google: añádelo abajo.',
    'Short: title gets #Shorts': 'Short: el título lleva #Shorts',
    'Enter a budget in dollars, for example 5': 'Escribe un presupuesto en dólares, por ejemplo 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': '¿Eliminar el proyecto "{n}" y todos sus archivos? No se puede deshacer.',
    'Stop the project first': 'Primero detén el proyecto',
    'Delete': 'Eliminar',
    'Team preset applied: {p}': 'Equipo aplicado: {p}',
    'Free requests left today: {r} of {l}': 'Solicitudes gratis restantes hoy: {r} de {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Necesita una clave de OpenRouter (el registro es gratis).',
    'In use': 'En uso',
    'Use this team': 'Usar este equipo',
    '{n} of 5000 bytes': '{n} de 5000 bytes',
    'Ready-made teams': 'Equipos listos',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'El equipo gratis no necesita créditos. Los modelos gratis permiten 50 solicitudes al día; una recarga única de $10 lo sube a 1000.',
    'The app could not start': 'La aplicación no pudo iniciarse',
    'Try again': 'Intentar de nuevo',
    'Open the error log': 'Abrir el registro de errores',
    'Free': 'Gratis',
    'Cheap': 'Barato',
    'Best quality': 'Máxima calidad',
    'Every agent on a free model, $0 per video': 'Todos los agentes con modelos gratis, $0 por video',
    'Cheapest paid models, usually under $1 per video': 'Los modelos de pago más baratos, normalmente menos de $1 por video',
    'Strongest models, several times the cost': 'Los modelos más potentes, varias veces más caro',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Todos los agentes con modelos gratis: $0 por video. Necesita una clave gratis de OpenRouter. Los modelos gratis permiten 50 solicitudes al día y un video de 6 minutos necesita unas 45, así que uno más largo puede terminar al día siguiente (pulsa Continuar). Una recarga única de $10 en OpenRouter sube el límite a 1000 al día. Las fuentes vienen de Wikipedia.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'El equipo por defecto: el modelo de pago más barato que hace bien cada tarea, búsqueda web con Perplexity. Normalmente menos de $1 por video.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Los modelos más potentes para escribir y verificar, búsqueda web más profunda, una voz más natural. Varias veces el costo del equipo barato.',
    'Reading Wikipedia': 'Leyendo Wikipedia',
    'Reading the articles': 'Leyendo los artículos',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'Se agotó el límite de modelos gratis de hoy (OpenRouter da 50 solicitudes gratis al día, o 1000 tras una recarga única de $10). Pulsa Continuar mañana: el equipo sigue donde lo dejó.',
    'Write a topic first.': 'Primero escribe un tema.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'Wikipedia tiene muy poco sobre este tema. Nombra una persona, lugar o hecho concreto, o da a Theo un modelo con búsqueda web (Perplexity) en Ajustes.',
    'Stop the running project first, then change the folder.': 'Primero detén el proyecto en marcha y luego cambia la carpeta.',
    'Unknown video.': 'Video desconocido.',
    'Unknown stage.': 'Etapa desconocida.',
    'File not found.': 'Archivo no encontrado.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'El proyecto alcanzó su presupuesto (${b}). Súbelo (el botón $ junto a Detener) y pulsa Continuar.',
    'Budget: ${b}': 'Presupuesto: ${b}',
    'Write a title first.': 'Primero escribe un título.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Algunos agentes usan un proveedor sin clave: {list}. Añade la clave en Ajustes → Proveedores de IA o elige un equipo listo.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'La descripción es demasiado larga para YouTube: {n} de 5000 bytes (las letras fuera del alfabeto latino cuentan 2-3 bytes). Acorta el texto sobre los créditos.',
    'Pick a folder on this computer.': 'Elige una carpeta en este equipo.',
    'The server address must start with http:// or https://': 'La dirección del servidor debe empezar por http:// o https://',
    'Free limit used up. Continues by itself at {time}': 'Límite gratis agotado. Sigue solo a las {time}',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Línea de tiempo lista: abre el .xml en DaVinci Resolve o Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Línea de tiempo para DaVinci Resolve o Premiere Pro',
    'Export for editing': 'Exportar para editar',
    'Find topics people search for': 'Buscar temas que la gente busca',
    'Also make vertical Shorts': 'Hacer también Shorts verticales',
    'How many': 'Cuántos',
    'The first Short is cut from the opening, the others from the chapters.': 'El primer Short sale del inicio, los demás de los capítulos.',
    'Estimated cost': 'Costo estimado',
    'Estimated cost of {n} videos': 'Costo estimado de {n} videos',
    '{r} model requests': '{r} solicitudes a modelos',
    '{f} of them to free models': '{f} a modelos gratis',
    'Fits in today\'s free limit ({l} left).': 'Cabe en el límite gratis de hoy (quedan {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'El límite gratis de hoy no alcanza (quedan {l}): el equipo se pausa y sigue solo tras el reinicio, unos {d} días en total.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Aproximado: el costo real depende del tema. Imágenes IA solo donde los archivos no tienen nada.',
    'Queue': 'Cola',
    'Write at least one topic (one per line).': 'Escribe al menos un tema (uno por línea).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Escribe varios temas y deja al equipo trabajando, también de noche. En piloto automático la productora toma el primer enfoque y el equipo acepta sus propias revisiones; tú revisas los videos terminados antes de publicar. La app debe quedar abierta; el equipo no se suspenderá mientras la cola trabaja.',
    'The queue needs an active licence.': 'La cola necesita una licencia activa.',
    'Topics, one per line': 'Temas, uno por línea',
    'Add to the queue': 'Añadir a la cola',
    'Open': 'Abrir',
    'The queue is empty.': 'La cola está vacía.',
    'Remove finished': 'Quitar terminados',
    'Pause after this video': 'Pausar tras este video',
    '▶ Start the queue': '▶ Iniciar la cola',
    'Write a word or a name first.': 'Escribe primero una palabra o un nombre.',
    'Added to the queue: {n}': 'Añadidos a la cola: {n}',
    'Find topics': 'Buscar temas',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'Lo que la gente escribe de verdad en la búsqueda de YouTube, según las sugerencias del propio YouTube. Escribe una persona, un hecho, un lugar o un tema; la productora convierte las frases más buscadas en temas de video (una solicitud al modelo).',
    'Word or name': 'Palabra o nombre',
    'e.g. Titanic, Napoleon, Chernobyl': 'p. ej. Titanic, Napoleón, Chernóbil',
    'Make this video': 'Hacer este video',
    'What people search ({n})': 'Lo que busca la gente ({n})',
    'Add {n} to the queue': 'Añadir {n} a la cola',
    'Which version to upload': 'Qué versión subir',
    'Original': 'Original',
    'Add the translated titles and descriptions ({l})': 'Añadir los títulos y descripciones traducidos ({l})',
    'Other languages': 'Otros idiomas',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'El mismo video para espectadores de otros idiomas: la guionista traduce el guion y los textos en pantalla, el narrador lo graba y el editor renderiza un video aparte con sus propios Shorts, subtítulos, miniatura, título y descripción. Las imágenes son las mismas.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Unas {r} solicitudes por idioma ({l} líneas de voz y 1 traducción).',
    'They count against the free daily limit.': 'Cuentan para el límite gratis diario.',
    'Make {n} versions': 'Hacer {n} versiones',
    'Channel look': 'Estilo del canal',
    'Voice ready: {l}': 'Voz lista: {l}',
    'Free voice on this computer (Piper)': 'Voz gratis en este equipo (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Narración hecha en tu equipo: gratis, sin límite diario, funciona sin internet tras la primera descarga. Suena más sencilla que las voces en línea. Con el equipo gratis ahorra unas 50 solicitudes gratis por video. Solo se ofrecen voces cuya licencia permite videos monetizados.',
    'downloaded': 'descargada',
    'Download {mb} MB': 'Descargar {mb} MB',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Los demás idiomas aún no tienen una voz gratis con licencia comercial: los videos en esos idiomas usan el narrador en línea.',
    'Back to the default narrator': 'Volver al narrador habitual',
    'Use the free voice on this computer': 'Usar la voz gratis de este equipo',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'El estilo de tu canal en cada video y miniatura nuevos: logo, color, fuente de títulos, una intro corta y una pantalla final. Los videos ya renderizados no cambian hasta que los vuelvas a renderizar.',
    'Channel name': 'Nombre del canal',
    'shown in the intro and on the end card': 'aparece en la intro y en la pantalla final',
    'Accent colour': 'Color de acento',
    'Headline font': 'Fuente de títulos',
    'Bold poster (Anton)': 'Cartel en negrita (Anton)',
    'Classic serif (Playfair)': 'Serif clásica (Playfair)',
    'No logo': 'Sin logo',
    'Change logo': 'Cambiar logo',
    'Choose logo': 'Elegir logo',
    'Remove': 'Quitar',
    'PNG with a transparent background looks best.': 'Un PNG con fondo transparente se ve mejor.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Intro: 2 segundos con el logo y el nombre del canal antes del video',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Pantalla final: 5 segundos con el nombre del canal y Suscríbete (coloca encima los botones de pantalla final de YouTube en Studio)',
    'Small logo in the corner of the video and the thumbnail': 'Logo pequeño en la esquina del video y la miniatura',
    'The free limit has reset: continuing': 'El límite gratis se reinició: continúo',
    'This language version is not finished yet.': 'Esta versión de idioma aún no está terminada.',
    'Autopilot approved: {s}': 'Piloto automático aprobó: {s}',
    'No voice on this computer for {l}: using {m}': 'No hay voz en este equipo para {l}: se usa {m}',
    'Other languages need a licence.': 'Otros idiomas necesitan una licencia.',
    'Version ready: {l}': 'Versión lista: {l}',
    'Translating into {l}': 'Traduciendo al {l}',
    'Rendering Short {k}/{n}': 'Renderizando Short {k}/{n}',
    'Wait until the team has finished.': 'Espera a que el equipo termine.',
    'Export: scene {k}/{n}': 'Exportando: escena {k}/{n}',
    'Edit timeline exported: {f}': 'Línea de tiempo exportada: {f}',
    'The queue needs an active licence (Settings → Licence).': 'La cola necesita una licencia activa (Ajustes → Licencia).',
    'The logo file is too big (over 8 MB).': 'El archivo del logo es demasiado grande (más de 8 MB).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube no tiene sugerencias para esta palabra. Prueba una más corta o común.',
    'Downloading {l}: {p}%': 'Descargando {l}: {p}%',
    'the voice engine': 'el motor de voz',
    'The download was incomplete. Try again.': 'La descarga quedó incompleta. Inténtalo de nuevo.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'La voz gratis de este equipo aún no habla {l}. Elige otro narrador en Ajustes.',
    'The voice engine download did not match its checksum. Try again.': 'La descarga del motor de voz no coincide con su suma de verificación. Inténtalo de nuevo.',
    'The voice engine could not be unpacked.': 'No se pudo descomprimir el motor de voz.',
    'The voice download did not match its checksum. Try again.': 'La descarga de la voz no coincide con su suma de verificación. Inténtalo de nuevo.',
    'The voice on this computer failed: {e}': 'Falló la voz de este equipo: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'Se agotó el límite de modelos gratis de hoy (OpenRouter da 50 solicitudes gratis al día, o 1000 tras una recarga única de $10). El equipo sigue solo cuando el límite se reinicie, si la app está abierta.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Todos los agentes con modelos gratis: $0 por video. Necesita una clave gratis de OpenRouter. Los modelos gratis permiten 50 solicitudes al día (1000 al día tras una recarga única de $10 en OpenRouter). Un video de 6 minutos necesita unas 80, así que con 50 al día se pausa y termina solo al día siguiente; con la voz gratis de este equipo (Piper) necesita unas 30. Las fuentes vienen de Wikipedia.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya convierte las búsquedas en temas de video. Los modelos gratis pueden tardar un minuto.',
    'Finding topics': 'Buscando temas',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: subtítulos grandes palabra por palabra, la palabra dicha resaltada en el color de acento',
    'Pixabay key (optional, more stock video)': 'Clave de Pixabay (opcional, más videos de stock)',
    'from pixabay.com/api/docs': 'de pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Clips de video de Pexels y Pixabay para tomas atemporales (mar, cielo, fuego, paisajes); nunca para personas o hechos concretos. Necesita una clave de Pexels o Pixabay y un equipo que vea imágenes.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Clave de Upload-Post (opcional, publica Shorts en TikTok e Instagram)',
    'from app.upload-post.com → API Keys': 'de app.upload-post.com → API Keys',
    'profile name': 'nombre del perfil',
    'AI agents (Claude Code and others)': 'Agentes de IA (Claude Code y otros)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Los scripts y agentes de IA pueden poner videos en cola: SmartestCatAI.exe --make "tema" --minutes 6 --language English --shorts 2. Da a tu agente el archivo de habilidad para que sepa cómo usar la app y dónde están los archivos terminados.',
    'Show the skill file': 'Mostrar el archivo de habilidad',
    'TikTok and Instagram': 'TikTok e Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Los Shorts van a TikTok e Instagram Reels a través de Upload-Post: conecta tus cuentas una vez en upload-post.com y pega su clave API y el nombre del perfil en Ajustes. Plan gratis: Instagram, 10 publicaciones al mes; TikTok necesita un plan de pago de Upload-Post. El texto es el título del Short con hashtags de las etiquetas.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Primero añade tu clave API de Upload-Post y el nombre del perfil en Ajustes.',
    'Post Short': 'Publicar Short',
    'posted': 'publicado',
    'Posting… TikTok and Instagram can take a few minutes.': 'Publicando… TikTok e Instagram pueden tardar unos minutos.',
    'Pick TikTok, Instagram or both.': 'Elige TikTok, Instagram o ambos.',
    'The Short is not rendered yet.': 'El Short aún no está renderizado.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post no aceptó la clave API. Revísala en Ajustes.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post todavía lo está procesando. Revisa el panel de Upload-Post (solicitud {r}) antes de publicar otra vez.',
    'Only Shorts can be posted to TikTok and Instagram.': 'Solo los Shorts se pueden publicar en TikTok e Instagram.',
    'The agent skill file is missing. Reinstall the app.': 'Falta el archivo de habilidad. Reinstala la app.',
    'Downloading a video clip': 'Descargando un clip de video',
    'Posted to {p}: {u}': 'Publicado en {p}: {u}',
    'Posted to {p}': 'Publicado en {p}',
    'No connection to {name}. Check your internet.': 'Sin conexión con {name}. Revisa tu internet.',
    'The connection to {name} dropped.': 'Se cortó la conexión con {name}.',
    'The model provider is busy.': 'El proveedor del modelo está ocupado.',
    'The model provider had an error.': 'El proveedor del modelo tuvo un error.',
    'The model did not answer in time.': 'El modelo no respondió a tiempo.',
    'The model stopped answering.': 'El modelo dejó de responder.',
    'The model returned an empty answer.': 'El modelo devolvió una respuesta vacía.',
    '{m} Press Retry to try again.': '{m} Pulsa «Reintentar» para intentarlo de nuevo.',
  },
}
export default es
```

---

## src/renderer/src/locales/fr.ts

```ts
import type { Locale } from '../i18n'

const fr: Locale = {
  roles: {
    producer: ['Productrice', 'Planifie la vidéo, vérifie chaque résultat et renvoie le travail s’il n’est pas assez bon.'],
    researcher: ['Documentaliste', 'Cherche des sources primaires sur le web et rassemble des citations exactes avec liens.'],
    writer: ['Scénariste', 'Écrit la narration chapitre par chapitre, uniquement à partir des recherches.'],
    factchecker: ['Vérificateur', 'Vérifie chaque nom, date, chiffre et citation dans les sources.'],
    storyboarder: ['Storyboardeuse', 'Décide ce que voit le spectateur à chaque phrase : photo, document, citation, carte ou chiffre.'],
    archivist: ['Archiviste', 'Trouve des images sous licence libre dans les archives publiques, les examine et vérifie la licence.'],
    artist: ['Illustrateur', 'Dessine des illustrations clairement stylisées là où il n’existe pas d’image réelle, et le visuel de la miniature.'],
    narrator: ['Narrateur', 'Enregistre la voix du script ligne par ligne.'],
    sound: ['Mixeuse son', 'Choisit la musique et règle les niveaux : la voix devant, la musique discrète derrière.'],
    editor: ['Monteur', 'Monte la vidéo et en fait le rendu sur cet ordinateur.'],
    inspector: ['Contrôle qualité', 'Examine des images de la vidéo finie et signale les images vides, les fautes et les incohérences.'],
    packager: ['Emballage', 'Écrit les titres, la description avec les sources, les chapitres, les tags et le texte de la miniature.'],
  },
  stages: {
    angles: 'Angle', research: 'Recherche', script: 'Script', factcheck: 'Vérification', shotlist: 'Storyboard',
    assets: 'Images', voice: 'Voix', render: 'Montage et rendu', inspect: 'Contrôle qualité', package: 'Emballage',
  },
  dict: {
    'Thinking of angles': 'Je cherche des angles', 'Searching sources': 'Je cherche des sources', 'Checking the research': 'Je vérifie la recherche',
    'Writing the script': 'J’écris le script', 'Reading the script': 'Je lis le script', 'Checking facts': 'Je vérifie les faits',
    'Fixing the script': 'Je corrige le script', 'Drawing the storyboard': 'Je dessine le storyboard', 'Choosing the music': 'Je choisis la musique',
    'Rendering the video': 'Rendu de la vidéo', 'Rendering the Short': 'Rendu du Short', Done: 'Terminé', 'Checking the stills': 'Je vérifie les images',
    'Writing title and description': 'J’écris le titre et la description', 'Looking at candidates': 'J’examine les candidates', 'Searching again': 'Je cherche à nouveau',
    'Searching archives': 'Je cherche dans les archives', 'Drawing an illustration': 'Je dessine une illustration', 'Stopped by you': 'Arrêté par vous',
    'Your video is finished.': 'Votre vidéo est terminée.', 'sources.md': 'sources', research: 'recherche', script: 'script',
    'music + levels': 'musique et niveaux', report: 'rapport',
    '{s} is ready for your review.': '{s} : prêt pour votre vérification.', '{s}: finished': '{s} : terminé', 'You approved: {s}': 'Vous avez validé : {s}',
    'Error: {e}': 'Erreur : {e}', 'Research sent back: {r}': 'Recherche renvoyée : {r}', 'Script sent back: {r}': 'Script renvoyé : {r}',
    'No illustration: {r}': 'Pas d’illustration : {r}', 'Uploaded to YouTube: {u}': 'Mise en ligne sur YouTube : {u}', 'Images {a}/{b}': 'Images {a}/{b}',
    'Recording line {a}/{b}': 'Enregistrement de la ligne {a}/{b}', 'Looking at frame {a}/{b}': 'J’examine l’image {a}/{b}', 'Thumbnail {n}': 'Miniature {n}',
    '{n} fixes': '{n} corrections', '{n} shots': '{n} plans',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Ce projet a atteint son budget (${b}). Augmentez le budget dans le panneau du projet pour continuer.',
    'Choose an angle first.': 'Choisissez d’abord un angle.', 'Finish the video first.': 'Terminez d’abord la vidéo.',
    'Project not found.': 'Projet introuvable.', 'This project has no Short.': 'Ce projet n’a pas de Short.', 'The video file is missing.': 'Le fichier vidéo est introuvable.',
    'Activate your licence first (Settings → Licence).': 'Activez d’abord votre licence (Paramètres → Licence).',
    'The free trial video is already made. Buy a licence to make more videos.': 'La vidéo d’essai gratuite est déjà faite. Achetez une licence pour faire d’autres vidéos.',
    'Add your {name} key in Settings first.': 'Ajoutez d’abord votre clé {name} dans les Paramètres.',
    'Add the address of your custom server in Settings first.': 'Ajoutez d’abord l’adresse de votre serveur dans les Paramètres.',
    '{name} rejected the API key. Check it in Settings.': '{name} a refusé la clé API. Vérifiez-la dans les Paramètres.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'Crédit OpenRouter insuffisant pour ce modèle (les modèles d’image demandent au moins $1). Rechargez sur openrouter.ai/settings/credits puis cliquez sur Réessayer.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'Crédit insuffisant chez {name} pour ce modèle. Rechargez puis cliquez sur Réessayer.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} a refusé la demande (modération, région ou forfait). Essayez un autre modèle pour cet agent.',
    'This model is not available on {name}. Pick another model for this agent.': 'Ce modèle n’est pas disponible chez {name}. Choisissez un autre modèle pour cet agent.',
    '{name} error {status}: {body}': 'Erreur {name} {status} : {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} n’est pas lancé sur cet ordinateur. Lancez-le puis cliquez sur Réessayer.',
    'No connection to {name}. Check your internet. Retrying…': 'Pas de connexion à {name}. Vérifiez votre connexion. Nouvel essai…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} a refusé les paramètres pour ce modèle. Choisissez un autre modèle pour cet agent.',
    'The connection to {name} dropped. Retrying…': 'La connexion à {name} a été coupée. Nouvel essai…',
    '{name} rejected this key.': '{name} a refusé cette clé.', '{name} answered with error {status}.': '{name} a répondu avec l’erreur {status}.',
    '{name} is running.': '{name} est lancé.', 'No connection to {name}.': 'Pas de connexion à {name}.', 'Key works.': 'La clé fonctionne.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} ne sait pas produire de voix. Choisissez un modèle de voix d’OpenRouter, OpenAI ou ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} ne sait pas dessiner d’images. Choisissez un modèle d’image d’OpenRouter, OpenAI, Google ou xAI.',
    'The model provider is busy. Retrying…': 'Le fournisseur du modèle est occupé. Nouvel essai…', 'The model provider had an error. Retrying…': 'Le fournisseur du modèle a rencontré une erreur. Nouvel essai…',
    'Stopped.': 'Arrêté.', 'The model did not answer in time. Retrying…': 'Le modèle n’a pas répondu à temps. Nouvel essai…',
    'The model stopped answering. Retrying…': 'Le modèle ne répond plus. Nouvel essai…', 'The model returned an empty answer. Retrying…': 'Le modèle a renvoyé une réponse vide. Nouvel essai…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'Le modèle n’a pas renvoyé de données utilisables deux fois. Réessayez ou choisissez un autre modèle pour cet agent.',
    'Could not load the model list from OpenRouter.': 'Impossible de charger la liste des modèles d’OpenRouter.',
    'The voice service did not answer. Press Retry in a minute.': 'Le service de voix n’a pas répondu. Cliquez sur Réessayer dans une minute.',
    'The illustrator model did not return an image.': 'Le modèle d’illustration n’a renvoyé aucune image.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Cette clé de licence est introuvable. Copiez-la à nouveau depuis vos commandes Whop.',
    'This licence is not active (cancelled or expired).': 'Cette licence n’est pas active (annulée ou expirée).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Cette clé est déjà utilisée sur un autre ordinateur. Réinitialisez-la dans vos commandes Whop puis réessayez.',
    'The licence service is busy. Try again in a minute.': 'Le service de licences est occupé. Réessayez dans une minute.', 'The licence key looks wrong.': 'La clé de licence semble incorrecte.',
    'This licence key is not valid.': 'Cette clé de licence n’est pas valide.', 'No connection to the licence service. Check your internet.': 'Pas de connexion au service de licences. Vérifiez votre connexion.',
    'Licence activated. Thank you!': 'Licence activée. Merci !', 'Developer build: no licence needed.': 'Version développeur : aucune licence nécessaire.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'La mise en ligne YouTube n’est pas configurée : ajoutez un client OAuth Google dans Paramètres → YouTube.',
    'YouTube access expired. Connect your channel again.': 'L’accès à YouTube a expiré. Reconnectez votre chaîne.', 'Connect your YouTube channel first.': 'Connectez d’abord votre chaîne YouTube.',
    'Google sign-in was cancelled.': 'La connexion Google a été annulée.', 'Google sign-in timed out. Try again.': 'La connexion Google a expiré. Réessayez.',
    'Google sign-in failed: {e}': 'Échec de la connexion Google : {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google n’a pas donné d’accès durable. Retirez l’application sur myaccount.google.com/permissions et reconnectez-vous.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'Le quota quotidien de mises en ligne YouTube est épuisé. Réessayez demain ou ajoutez votre propre client Google dans Paramètres → YouTube.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Votre chaîne a atteint sa limite quotidienne de mises en ligne sur YouTube. Réessayez demain.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Ce compte Google n’a pas encore de chaîne YouTube. Créez-en une sur youtube.com puis réessayez.',
    'YouTube refused the upload ({r}).': 'YouTube a refusé la mise en ligne ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube n’a pas lancé la mise en ligne. Réessayez.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'La connexion à YouTube coupait sans cesse. Vérifiez votre connexion et cliquez à nouveau sur Mettre en ligne.',
    'YouTube did not confirm the upload.': 'YouTube n’a pas confirmé la mise en ligne.', 'Thumbnail file is missing.': 'Le fichier de miniature est introuvable.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube n’a pas accepté la miniature personnalisée : validez votre chaîne par téléphone sur youtube.com/verify puis ajoutez-la dans YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'La miniature n’a pas été envoyée ({n}). Ajoutez-la dans YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'La miniature n’a pas été envoyée. Ajoutez-la dans YouTube Studio.',
    'Something went wrong': 'Un problème est survenu', 'AI video team': 'Équipe vidéo IA', '+ New video': '+ Nouvelle vidéo', 'No projects yet.': 'Pas encore de projets.',
    '⚙ Settings': '⚙ Paramètres', 'Waiting for you: {s}': 'Vous attend : {s}', 'Waiting for you': 'Vous attend', 'Not started': 'Pas commencé', Working: 'En cours',
    Paused: 'En pause', Finished: 'Terminé', 'Needs attention': 'À vérifier', 'Review now': 'Vérifier', '■ Stop': '■ Arrêter', '▶ Start': '▶ Démarrer',
    '↻ Retry': '↻ Réessayer', '▶ Continue': '▶ Continuer', 'Open folder': 'Ouvrir le dossier', 'Team log': 'Journal de l’équipe',
    'Press Start and watch the team work.': 'Cliquez sur Démarrer et regardez l’équipe travailler.', 'Quality check': 'Contrôle qualité', Studio: 'Studio',
    Status: 'Statut', 'Spent on this project': 'Dépensé sur ce projet', 'Default: {m}': 'Par défaut : {m}',
    '${a} in / ${b} out per 1M tokens': '${a} entrée / ${b} sortie pour 1 M de tokens',
    'Works on this computer, no model costs.': 'Travaille sur cet ordinateur, sans coût de modèle.',
    'Live output': 'Sortie en direct', 'Nothing yet.': 'Rien pour l’instant.', idle: 'en attente', thinking: 'au travail', waiting: 'attend', done: 'terminé', error: 'erreur',
    'Create a project to put the team to work': 'Créez un projet pour mettre l’équipe au travail', Project: 'Projet', 'of {m}': 'sur {m}', Balance: 'Solde',
    'Spent on this project / budget': 'Dépensé sur ce projet / budget', 'OpenRouter balance': 'Solde OpenRouter', 'You approve this step': 'Vous validez cette étape',
    'runs on this PC': 'tourne sur ce PC', '(free)': '(gratuit)', Error: 'Erreur', Video: 'Vidéo',
    'Updating to {v}… {p}%': 'Mise à jour vers {v}… {p} %', 'Version {v} is ready': 'La version {v} est prête', 'Restart to update': 'Redémarrer pour mettre à jour',
    'Free trial: 1 video': 'Essai gratuit : 1 vidéo', 'Free trial used': 'Essai gratuit utilisé', 'Buy a licence': 'Acheter une licence', 'Enter licence key': 'Saisir la clé',
    Provider: 'Fournisseur', Model: 'Modèle', 'Choose a model': 'Choisissez un modèle', 'Model name': 'Nom du modèle',
    'Connect more providers in Settings to see them here.': 'Connectez d’autres fournisseurs dans les Paramètres pour les voir ici.',
    Voice: 'Voix', 'Choose a voice': 'Choisissez une voix', Listen: 'Écouter', '{n} voices. A preview costs a fraction of a cent.': '{n} voix. Un aperçu coûte une fraction de centime.',
    'Hello! This is how I will narrate your video.': 'Bonjour ! Voici comment je vais raconter votre vidéo.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo a besoin d’un modèle qui cherche sur le web : Perplexity, en direct ou via OpenRouter.',
    'AI providers': 'Fournisseurs d’IA', Narrator: 'Narrateur', Other: 'Autres', Text: 'Texte', Vision: 'Vision', 'Web search': 'Recherche web', Images: 'Images',
    'not connected': 'non connecté', 'not set': 'non configuré', 'on this computer': 'sur cet ordinateur', 'API key': 'Clé API',
    'API key (if the server needs one)': 'Clé API (si le serveur en demande une)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Tourne sur cet ordinateur, sans clé. Installez-le, téléchargez-y un modèle et laissez-le ouvert.',
    Download: 'Télécharger', 'Get a key': 'Obtenir une clé', 'Remove key': 'Supprimer la clé', Check: 'Vérifier', 'Use for the whole team': 'Utiliser pour toute l’équipe',
    '{n} agents now use {p}.': '{n} agents utilisent maintenant {p}.', 'Team models reset to defaults': 'Modèles de l’équipe réinitialisés',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Les clés sont chiffrées sur cet ordinateur. Vous payez chaque fournisseur directement. OpenRouter seul couvre tous les agents ; les autres fournisseurs couvrent une partie de l’équipe, et vous pouvez les combiner par agent.',
    'Connect an AI provider in Settings first.': 'Connectez d’abord un fournisseur d’IA dans les Paramètres.',
    'New video': 'Nouvelle vidéo', Topic: 'Sujet', "e.g. Why the Titanic's lookouts had no binoculars": 'ex. : Pourquoi les vigies du Titanic n’avaient pas de jumelles',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Toute niche : histoire, science, business, nature, technologie. L’équipe proposera 3 angles.',
    'Length: {n} min': 'Durée : {n} min', 'Narration language': 'Langue de la narration', Audience: 'Public', Tone: 'Ton',
    'Also make a vertical Short from the opening': 'Faire aussi un Short vertical avec l’ouverture', 'Budget limit for this video (USD)': 'Budget maximum pour cette vidéo (USD)',
    'Estimated model cost': 'Coût estimé des modèles', 'plus voice. AI illustrations only if archives have no picture.': 'plus la voix. Illustrations IA seulement si les archives n’ont pas d’image.',
    'Start the team': 'Lancer l’équipe', 'Describe the topic in a few words.': 'Décrivez le sujet en quelques mots.',
    'Curious adults who like history and true stories': 'Adultes curieux qui aiment l’histoire et les histoires vraies', 'Calm, serious documentary': 'Documentaire calme et sérieux',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Essai gratuit : une vidéo de 3 minutes maximum, avec une petite mention « Made with The Smartest Cat AI ».',
    'Nothing to review': 'Rien à vérifier', 'The team will ask you when a step needs your decision.': 'L’équipe vous appellera quand une étape aura besoin de votre décision.',
    'Choose the angle': 'Choisissez l’angle', 'Maya the producer suggests three ways to tell this story.': 'Maya, la productrice, propose trois façons de raconter cette histoire.',
    'Or write your own title (optional)': 'Ou écrivez votre propre titre (facultatif)', 'Your own title and angle': 'Votre titre et votre angle', 'New ideas': 'Autres idées',
    'Use this angle': 'Prendre cet angle', 'Review the script': 'Vérifiez le script',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} mots, environ {m} min. Omar, le vérificateur, a trouvé {n} problèmes ; Lena les a corrigés (en vert). Modifiez ce que vous voulez, puis validez.',
    'What was fixed': 'Ce qui a été corrigé', 'Fix: {f}': 'Correction : {f}', Hook: 'Accroche', 'Chapter {n}: {t}': 'Chapitre {n} : {t}', Ending: 'Fin',
    'Rewrite from scratch': 'Tout réécrire', 'Approve script': 'Valider le script', 'Review the images': 'Vérifiez les images',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam les a trouvées dans des archives gratuites, chacune avec sa licence. Remplacez une image par une nouvelle recherche ou demandez une illustration à Kai (signalée à l’écran comme IA).',
    'no image': 'pas d’image', 'text card': 'carton texte', 'working…': 'en cours…', Search: 'Chercher', AI: 'IA',
    'Approve images and record the voice': 'Valider les images et enregistrer la voix', 'loading…': 'chargement…', 'Final review': 'Vérification finale',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Regardez la vidéo avant de la publier. Tout est enregistré dans le dossier du projet.',
    'Title options': 'Propositions de titre', Description: 'Description', Chapters: 'Chapitres',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio : usage de l’IA = {v}. Sources, crédits des images et de la musique dans out/upload.txt. Sous-titres : out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Oui (la vidéo contient des illustrations IA)', No: 'Non', 'Render again': 'Refaire le rendu', 'Approve and finish': 'Valider et terminer',
    Settings: 'Paramètres', Saved: 'Enregistré', 'saved {h}': 'enregistrée {h}', 'Check and save': 'Vérifier et enregistrer',
    'Default budget per video (USD)': 'Budget par défaut par vidéo (USD)',
    'Pexels key (optional, more stock photos)': 'Clé Pexels (facultatif, plus de photos de banque)', saved: 'enregistrée', Save: 'Enregistrer', 'from pexels.com/api': 'sur pexels.com/api',
    'Projects folder': 'Dossier des projets', Change: 'Modifier', 'Team models': 'Modèles de l’équipe',
    "Click any desk in the office to change that agent's provider and model.": 'Cliquez sur un bureau pour changer le fournisseur et le modèle de cet agent.',
    'Reset all models to defaults': 'Réinitialiser tous les modèles', Licence: 'Licence', 'Active ({h})': 'Active ({h})', 'Not activated': 'Non activée',
    'Developer build': 'Version développeur', 'Version {v}': 'Version {v}', 'Interface language': 'Langue de l’interface',
    Welcome: 'Bienvenue', 'AI provider': 'Fournisseur d’IA', Ready: 'Prêt', 'Meet your cat video team': 'Découvrez votre équipe vidéo de chats',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Douze chats recherchent, écrivent, vérifient les faits, trouvent des images, racontent, montent et emballent une vidéo documentaire pour YouTube. Vous validez l’angle, le script, les images et le montage final. Le rendu se fait sur cet ordinateur.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Vous utilisez votre propre clé d’un fournisseur d’IA (OpenRouter, OpenAI, Claude, Gemini et d’autres) et payez seulement ce que vous utilisez (en général moins de $1 par vidéo, plus la voix).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Les images viennent d’archives gratuites avec leurs licences ; les illustrations IA sont toujours signalées.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'L’équipe n’invente jamais de faits volontairement, mais vous êtes responsable de ce que vous publiez. Vérifiez le script et les sources.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'J’accepte le contrat de licence et je comprends que je suis responsable du contenu que je publie.',
    Continue: 'Continuer', 'Activate your licence': 'Activez votre licence', 'Paste the licence key from your Whop orders.': 'Collez la clé de licence de vos commandes Whop.',
    'Licence key': 'Clé de licence', Activate: 'Activer', 'Try free: 1 video': 'Essayer gratuitement : 1 vidéo',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Pas encore prêt à acheter ? Faites gratuitement une vidéo de 3 minutes maximum. Elle aura un petit filigrane.',
    'Connect an AI provider': 'Connectez un fournisseur d’IA', recommended: 'recommandé', 'Create a free account at': 'Créez un compte gratuit sur',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Ajoutez du crédit (commencez avec $5 ; les illustrations IA demandent au moins $1).',
    'Create a key at': 'Créez une clé sur', 'and paste it here.': 'et collez-la ici.', 'Check key': 'Vérifier la clé',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Une seule clé OpenRouter couvre tous les agents : texte, recherche web, images et voix. {p} couvre une partie de l’équipe ; le reste reste sur OpenRouter, et vous pouvez ajouter d’autres fournisseurs dans les Paramètres.',
    'The team is at their desks': 'L’équipe est à son poste', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Lancez votre première vidéo : donnez un sujet, choisissez la durée et regardez le bureau travailler.',
    'Create my first video': 'Créer ma première vidéo',
    'Upload to YouTube': 'Mettre en ligne sur YouTube', 'Connect YouTube': 'Connecter YouTube', 'Connected: {c}': 'Connecté : {c}', Disconnect: 'Déconnecter',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Connectez-vous à Google dans le navigateur et autorisez les mises en ligne. L’application ne garde qu’un jeton d’accès, chiffré sur cet ordinateur.',
    Title: 'Titre', Tags: 'Tags', 'comma separated': 'séparés par des virgules', Visibility: 'Visibilité', Private: 'Privée', Unlisted: 'Non répertoriée', Public: 'Publique',
    'Schedule (optional)': 'Programmer (facultatif)', 'Upload video': 'Mettre la vidéo en ligne', 'Upload Short': 'Mettre le Short en ligne', 'Uploading… {p}%': 'Envoi… {p} %',
    'Setting the thumbnail…': 'Ajout de la miniature…', 'Uploaded: {u}': 'En ligne : {u}', 'Open on YouTube': 'Ouvrir sur YouTube', 'Already uploaded': 'Déjà en ligne',
    'AI disclosure': 'Mention IA', 'Tell YouTube the video contains realistic AI-generated content': 'Indiquer à YouTube que la vidéo contient du contenu réaliste généré par IA',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Tant que Google n’a pas validé l’application, YouTube laisse chaque vidéo en privé. Ouvrez YouTube Studio et rendez-la publique.',
    'Own Google client (optional)': 'Client Google personnel (facultatif)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Pour votre propre quota : créez un client OAuth de type « Desktop app » dans Google Cloud Console avec YouTube Data API activée, puis collez ici son ID et son secret.',
    'Client ID': 'ID client', 'Client secret': 'Secret client', 'Use built-in client': 'Utiliser le client intégré',
    'YouTube upload needs a Google client: add one below.': 'La mise en ligne YouTube demande un client Google : ajoutez-en un ci-dessous.',
    'Short: title gets #Shorts': 'Short : le titre reçoit #Shorts',
    'Enter a budget in dollars, for example 5': 'Saisissez un budget en dollars, par exemple 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'Supprimer le projet « {n} » et tous ses fichiers ? Impossible d’annuler.',
    'Stop the project first': 'Arrêtez d’abord le projet',
    'Delete': 'Supprimer',
    'Team preset applied: {p}': 'Équipe appliquée : {p}',
    'Free requests left today: {r} of {l}': 'Requêtes gratuites restantes aujourd’hui : {r} sur {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Nécessite une clé OpenRouter (inscription gratuite).',
    'In use': 'Utilisée',
    'Use this team': 'Utiliser cette équipe',
    '{n} of 5000 bytes': '{n} sur 5000 octets',
    'Ready-made teams': 'Équipes prêtes',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'L’équipe gratuite n’a pas besoin de crédits. Les modèles gratuits permettent 50 requêtes par jour ; une recharge unique de 10 $ passe à 1000.',
    'The app could not start': 'L’application n’a pas pu démarrer',
    'Try again': 'Réessayer',
    'Open the error log': 'Ouvrir le journal d’erreurs',
    'Free': 'Gratuit',
    'Cheap': 'Économique',
    'Best quality': 'Meilleure qualité',
    'Every agent on a free model, $0 per video': 'Tous les agents sur des modèles gratuits, 0 $ par vidéo',
    'Cheapest paid models, usually under $1 per video': 'Les modèles payants les moins chers, en général moins de 1 $ par vidéo',
    'Strongest models, several times the cost': 'Les modèles les plus puissants, plusieurs fois plus cher',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Tous les agents sur des modèles gratuits : 0 $ par vidéo. Nécessite une clé OpenRouter gratuite. Les modèles gratuits permettent 50 requêtes par jour et une vidéo de 6 minutes en demande environ 45, une vidéo plus longue peut donc se terminer le lendemain (appuyez sur Continuer). Une recharge unique de 10 $ sur OpenRouter porte la limite à 1000 par jour. Les sources viennent de Wikipédia.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'L’équipe par défaut : pour chaque tâche, le modèle payant le moins cher qui la fait bien, recherche web avec Perplexity. En général moins de 1 $ par vidéo.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Les modèles les plus puissants pour écrire et vérifier, une recherche web plus poussée, une voix plus naturelle. Plusieurs fois le coût de l’équipe économique.',
    'Reading Wikipedia': 'Je lis Wikipédia',
    'Reading the articles': 'Je lis les articles',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'La limite de modèles gratuits du jour est atteinte (OpenRouter donne 50 requêtes gratuites par jour, ou 1000 après une recharge unique de 10 $). Appuyez sur Continuer demain : l’équipe reprend là où elle s’est arrêtée.',
    'Write a topic first.': 'Écrivez d’abord un sujet.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'Wikipédia a trop peu sur ce sujet. Nommez une personne, un lieu ou un événement précis, ou donnez à Theo un modèle avec recherche web (Perplexity) dans les Réglages.',
    'Stop the running project first, then change the folder.': 'Arrêtez d’abord le projet en cours, puis changez de dossier.',
    'Unknown video.': 'Vidéo inconnue.',
    'Unknown stage.': 'Étape inconnue.',
    'File not found.': 'Fichier introuvable.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'Le projet a atteint son budget (${b}). Augmentez-le (le bouton $ à côté d’Arrêter) et appuyez sur Continuer.',
    'Budget: ${b}': 'Budget : ${b}',
    'Write a title first.': 'Écrivez d’abord un titre.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Certains agents utilisent un fournisseur sans clé : {list}. Ajoutez la clé dans Réglages → Fournisseurs d’IA, ou choisissez une équipe prête.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'La description est trop longue pour YouTube : {n} sur 5000 octets (les lettres hors alphabet latin comptent 2-3 octets). Raccourcissez le texte au-dessus des crédits.',
    'Pick a folder on this computer.': 'Choisissez un dossier sur cet ordinateur.',
    'The server address must start with http:// or https://': 'L’adresse du serveur doit commencer par http:// ou https://',
    'Free limit used up. Continues by itself at {time}': 'Limite gratuite atteinte. Reprend seul à {time}',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Timeline prête : ouvrez le .xml dans DaVinci Resolve ou Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Timeline pour DaVinci Resolve ou Premiere Pro',
    'Export for editing': 'Exporter pour le montage',
    'Find topics people search for': 'Trouver des sujets recherchés',
    'Also make vertical Shorts': 'Faire aussi des Shorts verticaux',
    'How many': 'Combien',
    'The first Short is cut from the opening, the others from the chapters.': 'Le premier Short vient du début, les autres des chapitres.',
    'Estimated cost': 'Coût estimé',
    'Estimated cost of {n} videos': 'Coût estimé de {n} vidéos',
    '{r} model requests': '{r} requêtes aux modèles',
    '{f} of them to free models': 'dont {f} aux modèles gratuits',
    'Fits in today\'s free limit ({l} left).': 'Tient dans la limite gratuite du jour (il en reste {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'La limite gratuite du jour ne suffit pas (il en reste {l}) : l’équipe se met en pause et reprend seule après la remise à zéro, environ {d} jours au total.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Approximatif : le coût réel dépend du sujet. Images IA seulement là où les archives n’ont rien.',
    'Queue': 'File d’attente',
    'Write at least one topic (one per line).': 'Écrivez au moins un sujet (un par ligne).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Écrivez plusieurs sujets et laissez l’équipe travailler, la nuit aussi. En pilote automatique, la productrice prend le premier angle et l’équipe valide ses propres relectures ; vous vérifiez les vidéos finies avant de publier. L’application doit rester ouverte ; l’ordinateur ne se met pas en veille tant que la file travaille.',
    'The queue needs an active licence.': 'La file d’attente nécessite une licence active.',
    'Topics, one per line': 'Sujets, un par ligne',
    'Add to the queue': 'Ajouter à la file',
    'Open': 'Ouvrir',
    'The queue is empty.': 'La file est vide.',
    'Remove finished': 'Retirer les terminés',
    'Pause after this video': 'Pause après cette vidéo',
    '▶ Start the queue': '▶ Lancer la file',
    'Write a word or a name first.': 'Écrivez d’abord un mot ou un nom.',
    'Added to the queue: {n}': 'Ajoutés à la file : {n}',
    'Find topics': 'Trouver des sujets',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'Ce que les gens tapent vraiment dans la recherche YouTube, d’après les suggestions de YouTube. Écrivez une personne, un événement, un lieu ou un sujet ; la productrice transforme les expressions les plus recherchées en sujets de vidéo (une requête au modèle).',
    'Word or name': 'Mot ou nom',
    'e.g. Titanic, Napoleon, Chernobyl': 'ex. Titanic, Napoléon, Tchernobyl',
    'Make this video': 'Faire cette vidéo',
    'What people search ({n})': 'Ce que les gens cherchent ({n})',
    'Add {n} to the queue': 'Ajouter {n} à la file',
    'Which version to upload': 'Quelle version mettre en ligne',
    'Original': 'Original',
    'Add the translated titles and descriptions ({l})': 'Ajouter les titres et descriptions traduits ({l})',
    'Other languages': 'Autres langues',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'La même vidéo pour les spectateurs d’autres langues : la scénariste traduit le texte et les inscriptions, le narrateur enregistre, le monteur rend une vidéo à part avec ses Shorts, sous-titres, miniature, titre et description. Les images restent les mêmes.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Environ {r} requêtes par langue ({l} répliques et 1 traduction).',
    'They count against the free daily limit.': 'Elles comptent dans la limite gratuite du jour.',
    'Make {n} versions': 'Faire {n} versions',
    'Channel look': 'Identité de la chaîne',
    'Voice ready: {l}': 'Voix prête : {l}',
    'Free voice on this computer (Piper)': 'Voix gratuite sur cet ordinateur (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Narration faite sur votre ordinateur : gratuite, sans limite quotidienne, sans internet après le premier téléchargement. Plus simple que les voix en ligne. Avec l’équipe gratuite, elle économise environ 50 requêtes gratuites par vidéo. Seules les voix dont la licence autorise les vidéos monétisées sont proposées.',
    'downloaded': 'téléchargée',
    'Download {mb} MB': 'Télécharger {mb} Mo',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Les autres langues n’ont pas encore de voix gratuite à licence commerciale : leurs vidéos utilisent le narrateur en ligne.',
    'Back to the default narrator': 'Revenir au narrateur par défaut',
    'Use the free voice on this computer': 'Utiliser la voix gratuite de cet ordinateur',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'L’identité de votre chaîne dans chaque nouvelle vidéo et miniature : logo, couleur, police des titres, une courte intro et un écran de fin. Les vidéos déjà rendues ne changent pas tant que vous ne les rendez pas à nouveau.',
    'Channel name': 'Nom de la chaîne',
    'shown in the intro and on the end card': 'affiché dans l’intro et l’écran de fin',
    'Accent colour': 'Couleur d’accent',
    'Headline font': 'Police des titres',
    'Bold poster (Anton)': 'Affiche grasse (Anton)',
    'Classic serif (Playfair)': 'Serif classique (Playfair)',
    'No logo': 'Pas de logo',
    'Change logo': 'Changer le logo',
    'Choose logo': 'Choisir un logo',
    'Remove': 'Retirer',
    'PNG with a transparent background looks best.': 'Un PNG à fond transparent rend le mieux.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Intro : 2 secondes avec le logo et le nom de la chaîne avant la vidéo',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Écran de fin : 5 secondes avec le nom de la chaîne et Abonnez-vous (placez les boutons d’écran de fin YouTube par-dessus dans Studio)',
    'Small logo in the corner of the video and the thumbnail': 'Petit logo dans le coin de la vidéo et de la miniature',
    'The free limit has reset: continuing': 'La limite gratuite est remise à zéro : on continue',
    'This language version is not finished yet.': 'Cette version linguistique n’est pas encore prête.',
    'Autopilot approved: {s}': 'Pilote automatique a validé : {s}',
    'No voice on this computer for {l}: using {m}': 'Pas de voix sur cet ordinateur pour {l} : utilisation de {m}',
    'Other languages need a licence.': 'Les autres langues nécessitent une licence.',
    'Version ready: {l}': 'Version prête : {l}',
    'Translating into {l}': 'Traduction en {l}',
    'Rendering Short {k}/{n}': 'Rendu du Short {k}/{n}',
    'Wait until the team has finished.': 'Attendez que l’équipe ait fini.',
    'Export: scene {k}/{n}': 'Export : scène {k}/{n}',
    'Edit timeline exported: {f}': 'Timeline exportée : {f}',
    'The queue needs an active licence (Settings → Licence).': 'La file nécessite une licence active (Réglages → Licence).',
    'The logo file is too big (over 8 MB).': 'Le fichier du logo est trop lourd (plus de 8 Mo).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube n’a pas de suggestions pour ce mot. Essayez un mot plus court ou plus courant.',
    'Downloading {l}: {p}%': 'Téléchargement de {l} : {p}%',
    'the voice engine': 'le moteur vocal',
    'The download was incomplete. Try again.': 'Le téléchargement est incomplet. Réessayez.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'La voix gratuite de cet ordinateur ne parle pas encore {l}. Choisissez un autre narrateur dans les Réglages.',
    'The voice engine download did not match its checksum. Try again.': 'Le téléchargement du moteur vocal ne correspond pas à sa somme de contrôle. Réessayez.',
    'The voice engine could not be unpacked.': 'Impossible de décompresser le moteur vocal.',
    'The voice download did not match its checksum. Try again.': 'Le téléchargement de la voix ne correspond pas à sa somme de contrôle. Réessayez.',
    'The voice on this computer failed: {e}': 'La voix de cet ordinateur a échoué : {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'La limite de modèles gratuits du jour est atteinte (OpenRouter donne 50 requêtes gratuites par jour, ou 1000 après une recharge unique de 10 $). L’équipe reprend seule à la remise à zéro, si l’application est ouverte.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Tous les agents sur des modèles gratuits : 0 $ par vidéo. Nécessite une clé OpenRouter gratuite. Les modèles gratuits permettent 50 requêtes par jour (1000 par jour après une recharge unique de 10 $ sur OpenRouter). Une vidéo de 6 minutes en demande environ 80 : à 50 par jour elle se met en pause et se termine seule le lendemain ; avec la voix gratuite de cet ordinateur (Piper) il en faut environ 30. Les sources viennent de Wikipédia.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya transforme les recherches en sujets de vidéo. Les modèles gratuits peuvent prendre une minute.',
    'Finding topics': 'Recherche de sujets',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts : grands sous-titres mot par mot, le mot prononcé dans la couleur d’accent',
    'Pixabay key (optional, more stock video)': 'Clé Pixabay (facultatif, plus de vidéos libres)',
    'from pixabay.com/api/docs': 'sur pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Clips vidéo Pexels et Pixabay pour les plans intemporels (mer, ciel, feu, paysages) ; jamais pour des personnes ou des événements précis. Il faut une clé Pexels ou Pixabay et une équipe qui voit les images.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Clé Upload-Post (facultatif, publie les Shorts sur TikTok et Instagram)',
    'from app.upload-post.com → API Keys': 'sur app.upload-post.com → API Keys',
    'profile name': 'nom du profil',
    'AI agents (Claude Code and others)': 'Agents IA (Claude Code et autres)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Les scripts et agents IA peuvent ajouter des vidéos à la file : SmartestCatAI.exe --make "sujet" --minutes 6 --language English --shorts 2. Donnez à votre agent le fichier de compétence pour qu’il sache lancer l’app et trouver les fichiers terminés.',
    'Show the skill file': 'Afficher le fichier de compétence',
    'TikTok and Instagram': 'TikTok et Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Les Shorts partent sur TikTok et Instagram Reels via Upload-Post : connectez vos comptes une fois sur upload-post.com, puis collez sa clé API et le nom du profil dans les Réglages. Offre gratuite : Instagram, 10 publications par mois ; TikTok demande une offre payante Upload-Post. La légende est le titre du Short avec des hashtags tirés des tags.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Ajoutez d’abord votre clé API Upload-Post et le nom du profil dans les Réglages.',
    'Post Short': 'Publier le Short',
    'posted': 'publié',
    'Posting… TikTok and Instagram can take a few minutes.': 'Publication… TikTok et Instagram peuvent prendre quelques minutes.',
    'Pick TikTok, Instagram or both.': 'Choisissez TikTok, Instagram ou les deux.',
    'The Short is not rendered yet.': 'Le Short n’est pas encore rendu.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post a refusé la clé API. Vérifiez-la dans les Réglages.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post traite encore la publication. Vérifiez le tableau de bord Upload-Post (requête {r}) avant de republier.',
    'Only Shorts can be posted to TikTok and Instagram.': 'Seuls les Shorts peuvent être publiés sur TikTok et Instagram.',
    'The agent skill file is missing. Reinstall the app.': 'Le fichier de compétence est absent. Réinstallez l’app.',
    'Downloading a video clip': 'Téléchargement d’un clip vidéo',
    'Posted to {p}: {u}': 'Publié sur {p} : {u}',
    'Posted to {p}': 'Publié sur {p}',
    'No connection to {name}. Check your internet.': 'Pas de connexion à {name}. Vérifiez votre connexion.',
    'The connection to {name} dropped.': 'La connexion à {name} a été coupée.',
    'The model provider is busy.': 'Le fournisseur du modèle est occupé.',
    'The model provider had an error.': 'Le fournisseur du modèle a rencontré une erreur.',
    'The model did not answer in time.': 'Le modèle n’a pas répondu à temps.',
    'The model stopped answering.': 'Le modèle ne répond plus.',
    'The model returned an empty answer.': 'Le modèle a renvoyé une réponse vide.',
    '{m} Press Retry to try again.': '{m} Cliquez sur « Réessayer » pour recommencer.',
  },
}
export default fr
```

---

## src/renderer/src/locales/hi.ts

```ts
import type { Locale } from '../i18n'

const hi: Locale = {
  roles: {
    producer: ['प्रोड्यूसर', 'वीडियो की योजना बनाती है, हर नतीजा जाँचती है और काम अच्छा न हो तो लौटा देती है।'],
    researcher: ['रिसर्चर', 'वेब पर मूल स्रोत खोजता है और लिंक के साथ सटीक उद्धरण जुटाता है।'],
    writer: ['स्क्रिप्ट लेखिका', 'सिर्फ़ रिसर्च के आधार पर नैरेशन अध्याय-दर-अध्याय लिखती है।'],
    factchecker: ['फ़ैक्ट-चेकर', 'हर नाम, तारीख़, संख्या और उद्धरण को स्रोतों से मिलाता है।'],
    storyboarder: ['स्टोरीबोर्ड कलाकार', 'तय करती है कि हर वाक्य पर दर्शक क्या देखेगा: फ़ोटो, दस्तावेज़, उद्धरण, नक्शा या संख्या।'],
    archivist: ['आर्काइविस्ट', 'सार्वजनिक संग्रहों में मुक्त लाइसेंस वाली तस्वीरें ढूँढता है, देखता है और लाइसेंस जाँचता है।'],
    artist: ['इलस्ट्रेटर', 'जहाँ असली तस्वीर नहीं है वहाँ साफ़ तौर पर चित्र लगने वाले इलस्ट्रेशन और थंबनेल की कला बनाता है।'],
    narrator: ['नैरेटर', 'स्क्रिप्ट को पंक्ति-दर-पंक्ति आवाज़ देता है।'],
    sound: ['साउंड मिक्सर', 'संगीत चुनती है और स्तर तय करती है: आवाज़ ऊपर, संगीत धीमा नीचे।'],
    editor: ['वीडियो एडिटर', 'एडिट तैयार करता है और इसी कंप्यूटर पर वीडियो रेंडर करता है।'],
    inspector: ['क्वालिटी चेक', 'तैयार वीडियो के फ़्रेम देखती है और खाली फ़्रेम, टाइपो और गड़बड़ियाँ बताती है।'],
    packager: ['पैकेजिंग', 'शीर्षक, स्रोतों सहित विवरण, चैप्टर, टैग और थंबनेल का टेक्स्ट लिखता है।'],
  },
  stages: {
    angles: 'नज़रिया', research: 'रिसर्च', script: 'स्क्रिप्ट', factcheck: 'फ़ैक्ट-चेक', shotlist: 'स्टोरीबोर्ड',
    assets: 'तस्वीरें', voice: 'आवाज़', render: 'एडिट और रेंडर', inspect: 'क्वालिटी चेक', package: 'पैकेजिंग',
  },
  dict: {
    'Thinking of angles': 'नज़रिए सोच रही हूँ', 'Searching sources': 'स्रोत खोज रहा हूँ', 'Checking the research': 'रिसर्च जाँच रही हूँ',
    'Writing the script': 'स्क्रिप्ट लिख रही हूँ', 'Reading the script': 'स्क्रिप्ट पढ़ रहा हूँ', 'Checking facts': 'तथ्य जाँच रहा हूँ',
    'Fixing the script': 'स्क्रिप्ट ठीक कर रही हूँ', 'Drawing the storyboard': 'स्टोरीबोर्ड बना रही हूँ', 'Choosing the music': 'संगीत चुन रही हूँ',
    'Rendering the video': 'वीडियो रेंडर हो रहा है', 'Rendering the Short': 'Short रेंडर हो रहा है', Done: 'हो गया', 'Checking the stills': 'फ़्रेम जाँच रही हूँ',
    'Writing title and description': 'शीर्षक और विवरण लिख रहा हूँ', 'Looking at candidates': 'विकल्प देख रहा हूँ', 'Searching again': 'फिर से खोज रहा हूँ',
    'Searching archives': 'संग्रहों में खोज रहा हूँ', 'Drawing an illustration': 'इलस्ट्रेशन बना रहा हूँ', 'Stopped by you': 'आपने रोका',
    'Your video is finished.': 'आपका वीडियो तैयार है।', 'sources.md': 'स्रोत', research: 'रिसर्च', script: 'स्क्रिप्ट',
    'music + levels': 'संगीत और स्तर', report: 'रिपोर्ट',
    '{s} is ready for your review.': '{s}: आपकी जाँच के लिए तैयार।', '{s}: finished': '{s}: पूरा', 'You approved: {s}': 'आपने मंज़ूरी दी: {s}',
    'Error: {e}': 'त्रुटि: {e}', 'Research sent back: {r}': 'रिसर्च वापस भेजी गई: {r}', 'Script sent back: {r}': 'स्क्रिप्ट वापस भेजी गई: {r}',
    'No illustration: {r}': 'इलस्ट्रेशन नहीं: {r}', 'Uploaded to YouTube: {u}': 'YouTube पर अपलोड हुआ: {u}', 'Images {a}/{b}': 'तस्वीरें {a}/{b}',
    'Recording line {a}/{b}': 'पंक्ति {a}/{b} रिकॉर्ड हो रही है', 'Looking at frame {a}/{b}': 'फ़्रेम {a}/{b} देख रही हूँ', 'Thumbnail {n}': 'थंबनेल {n}',
    '{n} fixes': '{n} सुधार', '{n} shots': '{n} शॉट',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'यह प्रोजेक्ट अपने बजट (${b}) तक पहुँच गया। आगे बढ़ने के लिए प्रोजेक्ट पैनल में बजट बढ़ाएँ।',
    'Choose an angle first.': 'पहले एक नज़रिया चुनें।', 'Finish the video first.': 'पहले वीडियो पूरा करें।',
    'Project not found.': 'प्रोजेक्ट नहीं मिला।', 'This project has no Short.': 'इस प्रोजेक्ट में Short नहीं है।', 'The video file is missing.': 'वीडियो फ़ाइल नहीं मिली।',
    'Activate your licence first (Settings → Licence).': 'पहले अपना लाइसेंस सक्रिय करें (सेटिंग्स → लाइसेंस)।',
    'The free trial video is already made. Buy a licence to make more videos.': 'मुफ़्त ट्रायल वीडियो बन चुका है। और वीडियो बनाने के लिए लाइसेंस ख़रीदें।',
    'Add your {name} key in Settings first.': 'पहले सेटिंग्स में अपनी {name} कुंजी जोड़ें।',
    'Add the address of your custom server in Settings first.': 'पहले सेटिंग्स में अपने सर्वर का पता जोड़ें।',
    '{name} rejected the API key. Check it in Settings.': '{name} ने API कुंजी अस्वीकार कर दी। सेटिंग्स में जाँचें।',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'इस मॉडल के लिए OpenRouter में पर्याप्त बैलेंस नहीं है (तस्वीर वाले मॉडल को कम से कम $1 चाहिए)। openrouter.ai/settings/credits पर रिचार्ज करें और फिर से कोशिश करें दबाएँ।',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'इस मॉडल के लिए {name} में पर्याप्त बैलेंस नहीं है। रिचार्ज करें और फिर से कोशिश करें दबाएँ।',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} ने अनुरोध ठुकरा दिया (मॉडरेशन, क्षेत्र या प्लान)। इस एजेंट के लिए दूसरा मॉडल आज़माएँ।',
    'This model is not available on {name}. Pick another model for this agent.': 'यह मॉडल {name} पर उपलब्ध नहीं है। इस एजेंट के लिए दूसरा मॉडल चुनें।',
    '{name} error {status}: {body}': '{name} त्रुटि {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} इस कंप्यूटर पर नहीं चल रहा। इसे चालू करें और फिर से कोशिश करें दबाएँ।',
    'No connection to {name}. Check your internet. Retrying…': '{name} से कनेक्शन नहीं। इंटरनेट जाँचें। फिर से कोशिश हो रही है…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} ने इस मॉडल की अनुरोध सेटिंग्स नहीं मानीं। इस एजेंट के लिए दूसरा मॉडल चुनें।',
    'The connection to {name} dropped. Retrying…': '{name} से कनेक्शन टूट गया। फिर से कोशिश हो रही है…',
    '{name} rejected this key.': '{name} ने यह कुंजी अस्वीकार कर दी।', '{name} answered with error {status}.': '{name} ने त्रुटि {status} लौटाई।',
    '{name} is running.': '{name} चल रहा है।', 'No connection to {name}.': '{name} से कनेक्शन नहीं।', 'Key works.': 'कुंजी काम कर रही है।',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} आवाज़ नहीं बना सकता। OpenRouter, OpenAI या ElevenLabs का कोई आवाज़ मॉडल चुनें।',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} तस्वीरें नहीं बना सकता। OpenRouter, OpenAI, Google या xAI का कोई तस्वीर मॉडल चुनें।',
    'The model provider is busy. Retrying…': 'मॉडल प्रदाता व्यस्त है। फिर से कोशिश हो रही है…', 'The model provider had an error. Retrying…': 'मॉडल प्रदाता में त्रुटि हुई। फिर से कोशिश हो रही है…',
    'Stopped.': 'रोक दिया गया।', 'The model did not answer in time. Retrying…': 'मॉडल ने समय पर जवाब नहीं दिया। फिर से कोशिश हो रही है…',
    'The model stopped answering. Retrying…': 'मॉडल ने जवाब देना बंद कर दिया। फिर से कोशिश हो रही है…', 'The model returned an empty answer. Retrying…': 'मॉडल ने ख़ाली जवाब दिया। फिर से कोशिश हो रही है…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'मॉडल ने दो बार काम का डेटा नहीं दिया। फिर से कोशिश करें या इस एजेंट के लिए दूसरा मॉडल चुनें।',
    'Could not load the model list from OpenRouter.': 'OpenRouter से मॉडल सूची लोड नहीं हो सकी।',
    'The voice service did not answer. Press Retry in a minute.': 'आवाज़ सेवा ने जवाब नहीं दिया। एक मिनट बाद फिर से कोशिश करें दबाएँ।',
    'The illustrator model did not return an image.': 'इलस्ट्रेटर मॉडल ने कोई तस्वीर नहीं लौटाई।',
    'This licence key was not found. Copy it again from your Whop orders.': 'यह लाइसेंस कुंजी नहीं मिली। Whop ऑर्डर से इसे फिर से कॉपी करें।',
    'This licence is not active (cancelled or expired).': 'यह लाइसेंस सक्रिय नहीं है (रद्द या समाप्त)।',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'यह कुंजी पहले से दूसरे कंप्यूटर पर इस्तेमाल हो रही है। Whop ऑर्डर में इसे रीसेट करें और फिर कोशिश करें।',
    'The licence service is busy. Try again in a minute.': 'लाइसेंस सेवा व्यस्त है। एक मिनट बाद कोशिश करें।', 'The licence key looks wrong.': 'लाइसेंस कुंजी ग़लत लग रही है।',
    'This licence key is not valid.': 'यह लाइसेंस कुंजी मान्य नहीं है।', 'No connection to the licence service. Check your internet.': 'लाइसेंस सेवा से कनेक्शन नहीं। इंटरनेट जाँचें।',
    'Licence activated. Thank you!': 'लाइसेंस सक्रिय हो गया। धन्यवाद!', 'Developer build: no licence needed.': 'डेवलपर बिल्ड: लाइसेंस की ज़रूरत नहीं।',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'YouTube अपलोड सेट नहीं है: सेटिंग्स → YouTube में Google OAuth क्लाइंट जोड़ें।',
    'YouTube access expired. Connect your channel again.': 'YouTube एक्सेस की अवधि ख़त्म हो गई। चैनल फिर से जोड़ें।', 'Connect your YouTube channel first.': 'पहले अपना YouTube चैनल जोड़ें।',
    'Google sign-in was cancelled.': 'Google साइन-इन रद्द हुआ।', 'Google sign-in timed out. Try again.': 'Google साइन-इन का समय ख़त्म हो गया। फिर से कोशिश करें।',
    'Google sign-in failed: {e}': 'Google साइन-इन विफल: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google ने स्थायी एक्सेस नहीं दिया। myaccount.google.com/permissions पर ऐप हटाएँ और फिर से जोड़ें।',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'YouTube का रोज़ का अपलोड कोटा ख़त्म हो गया। कल फिर कोशिश करें या सेटिंग्स → YouTube में अपना Google क्लाइंट जोड़ें।',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'आपका चैनल YouTube की रोज़ की अपलोड सीमा तक पहुँच गया। कल फिर कोशिश करें।',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'इस Google खाते का अभी कोई YouTube चैनल नहीं है। youtube.com पर चैनल बनाएँ और फिर कोशिश करें।',
    'YouTube refused the upload ({r}).': 'YouTube ने अपलोड ठुकरा दिया ({r})।',
    'YouTube did not start the upload. Try again.': 'YouTube ने अपलोड शुरू नहीं किया। फिर से कोशिश करें।',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'YouTube से कनेक्शन बार-बार टूटता रहा। इंटरनेट जाँचें और फिर से अपलोड दबाएँ।',
    'YouTube did not confirm the upload.': 'YouTube ने अपलोड की पुष्टि नहीं की।', 'Thumbnail file is missing.': 'थंबनेल फ़ाइल नहीं मिली।',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube ने कस्टम थंबनेल स्वीकार नहीं किया: youtube.com/verify पर फ़ोन से चैनल सत्यापित करें, फिर YouTube Studio में लगाएँ।',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'थंबनेल अपलोड नहीं हुआ ({n})। इसे YouTube Studio में लगाएँ।',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'थंबनेल अपलोड नहीं हुआ। इसे YouTube Studio में लगाएँ।',
    'Something went wrong': 'कुछ गड़बड़ हो गई', 'AI video team': 'AI वीडियो टीम', '+ New video': '+ नया वीडियो', 'No projects yet.': 'अभी कोई प्रोजेक्ट नहीं।',
    '⚙ Settings': '⚙ सेटिंग्स', 'Waiting for you: {s}': 'आपका इंतज़ार: {s}', 'Waiting for you': 'आपका इंतज़ार', 'Not started': 'शुरू नहीं हुआ', Working: 'काम चल रहा है',
    Paused: 'रुका हुआ', Finished: 'पूरा', 'Needs attention': 'ध्यान चाहिए', 'Review now': 'अभी जाँचें', '■ Stop': '■ रोकें', '▶ Start': '▶ शुरू करें',
    '↻ Retry': '↻ फिर से कोशिश करें', '▶ Continue': '▶ जारी रखें', 'Open folder': 'फ़ोल्डर खोलें', 'Team log': 'टीम लॉग',
    'Press Start and watch the team work.': 'शुरू करें दबाएँ और टीम को काम करते देखें।', 'Quality check': 'क्वालिटी चेक', Studio: 'स्टूडियो',
    Status: 'स्थिति', 'Spent on this project': 'इस प्रोजेक्ट पर ख़र्च', 'Default: {m}': 'डिफ़ॉल्ट: {m}',
    '${a} in / ${b} out per 1M tokens': 'प्रति 10 लाख टोकन ${a} इनपुट / ${b} आउटपुट',
    'Works on this computer, no model costs.': 'इसी कंप्यूटर पर काम करता है, मॉडल का कोई ख़र्च नहीं।',
    'Live output': 'लाइव आउटपुट', 'Nothing yet.': 'अभी कुछ नहीं।', idle: 'ख़ाली', thinking: 'काम में', waiting: 'इंतज़ार में', done: 'पूरा', error: 'त्रुटि',
    'Create a project to put the team to work': 'टीम को काम पर लगाने के लिए प्रोजेक्ट बनाएँ', Project: 'प्रोजेक्ट', 'of {m}': '{m} में से', Balance: 'बैलेंस',
    'Spent on this project / budget': 'इस प्रोजेक्ट पर ख़र्च / बजट', 'OpenRouter balance': 'OpenRouter बैलेंस', 'You approve this step': 'यह चरण आप मंज़ूर करते हैं',
    'runs on this PC': 'इसी PC पर चलता है', '(free)': '(मुफ़्त)', Error: 'त्रुटि', Video: 'वीडियो',
    'Updating to {v}… {p}%': '{v} पर अपडेट हो रहा है… {p}%', 'Version {v} is ready': 'संस्करण {v} तैयार है', 'Restart to update': 'अपडेट के लिए रीस्टार्ट करें',
    'Free trial: 1 video': 'मुफ़्त ट्रायल: 1 वीडियो', 'Free trial used': 'मुफ़्त ट्रायल इस्तेमाल हो चुका', 'Buy a licence': 'लाइसेंस ख़रीदें', 'Enter licence key': 'लाइसेंस कुंजी डालें',
    Provider: 'प्रदाता', Model: 'मॉडल', 'Choose a model': 'मॉडल चुनें', 'Model name': 'मॉडल का नाम',
    'Connect more providers in Settings to see them here.': 'उन्हें यहाँ देखने के लिए सेटिंग्स में और प्रदाता जोड़ें।',
    Voice: 'आवाज़', 'Choose a voice': 'आवाज़ चुनें', Listen: 'सुनें', '{n} voices. A preview costs a fraction of a cent.': '{n} आवाज़ें। एक प्रीव्यू का ख़र्च एक सेंट से भी कम है।',
    'Hello! This is how I will narrate your video.': 'नमस्ते! मैं आपके वीडियो को इस तरह सुनाऊँगा।',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'थियो को वेब पर खोजने वाला मॉडल चाहिए: Perplexity, सीधे या OpenRouter के ज़रिए।',
    'AI providers': 'AI प्रदाता', Narrator: 'नैरेटर', Other: 'अन्य', Text: 'टेक्स्ट', Vision: 'दृष्टि', 'Web search': 'वेब खोज', Images: 'तस्वीरें',
    'not connected': 'जुड़ा नहीं', 'not set': 'सेट नहीं', 'on this computer': 'इस कंप्यूटर पर', 'API key': 'API कुंजी',
    'API key (if the server needs one)': 'API कुंजी (अगर सर्वर माँगे)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'इसी कंप्यूटर पर चलता है, कुंजी की ज़रूरत नहीं। इसे इंस्टॉल करें, इसमें मॉडल डाउनलोड करें और चालू रखें।',
    Download: 'डाउनलोड करें', 'Get a key': 'कुंजी पाएँ', 'Remove key': 'कुंजी हटाएँ', Check: 'जाँचें', 'Use for the whole team': 'पूरी टीम के लिए इस्तेमाल करें',
    '{n} agents now use {p}.': 'अब {n} एजेंट {p} इस्तेमाल करते हैं।', 'Team models reset to defaults': 'टीम के मॉडल डिफ़ॉल्ट पर लौटाए गए',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'कुंजियाँ इस कंप्यूटर पर एन्क्रिप्ट करके रखी जाती हैं। आप हर प्रदाता को सीधे भुगतान करते हैं। अकेला OpenRouter सभी एजेंट संभाल लेता है; बाकी प्रदाता टीम का एक हिस्सा संभालते हैं, और आप हर एजेंट के लिए उन्हें मिला सकते हैं।',
    'Connect an AI provider in Settings first.': 'पहले सेटिंग्स में कोई AI प्रदाता जोड़ें।',
    'New video': 'नया वीडियो', Topic: 'विषय', "e.g. Why the Titanic's lookouts had no binoculars": 'जैसे: टाइटैनिक के पहरेदारों के पास दूरबीन क्यों नहीं थी',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'कोई भी विषय: इतिहास, विज्ञान, बिज़नेस, प्रकृति, टेक्नोलॉजी। टीम 3 नज़रिए सुझाएगी।',
    'Length: {n} min': 'लंबाई: {n} मिनट', 'Narration language': 'नैरेशन की भाषा', Audience: 'दर्शक', Tone: 'लहजा',
    'Also make a vertical Short from the opening': 'शुरुआत से एक वर्टिकल Short भी बनाएँ', 'Budget limit for this video (USD)': 'इस वीडियो की बजट सीमा (USD)',
    'Estimated model cost': 'मॉडल का अनुमानित ख़र्च', 'plus voice. AI illustrations only if archives have no picture.': 'साथ में आवाज़। AI इलस्ट्रेशन तभी, जब संग्रहों में तस्वीर न हो।',
    'Start the team': 'टीम शुरू करें', 'Describe the topic in a few words.': 'विषय कुछ शब्दों में लिखें।',
    'Curious adults who like history and true stories': 'इतिहास और सच्ची कहानियाँ पसंद करने वाले जिज्ञासु वयस्क', 'Calm, serious documentary': 'शांत, गंभीर डॉक्यूमेंट्री',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'मुफ़्त ट्रायल: 3 मिनट तक का एक वीडियो, छोटे "Made with The Smartest Cat AI" निशान के साथ।',
    'Nothing to review': 'जाँचने को कुछ नहीं', 'The team will ask you when a step needs your decision.': 'जब किसी चरण पर आपका फ़ैसला चाहिए होगा, टीम आपसे पूछेगी।',
    'Choose the angle': 'नज़रिया चुनें', 'Maya the producer suggests three ways to tell this story.': 'प्रोड्यूसर माया यह कहानी कहने के तीन तरीक़े सुझाती है।',
    'Or write your own title (optional)': 'या अपना शीर्षक लिखें (वैकल्पिक)', 'Your own title and angle': 'आपका अपना शीर्षक और नज़रिया', 'New ideas': 'नए विचार',
    'Use this angle': 'यह नज़रिया लें', 'Review the script': 'स्क्रिप्ट जाँचें',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} शब्द, लगभग {m} मिनट। फ़ैक्ट-चेकर उमर को {n} समस्याएँ मिलीं; लीना ने उन्हें ठीक किया (हरे रंग में)। जो चाहें बदलें, फिर मंज़ूरी दें।',
    'What was fixed': 'क्या ठीक किया गया', 'Fix: {f}': 'सुधार: {f}', Hook: 'शुरुआती हुक', 'Chapter {n}: {t}': 'अध्याय {n}: {t}', Ending: 'अंत',
    'Rewrite from scratch': 'शुरू से दोबारा लिखें', 'Approve script': 'स्क्रिप्ट मंज़ूर करें', 'Review the images': 'तस्वीरें जाँचें',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'सैम ने इन्हें मुफ़्त संग्रहों में, हर एक के लाइसेंस के साथ ढूँढा। किसी भी तस्वीर को नई खोज से बदलें, या काई से इलस्ट्रेशन बनवाएँ (स्क्रीन पर AI लिखा होगा)।',
    'no image': 'तस्वीर नहीं', 'text card': 'टेक्स्ट कार्ड', 'working…': 'काम चल रहा है…', Search: 'खोजें', AI: 'AI',
    'Approve images and record the voice': 'तस्वीरें मंज़ूर करें और आवाज़ रिकॉर्ड करें', 'loading…': 'लोड हो रहा है…', 'Final review': 'अंतिम जाँच',
    'Watch the video before you publish. Everything is saved in the project folder.': 'प्रकाशित करने से पहले वीडियो देखें। सब कुछ प्रोजेक्ट फ़ोल्डर में सहेजा गया है।',
    'Title options': 'शीर्षक के विकल्प', Description: 'विवरण', Chapters: 'चैप्टर',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: AI का उपयोग = {v}। स्रोत, तस्वीरों और संगीत का श्रेय out/upload.txt में है। कैप्शन: out/captions.srt।',
    'Yes (AI illustrations are in the video)': 'हाँ (वीडियो में AI इलस्ट्रेशन हैं)', No: 'नहीं', 'Render again': 'फिर से रेंडर करें', 'Approve and finish': 'मंज़ूर करें और पूरा करें',
    Settings: 'सेटिंग्स', Saved: 'सहेजा गया', 'saved {h}': 'सहेजी गई {h}', 'Check and save': 'जाँचें और सहेजें',
    'Default budget per video (USD)': 'प्रति वीडियो डिफ़ॉल्ट बजट (USD)',
    'Pexels key (optional, more stock photos)': 'Pexels कुंजी (वैकल्पिक, ज़्यादा स्टॉक फ़ोटो)', saved: 'सहेजी गई', Save: 'सहेजें', 'from pexels.com/api': 'pexels.com/api से',
    'Projects folder': 'प्रोजेक्ट फ़ोल्डर', Change: 'बदलें', 'Team models': 'टीम के मॉडल',
    "Click any desk in the office to change that agent's provider and model.": 'उस एजेंट का प्रदाता और मॉडल बदलने के लिए दफ़्तर में किसी भी डेस्क पर क्लिक करें।',
    'Reset all models to defaults': 'सभी मॉडल डिफ़ॉल्ट पर लौटाएँ', Licence: 'लाइसेंस', 'Active ({h})': 'सक्रिय ({h})', 'Not activated': 'सक्रिय नहीं',
    'Developer build': 'डेवलपर बिल्ड', 'Version {v}': 'संस्करण {v}', 'Interface language': 'इंटरफ़ेस की भाषा',
    Welcome: 'स्वागत', 'AI provider': 'AI प्रदाता', Ready: 'तैयार', 'Meet your cat video team': 'मिलिए अपनी बिल्ली वीडियो टीम से',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'बारह बिल्लियाँ YouTube के लिए एक डॉक्यूमेंट्री वीडियो पर रिसर्च करती हैं, लिखती हैं, तथ्य जाँचती हैं, तस्वीरें ढूँढती हैं, आवाज़ देती हैं, एडिट करती हैं और पैकेज करती हैं। नज़रिया, स्क्रिप्ट, तस्वीरें और अंतिम एडिट आप मंज़ूर करते हैं। वीडियो इसी कंप्यूटर पर रेंडर होता है।',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'आप अपनी AI प्रदाता कुंजी (OpenRouter, OpenAI, Claude, Gemini और दूसरे) इस्तेमाल करते हैं और सिर्फ़ उतना भुगतान करते हैं जितना इस्तेमाल करें (आमतौर पर प्रति वीडियो $1 से कम, साथ में आवाज़)।',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'तस्वीरें अपने लाइसेंस के साथ मुफ़्त संग्रहों से आती हैं; AI इलस्ट्रेशन पर हमेशा निशान होता है।',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'टीम जानबूझकर कभी तथ्य नहीं गढ़ती, लेकिन आप जो प्रकाशित करते हैं उसकी ज़िम्मेदारी आपकी है। स्क्रिप्ट और स्रोत जाँचें।',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'मैं लाइसेंस समझौता स्वीकार करता हूँ और समझता हूँ कि प्रकाशित सामग्री की ज़िम्मेदारी मेरी है।',
    Continue: 'आगे बढ़ें', 'Activate your licence': 'अपना लाइसेंस सक्रिय करें', 'Paste the licence key from your Whop orders.': 'अपने Whop ऑर्डर से लाइसेंस कुंजी पेस्ट करें।',
    'Licence key': 'लाइसेंस कुंजी', Activate: 'सक्रिय करें', 'Try free: 1 video': 'मुफ़्त आज़माएँ: 1 वीडियो',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'अभी ख़रीदने को तैयार नहीं? 3 मिनट तक का एक वीडियो मुफ़्त बनाएँ। उस पर छोटा वॉटरमार्क होगा।',
    'Connect an AI provider': 'AI प्रदाता जोड़ें', recommended: 'सुझाया गया', 'Create a free account at': 'मुफ़्त खाता बनाएँ:',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'बैलेंस डालें ($5 से शुरू करें; AI इलस्ट्रेशन के लिए कम से कम $1 चाहिए)।',
    'Create a key at': 'कुंजी बनाएँ:', 'and paste it here.': 'और यहाँ पेस्ट करें।', 'Check key': 'कुंजी जाँचें',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'एक OpenRouter कुंजी सभी एजेंट संभाल लेती है: टेक्स्ट, वेब खोज, तस्वीरें और आवाज़। {p} टीम का एक हिस्सा संभालता है; बाकी OpenRouter पर रहते हैं, और आप सेटिंग्स में और प्रदाता जोड़ सकते हैं।',
    'The team is at their desks': 'टीम अपनी डेस्क पर है', 'Start your first video: give a topic, choose the length, and watch the office work.': 'अपना पहला वीडियो शुरू करें: विषय दें, लंबाई चुनें और दफ़्तर को काम करते देखें।',
    'Create my first video': 'मेरा पहला वीडियो बनाएँ',
    'Upload to YouTube': 'YouTube पर अपलोड करें', 'Connect YouTube': 'YouTube जोड़ें', 'Connected: {c}': 'जुड़ा: {c}', Disconnect: 'अलग करें',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'ब्राउज़र में Google से साइन इन करें और अपलोड की अनुमति दें। ऐप सिर्फ़ इस कंप्यूटर पर एन्क्रिप्ट किया गया एक्सेस टोकन रखता है।',
    Title: 'शीर्षक', Tags: 'टैग', 'comma separated': 'कॉमा से अलग', Visibility: 'दृश्यता', Private: 'निजी', Unlisted: 'असूचीबद्ध', Public: 'सार्वजनिक',
    'Schedule (optional)': 'शेड्यूल करें (वैकल्पिक)', 'Upload video': 'वीडियो अपलोड करें', 'Upload Short': 'Short अपलोड करें', 'Uploading… {p}%': 'अपलोड हो रहा है… {p}%',
    'Setting the thumbnail…': 'थंबनेल लगाया जा रहा है…', 'Uploaded: {u}': 'अपलोड हुआ: {u}', 'Open on YouTube': 'YouTube पर खोलें', 'Already uploaded': 'पहले ही अपलोड हो चुका',
    'AI disclosure': 'AI घोषणा', 'Tell YouTube the video contains realistic AI-generated content': 'YouTube को बताएँ कि वीडियो में असली जैसी AI से बनी सामग्री है',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'जब तक Google ऐप को सत्यापित नहीं करता, YouTube हर अपलोड किए गए वीडियो को निजी रखता है। YouTube Studio खोलें और वहाँ उसे सार्वजनिक करें।',
    'Own Google client (optional)': 'अपना Google क्लाइंट (वैकल्पिक)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'अपने अपलोड कोटे के लिए: Google Cloud Console में YouTube Data API चालू करके "Desktop app" प्रकार का OAuth क्लाइंट बनाएँ और उसका ID और सीक्रेट यहाँ पेस्ट करें।',
    'Client ID': 'क्लाइंट ID', 'Client secret': 'क्लाइंट सीक्रेट', 'Use built-in client': 'बिल्ट-इन क्लाइंट इस्तेमाल करें',
    'YouTube upload needs a Google client: add one below.': 'YouTube अपलोड के लिए Google क्लाइंट चाहिए: नीचे जोड़ें।',
    'Short: title gets #Shorts': 'Short: शीर्षक में #Shorts जुड़ेगा',
    'Enter a budget in dollars, for example 5': 'डॉलर में बजट लिखें, जैसे 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'प्रोजेक्ट "{n}" और उसकी सारी फ़ाइलें हटाएँ? यह वापस नहीं होगा।',
    'Stop the project first': 'पहले प्रोजेक्ट रोकें',
    'Delete': 'हटाएँ',
    'Team preset applied: {p}': 'टीम लागू हुई: {p}',
    'Free requests left today: {r} of {l}': 'आज बचे मुफ़्त अनुरोध: {l} में से {r}',
    'Needs an OpenRouter key (sign-up is free).': 'OpenRouter कुंजी चाहिए (साइन-अप मुफ़्त है)।',
    'In use': 'चालू है',
    'Use this team': 'यह टीम चुनें',
    '{n} of 5000 bytes': '5000 में से {n} बाइट',
    'Ready-made teams': 'तैयार टीमें',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'मुफ़्त टीम के लिए क्रेडिट की ज़रूरत नहीं। मुफ़्त मॉडल दिन में 50 अनुरोध देते हैं; एक बार $10 जोड़ने पर यह 1000 हो जाता है।',
    'The app could not start': 'ऐप शुरू नहीं हो सका',
    'Try again': 'फिर कोशिश करें',
    'Open the error log': 'त्रुटि लॉग खोलें',
    'Free': 'मुफ़्त',
    'Cheap': 'सस्ता',
    'Best quality': 'सबसे अच्छी गुणवत्ता',
    'Every agent on a free model, $0 per video': 'सभी एजेंट मुफ़्त मॉडल पर, हर वीडियो $0',
    'Cheapest paid models, usually under $1 per video': 'सबसे सस्ते पेड मॉडल, आमतौर पर हर वीडियो $1 से कम',
    'Strongest models, several times the cost': 'सबसे मज़बूत मॉडल, कई गुना ख़र्च',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'सभी एजेंट मुफ़्त मॉडल पर: हर वीडियो $0। मुफ़्त OpenRouter कुंजी चाहिए। मुफ़्त मॉडल दिन में 50 अनुरोध देते हैं और 6 मिनट के वीडियो को लगभग 45 चाहिए, इसलिए लंबा वीडियो अगले दिन पूरा हो सकता है (जारी रखें दबाएँ)। OpenRouter पर एक बार $10 जोड़ने से सीमा 1000 प्रतिदिन हो जाती है। स्रोत विकिपीडिया से आते हैं।',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'डिफ़ॉल्ट टीम: हर काम के लिए सबसे सस्ता पेड मॉडल जो उसे अच्छे से करे, Perplexity से वेब खोज। आमतौर पर हर वीडियो $1 से कम।',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'लिखने और जाँचने के लिए सबसे मज़बूत मॉडल, गहरी वेब खोज, ज़्यादा स्वाभाविक आवाज़। सस्ती टीम से कई गुना ख़र्च।',
    'Reading Wikipedia': 'विकिपीडिया पढ़ रहा हूँ',
    'Reading the articles': 'लेख पढ़ रहा हूँ',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'आज की मुफ़्त मॉडल सीमा ख़त्म हो गई (OpenRouter दिन में 50 मुफ़्त अनुरोध देता है, या एक बार $10 जोड़ने के बाद 1000)। कल जारी रखें दबाएँ: टीम वहीं से शुरू करेगी जहाँ रुकी थी।',
    'Write a topic first.': 'पहले विषय लिखें।',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'इस विषय पर विकिपीडिया में बहुत कम है। किसी ख़ास व्यक्ति, जगह या घटना का नाम दें, या सेटिंग्स में थियो को वेब खोज वाला मॉडल (Perplexity) दें।',
    'Stop the running project first, then change the folder.': 'पहले चल रहा प्रोजेक्ट रोकें, फिर फ़ोल्डर बदलें।',
    'Unknown video.': 'अज्ञात वीडियो।',
    'Unknown stage.': 'अज्ञात चरण।',
    'File not found.': 'फ़ाइल नहीं मिली।',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'प्रोजेक्ट का बजट पूरा हो गया (${b})। बजट बढ़ाएँ (रोकें के पास $ बटन) और जारी रखें दबाएँ।',
    'Budget: ${b}': 'बजट: ${b}',
    'Write a title first.': 'पहले शीर्षक लिखें।',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'कुछ एजेंट बिना कुंजी वाले प्रदाता का उपयोग करते हैं: {list}। सेटिंग्स → AI प्रदाता में कुंजी जोड़ें, या कोई तैयार टीम चुनें।',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'विवरण YouTube के लिए बहुत लंबा है: 5000 में से {n} बाइट (लैटिन वर्णमाला के बाहर के अक्षर 2-3 बाइट गिने जाते हैं)। क्रेडिट के ऊपर का टेक्स्ट छोटा करें।',
    'Pick a folder on this computer.': 'इस कंप्यूटर पर कोई फ़ोल्डर चुनें।',
    'The server address must start with http:// or https://': 'सर्वर का पता http:// या https:// से शुरू होना चाहिए',
    'Free limit used up. Continues by itself at {time}': 'मुफ़्त सीमा ख़त्म। {time} पर अपने आप जारी रहेगा',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'एडिट टाइमलाइन तैयार: .xml फ़ाइल DaVinci Resolve या Premiere Pro में खोलें।',
    'Timeline for DaVinci Resolve or Premiere Pro': 'DaVinci Resolve या Premiere Pro के लिए टाइमलाइन',
    'Export for editing': 'एडिटिंग के लिए एक्सपोर्ट',
    'Find topics people search for': 'वे विषय खोजें जिन्हें लोग खोजते हैं',
    'Also make vertical Shorts': 'वर्टिकल Shorts भी बनाएँ',
    'How many': 'कितने',
    'The first Short is cut from the opening, the others from the chapters.': 'पहला Short शुरुआत से, बाक़ी अध्यायों से बनते हैं।',
    'Estimated cost': 'अनुमानित ख़र्च',
    'Estimated cost of {n} videos': '{n} वीडियो का अनुमानित ख़र्च',
    '{r} model requests': '{r} मॉडल अनुरोध',
    '{f} of them to free models': 'इनमें से {f} मुफ़्त मॉडल को',
    'Fits in today\'s free limit ({l} left).': 'आज की मुफ़्त सीमा में आ जाता है ({l} बचे)।',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'आज की मुफ़्त सीमा काफ़ी नहीं ({l} बचे): टीम रुकेगी और रीसेट के बाद अपने आप जारी रखेगी, कुल लगभग {d} दिन।',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'मोटा अनुमान: असली ख़र्च विषय पर निर्भर है। AI चित्र सिर्फ़ वहाँ जहाँ आर्काइव में कुछ न हो।',
    'Queue': 'कतार',
    'Write at least one topic (one per line).': 'कम से कम एक विषय लिखें (हर पंक्ति में एक)।',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'कई विषय लिखें और टीम को काम करने दें, रात में भी। ऑटोपायलट पर प्रोड्यूसर पहला एंगल चुनती है और टीम अपनी जाँचें खुद पास करती है; पब्लिश करने से पहले तैयार वीडियो आप देखते हैं। ऐप खुला रहना चाहिए; कतार चलते समय कंप्यूटर स्लीप में नहीं जाएगा।',
    'The queue needs an active licence.': 'कतार के लिए सक्रिय लाइसेंस चाहिए।',
    'Topics, one per line': 'विषय, हर पंक्ति में एक',
    'Add to the queue': 'कतार में जोड़ें',
    'Open': 'खोलें',
    'The queue is empty.': 'कतार ख़ाली है।',
    'Remove finished': 'पूरे हुए हटाएँ',
    'Pause after this video': 'इस वीडियो के बाद रोकें',
    '▶ Start the queue': '▶ कतार शुरू करें',
    'Write a word or a name first.': 'पहले कोई शब्द या नाम लिखें।',
    'Added to the queue: {n}': 'कतार में जोड़े गए: {n}',
    'Find topics': 'विषय खोजें',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'लोग YouTube सर्च में असल में क्या लिखते हैं, YouTube के अपने सर्च सुझावों से। कोई व्यक्ति, घटना, जगह या विषय लिखें; प्रोड्यूसर सबसे ज़्यादा खोजे गए वाक्यांशों को वीडियो विषयों में बदल देगी (एक मॉडल अनुरोध)।',
    'Word or name': 'शब्द या नाम',
    'e.g. Titanic, Napoleon, Chernobyl': 'जैसे टाइटैनिक, नेपोलियन, चेर्नोबिल',
    'Make this video': 'यह वीडियो बनाएँ',
    'What people search ({n})': 'लोग क्या खोजते हैं ({n})',
    'Add {n} to the queue': '{n} को कतार में जोड़ें',
    'Which version to upload': 'कौन-सा संस्करण अपलोड करें',
    'Original': 'मूल',
    'Add the translated titles and descriptions ({l})': 'अनुवादित शीर्षक और विवरण जोड़ें ({l})',
    'Other languages': 'अन्य भाषाएँ',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'दूसरी भाषाएँ बोलने वाले दर्शकों के लिए वही वीडियो: लेखिका स्क्रिप्ट और स्क्रीन के शब्द अनुवाद करती है, नैरेटर रिकॉर्ड करता है, एडिटर अपने Shorts, कैप्शन, थंबनेल, शीर्षक और विवरण के साथ अलग वीडियो बनाता है। चित्र वही रहते हैं।',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'हर भाषा पर लगभग {r} अनुरोध ({l} आवाज़ पंक्तियाँ और 1 अनुवाद)।',
    'They count against the free daily limit.': 'ये दैनिक मुफ़्त सीमा में गिने जाते हैं।',
    'Make {n} versions': '{n} संस्करण बनाएँ',
    'Channel look': 'चैनल का लुक',
    'Voice ready: {l}': 'आवाज़ तैयार: {l}',
    'Free voice on this computer (Piper)': 'इस कंप्यूटर पर मुफ़्त आवाज़ (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'नैरेशन आपके कंप्यूटर पर बनता है: मुफ़्त, कोई दैनिक सीमा नहीं, पहली डाउनलोड के बाद बिना इंटरनेट चलता है। ऑनलाइन आवाज़ों से सादा सुनाई देता है। मुफ़्त टीम के साथ हर वीडियो पर लगभग 50 मुफ़्त अनुरोध बचाता है। सिर्फ़ वे आवाज़ें दी जाती हैं जिनका लाइसेंस कमाई वाले वीडियो की अनुमति देता है।',
    'downloaded': 'डाउनलोड हो गई',
    'Download {mb} MB': '{mb} MB डाउनलोड करें',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'दूसरी भाषाओं के लिए अभी कमर्शियल लाइसेंस वाली मुफ़्त आवाज़ नहीं है: उन भाषाओं के वीडियो ऑनलाइन नैरेटर से बनते हैं।',
    'Back to the default narrator': 'डिफ़ॉल्ट नैरेटर पर वापस',
    'Use the free voice on this computer': 'इस कंप्यूटर की मुफ़्त आवाज़ इस्तेमाल करें',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'हर नए वीडियो और थंबनेल में आपके चैनल का लुक: लोगो, रंग, हेडलाइन फ़ॉन्ट, छोटा इंट्रो और एंड कार्ड। पहले से बने वीडियो दोबारा रेंडर करने तक नहीं बदलते।',
    'Channel name': 'चैनल का नाम',
    'shown in the intro and on the end card': 'इंट्रो और एंड कार्ड पर दिखता है',
    'Accent colour': 'एक्सेंट रंग',
    'Headline font': 'हेडलाइन फ़ॉन्ट',
    'Bold poster (Anton)': 'मोटा पोस्टर (Anton)',
    'Classic serif (Playfair)': 'क्लासिक सेरिफ़ (Playfair)',
    'No logo': 'कोई लोगो नहीं',
    'Change logo': 'लोगो बदलें',
    'Choose logo': 'लोगो चुनें',
    'Remove': 'हटाएँ',
    'PNG with a transparent background looks best.': 'पारदर्शी बैकग्राउंड वाला PNG सबसे अच्छा लगता है।',
    'Intro: 2 seconds with the logo and channel name before the video': 'इंट्रो: वीडियो से पहले लोगो और चैनल नाम के साथ 2 सेकंड',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'एंड कार्ड: चैनल नाम और सब्सक्राइब के साथ 5 सेकंड (YouTube एंड-स्क्रीन बटन Studio में ऊपर लगाएँ)',
    'Small logo in the corner of the video and the thumbnail': 'वीडियो और थंबनेल के कोने में छोटा लोगो',
    'The free limit has reset: continuing': 'मुफ़्त सीमा रीसेट हो गई: जारी है',
    'This language version is not finished yet.': 'यह भाषा संस्करण अभी पूरा नहीं हुआ।',
    'Autopilot approved: {s}': 'ऑटोपायलट ने पास किया: {s}',
    'No voice on this computer for {l}: using {m}': '{l} के लिए इस कंप्यूटर पर आवाज़ नहीं: {m} इस्तेमाल हो रहा है',
    'Other languages need a licence.': 'दूसरी भाषाओं के लिए लाइसेंस चाहिए।',
    'Version ready: {l}': 'संस्करण तैयार: {l}',
    'Translating into {l}': '{l} में अनुवाद',
    'Rendering Short {k}/{n}': 'Short {k}/{n} रेंडर हो रहा है',
    'Wait until the team has finished.': 'टीम के ख़त्म करने तक रुकें।',
    'Export: scene {k}/{n}': 'एक्सपोर्ट: दृश्य {k}/{n}',
    'Edit timeline exported: {f}': 'एडिट टाइमलाइन एक्सपोर्ट हुई: {f}',
    'The queue needs an active licence (Settings → Licence).': 'कतार के लिए सक्रिय लाइसेंस चाहिए (सेटिंग्स → लाइसेंस)।',
    'The logo file is too big (over 8 MB).': 'लोगो फ़ाइल बहुत बड़ी है (8 MB से ज़्यादा)।',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'इस शब्द के लिए YouTube के पास सुझाव नहीं। छोटा या आम शब्द आज़माएँ।',
    'Downloading {l}: {p}%': '{l} डाउनलोड हो रहा है: {p}%',
    'the voice engine': 'वॉइस इंजन',
    'The download was incomplete. Try again.': 'डाउनलोड अधूरा रहा। फिर कोशिश करें।',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'इस कंप्यूटर की मुफ़्त आवाज़ अभी {l} नहीं बोलती। सेटिंग्स में दूसरा नैरेटर चुनें।',
    'The voice engine download did not match its checksum. Try again.': 'वॉइस इंजन डाउनलोड चेकसम से मेल नहीं खाया। फिर कोशिश करें।',
    'The voice engine could not be unpacked.': 'वॉइस इंजन खोला नहीं जा सका।',
    'The voice download did not match its checksum. Try again.': 'आवाज़ डाउनलोड चेकसम से मेल नहीं खाया। फिर कोशिश करें।',
    'The voice on this computer failed: {e}': 'इस कंप्यूटर की आवाज़ फ़ेल हुई: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'आज की मुफ़्त मॉडल सीमा ख़त्म (OpenRouter दिन में 50 मुफ़्त अनुरोध देता है, या एक बार $10 जोड़ने के बाद 1000)। सीमा रीसेट होने पर, अगर ऐप खुला है, टीम अपने आप जारी रखेगी।',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'सभी एजेंट मुफ़्त मॉडल पर: हर वीडियो $0। मुफ़्त OpenRouter कुंजी चाहिए। मुफ़्त मॉडल दिन में 50 अनुरोध देते हैं (OpenRouter पर एक बार $10 जोड़ने के बाद 1000)। 6 मिनट के वीडियो को लगभग 80 चाहिए, इसलिए 50 प्रतिदिन पर यह रुकता है और अगले दिन अपने आप पूरा होता है; इस कंप्यूटर की मुफ़्त आवाज़ (Piper) के साथ लगभग 30 चाहिए। स्रोत विकिपीडिया से आते हैं।',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'माया खोजों को वीडियो विषयों में बदल रही है। मुफ़्त मॉडल में एक मिनट लग सकता है।',
    'Finding topics': 'विषय खोज रही हूँ',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: शब्द-दर-शब्द बड़े कैप्शन, बोला जा रहा शब्द एक्सेंट रंग में',
    'Pixabay key (optional, more stock video)': 'Pixabay कुंजी (वैकल्पिक, ज़्यादा स्टॉक वीडियो)',
    'from pixabay.com/api/docs': 'pixabay.com/api/docs से',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'समय से परे दृश्यों (समुद्र, आकाश, आग, प्राकृतिक दृश्य) के लिए Pexels और Pixabay के स्टॉक वीडियो क्लिप; किसी खास व्यक्ति या घटना के लिए कभी नहीं। Pexels या Pixabay कुंजी और चित्र देख सकने वाली टीम चाहिए।',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Upload-Post कुंजी (वैकल्पिक, Shorts को TikTok और Instagram पर पोस्ट करती है)',
    'from app.upload-post.com → API Keys': 'app.upload-post.com → API Keys से',
    'profile name': 'प्रोफ़ाइल नाम',
    'AI agents (Claude Code and others)': 'AI एजेंट (Claude Code और अन्य)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'स्क्रिप्ट और AI एजेंट वीडियो कतार में जोड़ सकते हैं: SmartestCatAI.exe --make "विषय" --minutes 6 --language English --shorts 2. अपने एजेंट को स्किल फ़ाइल दें ताकि उसे पता हो कि ऐप कैसे चलाना है और तैयार फ़ाइलें कहाँ हैं।',
    'Show the skill file': 'स्किल फ़ाइल दिखाएँ',
    'TikTok and Instagram': 'TikTok और Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Shorts, Upload-Post के ज़रिए TikTok और Instagram Reels पर जाते हैं: upload-post.com पर एक बार अपने अकाउंट जोड़ें, फिर उसकी API कुंजी और प्रोफ़ाइल नाम सेटिंग्स में डालें। मुफ़्त प्लान: Instagram, महीने में 10 पोस्ट; TikTok के लिए Upload-Post का पेड प्लान चाहिए। कैप्शन Short का शीर्षक और टैग से बने हैशटैग है।',
    'Add your Upload-Post API key and profile name in Settings first.': 'पहले सेटिंग्स में अपनी Upload-Post API कुंजी और प्रोफ़ाइल नाम जोड़ें।',
    'Post Short': 'Short पोस्ट करें',
    'posted': 'पोस्ट हुआ',
    'Posting… TikTok and Instagram can take a few minutes.': 'पोस्ट हो रहा है… TikTok और Instagram में कुछ मिनट लग सकते हैं।',
    'Pick TikTok, Instagram or both.': 'TikTok, Instagram या दोनों चुनें।',
    'The Short is not rendered yet.': 'Short अभी रेंडर नहीं हुआ है।',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post ने API कुंजी स्वीकार नहीं की। सेटिंग्स में जाँचें।',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post अभी भी इस पर काम कर रहा है। दोबारा पोस्ट करने से पहले Upload-Post डैशबोर्ड (अनुरोध {r}) देखें।',
    'Only Shorts can be posted to TikTok and Instagram.': 'TikTok और Instagram पर केवल Shorts पोस्ट हो सकते हैं।',
    'The agent skill file is missing. Reinstall the app.': 'एजेंट स्किल फ़ाइल नहीं मिली। ऐप दोबारा इंस्टॉल करें।',
    'Downloading a video clip': 'वीडियो क्लिप डाउनलोड हो रही है',
    'Posted to {p}: {u}': '{p} पर पोस्ट हुआ: {u}',
    'Posted to {p}': '{p} पर पोस्ट हुआ',
    'No connection to {name}. Check your internet.': '{name} से कनेक्शन नहीं। इंटरनेट जाँचें।',
    'The connection to {name} dropped.': '{name} से कनेक्शन टूट गया।',
    'The model provider is busy.': 'मॉडल प्रदाता व्यस्त है।',
    'The model provider had an error.': 'मॉडल प्रदाता में त्रुटि हुई।',
    'The model did not answer in time.': 'मॉडल ने समय पर जवाब नहीं दिया।',
    'The model stopped answering.': 'मॉडल ने जवाब देना बंद कर दिया।',
    'The model returned an empty answer.': 'मॉडल ने ख़ाली जवाब दिया।',
    '{m} Press Retry to try again.': '{m} दोबारा कोशिश के लिए “फिर से कोशिश करें” दबाएँ।',
  },
}
export default hi
```

---

## src/renderer/src/locales/id.ts

```ts
import type { Locale } from '../i18n'

const id: Locale = {
  roles: {
    producer: ['Produser', 'Merencanakan video, memeriksa setiap hasil, dan mengembalikan pekerjaan yang belum cukup bagus.'],
    researcher: ['Peneliti', 'Mencari sumber primer di web dan mengumpulkan kutipan persis beserta tautannya.'],
    writer: ['Penulis naskah', 'Menulis narasi bab demi bab, hanya dari hasil riset.'],
    factchecker: ['Pemeriksa fakta', 'Mencocokkan setiap nama, tanggal, angka, dan kutipan dengan sumbernya.'],
    storyboarder: ['Storyboarder', 'Menentukan apa yang dilihat penonton di setiap kalimat: foto, dokumen, kutipan, peta, atau angka.'],
    archivist: ['Arsiparis', 'Menemukan gambar berlisensi bebas di arsip publik, memeriksanya, dan mengecek lisensinya.'],
    artist: ['Ilustrator', 'Menggambar ilustrasi yang jelas bergaya gambar di tempat yang tidak punya gambar asli, serta gambar thumbnail.'],
    narrator: ['Narator', 'Mengisi suara naskah baris demi baris.'],
    sound: ['Penata suara', 'Memilih musik dan mengatur level: suara di depan, musik pelan di belakang.'],
    editor: ['Editor video', 'Menyusun suntingan dan merender video di komputer ini.'],
    inspector: ['Kontrol kualitas', 'Melihat cuplikan gambar video jadi dan menandai frame kosong, salah ketik, dan ketidaksesuaian.'],
    packager: ['Pengemasan', 'Menulis judul, deskripsi dengan sumber, bab, tag, dan teks thumbnail.'],
  },
  stages: {
    angles: 'Sudut cerita', research: 'Riset', script: 'Naskah', factcheck: 'Cek fakta', shotlist: 'Storyboard',
    assets: 'Gambar', voice: 'Suara', render: 'Edit dan render', inspect: 'Kontrol kualitas', package: 'Pengemasan',
  },
  dict: {
    'Thinking of angles': 'Memikirkan sudut cerita', 'Searching sources': 'Mencari sumber', 'Checking the research': 'Memeriksa riset',
    'Writing the script': 'Menulis naskah', 'Reading the script': 'Membaca naskah', 'Checking facts': 'Memeriksa fakta',
    'Fixing the script': 'Memperbaiki naskah', 'Drawing the storyboard': 'Menggambar storyboard', 'Choosing the music': 'Memilih musik',
    'Rendering the video': 'Merender video', 'Rendering the Short': 'Merender Short', Done: 'Selesai', 'Checking the stills': 'Memeriksa cuplikan gambar',
    'Writing title and description': 'Menulis judul dan deskripsi', 'Looking at candidates': 'Melihat kandidat', 'Searching again': 'Mencari lagi',
    'Searching archives': 'Mencari di arsip', 'Drawing an illustration': 'Menggambar ilustrasi', 'Stopped by you': 'Dihentikan olehmu',
    'Your video is finished.': 'Videomu sudah jadi.', 'sources.md': 'sumber', research: 'riset', script: 'naskah',
    'music + levels': 'musik dan level', report: 'laporan',
    '{s} is ready for your review.': '{s}: siap kamu periksa.', '{s}: finished': '{s}: selesai', 'You approved: {s}': 'Kamu menyetujui: {s}',
    'Error: {e}': 'Galat: {e}', 'Research sent back: {r}': 'Riset dikembalikan: {r}', 'Script sent back: {r}': 'Naskah dikembalikan: {r}',
    'No illustration: {r}': 'Tanpa ilustrasi: {r}', 'Uploaded to YouTube: {u}': 'Diunggah ke YouTube: {u}', 'Images {a}/{b}': 'Gambar {a}/{b}',
    'Recording line {a}/{b}': 'Merekam baris {a}/{b}', 'Looking at frame {a}/{b}': 'Melihat frame {a}/{b}', 'Thumbnail {n}': 'Thumbnail {n}',
    '{n} fixes': '{n} perbaikan', '{n} shots': '{n} shot',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Proyek ini sudah mencapai anggarannya (${b}). Naikkan anggaran di panel proyek untuk melanjutkan.',
    'Choose an angle first.': 'Pilih sudut cerita dulu.', 'Finish the video first.': 'Selesaikan videonya dulu.',
    'Project not found.': 'Proyek tidak ditemukan.', 'This project has no Short.': 'Proyek ini tidak punya Short.', 'The video file is missing.': 'File video tidak ditemukan.',
    'Activate your licence first (Settings → Licence).': 'Aktifkan lisensimu dulu (Pengaturan → Lisensi).',
    'The free trial video is already made. Buy a licence to make more videos.': 'Video uji coba gratis sudah dibuat. Beli lisensi untuk membuat video lagi.',
    'Add your {name} key in Settings first.': 'Tambahkan dulu kunci {name} di Pengaturan.',
    'Add the address of your custom server in Settings first.': 'Tambahkan dulu alamat servermu di Pengaturan.',
    '{name} rejected the API key. Check it in Settings.': '{name} menolak kunci API. Periksa di Pengaturan.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'Saldo OpenRouter tidak cukup untuk model ini (model gambar butuh minimal $1). Isi saldo di openrouter.ai/settings/credits lalu tekan Coba lagi.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'Saldo di {name} tidak cukup untuk model ini. Isi saldo lalu tekan Coba lagi.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} menolak permintaan ini (moderasi, wilayah, atau paket). Coba model lain untuk agen ini.',
    'This model is not available on {name}. Pick another model for this agent.': 'Model ini tidak tersedia di {name}. Pilih model lain untuk agen ini.',
    '{name} error {status}: {body}': 'Galat {name} {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} tidak berjalan di komputer ini. Jalankan lalu tekan Coba lagi.',
    'No connection to {name}. Check your internet. Retrying…': 'Tidak ada koneksi ke {name}. Periksa internetmu. Mencoba lagi…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} tidak menerima pengaturan permintaan untuk model ini. Pilih model lain untuk agen ini.',
    'The connection to {name} dropped. Retrying…': 'Koneksi ke {name} terputus. Mencoba lagi…',
    '{name} rejected this key.': '{name} menolak kunci ini.', '{name} answered with error {status}.': '{name} menjawab dengan galat {status}.',
    '{name} is running.': '{name} sedang berjalan.', 'No connection to {name}.': 'Tidak ada koneksi ke {name}.', 'Key works.': 'Kunci berfungsi.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} tidak bisa membuat suara. Pilih model suara dari OpenRouter, OpenAI, atau ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} tidak bisa menggambar. Pilih model gambar dari OpenRouter, OpenAI, Google, atau xAI.',
    'The model provider is busy. Retrying…': 'Penyedia model sedang sibuk. Mencoba lagi…', 'The model provider had an error. Retrying…': 'Penyedia model mengalami galat. Mencoba lagi…',
    'Stopped.': 'Dihentikan.', 'The model did not answer in time. Retrying…': 'Model tidak menjawab tepat waktu. Mencoba lagi…',
    'The model stopped answering. Retrying…': 'Model berhenti menjawab. Mencoba lagi…', 'The model returned an empty answer. Retrying…': 'Model memberi jawaban kosong. Mencoba lagi…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'Model dua kali tidak memberi data yang bisa dipakai. Coba lagi atau pilih model lain untuk agen ini.',
    'Could not load the model list from OpenRouter.': 'Tidak bisa memuat daftar model dari OpenRouter.',
    'The voice service did not answer. Press Retry in a minute.': 'Layanan suara tidak menjawab. Tekan Coba lagi sebentar lagi.',
    'The illustrator model did not return an image.': 'Model ilustrator tidak menghasilkan gambar.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Kunci lisensi ini tidak ditemukan. Salin lagi dari pesanan Whop-mu.',
    'This licence is not active (cancelled or expired).': 'Lisensi ini tidak aktif (dibatalkan atau kedaluwarsa).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Kunci ini sudah dipakai di komputer lain. Atur ulang di pesanan Whop-mu lalu coba lagi.',
    'The licence service is busy. Try again in a minute.': 'Layanan lisensi sedang sibuk. Coba lagi sebentar lagi.', 'The licence key looks wrong.': 'Kunci lisensi tampaknya salah.',
    'This licence key is not valid.': 'Kunci lisensi ini tidak valid.', 'No connection to the licence service. Check your internet.': 'Tidak ada koneksi ke layanan lisensi. Periksa internetmu.',
    'Licence activated. Thank you!': 'Lisensi aktif. Terima kasih!', 'Developer build: no licence needed.': 'Versi pengembang: tidak perlu lisensi.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'Unggahan YouTube belum diatur: tambahkan klien OAuth Google di Pengaturan → YouTube.',
    'YouTube access expired. Connect your channel again.': 'Akses YouTube kedaluwarsa. Hubungkan kanalmu lagi.', 'Connect your YouTube channel first.': 'Hubungkan kanal YouTube-mu dulu.',
    'Google sign-in was cancelled.': 'Masuk dengan Google dibatalkan.', 'Google sign-in timed out. Try again.': 'Waktu masuk dengan Google habis. Coba lagi.',
    'Google sign-in failed: {e}': 'Gagal masuk dengan Google: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google tidak memberi akses permanen. Hapus aplikasi di myaccount.google.com/permissions lalu hubungkan lagi.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'Kuota unggahan harian YouTube sudah habis. Coba lagi besok, atau tambahkan klien Google sendiri di Pengaturan → YouTube.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Kanalmu sudah mencapai batas unggahan harian di YouTube. Coba lagi besok.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Akun Google ini belum punya kanal YouTube. Buat di youtube.com lalu coba lagi.',
    'YouTube refused the upload ({r}).': 'YouTube menolak unggahan ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube tidak memulai unggahan. Coba lagi.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'Koneksi ke YouTube terus terputus. Periksa internetmu dan tekan Unggah lagi.',
    'YouTube did not confirm the upload.': 'YouTube tidak mengonfirmasi unggahan.', 'Thumbnail file is missing.': 'File thumbnail tidak ditemukan.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube tidak menerima thumbnail kustom: verifikasi kanalmu lewat telepon di youtube.com/verify lalu pasang di YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'Thumbnail tidak terunggah ({n}). Pasang di YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'Thumbnail tidak terunggah. Pasang di YouTube Studio.',
    'Something went wrong': 'Terjadi kesalahan', 'AI video team': 'Tim video AI', '+ New video': '+ Video baru', 'No projects yet.': 'Belum ada proyek.',
    '⚙ Settings': '⚙ Pengaturan', 'Waiting for you: {s}': 'Menunggumu: {s}', 'Waiting for you': 'Menunggumu', 'Not started': 'Belum dimulai', Working: 'Sedang bekerja',
    Paused: 'Dijeda', Finished: 'Selesai', 'Needs attention': 'Perlu perhatian', 'Review now': 'Periksa sekarang', '■ Stop': '■ Berhenti', '▶ Start': '▶ Mulai',
    '↻ Retry': '↻ Coba lagi', '▶ Continue': '▶ Lanjutkan', 'Open folder': 'Buka folder', 'Team log': 'Log tim',
    'Press Start and watch the team work.': 'Tekan Mulai dan lihat tim bekerja.', 'Quality check': 'Kontrol kualitas', Studio: 'Studio',
    Status: 'Status', 'Spent on this project': 'Terpakai di proyek ini', 'Default: {m}': 'Bawaan: {m}',
    '${a} in / ${b} out per 1M tokens': '${a} masuk / ${b} keluar per 1 juta token',
    'Works on this computer, no model costs.': 'Bekerja di komputer ini, tanpa biaya model.',
    'Live output': 'Keluaran langsung', 'Nothing yet.': 'Belum ada apa-apa.', idle: 'siaga', thinking: 'bekerja', waiting: 'menunggu', done: 'selesai', error: 'galat',
    'Create a project to put the team to work': 'Buat proyek agar tim mulai bekerja', Project: 'Proyek', 'of {m}': 'dari {m}', Balance: 'Saldo',
    'Spent on this project / budget': 'Terpakai di proyek ini / anggaran', 'OpenRouter balance': 'Saldo OpenRouter', 'You approve this step': 'Langkah ini kamu yang menyetujui',
    'runs on this PC': 'berjalan di PC ini', '(free)': '(gratis)', Error: 'Galat', Video: 'Video',
    'Updating to {v}… {p}%': 'Memperbarui ke {v}… {p}%', 'Version {v} is ready': 'Versi {v} siap', 'Restart to update': 'Mulai ulang untuk memperbarui',
    'Free trial: 1 video': 'Uji coba gratis: 1 video', 'Free trial used': 'Uji coba gratis sudah dipakai', 'Buy a licence': 'Beli lisensi', 'Enter licence key': 'Masukkan kunci lisensi',
    Provider: 'Penyedia', Model: 'Model', 'Choose a model': 'Pilih model', 'Model name': 'Nama model',
    'Connect more providers in Settings to see them here.': 'Hubungkan penyedia lain di Pengaturan agar muncul di sini.',
    Voice: 'Suara', 'Choose a voice': 'Pilih suara', Listen: 'Dengarkan', '{n} voices. A preview costs a fraction of a cent.': '{n} suara. Satu pratinjau hanya menghabiskan sebagian kecil sen.',
    'Hello! This is how I will narrate your video.': 'Halo! Begini caraku menarasikan videomu.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo butuh model yang bisa mencari di web: Perplexity, langsung atau lewat OpenRouter.',
    'AI providers': 'Penyedia AI', Narrator: 'Narator', Other: 'Lainnya', Text: 'Teks', Vision: 'Penglihatan', 'Web search': 'Pencarian web', Images: 'Gambar',
    'not connected': 'belum terhubung', 'not set': 'belum diatur', 'on this computer': 'di komputer ini', 'API key': 'Kunci API',
    'API key (if the server needs one)': 'Kunci API (jika server memintanya)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Berjalan di komputer ini, tanpa kunci. Pasang, unduh model di dalamnya, dan biarkan tetap berjalan.',
    Download: 'Unduh', 'Get a key': 'Dapatkan kunci', 'Remove key': 'Hapus kunci', Check: 'Periksa', 'Use for the whole team': 'Pakai untuk seluruh tim',
    '{n} agents now use {p}.': '{n} agen sekarang memakai {p}.', 'Team models reset to defaults': 'Model tim dikembalikan ke bawaan',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Kunci disimpan terenkripsi di komputer ini. Kamu membayar setiap penyedia secara langsung. OpenRouter saja sudah mencakup semua agen; penyedia lain mencakup sebagian tim, dan bisa dicampur per agen.',
    'Connect an AI provider in Settings first.': 'Hubungkan penyedia AI di Pengaturan dulu.',
    'New video': 'Video baru', Topic: 'Topik', "e.g. Why the Titanic's lookouts had no binoculars": 'mis. Mengapa pengintai Titanic tidak punya teropong',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Niche apa saja: sejarah, sains, bisnis, alam, teknologi. Tim akan mengusulkan 3 sudut cerita.',
    'Length: {n} min': 'Durasi: {n} menit', 'Narration language': 'Bahasa narasi', Audience: 'Penonton', Tone: 'Nada',
    'Also make a vertical Short from the opening': 'Buat juga Short vertikal dari pembukaan', 'Budget limit for this video (USD)': 'Batas anggaran video ini (USD)',
    'Estimated model cost': 'Perkiraan biaya model', 'plus voice. AI illustrations only if archives have no picture.': 'ditambah suara. Ilustrasi AI hanya jika arsip tidak punya gambar.',
    'Start the team': 'Jalankan tim', 'Describe the topic in a few words.': 'Jelaskan topiknya dalam beberapa kata.',
    'Curious adults who like history and true stories': 'Orang dewasa yang penasaran dan suka sejarah serta kisah nyata', 'Calm, serious documentary': 'Dokumenter yang tenang dan serius',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Uji coba gratis: satu video hingga 3 menit, dengan tanda kecil "Made with The Smartest Cat AI".',
    'Nothing to review': 'Tidak ada yang perlu diperiksa', 'The team will ask you when a step needs your decision.': 'Tim akan memanggilmu saat ada langkah yang butuh keputusanmu.',
    'Choose the angle': 'Pilih sudut cerita', 'Maya the producer suggests three ways to tell this story.': 'Maya sang produser mengusulkan tiga cara menceritakan kisah ini.',
    'Or write your own title (optional)': 'Atau tulis judulmu sendiri (opsional)', 'Your own title and angle': 'Judul dan sudut ceritamu sendiri', 'New ideas': 'Ide lain',
    'Use this angle': 'Pakai sudut ini', 'Review the script': 'Periksa naskah',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} kata, sekitar {m} menit. Omar si pemeriksa fakta menemukan {n} masalah; Lena memperbaikinya (ditandai hijau). Ubah apa saja, lalu setujui.',
    'What was fixed': 'Yang diperbaiki', 'Fix: {f}': 'Perbaikan: {f}', Hook: 'Pembuka', 'Chapter {n}: {t}': 'Bab {n}: {t}', Ending: 'Penutup',
    'Rewrite from scratch': 'Tulis ulang dari awal', 'Approve script': 'Setujui naskah', 'Review the images': 'Periksa gambar',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam menemukannya di arsip gratis, masing-masing dengan lisensinya. Ganti gambar mana pun dengan pencarian baru, atau minta Kai membuat ilustrasi (diberi label AI di layar).',
    'no image': 'tanpa gambar', 'text card': 'kartu teks', 'working…': 'sedang bekerja…', Search: 'Cari', AI: 'AI',
    'Approve images and record the voice': 'Setujui gambar dan rekam suara', 'loading…': 'memuat…', 'Final review': 'Pemeriksaan akhir',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Tonton video sebelum dipublikasikan. Semuanya tersimpan di folder proyek.',
    'Title options': 'Pilihan judul', Description: 'Deskripsi', Chapters: 'Bab',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: penggunaan AI = {v}. Sumber, kredit gambar, dan kredit musik ada di out/upload.txt. Teks: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Ya (ada ilustrasi AI di video)', No: 'Tidak', 'Render again': 'Render ulang', 'Approve and finish': 'Setujui dan selesai',
    Settings: 'Pengaturan', Saved: 'Tersimpan', 'saved {h}': 'tersimpan {h}', 'Check and save': 'Periksa dan simpan',
    'Default budget per video (USD)': 'Anggaran bawaan per video (USD)',
    'Pexels key (optional, more stock photos)': 'Kunci Pexels (opsional, lebih banyak foto stok)', saved: 'tersimpan', Save: 'Simpan', 'from pexels.com/api': 'dari pexels.com/api',
    'Projects folder': 'Folder proyek', Change: 'Ubah', 'Team models': 'Model tim',
    "Click any desk in the office to change that agent's provider and model.": 'Klik meja mana pun di kantor untuk mengganti penyedia dan model agen itu.',
    'Reset all models to defaults': 'Kembalikan semua model ke bawaan', Licence: 'Lisensi', 'Active ({h})': 'Aktif ({h})', 'Not activated': 'Belum aktif',
    'Developer build': 'Versi pengembang', 'Version {v}': 'Versi {v}', 'Interface language': 'Bahasa antarmuka',
    Welcome: 'Selamat datang', 'AI provider': 'Penyedia AI', Ready: 'Siap', 'Meet your cat video team': 'Kenalan dengan tim video kucingmu',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Dua belas kucing meriset, menulis, memeriksa fakta, mencari gambar, menarasikan, menyunting, dan mengemas video dokumenter untuk YouTube. Kamu menyetujui sudut cerita, naskah, gambar, dan suntingan akhir. Video dirender di komputer ini.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Kamu memakai kunci penyedia AI-mu sendiri (OpenRouter, OpenAI, Claude, Gemini, dan lainnya) dan hanya membayar yang kamu pakai (biasanya di bawah $1 per video, ditambah suara).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Gambar berasal dari arsip gratis beserta lisensinya; ilustrasi AI selalu diberi label.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'Tim tidak pernah sengaja mengarang fakta, tetapi kamu bertanggung jawab atas apa yang kamu publikasikan. Periksa naskah dan sumbernya.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Saya menerima perjanjian lisensi dan memahami bahwa saya bertanggung jawab atas konten yang saya publikasikan.',
    Continue: 'Lanjutkan', 'Activate your licence': 'Aktifkan lisensimu', 'Paste the licence key from your Whop orders.': 'Tempel kunci lisensi dari pesanan Whop-mu.',
    'Licence key': 'Kunci lisensi', Activate: 'Aktifkan', 'Try free: 1 video': 'Coba gratis: 1 video',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Belum siap membeli? Buat satu video hingga 3 menit secara gratis. Video itu akan diberi tanda air kecil.',
    'Connect an AI provider': 'Hubungkan penyedia AI', recommended: 'disarankan', 'Create a free account at': 'Buat akun gratis di',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Isi saldo (mulai dengan $5; ilustrasi AI butuh saldo minimal $1).',
    'Create a key at': 'Buat kunci di', 'and paste it here.': 'lalu tempel di sini.', 'Check key': 'Periksa kunci',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Satu kunci OpenRouter mencakup semua agen: teks, pencarian web, gambar, dan suara. {p} mencakup sebagian tim; sisanya tetap di OpenRouter, dan kamu bisa menambah penyedia lain di Pengaturan.',
    'The team is at their desks': 'Tim sudah di meja masing-masing', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Mulai video pertamamu: beri topik, pilih durasi, dan lihat kantor bekerja.',
    'Create my first video': 'Buat video pertamaku',
    'Upload to YouTube': 'Unggah ke YouTube', 'Connect YouTube': 'Hubungkan YouTube', 'Connected: {c}': 'Terhubung: {c}', Disconnect: 'Putuskan',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Masuk dengan Google di browser dan izinkan unggahan. Aplikasi hanya menyimpan token akses yang terenkripsi di komputer ini.',
    Title: 'Judul', Tags: 'Tag', 'comma separated': 'dipisahkan koma', Visibility: 'Visibilitas', Private: 'Pribadi', Unlisted: 'Tidak publik', Public: 'Publik',
    'Schedule (optional)': 'Jadwalkan (opsional)', 'Upload video': 'Unggah video', 'Upload Short': 'Unggah Short', 'Uploading… {p}%': 'Mengunggah… {p}%',
    'Setting the thumbnail…': 'Memasang thumbnail…', 'Uploaded: {u}': 'Terunggah: {u}', 'Open on YouTube': 'Buka di YouTube', 'Already uploaded': 'Sudah diunggah',
    'AI disclosure': 'Pengungkapan AI', 'Tell YouTube the video contains realistic AI-generated content': 'Beri tahu YouTube bahwa video berisi konten realistis buatan AI',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Sampai aplikasi diverifikasi Google, YouTube membuat setiap video yang diunggah menjadi pribadi. Buka YouTube Studio dan jadikan publik di sana.',
    'Own Google client (optional)': 'Klien Google sendiri (opsional)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Untuk kuota unggahan sendiri: buat klien OAuth berjenis "Desktop app" di Google Cloud Console dengan YouTube Data API aktif, lalu tempel ID dan rahasianya di sini.',
    'Client ID': 'ID klien', 'Client secret': 'Rahasia klien', 'Use built-in client': 'Pakai klien bawaan',
    'YouTube upload needs a Google client: add one below.': 'Unggahan YouTube butuh klien Google: tambahkan di bawah.',
    'Short: title gets #Shorts': 'Short: judul diberi #Shorts',
    'Enter a budget in dollars, for example 5': 'Masukkan anggaran dalam dolar, misalnya 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'Hapus proyek "{n}" dan semua filenya? Ini tidak bisa dibatalkan.',
    'Stop the project first': 'Hentikan proyek dulu',
    'Delete': 'Hapus',
    'Team preset applied: {p}': 'Tim diterapkan: {p}',
    'Free requests left today: {r} of {l}': 'Sisa permintaan gratis hari ini: {r} dari {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Perlu kunci OpenRouter (daftar gratis).',
    'In use': 'Dipakai',
    'Use this team': 'Pakai tim ini',
    '{n} of 5000 bytes': '{n} dari 5000 byte',
    'Ready-made teams': 'Tim siap pakai',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'Tim gratis tidak perlu kredit. Model gratis memberi 50 permintaan per hari; isi ulang sekali $10 menaikkannya ke 1000.',
    'The app could not start': 'Aplikasi gagal dibuka',
    'Try again': 'Coba lagi',
    'Open the error log': 'Buka log kesalahan',
    'Free': 'Gratis',
    'Cheap': 'Hemat',
    'Best quality': 'Kualitas terbaik',
    'Every agent on a free model, $0 per video': 'Semua agen pakai model gratis, $0 per video',
    'Cheapest paid models, usually under $1 per video': 'Model berbayar termurah, biasanya di bawah $1 per video',
    'Strongest models, several times the cost': 'Model terkuat, biaya beberapa kali lipat',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Semua agen pakai model gratis: $0 per video. Perlu kunci OpenRouter gratis. Model gratis memberi 50 permintaan per hari dan video 6 menit butuh sekitar 45, jadi video yang lebih panjang bisa selesai besok (tekan Lanjutkan). Isi ulang sekali $10 di OpenRouter menaikkan batas ke 1000 per hari. Sumber diambil dari Wikipedia.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'Tim bawaan: model berbayar termurah yang mengerjakan tiap tugas dengan baik, pencarian web dengan Perplexity. Biasanya di bawah $1 per video.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Model terkuat untuk menulis dan memeriksa, pencarian web lebih dalam, suara lebih alami. Biayanya beberapa kali tim hemat.',
    'Reading Wikipedia': 'Membaca Wikipedia',
    'Reading the articles': 'Membaca artikel',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'Batas model gratis hari ini sudah habis (OpenRouter memberi 50 permintaan gratis per hari, atau 1000 setelah isi ulang sekali $10). Tekan Lanjutkan besok: tim melanjutkan dari tempat berhenti.',
    'Write a topic first.': 'Tulis topik dulu.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'Wikipedia terlalu sedikit membahas topik ini. Sebut orang, tempat, atau peristiwa tertentu, atau beri Theo model dengan pencarian web (Perplexity) di Pengaturan.',
    'Stop the running project first, then change the folder.': 'Hentikan proyek yang berjalan dulu, lalu ganti folder.',
    'Unknown video.': 'Video tidak dikenal.',
    'Unknown stage.': 'Tahap tidak dikenal.',
    'File not found.': 'File tidak ditemukan.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'Proyek mencapai anggarannya (${b}). Naikkan anggaran (tombol $ di samping Berhenti) lalu tekan Lanjutkan.',
    'Budget: ${b}': 'Anggaran: ${b}',
    'Write a title first.': 'Tulis judul dulu.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Beberapa agen memakai penyedia tanpa kunci: {list}. Tambahkan kunci di Pengaturan → Penyedia AI, atau pilih tim siap pakai.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'Deskripsi terlalu panjang untuk YouTube: {n} dari 5000 byte (huruf di luar alfabet Latin dihitung 2-3 byte). Pendekkan teks di atas kredit.',
    'Pick a folder on this computer.': 'Pilih folder di komputer ini.',
    'The server address must start with http:// or https://': 'Alamat server harus diawali http:// atau https://',
    'Free limit used up. Continues by itself at {time}': 'Batas gratis habis. Lanjut sendiri pukul {time}',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Timeline siap: buka file .xml di DaVinci Resolve atau Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Timeline untuk DaVinci Resolve atau Premiere Pro',
    'Export for editing': 'Ekspor untuk diedit',
    'Find topics people search for': 'Cari topik yang dicari orang',
    'Also make vertical Shorts': 'Buat juga Shorts vertikal',
    'How many': 'Berapa',
    'The first Short is cut from the opening, the others from the chapters.': 'Short pertama dari pembuka, sisanya dari bab-bab.',
    'Estimated cost': 'Perkiraan biaya',
    'Estimated cost of {n} videos': 'Perkiraan biaya {n} video',
    '{r} model requests': '{r} permintaan model',
    '{f} of them to free models': '{f} di antaranya ke model gratis',
    'Fits in today\'s free limit ({l} left).': 'Cukup dengan batas gratis hari ini (sisa {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'Batas gratis hari ini tidak cukup (sisa {l}): tim berhenti sejenak dan lanjut sendiri setelah reset, total sekitar {d} hari.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Kasar: biaya sebenarnya tergantung topik. Gambar AI hanya jika arsip tidak punya apa-apa.',
    'Queue': 'Antrean',
    'Write at least one topic (one per line).': 'Tulis setidaknya satu topik (satu per baris).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Tulis beberapa topik dan biarkan tim bekerja, malam hari juga. Dalam mode autopilot produser memakai sudut pertama dan tim menyetujui pemeriksaannya sendiri; Anda memeriksa video jadi sebelum terbit. Aplikasi harus tetap terbuka; komputer tidak akan tidur selama antrean berjalan.',
    'The queue needs an active licence.': 'Antrean memerlukan lisensi aktif.',
    'Topics, one per line': 'Topik, satu per baris',
    'Add to the queue': 'Tambahkan ke antrean',
    'Open': 'Buka',
    'The queue is empty.': 'Antrean kosong.',
    'Remove finished': 'Hapus yang selesai',
    'Pause after this video': 'Jeda setelah video ini',
    '▶ Start the queue': '▶ Mulai antrean',
    'Write a word or a name first.': 'Tulis dulu sebuah kata atau nama.',
    'Added to the queue: {n}': 'Ditambahkan ke antrean: {n}',
    'Find topics': 'Cari topik',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'Apa yang benar-benar diketik orang di pencarian YouTube, dari saran pencarian YouTube sendiri. Tulis seseorang, peristiwa, tempat, atau subjek; produser mengubah frasa yang paling dicari menjadi topik video (satu permintaan model).',
    'Word or name': 'Kata atau nama',
    'e.g. Titanic, Napoleon, Chernobyl': 'mis. Titanic, Napoleon, Chernobyl',
    'Make this video': 'Buat video ini',
    'What people search ({n})': 'Yang dicari orang ({n})',
    'Add {n} to the queue': 'Tambahkan {n} ke antrean',
    'Which version to upload': 'Versi mana yang diunggah',
    'Original': 'Asli',
    'Add the translated titles and descriptions ({l})': 'Tambahkan judul dan deskripsi terjemahan ({l})',
    'Other languages': 'Bahasa lain',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'Video yang sama untuk penonton berbahasa lain: penulis menerjemahkan naskah dan teks di layar, narator merekamnya, editor merender video terpisah dengan Shorts, teks, thumbnail, judul, dan deskripsinya sendiri. Gambarnya tetap sama.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Sekitar {r} permintaan per bahasa ({l} baris suara dan 1 terjemahan).',
    'They count against the free daily limit.': 'Ini dihitung dalam batas gratis harian.',
    'Make {n} versions': 'Buat {n} versi',
    'Channel look': 'Tampilan kanal',
    'Voice ready: {l}': 'Suara siap: {l}',
    'Free voice on this computer (Piper)': 'Suara gratis di komputer ini (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Narasi dibuat di komputer Anda: gratis, tanpa batas harian, bekerja tanpa internet setelah unduhan pertama. Terdengar lebih sederhana daripada suara online. Dengan tim gratis menghemat sekitar 50 permintaan gratis per video. Hanya suara yang lisensinya mengizinkan video bermonetisasi yang ditawarkan.',
    'downloaded': 'terunduh',
    'Download {mb} MB': 'Unduh {mb} MB',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Bahasa narasi lain belum punya suara gratis berlisensi komersial: video dalam bahasa itu memakai narator online.',
    'Back to the default narrator': 'Kembali ke narator bawaan',
    'Use the free voice on this computer': 'Pakai suara gratis di komputer ini',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'Tampilan kanal Anda di setiap video dan thumbnail baru: logo, warna, font judul, intro pendek, dan kartu akhir. Video yang sudah dirender tidak berubah sampai dirender ulang.',
    'Channel name': 'Nama kanal',
    'shown in the intro and on the end card': 'tampil di intro dan kartu akhir',
    'Accent colour': 'Warna aksen',
    'Headline font': 'Font judul',
    'Bold poster (Anton)': 'Poster tebal (Anton)',
    'Classic serif (Playfair)': 'Serif klasik (Playfair)',
    'No logo': 'Tanpa logo',
    'Change logo': 'Ganti logo',
    'Choose logo': 'Pilih logo',
    'Remove': 'Hapus',
    'PNG with a transparent background looks best.': 'PNG dengan latar transparan paling bagus.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Intro: 2 detik dengan logo dan nama kanal sebelum video',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Kartu akhir: 5 detik dengan nama kanal dan Subscribe (pasang tombol layar akhir YouTube di atasnya lewat Studio)',
    'Small logo in the corner of the video and the thumbnail': 'Logo kecil di sudut video dan thumbnail',
    'The free limit has reset: continuing': 'Batas gratis sudah direset: melanjutkan',
    'This language version is not finished yet.': 'Versi bahasa ini belum selesai.',
    'Autopilot approved: {s}': 'Autopilot menyetujui: {s}',
    'No voice on this computer for {l}: using {m}': 'Tidak ada suara di komputer ini untuk {l}: memakai {m}',
    'Other languages need a licence.': 'Bahasa lain memerlukan lisensi.',
    'Version ready: {l}': 'Versi siap: {l}',
    'Translating into {l}': 'Menerjemahkan ke {l}',
    'Rendering Short {k}/{n}': 'Merender Short {k}/{n}',
    'Wait until the team has finished.': 'Tunggu sampai tim selesai.',
    'Export: scene {k}/{n}': 'Ekspor: adegan {k}/{n}',
    'Edit timeline exported: {f}': 'Timeline diekspor: {f}',
    'The queue needs an active licence (Settings → Licence).': 'Antrean memerlukan lisensi aktif (Pengaturan → Lisensi).',
    'The logo file is too big (over 8 MB).': 'File logo terlalu besar (lebih dari 8 MB).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube tidak punya saran untuk kata ini. Coba kata yang lebih pendek atau umum.',
    'Downloading {l}: {p}%': 'Mengunduh {l}: {p}%',
    'the voice engine': 'mesin suara',
    'The download was incomplete. Try again.': 'Unduhan tidak lengkap. Coba lagi.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'Suara gratis di komputer ini belum bisa {l}. Pilih narator lain di Pengaturan.',
    'The voice engine download did not match its checksum. Try again.': 'Unduhan mesin suara tidak cocok dengan checksum. Coba lagi.',
    'The voice engine could not be unpacked.': 'Mesin suara tidak bisa diekstrak.',
    'The voice download did not match its checksum. Try again.': 'Unduhan suara tidak cocok dengan checksum. Coba lagi.',
    'The voice on this computer failed: {e}': 'Suara di komputer ini gagal: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'Batas model gratis hari ini habis (OpenRouter memberi 50 permintaan gratis per hari, atau 1000 setelah isi ulang sekali $10). Tim lanjut sendiri saat batas direset, jika aplikasi terbuka.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Semua agen pakai model gratis: $0 per video. Perlu kunci OpenRouter gratis. Model gratis memberi 50 permintaan per hari (1000 per hari setelah isi ulang sekali $10 di OpenRouter). Video 6 menit butuh sekitar 80, jadi dengan 50 per hari ia berhenti sejenak dan selesai sendiri besoknya; dengan suara gratis di komputer ini (Piper) butuh sekitar 30. Sumber diambil dari Wikipedia.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya sedang mengubah pencarian menjadi topik video. Model gratis bisa butuh semenit.',
    'Finding topics': 'Mencari topik',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: teks besar kata demi kata, kata yang diucapkan diberi warna aksen',
    'Pixabay key (optional, more stock video)': 'Kunci Pixabay (opsional, lebih banyak video stok)',
    'from pixabay.com/api/docs': 'dari pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Klip video stok Pexels dan Pixabay untuk adegan yang tak lekang waktu (laut, langit, api, pemandangan); tidak untuk orang atau peristiwa tertentu. Perlu kunci Pexels atau Pixabay dan tim yang bisa melihat gambar.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Kunci Upload-Post (opsional, mengunggah Shorts ke TikTok dan Instagram)',
    'from app.upload-post.com → API Keys': 'dari app.upload-post.com → API Keys',
    'profile name': 'nama profil',
    'AI agents (Claude Code and others)': 'Agen AI (Claude Code dan lainnya)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Skrip dan agen AI bisa memasukkan video ke antrean: SmartestCatAI.exe --make "topik" --minutes 6 --language English --shorts 2. Berikan file skill ke agen Anda agar ia tahu cara menjalankan aplikasi dan letak file yang sudah jadi.',
    'Show the skill file': 'Tampilkan file skill',
    'TikTok and Instagram': 'TikTok dan Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Shorts dikirim ke TikTok dan Instagram Reels lewat Upload-Post: hubungkan akun Anda sekali di upload-post.com, lalu tempel kunci API dan nama profilnya di Pengaturan. Paket gratis: Instagram, 10 posting per bulan; TikTok perlu paket berbayar Upload-Post. Keterangannya adalah judul Short dengan tagar dari tag.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Tambahkan dulu kunci API Upload-Post dan nama profil di Pengaturan.',
    'Post Short': 'Unggah Short',
    'posted': 'terunggah',
    'Posting… TikTok and Instagram can take a few minutes.': 'Mengunggah… TikTok dan Instagram bisa butuh beberapa menit.',
    'Pick TikTok, Instagram or both.': 'Pilih TikTok, Instagram, atau keduanya.',
    'The Short is not rendered yet.': 'Short belum dirender.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post tidak menerima kunci API. Periksa di Pengaturan.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post masih memprosesnya. Periksa dasbor Upload-Post (permintaan {r}) sebelum mengunggah lagi.',
    'Only Shorts can be posted to TikTok and Instagram.': 'Hanya Shorts yang bisa diunggah ke TikTok dan Instagram.',
    'The agent skill file is missing. Reinstall the app.': 'File skill agen tidak ada. Pasang ulang aplikasi.',
    'Downloading a video clip': 'Mengunduh klip video',
    'Posted to {p}: {u}': 'Diunggah ke {p}: {u}',
    'Posted to {p}': 'Diunggah ke {p}',
    'No connection to {name}. Check your internet.': 'Tidak ada koneksi ke {name}. Periksa internetmu.',
    'The connection to {name} dropped.': 'Koneksi ke {name} terputus.',
    'The model provider is busy.': 'Penyedia model sedang sibuk.',
    'The model provider had an error.': 'Penyedia model mengalami galat.',
    'The model did not answer in time.': 'Model tidak menjawab tepat waktu.',
    'The model stopped answering.': 'Model berhenti menjawab.',
    'The model returned an empty answer.': 'Model memberi jawaban kosong.',
    '{m} Press Retry to try again.': '{m} Tekan “Coba lagi” untuk mencoba lagi.',
  },
}
export default id
```

---

## src/renderer/src/locales/it.ts

```ts
import type { Locale } from '../i18n'

const it: Locale = {
  roles: {
    producer: ['Produttrice', 'Pianifica il video, controlla ogni risultato e rimanda indietro il lavoro se non è abbastanza buono.'],
    researcher: ['Ricercatore', 'Cerca fonti primarie sul web e raccoglie citazioni esatte con i link.'],
    writer: ['Sceneggiatrice', 'Scrive la narrazione capitolo per capitolo, solo dalla ricerca.'],
    factchecker: ['Fact-checker', 'Controlla ogni nome, data, numero e citazione sulle fonti.'],
    storyboarder: ['Storyboarder', 'Decide cosa vede lo spettatore a ogni frase: foto, documento, citazione, mappa o numero.'],
    archivist: ['Archivista', 'Trova immagini con licenza libera negli archivi pubblici, le esamina e controlla la licenza.'],
    artist: ['Illustratore', 'Disegna illustrazioni chiaramente stilizzate dove non esiste un’immagine reale, e la grafica della miniatura.'],
    narrator: ['Narratore', 'Registra la voce del copione riga per riga.'],
    sound: ['Fonica', 'Sceglie la musica e regola i livelli: voce sopra, musica bassa sotto.'],
    editor: ['Montatore', 'Monta il video e lo renderizza su questo computer.'],
    inspector: ['Controllo qualità', 'Guarda fotogrammi del video finito e segnala fotogrammi vuoti, refusi e incongruenze.'],
    packager: ['Confezione', 'Scrive titoli, descrizione con fonti, capitoli, tag e il testo della miniatura.'],
  },
  stages: {
    angles: 'Taglio', research: 'Ricerca', script: 'Copione', factcheck: 'Verifica', shotlist: 'Storyboard',
    assets: 'Immagini', voice: 'Voce', render: 'Montaggio e render', inspect: 'Controllo qualità', package: 'Confezione',
  },
  dict: {
    'Thinking of angles': 'Penso a dei tagli', 'Searching sources': 'Cerco le fonti', 'Checking the research': 'Controllo la ricerca',
    'Writing the script': 'Scrivo il copione', 'Reading the script': 'Leggo il copione', 'Checking facts': 'Verifico i fatti',
    'Fixing the script': 'Correggo il copione', 'Drawing the storyboard': 'Disegno lo storyboard', 'Choosing the music': 'Scelgo la musica',
    'Rendering the video': 'Renderizzo il video', 'Rendering the Short': 'Renderizzo lo Short', Done: 'Fatto', 'Checking the stills': 'Controllo i fotogrammi',
    'Writing title and description': 'Scrivo titolo e descrizione', 'Looking at candidates': 'Guardo le candidate', 'Searching again': 'Cerco di nuovo',
    'Searching archives': 'Cerco negli archivi', 'Drawing an illustration': 'Disegno un’illustrazione', 'Stopped by you': 'Fermato da te',
    'Your video is finished.': 'Il tuo video è pronto.', 'sources.md': 'fonti', research: 'ricerca', script: 'copione',
    'music + levels': 'musica e livelli', report: 'rapporto',
    '{s} is ready for your review.': '{s}: pronto per la tua revisione.', '{s}: finished': '{s}: completato', 'You approved: {s}': 'Hai approvato: {s}',
    'Error: {e}': 'Errore: {e}', 'Research sent back: {r}': 'Ricerca rimandata indietro: {r}', 'Script sent back: {r}': 'Copione rimandato indietro: {r}',
    'No illustration: {r}': 'Nessuna illustrazione: {r}', 'Uploaded to YouTube: {u}': 'Caricato su YouTube: {u}', 'Images {a}/{b}': 'Immagini {a}/{b}',
    'Recording line {a}/{b}': 'Registro la riga {a}/{b}', 'Looking at frame {a}/{b}': 'Guardo il fotogramma {a}/{b}', 'Thumbnail {n}': 'Miniatura {n}',
    '{n} fixes': '{n} correzioni', '{n} shots': '{n} inquadrature',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Questo progetto ha raggiunto il budget (${b}). Aumentalo nel pannello del progetto per continuare.',
    'Choose an angle first.': 'Scegli prima un taglio.', 'Finish the video first.': 'Finisci prima il video.',
    'Project not found.': 'Progetto non trovato.', 'This project has no Short.': 'Questo progetto non ha uno Short.', 'The video file is missing.': 'Il file video non c’è.',
    'Activate your licence first (Settings → Licence).': 'Attiva prima la licenza (Impostazioni → Licenza).',
    'The free trial video is already made. Buy a licence to make more videos.': 'Il video di prova gratuito è già stato fatto. Acquista una licenza per fare altri video.',
    'Add your {name} key in Settings first.': 'Aggiungi prima la tua chiave {name} nelle Impostazioni.',
    'Add the address of your custom server in Settings first.': 'Aggiungi prima l’indirizzo del tuo server nelle Impostazioni.',
    '{name} rejected the API key. Check it in Settings.': '{name} ha rifiutato la chiave API. Controllala nelle Impostazioni.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'Credito OpenRouter insufficiente per questo modello (i modelli di immagini richiedono almeno $1). Ricarica su openrouter.ai/settings/credits e premi Riprova.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'Credito insufficiente su {name} per questo modello. Ricarica e premi Riprova.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} ha rifiutato la richiesta (moderazione, regione o piano). Prova un altro modello per questo agente.',
    'This model is not available on {name}. Pick another model for this agent.': 'Questo modello non è disponibile su {name}. Scegli un altro modello per questo agente.',
    '{name} error {status}: {body}': 'Errore {name} {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} non è avviato su questo computer. Avvialo e premi Riprova.',
    'No connection to {name}. Check your internet. Retrying…': 'Nessuna connessione a {name}. Controlla internet. Riprovo…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} non ha accettato i parametri per questo modello. Scegli un altro modello per questo agente.',
    'The connection to {name} dropped. Retrying…': 'La connessione a {name} si è interrotta. Riprovo…',
    '{name} rejected this key.': '{name} ha rifiutato questa chiave.', '{name} answered with error {status}.': '{name} ha risposto con l’errore {status}.',
    '{name} is running.': '{name} è avviato.', 'No connection to {name}.': 'Nessuna connessione a {name}.', 'Key works.': 'La chiave funziona.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} non sa generare la voce. Scegli un modello vocale di OpenRouter, OpenAI o ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} non sa disegnare immagini. Scegli un modello di immagini di OpenRouter, OpenAI, Google o xAI.',
    'The model provider is busy. Retrying…': 'Il fornitore del modello è occupato. Riprovo…', 'The model provider had an error. Retrying…': 'Il fornitore del modello ha avuto un errore. Riprovo…',
    'Stopped.': 'Fermato.', 'The model did not answer in time. Retrying…': 'Il modello non ha risposto in tempo. Riprovo…',
    'The model stopped answering. Retrying…': 'Il modello ha smesso di rispondere. Riprovo…', 'The model returned an empty answer. Retrying…': 'Il modello ha dato una risposta vuota. Riprovo…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'Il modello non ha dato dati utilizzabili per due volte. Riprova o scegli un altro modello per questo agente.',
    'Could not load the model list from OpenRouter.': 'Impossibile caricare l’elenco dei modelli da OpenRouter.',
    'The voice service did not answer. Press Retry in a minute.': 'Il servizio vocale non ha risposto. Premi Riprova tra un minuto.',
    'The illustrator model did not return an image.': 'Il modello dell’illustratore non ha restituito nessuna immagine.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Chiave di licenza non trovata. Copiala di nuovo dai tuoi ordini Whop.',
    'This licence is not active (cancelled or expired).': 'Questa licenza non è attiva (annullata o scaduta).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Questa chiave è già usata su un altro computer. Reimpostala nei tuoi ordini Whop e riprova.',
    'The licence service is busy. Try again in a minute.': 'Il servizio licenze è occupato. Riprova tra un minuto.', 'The licence key looks wrong.': 'La chiave di licenza sembra sbagliata.',
    'This licence key is not valid.': 'Questa chiave di licenza non è valida.', 'No connection to the licence service. Check your internet.': 'Nessuna connessione al servizio licenze. Controlla internet.',
    'Licence activated. Thank you!': 'Licenza attivata. Grazie!', 'Developer build: no licence needed.': 'Versione per sviluppatori: nessuna licenza necessaria.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'Il caricamento su YouTube non è configurato: aggiungi un client OAuth Google in Impostazioni → YouTube.',
    'YouTube access expired. Connect your channel again.': 'L’accesso a YouTube è scaduto. Ricollega il tuo canale.', 'Connect your YouTube channel first.': 'Collega prima il tuo canale YouTube.',
    'Google sign-in was cancelled.': 'L’accesso con Google è stato annullato.', 'Google sign-in timed out. Try again.': 'L’accesso con Google è scaduto. Riprova.',
    'Google sign-in failed: {e}': 'Accesso con Google non riuscito: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google non ha concesso un accesso permanente. Rimuovi l’app su myaccount.google.com/permissions e ricollegati.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'La quota giornaliera di caricamenti YouTube è esaurita. Riprova domani o aggiungi un tuo client Google in Impostazioni → YouTube.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Il tuo canale ha raggiunto il limite giornaliero di caricamenti su YouTube. Riprova domani.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Questo account Google non ha ancora un canale YouTube. Creane uno su youtube.com e riprova.',
    'YouTube refused the upload ({r}).': 'YouTube ha rifiutato il caricamento ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube non ha avviato il caricamento. Riprova.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'La connessione a YouTube continuava a cadere. Controlla internet e premi di nuovo Carica.',
    'YouTube did not confirm the upload.': 'YouTube non ha confermato il caricamento.', 'Thumbnail file is missing.': 'Il file della miniatura non c’è.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube non ha accettato la miniatura personalizzata: verifica il canale per telefono su youtube.com/verify e impostala in YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'La miniatura non è stata caricata ({n}). Impostala in YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'La miniatura non è stata caricata. Impostala in YouTube Studio.',
    'Something went wrong': 'Qualcosa è andato storto', 'AI video team': 'Team video con IA', '+ New video': '+ Nuovo video', 'No projects yet.': 'Ancora nessun progetto.',
    '⚙ Settings': '⚙ Impostazioni', 'Waiting for you: {s}': 'Ti aspetta: {s}', 'Waiting for you': 'Ti aspetta', 'Not started': 'Non iniziato', Working: 'Al lavoro',
    Paused: 'In pausa', Finished: 'Completato', 'Needs attention': 'Richiede attenzione', 'Review now': 'Rivedi ora', '■ Stop': '■ Ferma', '▶ Start': '▶ Avvia',
    '↻ Retry': '↻ Riprova', '▶ Continue': '▶ Continua', 'Open folder': 'Apri cartella', 'Team log': 'Registro del team',
    'Press Start and watch the team work.': 'Premi Avvia e guarda il team al lavoro.', 'Quality check': 'Controllo qualità', Studio: 'Studio',
    Status: 'Stato', 'Spent on this project': 'Speso per questo progetto', 'Default: {m}': 'Predefinito: {m}',
    '${a} in / ${b} out per 1M tokens': '${a} input / ${b} output per 1M di token',
    'Works on this computer, no model costs.': 'Lavora su questo computer, senza costi di modelli.',
    'Live output': 'Output dal vivo', 'Nothing yet.': 'Ancora niente.', idle: 'in attesa', thinking: 'al lavoro', waiting: 'aspetta', done: 'fatto', error: 'errore',
    'Create a project to put the team to work': 'Crea un progetto per mettere al lavoro il team', Project: 'Progetto', 'of {m}': 'di {m}', Balance: 'Saldo',
    'Spent on this project / budget': 'Speso per questo progetto / budget', 'OpenRouter balance': 'Saldo OpenRouter', 'You approve this step': 'Questo passaggio lo approvi tu',
    'runs on this PC': 'gira su questo PC', '(free)': '(gratis)', Error: 'Errore', Video: 'Video',
    'Updating to {v}… {p}%': 'Aggiornamento a {v}… {p}%', 'Version {v} is ready': 'La versione {v} è pronta', 'Restart to update': 'Riavvia per aggiornare',
    'Free trial: 1 video': 'Prova gratis: 1 video', 'Free trial used': 'Prova gratis usata', 'Buy a licence': 'Acquista licenza', 'Enter licence key': 'Inserisci chiave',
    Provider: 'Fornitore', Model: 'Modello', 'Choose a model': 'Scegli un modello', 'Model name': 'Nome del modello',
    'Connect more providers in Settings to see them here.': 'Collega altri fornitori nelle Impostazioni per vederli qui.',
    Voice: 'Voce', 'Choose a voice': 'Scegli una voce', Listen: 'Ascolta', '{n} voices. A preview costs a fraction of a cent.': '{n} voci. Un’anteprima costa una frazione di centesimo.',
    'Hello! This is how I will narrate your video.': 'Ciao! Ecco come racconterò il tuo video.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo ha bisogno di un modello che cerchi sul web: Perplexity, direttamente o tramite OpenRouter.',
    'AI providers': 'Fornitori di IA', Narrator: 'Narratore', Other: 'Altro', Text: 'Testo', Vision: 'Visione', 'Web search': 'Ricerca web', Images: 'Immagini',
    'not connected': 'non collegato', 'not set': 'non impostato', 'on this computer': 'su questo computer', 'API key': 'Chiave API',
    'API key (if the server needs one)': 'Chiave API (se il server la richiede)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Gira su questo computer, senza chiave. Installalo, scarica un modello e tienilo aperto.',
    Download: 'Scarica', 'Get a key': 'Ottieni una chiave', 'Remove key': 'Rimuovi chiave', Check: 'Verifica', 'Use for the whole team': 'Usa per tutto il team',
    '{n} agents now use {p}.': '{n} agenti ora usano {p}.', 'Team models reset to defaults': 'Modelli del team ripristinati',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Le chiavi sono salvate cifrate su questo computer. Paghi ogni fornitore direttamente. Solo OpenRouter copre tutti gli agenti; gli altri fornitori coprono parte del team e puoi combinarli per agente.',
    'Connect an AI provider in Settings first.': 'Collega prima un fornitore di IA nelle Impostazioni.',
    'New video': 'Nuovo video', Topic: 'Argomento', "e.g. Why the Titanic's lookouts had no binoculars": 'es.: Perché le vedette del Titanic non avevano il binocolo',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Qualsiasi nicchia: storia, scienza, business, natura, tecnologia. Il team proporrà 3 tagli.',
    'Length: {n} min': 'Durata: {n} min', 'Narration language': 'Lingua della narrazione', Audience: 'Pubblico', Tone: 'Tono',
    'Also make a vertical Short from the opening': 'Crea anche uno Short verticale dall’inizio', 'Budget limit for this video (USD)': 'Limite di budget per questo video (USD)',
    'Estimated model cost': 'Costo stimato dei modelli', 'plus voice. AI illustrations only if archives have no picture.': 'più la voce. Illustrazioni IA solo se negli archivi non c’è un’immagine.',
    'Start the team': 'Avvia il team', 'Describe the topic in a few words.': 'Descrivi l’argomento in poche parole.',
    'Curious adults who like history and true stories': 'Adulti curiosi che amano la storia e le storie vere', 'Calm, serious documentary': 'Documentario calmo e serio',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Prova gratis: un video fino a 3 minuti, con una piccola scritta «Made with The Smartest Cat AI».',
    'Nothing to review': 'Niente da rivedere', 'The team will ask you when a step needs your decision.': 'Il team ti chiamerà quando un passaggio richiederà la tua decisione.',
    'Choose the angle': 'Scegli il taglio', 'Maya the producer suggests three ways to tell this story.': 'La produttrice Maya propone tre modi di raccontare questa storia.',
    'Or write your own title (optional)': 'Oppure scrivi il tuo titolo (facoltativo)', 'Your own title and angle': 'Il tuo titolo e taglio', 'New ideas': 'Altre idee',
    'Use this angle': 'Usa questo taglio', 'Review the script': 'Rivedi il copione',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} parole, circa {m} min. Il fact-checker Omar ha trovato {n} problemi; Lena li ha corretti (in verde). Modifica quello che vuoi e approva.',
    'What was fixed': 'Cosa è stato corretto', 'Fix: {f}': 'Correzione: {f}', Hook: 'Aggancio', 'Chapter {n}: {t}': 'Capitolo {n}: {t}', Ending: 'Finale',
    'Rewrite from scratch': 'Riscrivi da capo', 'Approve script': 'Approva copione', 'Review the images': 'Rivedi le immagini',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam le ha trovate in archivi gratuiti, ognuna con la sua licenza. Sostituisci un’immagine con una nuova ricerca o chiedi a Kai un’illustrazione (indicata a schermo come IA).',
    'no image': 'nessuna immagine', 'text card': 'cartello di testo', 'working…': 'al lavoro…', Search: 'Cerca', AI: 'IA',
    'Approve images and record the voice': 'Approva le immagini e registra la voce', 'loading…': 'caricamento…', 'Final review': 'Revisione finale',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Guarda il video prima di pubblicarlo. Tutto è salvato nella cartella del progetto.',
    'Title options': 'Proposte di titolo', Description: 'Descrizione', Chapters: 'Capitoli',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: uso dell’IA = {v}. Fonti, crediti delle immagini e della musica sono in out/upload.txt. Sottotitoli: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Sì (nel video ci sono illustrazioni IA)', No: 'No', 'Render again': 'Renderizza di nuovo', 'Approve and finish': 'Approva e concludi',
    Settings: 'Impostazioni', Saved: 'Salvato', 'saved {h}': 'salvata {h}', 'Check and save': 'Verifica e salva',
    'Default budget per video (USD)': 'Budget predefinito per video (USD)',
    'Pexels key (optional, more stock photos)': 'Chiave Pexels (facoltativa, più foto stock)', saved: 'salvata', Save: 'Salva', 'from pexels.com/api': 'da pexels.com/api',
    'Projects folder': 'Cartella dei progetti', Change: 'Cambia', 'Team models': 'Modelli del team',
    "Click any desk in the office to change that agent's provider and model.": 'Clicca su una scrivania dell’ufficio per cambiare fornitore e modello di quell’agente.',
    'Reset all models to defaults': 'Ripristina tutti i modelli', Licence: 'Licenza', 'Active ({h})': 'Attiva ({h})', 'Not activated': 'Non attivata',
    'Developer build': 'Versione per sviluppatori', 'Version {v}': 'Versione {v}', 'Interface language': 'Lingua dell’interfaccia',
    Welcome: 'Benvenuto', 'AI provider': 'Fornitore di IA', Ready: 'Pronto', 'Meet your cat video team': 'Ecco il tuo team video di gatti',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Dodici gatti fanno ricerca, scrivono, verificano i fatti, trovano immagini, narrano, montano e confezionano un video documentario per YouTube. Tu approvi il taglio, il copione, le immagini e il montaggio finale. Il video viene renderizzato su questo computer.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Usi la tua chiave di un fornitore di IA (OpenRouter, OpenAI, Claude, Gemini e altri) e paghi solo quello che usi (di solito meno di $1 a video, più la voce).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Le immagini vengono da archivi gratuiti con le loro licenze; le illustrazioni IA sono sempre indicate.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'Il team non inventa mai fatti di proposito, ma sei tu responsabile di ciò che pubblichi. Controlla copione e fonti.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Accetto il contratto di licenza e capisco di essere responsabile dei contenuti che pubblico.',
    Continue: 'Continua', 'Activate your licence': 'Attiva la licenza', 'Paste the licence key from your Whop orders.': 'Incolla la chiave di licenza dai tuoi ordini Whop.',
    'Licence key': 'Chiave di licenza', Activate: 'Attiva', 'Try free: 1 video': 'Prova gratis: 1 video',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Non sei pronto a comprare? Fai gratis un video fino a 3 minuti. Avrà una piccola filigrana.',
    'Connect an AI provider': 'Collega un fornitore di IA', recommended: 'consigliato', 'Create a free account at': 'Crea un account gratuito su',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Aggiungi credito (inizia con $5; le illustrazioni IA richiedono almeno $1).',
    'Create a key at': 'Crea una chiave su', 'and paste it here.': 'e incollala qui.', 'Check key': 'Verifica chiave',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Una sola chiave OpenRouter copre tutti gli agenti: testo, ricerca web, immagini e voce. {p} copre parte del team; il resto resta su OpenRouter e puoi aggiungere altri fornitori nelle Impostazioni.',
    'The team is at their desks': 'Il team è alle scrivanie', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Inizia il tuo primo video: dai un argomento, scegli la durata e guarda l’ufficio al lavoro.',
    'Create my first video': 'Crea il mio primo video',
    'Upload to YouTube': 'Carica su YouTube', 'Connect YouTube': 'Collega YouTube', 'Connected: {c}': 'Collegato: {c}', Disconnect: 'Scollega',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Accedi con Google nel browser e consenti i caricamenti. L’app conserva solo un token di accesso, cifrato su questo computer.',
    Title: 'Titolo', Tags: 'Tag', 'comma separated': 'separati da virgole', Visibility: 'Visibilità', Private: 'Privato', Unlisted: 'Non in elenco', Public: 'Pubblico',
    'Schedule (optional)': 'Programma (facoltativo)', 'Upload video': 'Carica video', 'Upload Short': 'Carica Short', 'Uploading… {p}%': 'Caricamento… {p}%',
    'Setting the thumbnail…': 'Imposto la miniatura…', 'Uploaded: {u}': 'Caricato: {u}', 'Open on YouTube': 'Apri su YouTube', 'Already uploaded': 'Già caricato',
    'AI disclosure': 'Dichiarazione IA', 'Tell YouTube the video contains realistic AI-generated content': 'Indica a YouTube che il video contiene contenuti realistici generati con l’IA',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Finché Google non verifica l’app, YouTube lascia privato ogni video caricato. Apri YouTube Studio e rendilo pubblico da lì.',
    'Own Google client (optional)': 'Client Google personale (facoltativo)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Per una quota di caricamenti tua: crea un client OAuth di tipo «Desktop app» in Google Cloud Console con YouTube Data API attiva e incolla qui ID e segreto.',
    'Client ID': 'ID client', 'Client secret': 'Segreto client', 'Use built-in client': 'Usa il client integrato',
    'YouTube upload needs a Google client: add one below.': 'Per caricare su YouTube serve un client Google: aggiungilo qui sotto.',
    'Short: title gets #Shorts': 'Short: al titolo si aggiunge #Shorts',
    'Enter a budget in dollars, for example 5': 'Inserisci un budget in dollari, per esempio 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'Eliminare il progetto "{n}" e tutti i suoi file? Non si può annullare.',
    'Stop the project first': 'Prima ferma il progetto',
    'Delete': 'Elimina',
    'Team preset applied: {p}': 'Squadra applicata: {p}',
    'Free requests left today: {r} of {l}': 'Richieste gratuite rimaste oggi: {r} su {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Serve una chiave OpenRouter (la registrazione è gratuita).',
    'In use': 'In uso',
    'Use this team': 'Usa questa squadra',
    '{n} of 5000 bytes': '{n} di 5000 byte',
    'Ready-made teams': 'Squadre pronte',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'La squadra gratuita non richiede crediti. I modelli gratuiti consentono 50 richieste al giorno; una ricarica unica di $10 porta il limite a 1000.',
    'The app could not start': 'L’app non è riuscita ad avviarsi',
    'Try again': 'Riprova',
    'Open the error log': 'Apri il registro degli errori',
    'Free': 'Gratis',
    'Cheap': 'Economico',
    'Best quality': 'Qualità migliore',
    'Every agent on a free model, $0 per video': 'Tutti gli agenti su modelli gratuiti, $0 a video',
    'Cheapest paid models, usually under $1 per video': 'I modelli a pagamento più economici, di solito meno di $1 a video',
    'Strongest models, several times the cost': 'I modelli più forti, costo più volte maggiore',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Tutti gli agenti su modelli gratuiti: $0 a video. Serve una chiave OpenRouter gratuita. I modelli gratuiti consentono 50 richieste al giorno e un video di 6 minuti ne usa circa 45, quindi un video più lungo può finire il giorno dopo (premi Continua). Una ricarica unica di $10 su OpenRouter porta il limite a 1000 al giorno. Le fonti vengono da Wikipedia.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'La squadra predefinita: per ogni compito il modello a pagamento più economico che lo fa bene, ricerca web con Perplexity. Di solito meno di $1 a video.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'I modelli più forti per scrivere e verificare, ricerca web più approfondita, una voce più naturale. Costa più volte la squadra economica.',
    'Reading Wikipedia': 'Leggo Wikipedia',
    'Reading the articles': 'Leggo gli articoli',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'Il limite di oggi per i modelli gratuiti è esaurito (OpenRouter dà 50 richieste gratuite al giorno, o 1000 dopo una ricarica unica di $10). Premi Continua domani: la squadra riprende da dove si è fermata.',
    'Write a topic first.': 'Prima scrivi un argomento.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'Wikipedia ha troppo poco su questo argomento. Indica una persona, un luogo o un evento preciso, oppure dai a Theo un modello con ricerca web (Perplexity) nelle Impostazioni.',
    'Stop the running project first, then change the folder.': 'Prima ferma il progetto in corso, poi cambia cartella.',
    'Unknown video.': 'Video sconosciuto.',
    'Unknown stage.': 'Fase sconosciuta.',
    'File not found.': 'File non trovato.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'Il progetto ha raggiunto il budget (${b}). Aumentalo (il pulsante $ accanto a Ferma) e premi Continua.',
    'Budget: ${b}': 'Budget: ${b}',
    'Write a title first.': 'Prima scrivi un titolo.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Alcuni agenti usano un fornitore senza chiave: {list}. Aggiungi la chiave in Impostazioni → Fornitori IA oppure scegli una squadra pronta.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'La descrizione è troppo lunga per YouTube: {n} di 5000 byte (le lettere fuori dall’alfabeto latino contano 2-3 byte). Accorcia il testo sopra i crediti.',
    'Pick a folder on this computer.': 'Scegli una cartella su questo computer.',
    'The server address must start with http:// or https://': 'L’indirizzo del server deve iniziare con http:// o https://',
    'Free limit used up. Continues by itself at {time}': 'Limite gratuito esaurito. Riprende da solo alle {time}',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Timeline pronta: apri il file .xml in DaVinci Resolve o Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Timeline per DaVinci Resolve o Premiere Pro',
    'Export for editing': 'Esporta per il montaggio',
    'Find topics people search for': 'Trova argomenti che la gente cerca',
    'Also make vertical Shorts': 'Fai anche degli Shorts verticali',
    'How many': 'Quanti',
    'The first Short is cut from the opening, the others from the chapters.': 'Il primo Short viene dall’inizio, gli altri dai capitoli.',
    'Estimated cost': 'Costo stimato',
    'Estimated cost of {n} videos': 'Costo stimato di {n} video',
    '{r} model requests': '{r} richieste ai modelli',
    '{f} of them to free models': 'di cui {f} a modelli gratuiti',
    'Fits in today\'s free limit ({l} left).': 'Rientra nel limite gratuito di oggi (ne restano {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'Il limite gratuito di oggi non basta (ne restano {l}): la squadra si ferma e riprende da sola dopo il reset, circa {d} giorni in tutto.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Indicativo: il costo reale dipende dall’argomento. Immagini IA solo dove gli archivi non hanno nulla.',
    'Queue': 'Coda',
    'Write at least one topic (one per line).': 'Scrivi almeno un argomento (uno per riga).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Scrivi più argomenti e lascia lavorare la squadra, anche di notte. In pilota automatico la produttrice sceglie il primo taglio e la squadra approva da sola le proprie verifiche; tu controlli i video finiti prima di pubblicarli. L’app deve restare aperta; il computer non va in sospensione mentre la coda lavora.',
    'The queue needs an active licence.': 'La coda richiede una licenza attiva.',
    'Topics, one per line': 'Argomenti, uno per riga',
    'Add to the queue': 'Aggiungi alla coda',
    'Open': 'Apri',
    'The queue is empty.': 'La coda è vuota.',
    'Remove finished': 'Rimuovi i completati',
    'Pause after this video': 'Pausa dopo questo video',
    '▶ Start the queue': '▶ Avvia la coda',
    'Write a word or a name first.': 'Scrivi prima una parola o un nome.',
    'Added to the queue: {n}': 'Aggiunti alla coda: {n}',
    'Find topics': 'Trova argomenti',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'Ciò che la gente scrive davvero nella ricerca di YouTube, dai suggerimenti di YouTube stesso. Scrivi una persona, un evento, un luogo o un tema; la produttrice trasforma le frasi più cercate in argomenti per video (una richiesta al modello).',
    'Word or name': 'Parola o nome',
    'e.g. Titanic, Napoleon, Chernobyl': 'es. Titanic, Napoleone, Chernobyl',
    'Make this video': 'Fai questo video',
    'What people search ({n})': 'Cosa cerca la gente ({n})',
    'Add {n} to the queue': 'Aggiungi {n} alla coda',
    'Which version to upload': 'Quale versione caricare',
    'Original': 'Originale',
    'Add the translated titles and descriptions ({l})': 'Aggiungi titoli e descrizioni tradotti ({l})',
    'Other languages': 'Altre lingue',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'Lo stesso video per chi parla altre lingue: la sceneggiatrice traduce testo e scritte, il narratore registra, il montatore crea un video a parte con i suoi Shorts, sottotitoli, miniatura, titolo e descrizione. Le immagini restano le stesse.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Circa {r} richieste per lingua ({l} battute e 1 traduzione).',
    'They count against the free daily limit.': 'Contano nel limite gratuito giornaliero.',
    'Make {n} versions': 'Crea {n} versioni',
    'Channel look': 'Stile del canale',
    'Voice ready: {l}': 'Voce pronta: {l}',
    'Free voice on this computer (Piper)': 'Voce gratuita su questo computer (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Narrazione fatta sul tuo computer: gratis, senza limite giornaliero, funziona senza internet dopo il primo download. Suona più semplice delle voci online. Con la squadra gratuita risparmia circa 50 richieste gratuite a video. Sono offerte solo voci la cui licenza consente video monetizzati.',
    'downloaded': 'scaricata',
    'Download {mb} MB': 'Scarica {mb} MB',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Le altre lingue non hanno ancora una voce gratuita con licenza commerciale: i video in quelle lingue usano il narratore online.',
    'Back to the default narrator': 'Torna al narratore predefinito',
    'Use the free voice on this computer': 'Usa la voce gratuita su questo computer',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'Lo stile del tuo canale in ogni nuovo video e miniatura: logo, colore, font dei titoli, una breve intro e una schermata finale. I video già creati non cambiano finché non li rigeneri.',
    'Channel name': 'Nome del canale',
    'shown in the intro and on the end card': 'mostrato nell’intro e nella schermata finale',
    'Accent colour': 'Colore di accento',
    'Headline font': 'Font dei titoli',
    'Bold poster (Anton)': 'Manifesto in grassetto (Anton)',
    'Classic serif (Playfair)': 'Serif classico (Playfair)',
    'No logo': 'Nessun logo',
    'Change logo': 'Cambia logo',
    'Choose logo': 'Scegli logo',
    'Remove': 'Rimuovi',
    'PNG with a transparent background looks best.': 'Un PNG con sfondo trasparente rende meglio.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Intro: 2 secondi con logo e nome del canale prima del video',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Schermata finale: 5 secondi con nome del canale e Iscriviti (metti sopra i pulsanti della schermata finale di YouTube in Studio)',
    'Small logo in the corner of the video and the thumbnail': 'Piccolo logo nell’angolo del video e della miniatura',
    'The free limit has reset: continuing': 'Il limite gratuito si è azzerato: continuo',
    'This language version is not finished yet.': 'Questa versione linguistica non è ancora pronta.',
    'Autopilot approved: {s}': 'Il pilota automatico ha approvato: {s}',
    'No voice on this computer for {l}: using {m}': 'Nessuna voce su questo computer per {l}: uso {m}',
    'Other languages need a licence.': 'Le altre lingue richiedono una licenza.',
    'Version ready: {l}': 'Versione pronta: {l}',
    'Translating into {l}': 'Traduco in {l}',
    'Rendering Short {k}/{n}': 'Creo lo Short {k}/{n}',
    'Wait until the team has finished.': 'Aspetta che la squadra finisca.',
    'Export: scene {k}/{n}': 'Esportazione: scena {k}/{n}',
    'Edit timeline exported: {f}': 'Timeline esportata: {f}',
    'The queue needs an active licence (Settings → Licence).': 'La coda richiede una licenza attiva (Impostazioni → Licenza).',
    'The logo file is too big (over 8 MB).': 'Il file del logo è troppo grande (oltre 8 MB).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube non ha suggerimenti per questa parola. Prova una parola più corta o comune.',
    'Downloading {l}: {p}%': 'Download di {l}: {p}%',
    'the voice engine': 'il motore vocale',
    'The download was incomplete. Try again.': 'Il download è incompleto. Riprova.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'La voce gratuita su questo computer non parla ancora {l}. Scegli un altro narratore nelle Impostazioni.',
    'The voice engine download did not match its checksum. Try again.': 'Il download del motore vocale non corrisponde al checksum. Riprova.',
    'The voice engine could not be unpacked.': 'Impossibile estrarre il motore vocale.',
    'The voice download did not match its checksum. Try again.': 'Il download della voce non corrisponde al checksum. Riprova.',
    'The voice on this computer failed: {e}': 'La voce su questo computer non ha funzionato: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'Il limite di oggi per i modelli gratuiti è esaurito (OpenRouter dà 50 richieste gratuite al giorno, o 1000 dopo una ricarica unica di $10). La squadra riprende da sola quando il limite si azzera, se l’app è aperta.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Tutti gli agenti su modelli gratuiti: $0 a video. Serve una chiave OpenRouter gratuita. I modelli gratuiti consentono 50 richieste al giorno (1000 al giorno dopo una ricarica unica di $10 su OpenRouter). Un video di 6 minuti ne usa circa 80, quindi con 50 al giorno si ferma e finisce da solo il giorno dopo; con la voce gratuita su questo computer (Piper) ne servono circa 30. Le fonti vengono da Wikipedia.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya sta trasformando le ricerche in argomenti per video. I modelli gratuiti possono metterci un minuto.',
    'Finding topics': 'Cerco argomenti',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: sottotitoli grandi parola per parola, la parola pronunciata nel colore d’accento',
    'Pixabay key (optional, more stock video)': 'Chiave Pixabay (facoltativa, più video stock)',
    'from pixabay.com/api/docs': 'da pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Clip video di Pexels e Pixabay per inquadrature senza tempo (mare, cielo, fuoco, paesaggi); mai per persone o eventi precisi. Serve una chiave Pexels o Pixabay e un team che vede le immagini.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Chiave Upload-Post (facoltativa, pubblica gli Shorts su TikTok e Instagram)',
    'from app.upload-post.com → API Keys': 'da app.upload-post.com → API Keys',
    'profile name': 'nome del profilo',
    'AI agents (Claude Code and others)': 'Agenti IA (Claude Code e altri)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Script e agenti IA possono mettere video in coda: SmartestCatAI.exe --make "argomento" --minutes 6 --language English --shorts 2. Dai al tuo agente il file della skill, così sa come avviare l’app e dove sono i file finiti.',
    'Show the skill file': 'Mostra il file della skill',
    'TikTok and Instagram': 'TikTok e Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Gli Shorts vanno su TikTok e Instagram Reels tramite Upload-Post: collega i tuoi account una volta su upload-post.com, poi incolla la chiave API e il nome del profilo nelle Impostazioni. Piano gratuito: Instagram, 10 post al mese; TikTok richiede un piano a pagamento di Upload-Post. La didascalia è il titolo dello Short con gli hashtag dai tag.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Aggiungi prima la chiave API di Upload-Post e il nome del profilo nelle Impostazioni.',
    'Post Short': 'Pubblica lo Short',
    'posted': 'pubblicato',
    'Posting… TikTok and Instagram can take a few minutes.': 'Pubblicazione… TikTok e Instagram possono richiedere qualche minuto.',
    'Pick TikTok, Instagram or both.': 'Scegli TikTok, Instagram o entrambi.',
    'The Short is not rendered yet.': 'Lo Short non è ancora renderizzato.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post non ha accettato la chiave API. Controllala nelle Impostazioni.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post ci sta ancora lavorando. Controlla la dashboard di Upload-Post (richiesta {r}) prima di pubblicare di nuovo.',
    'Only Shorts can be posted to TikTok and Instagram.': 'Solo gli Shorts si possono pubblicare su TikTok e Instagram.',
    'The agent skill file is missing. Reinstall the app.': 'Manca il file della skill. Reinstalla l’app.',
    'Downloading a video clip': 'Scarico un clip video',
    'Posted to {p}: {u}': 'Pubblicato su {p}: {u}',
    'Posted to {p}': 'Pubblicato su {p}',
    'No connection to {name}. Check your internet.': 'Nessuna connessione a {name}. Controlla internet.',
    'The connection to {name} dropped.': 'La connessione a {name} si è interrotta.',
    'The model provider is busy.': 'Il fornitore del modello è occupato.',
    'The model provider had an error.': 'Il fornitore del modello ha avuto un errore.',
    'The model did not answer in time.': 'Il modello non ha risposto in tempo.',
    'The model stopped answering.': 'Il modello ha smesso di rispondere.',
    'The model returned an empty answer.': 'Il modello ha dato una risposta vuota.',
    '{m} Press Retry to try again.': '{m} Premi «Riprova» per riprovare.',
  },
}
export default it
```

---

## src/renderer/src/locales/ja.ts

```ts
import type { Locale } from '../i18n'

const ja: Locale = {
  roles: {
    producer: ['プロデューサー', '動画を計画し、すべての成果を確認し、出来が足りなければやり直しを求めます。'],
    researcher: ['リサーチャー', 'ウェブで一次資料を探し、リンク付きで正確な引用を集めます。'],
    writer: ['脚本家', 'リサーチだけをもとに、ナレーションを章ごとに書きます。'],
    factchecker: ['ファクトチェッカー', '名前、日付、数字、引用をひとつずつ資料と照らし合わせます。'],
    storyboarder: ['絵コンテ担当', '各文で視聴者が見るもの（写真、文書、引用、地図、数字）を決めます。'],
    archivist: ['アーキビスト', '公開アーカイブから自由ライセンスの画像を探し、内容とライセンスを確認します。'],
    artist: ['イラストレーター', '実際の画像がない場面に明らかにイラストとわかる絵を描き、サムネイルの絵も描きます。'],
    narrator: ['ナレーター', '台本を一行ずつ読み上げます。'],
    sound: ['サウンドミキサー', '音楽を選び、音量を整えます。声は前に、音楽は控えめに。'],
    editor: ['編集者', '編集を組み立て、このパソコンで動画をレンダリングします。'],
    inspector: ['品質チェック', '完成した動画の静止画を見て、空のコマ、誤字、食い違いを指摘します。'],
    packager: ['パッケージ担当', 'タイトル、出典付きの説明文、チャプター、タグ、サムネイルの文字を書きます。'],
  },
  stages: {
    angles: '切り口', research: 'リサーチ', script: '台本', factcheck: 'ファクトチェック', shotlist: '絵コンテ',
    assets: '画像', voice: 'ナレーション', render: '編集とレンダリング', inspect: '品質チェック', package: 'パッケージ',
  },
  dict: {
    'Thinking of angles': '切り口を考えています', 'Searching sources': '資料を探しています', 'Checking the research': 'リサーチを確認しています',
    'Writing the script': '台本を書いています', 'Reading the script': '台本を読んでいます', 'Checking facts': '事実を確認しています',
    'Fixing the script': '台本を直しています', 'Drawing the storyboard': '絵コンテを描いています', 'Choosing the music': '音楽を選んでいます',
    'Rendering the video': '動画をレンダリング中', 'Rendering the Short': 'ショートをレンダリング中', Done: '完了', 'Checking the stills': '静止画を確認しています',
    'Writing title and description': 'タイトルと説明文を書いています', 'Looking at candidates': '候補を見ています', 'Searching again': 'もう一度探しています',
    'Searching archives': 'アーカイブを探しています', 'Drawing an illustration': 'イラストを描いています', 'Stopped by you': 'あなたが停止しました',
    'Your video is finished.': '動画が完成しました。', 'sources.md': '出典', research: 'リサーチ', script: '台本',
    'music + levels': '音楽と音量', report: 'レポート',
    '{s} is ready for your review.': '{s}：確認の準備ができました。', '{s}: finished': '{s}：完了', 'You approved: {s}': '承認しました：{s}',
    'Error: {e}': 'エラー：{e}', 'Research sent back: {r}': 'リサーチをやり直しに戻しました：{r}', 'Script sent back: {r}': '台本をやり直しに戻しました：{r}',
    'No illustration: {r}': 'イラストなし：{r}', 'Uploaded to YouTube: {u}': 'YouTube にアップロードしました：{u}', 'Images {a}/{b}': '画像 {a}/{b}',
    'Recording line {a}/{b}': '{a}/{b} 行目を録音中', 'Looking at frame {a}/{b}': '{a}/{b} コマ目を確認中', 'Thumbnail {n}': 'サムネイル {n}',
    '{n} fixes': '修正 {n} 件', '{n} shots': 'カット {n} 件',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'このプロジェクトは予算（${b}）に達しました。続けるにはプロジェクト画面で予算を増やしてください。',
    'Choose an angle first.': '先に切り口を選んでください。', 'Finish the video first.': '先に動画を仕上げてください。',
    'Project not found.': 'プロジェクトが見つかりません。', 'This project has no Short.': 'このプロジェクトにはショートがありません。', 'The video file is missing.': '動画ファイルが見つかりません。',
    'Activate your licence first (Settings → Licence).': '先にライセンスを有効にしてください（設定 → ライセンス）。',
    'The free trial video is already made. Buy a licence to make more videos.': '無料体験の動画はすでに作成済みです。さらに作るにはライセンスを購入してください。',
    'Add your {name} key in Settings first.': '先に設定で {name} のキーを追加してください。',
    'Add the address of your custom server in Settings first.': '先に設定でカスタムサーバーのアドレスを追加してください。',
    '{name} rejected the API key. Check it in Settings.': '{name} が API キーを拒否しました。設定で確認してください。',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'このモデルには OpenRouter の残高が足りません（画像モデルは残高 $1 以上が必要です）。openrouter.ai/settings/credits でチャージしてから「再試行」を押してください。',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'このモデルには {name} の残高が足りません。チャージしてから「再試行」を押してください。',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} がリクエストを拒否しました（モデレーション、地域、またはプラン）。このエージェントに別のモデルを試してください。',
    'This model is not available on {name}. Pick another model for this agent.': 'このモデルは {name} で利用できません。このエージェントに別のモデルを選んでください。',
    '{name} error {status}: {body}': '{name} のエラー {status}：{body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} がこのパソコンで起動していません。起動してから「再試行」を押してください。',
    'No connection to {name}. Check your internet. Retrying…': '{name} に接続できません。インターネットを確認してください。再試行中…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} がこのモデルのリクエスト設定を受け付けませんでした。このエージェントに別のモデルを選んでください。',
    'The connection to {name} dropped. Retrying…': '{name} との接続が切れました。再試行中…',
    '{name} rejected this key.': '{name} がこのキーを拒否しました。', '{name} answered with error {status}.': '{name} がエラー {status} を返しました。',
    '{name} is running.': '{name} は起動しています。', 'No connection to {name}.': '{name} に接続できません。', 'Key works.': 'キーは有効です。',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} は音声を作れません。OpenRouter、OpenAI、ElevenLabs の音声モデルを選んでください。',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} は画像を描けません。OpenRouter、OpenAI、Google、xAI の画像モデルを選んでください。',
    'The model provider is busy. Retrying…': 'モデルのプロバイダーが混雑しています。再試行中…', 'The model provider had an error. Retrying…': 'モデルのプロバイダーでエラーが起きました。再試行中…',
    'Stopped.': '停止しました。', 'The model did not answer in time. Retrying…': 'モデルが時間内に応答しませんでした。再試行中…',
    'The model stopped answering. Retrying…': 'モデルの応答が止まりました。再試行中…', 'The model returned an empty answer. Retrying…': 'モデルが空の応答を返しました。再試行中…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'モデルが 2 回続けて使えないデータを返しました。もう一度試すか、このエージェントに別のモデルを選んでください。',
    'Could not load the model list from OpenRouter.': 'OpenRouter からモデル一覧を読み込めませんでした。',
    'The voice service did not answer. Press Retry in a minute.': '音声サービスが応答しませんでした。少し待ってから「再試行」を押してください。',
    'The illustrator model did not return an image.': 'イラストのモデルが画像を返しませんでした。',
    'This licence key was not found. Copy it again from your Whop orders.': 'このライセンスキーは見つかりません。Whop の注文からもう一度コピーしてください。',
    'This licence is not active (cancelled or expired).': 'このライセンスは無効です（解約済みまたは期限切れ）。',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'このキーは別のパソコンで使用中です。Whop の注文でリセットしてから再試行してください。',
    'The licence service is busy. Try again in a minute.': 'ライセンスサービスが混雑しています。少し待ってから再試行してください。', 'The licence key looks wrong.': 'ライセンスキーの形式が正しくないようです。',
    'This licence key is not valid.': 'このライセンスキーは有効ではありません。', 'No connection to the licence service. Check your internet.': 'ライセンスサービスに接続できません。インターネットを確認してください。',
    'Licence activated. Thank you!': 'ライセンスが有効になりました。ありがとうございます！', 'Developer build: no licence needed.': '開発版：ライセンスは不要です。',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'YouTube アップロードが未設定です。設定 → YouTube で Google OAuth クライアントを追加してください。',
    'YouTube access expired. Connect your channel again.': 'YouTube へのアクセスが期限切れです。チャンネルを再接続してください。', 'Connect your YouTube channel first.': '先に YouTube チャンネルを接続してください。',
    'Google sign-in was cancelled.': 'Google ログインがキャンセルされました。', 'Google sign-in timed out. Try again.': 'Google ログインがタイムアウトしました。もう一度お試しください。',
    'Google sign-in failed: {e}': 'Google ログインに失敗しました：{e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google が長期アクセスを許可しませんでした。myaccount.google.com/permissions でアプリを削除して再接続してください。',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'YouTube の 1 日のアップロード枠を使い切りました。明日もう一度試すか、設定 → YouTube で自分の Google クライアントを追加してください。',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'チャンネルが YouTube の 1 日のアップロード上限に達しました。明日もう一度お試しください。',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'この Google アカウントにはまだ YouTube チャンネルがありません。youtube.com で作成してから再試行してください。',
    'YouTube refused the upload ({r}).': 'YouTube がアップロードを拒否しました（{r}）。',
    'YouTube did not start the upload. Try again.': 'YouTube がアップロードを開始しませんでした。もう一度お試しください。',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'YouTube との接続が何度も切れました。インターネットを確認して、もう一度「アップロード」を押してください。',
    'YouTube did not confirm the upload.': 'YouTube がアップロードを確認しませんでした。', 'Thumbnail file is missing.': 'サムネイルのファイルが見つかりません。',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube がカスタムサムネイルを受け付けませんでした。youtube.com/verify で電話番号によるチャンネル確認をしてから、YouTube Studio で設定してください。',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'サムネイルをアップロードできませんでした（{n}）。YouTube Studio で設定してください。',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'サムネイルをアップロードできませんでした。YouTube Studio で設定してください。',
    'Something went wrong': '問題が発生しました', 'AI video team': 'AI 動画チーム', '+ New video': '+ 新しい動画', 'No projects yet.': 'まだプロジェクトはありません。',
    '⚙ Settings': '⚙ 設定', 'Waiting for you: {s}': 'あなたの確認待ち：{s}', 'Waiting for you': 'あなたの確認待ち', 'Not started': '未開始', Working: '作業中',
    Paused: '一時停止', Finished: '完了', 'Needs attention': '要確認', 'Review now': '今すぐ確認', '■ Stop': '■ 停止', '▶ Start': '▶ 開始',
    '↻ Retry': '↻ 再試行', '▶ Continue': '▶ 続ける', 'Open folder': 'フォルダを開く', 'Team log': 'チームのログ',
    'Press Start and watch the team work.': '「開始」を押して、チームの仕事ぶりをご覧ください。', 'Quality check': '品質チェック', Studio: 'スタジオ',
    Status: '状態', 'Spent on this project': 'このプロジェクトの使用額', 'Default: {m}': '既定：{m}',
    '${a} in / ${b} out per 1M tokens': '100 万トークンあたり 入力 ${a} / 出力 ${b}',
    'Works on this computer, no model costs.': 'このパソコンで動作し、モデル費用はかかりません。',
    'Live output': 'リアルタイム出力', 'Nothing yet.': 'まだ何もありません。', idle: '待機中', thinking: '作業中', waiting: '待機中', done: '完了', error: 'エラー',
    'Create a project to put the team to work': 'プロジェクトを作るとチームが動き出します', Project: 'プロジェクト', 'of {m}': '／{m}', Balance: '残高',
    'Spent on this project / budget': 'このプロジェクトの使用額 / 予算', 'OpenRouter balance': 'OpenRouter の残高', 'You approve this step': 'この工程はあなたが承認します',
    'runs on this PC': 'このPCで動作', '(free)': '（無料）', Error: 'エラー', Video: '動画',
    'Updating to {v}… {p}%': '{v} に更新中… {p}%', 'Version {v} is ready': 'バージョン {v} の準備ができました', 'Restart to update': '再起動して更新',
    'Free trial: 1 video': '無料体験：動画 1 本', 'Free trial used': '無料体験は使用済み', 'Buy a licence': 'ライセンスを購入', 'Enter licence key': 'ライセンスキーを入力',
    Provider: 'プロバイダー', Model: 'モデル', 'Choose a model': 'モデルを選択', 'Model name': 'モデル名',
    'Connect more providers in Settings to see them here.': '設定で他のプロバイダーを接続すると、ここに表示されます。',
    Voice: '声', 'Choose a voice': '声を選択', Listen: '試聴', '{n} voices. A preview costs a fraction of a cent.': '{n} 種類の声。試聴は 1 セントにも満たない費用です。',
    'Hello! This is how I will narrate your video.': 'こんにちは！あなたの動画はこんな声でナレーションします。',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'テオにはウェブ検索できるモデルが必要です。Perplexity を直接、または OpenRouter 経由で使ってください。',
    'AI providers': 'AI プロバイダー', Narrator: 'ナレーター', Other: 'その他', Text: 'テキスト', Vision: '画像認識', 'Web search': 'ウェブ検索', Images: '画像',
    'not connected': '未接続', 'not set': '未設定', 'on this computer': 'このパソコン上', 'API key': 'API キー',
    'API key (if the server needs one)': 'API キー（サーバーが必要とする場合）',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'このパソコンで動作し、キーは不要です。インストールしてモデルをダウンロードし、起動したままにしてください。',
    Download: 'ダウンロード', 'Get a key': 'キーを取得', 'Remove key': 'キーを削除', Check: '確認', 'Use for the whole team': 'チーム全員に使う',
    '{n} agents now use {p}.': '{n} 人のエージェントが {p} を使うようになりました。', 'Team models reset to defaults': 'チームのモデルを既定に戻しました',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'キーはこのパソコンに暗号化して保存されます。料金は各プロバイダーに直接支払います。OpenRouter だけで全エージェントをまかなえます。他のプロバイダーはチームの一部をまかない、エージェントごとに組み合わせられます。',
    'Connect an AI provider in Settings first.': '先に設定で AI プロバイダーを接続してください。',
    'New video': '新しい動画', Topic: 'テーマ', "e.g. Why the Titanic's lookouts had no binoculars": '例：タイタニック号の見張りはなぜ双眼鏡を持っていなかったのか',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': '歴史、科学、ビジネス、自然、テクノロジーなど、どんなジャンルでも。チームが 3 つの切り口を提案します。',
    'Length: {n} min': '長さ：{n} 分', 'Narration language': 'ナレーションの言語', Audience: '視聴者', Tone: 'トーン',
    'Also make a vertical Short from the opening': '冒頭から縦型のショートも作る', 'Budget limit for this video (USD)': 'この動画の予算上限（USD）',
    'Estimated model cost': 'モデル費用の目安', 'plus voice. AI illustrations only if archives have no picture.': '＋ナレーション。AI イラストはアーカイブに画像がない場合のみ。',
    'Start the team': 'チームを動かす', 'Describe the topic in a few words.': 'テーマを短く書いてください。',
    'Curious adults who like history and true stories': '歴史や実話が好きな好奇心旺盛な大人', 'Calm, serious documentary': '落ち着いた本格ドキュメンタリー',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': '無料体験：最長 3 分の動画 1 本、小さな「Made with The Smartest Cat AI」の表示付き。',
    'Nothing to review': '確認するものはありません', 'The team will ask you when a step needs your decision.': 'あなたの判断が必要になったら、チームが声をかけます。',
    'Choose the angle': '切り口を選ぶ', 'Maya the producer suggests three ways to tell this story.': 'プロデューサーのマヤが、この話の 3 つの伝え方を提案します。',
    'Or write your own title (optional)': 'または自分でタイトルを書く（任意）', 'Your own title and angle': '自分のタイトルと切り口', 'New ideas': '別の案',
    'Use this angle': 'この切り口にする', 'Review the script': '台本を確認',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} 語、約 {m} 分。ファクトチェッカーのオマールが問題を {n} 件見つけ、レナが修正しました（緑で表示）。自由に直してから承認してください。',
    'What was fixed': '修正した点', 'Fix: {f}': '修正：{f}', Hook: '導入', 'Chapter {n}: {t}': '第 {n} 章：{t}', Ending: '結び',
    'Rewrite from scratch': '一から書き直す', 'Approve script': '台本を承認', 'Review the images': '画像を確認',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'サムが無料のアーカイブから、それぞれのライセンス付きで見つけました。新しい検索で画像を差し替えるか、カイにイラストを頼めます（画面上に AI と表示されます）。',
    'no image': '画像なし', 'text card': '文字カード', 'working…': '作業中…', Search: '検索', AI: 'AI',
    'Approve images and record the voice': '画像を承認してナレーションを録音', 'loading…': '読み込み中…', 'Final review': '最終確認',
    'Watch the video before you publish. Everything is saved in the project folder.': '公開する前に動画を見てください。すべてプロジェクトのフォルダに保存されています。',
    'Title options': 'タイトル案', Description: '説明文', Chapters: 'チャプター',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio：AI の使用 = {v}。出典、画像と音楽のクレジットは out/upload.txt にあります。字幕：out/captions.srt。',
    'Yes (AI illustrations are in the video)': 'はい（動画に AI イラストがあります）', No: 'いいえ', 'Render again': 'もう一度レンダリング', 'Approve and finish': '承認して完了',
    Settings: '設定', Saved: '保存しました', 'saved {h}': '保存済み {h}', 'Check and save': '確認して保存',
    'Default budget per video (USD)': '動画 1 本あたりの既定の予算（USD）',
    'Pexels key (optional, more stock photos)': 'Pexels のキー（任意、ストック写真が増えます）', saved: '保存済み', Save: '保存', 'from pexels.com/api': 'pexels.com/api で取得',
    'Projects folder': 'プロジェクトのフォルダ', Change: '変更', 'Team models': 'チームのモデル',
    "Click any desk in the office to change that agent's provider and model.": 'オフィスの机をクリックすると、そのエージェントのプロバイダーとモデルを変更できます。',
    'Reset all models to defaults': 'すべてのモデルを既定に戻す', Licence: 'ライセンス', 'Active ({h})': '有効（{h}）', 'Not activated': '未有効化',
    'Developer build': '開発版', 'Version {v}': 'バージョン {v}', 'Interface language': '表示言語',
    Welcome: 'ようこそ', 'AI provider': 'AI プロバイダー', Ready: '準備完了', 'Meet your cat video team': 'あなたの猫の動画チームです',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': '12 匹の猫が、YouTube 向けのドキュメンタリー動画のリサーチ、執筆、ファクトチェック、画像探し、ナレーション、編集、パッケージまで行います。切り口、台本、画像、最終編集はあなたが承認します。動画はこのパソコンでレンダリングされます。',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': '自分の AI プロバイダーのキー（OpenRouter、OpenAI、Claude、Gemini など）を使い、使った分だけ支払います（通常は動画 1 本あたり $1 未満、＋ナレーション）。',
    'Images come from free archives with their licences; AI illustrations are always labelled.': '画像はライセンス付きで無料のアーカイブから取得し、AI イラストには必ず表示を付けます。',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'チームが意図的に事実を作ることはありませんが、公開する内容の責任はあなたにあります。台本と出典を確認してください。',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'ライセンス契約に同意し、公開するコンテンツの責任が自分にあることを理解しました。',
    Continue: '続ける', 'Activate your licence': 'ライセンスを有効にする', 'Paste the licence key from your Whop orders.': 'Whop の注文にあるライセンスキーを貼り付けてください。',
    'Licence key': 'ライセンスキー', Activate: '有効にする', 'Try free: 1 video': '無料で試す：動画 1 本',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'まだ購入しない場合は、最長 3 分の動画を 1 本無料で作れます。小さな透かしが入ります。',
    'Connect an AI provider': 'AI プロバイダーを接続', recommended: 'おすすめ', 'Create a free account at': '無料アカウントを作成：',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': '残高をチャージします（まずは $5。AI イラストには残高 $1 以上が必要です）。',
    'Create a key at': 'キーを作成：', 'and paste it here.': 'ここに貼り付けてください。', 'Check key': 'キーを確認',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'OpenRouter のキー 1 つで、テキスト、ウェブ検索、画像、声まで全エージェントをまかなえます。{p} はチームの一部を担当し、残りは OpenRouter のままです。他のプロバイダーは設定で追加できます。',
    'The team is at their desks': 'チームが机につきました', 'Start your first video: give a topic, choose the length, and watch the office work.': '最初の動画を始めましょう。テーマを入れて長さを選び、オフィスの仕事ぶりをご覧ください。',
    'Create my first video': '最初の動画を作る',
    'Upload to YouTube': 'YouTube にアップロード', 'Connect YouTube': 'YouTube を接続', 'Connected: {c}': '接続済み：{c}', Disconnect: '接続を解除',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'ブラウザで Google にログインし、アップロードを許可してください。アプリが保存するのは、このパソコンで暗号化したアクセストークンだけです。',
    Title: 'タイトル', Tags: 'タグ', 'comma separated': 'カンマ区切り', Visibility: '公開設定', Private: '非公開', Unlisted: '限定公開', Public: '公開',
    'Schedule (optional)': '予約公開（任意）', 'Upload video': '動画をアップロード', 'Upload Short': 'ショートをアップロード', 'Uploading… {p}%': 'アップロード中… {p}%',
    'Setting the thumbnail…': 'サムネイルを設定中…', 'Uploaded: {u}': 'アップロード完了：{u}', 'Open on YouTube': 'YouTube で開く', 'Already uploaded': 'アップロード済み',
    'AI disclosure': 'AI の開示', 'Tell YouTube the video contains realistic AI-generated content': '動画にリアルな AI 生成コンテンツが含まれることを YouTube に伝える',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'アプリが Google の確認を受けるまで、アップロードした動画はすべて非公開になります。YouTube Studio を開いて公開に切り替えてください。',
    'Own Google client (optional)': '自分の Google クライアント（任意）',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': '自分専用のアップロード枠を使うには、Google Cloud Console で YouTube Data API を有効にし、種類「Desktop app」の OAuth クライアントを作成して、その ID とシークレットをここに貼り付けてください。',
    'Client ID': 'クライアント ID', 'Client secret': 'クライアントシークレット', 'Use built-in client': '内蔵のクライアントを使う',
    'YouTube upload needs a Google client: add one below.': 'YouTube へのアップロードには Google クライアントが必要です。下で追加してください。',
    'Short: title gets #Shorts': 'ショート：タイトルに #Shorts が付きます',
    'Enter a budget in dollars, for example 5': '予算をドルで入力してください（例: 5）',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'プロジェクト「{n}」とすべてのファイルを削除しますか？元に戻せません。',
    'Stop the project first': '先にプロジェクトを停止してください',
    'Delete': '削除',
    'Team preset applied: {p}': 'チームを適用しました: {p}',
    'Free requests left today: {r} of {l}': '今日の無料リクエスト残り: {r} / {l}',
    'Needs an OpenRouter key (sign-up is free).': 'OpenRouterのキーが必要です（登録は無料）。',
    'In use': '使用中',
    'Use this team': 'このチームを使う',
    '{n} of 5000 bytes': '{n} / 5000 バイト',
    'Ready-made teams': '用意されたチーム',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': '無料チームにクレジットは不要です。無料モデルは1日50リクエストまで。一度だけ$10をチャージすると1000になります。',
    'The app could not start': 'アプリを起動できませんでした',
    'Try again': 'もう一度試す',
    'Open the error log': 'エラーログを開く',
    'Free': '無料',
    'Cheap': '低コスト',
    'Best quality': '最高品質',
    'Every agent on a free model, $0 per video': '全員が無料モデル、動画1本$0',
    'Cheapest paid models, usually under $1 per video': '最も安い有料モデル、通常は動画1本$1未満',
    'Strongest models, several times the cost': '最も強力なモデル、費用は数倍',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': '全員が無料モデル: 動画1本$0。無料のOpenRouterキーが必要です。無料モデルは1日50リクエストまでで、6分の動画には約45必要なため、長い動画は翌日に完成することがあります（「続ける」を押してください）。OpenRouterに一度だけ$10をチャージすると上限が1日1000になります。出典はウィキペディアから取ります。',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': '標準のチーム: 各作業をきちんとこなす最も安い有料モデル、Perplexityでウェブ検索。通常は動画1本$1未満。',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': '執筆とチェックに最も強力なモデル、より深いウェブ検索、より自然な声。低コストチームの数倍の費用。',
    'Reading Wikipedia': 'ウィキペディアを読んでいます',
    'Reading the articles': '記事を読んでいます',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': '今日の無料モデルの上限に達しました（OpenRouterの無料リクエストは1日50、一度$10をチャージすると1000）。明日「続ける」を押すと、止まったところから再開します。',
    'Write a topic first.': '先にテーマを書いてください。',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'このテーマはウィキペディアの情報が少なすぎます。具体的な人物・場所・出来事を挙げるか、設定でTheoにウェブ検索できるモデル（Perplexity）を割り当ててください。',
    'Stop the running project first, then change the folder.': '実行中のプロジェクトを止めてからフォルダーを変更してください。',
    'Unknown video.': '不明な動画です。',
    'Unknown stage.': '不明な工程です。',
    'File not found.': 'ファイルが見つかりません。',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'プロジェクトが予算に達しました（${b}）。予算を上げて（停止の横の$ボタン）「続ける」を押してください。',
    'Budget: ${b}': '予算: ${b}',
    'Write a title first.': '先にタイトルを書いてください。',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'キーのないプロバイダーを使っているエージェントがいます: {list}。設定 → AIプロバイダーでキーを追加するか、用意されたチームを選んでください。',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': '説明がYouTubeには長すぎます: {n} / 5000 バイト（ラテン文字以外は1文字2〜3バイト）。クレジットより上の文章を短くしてください。',
    'Pick a folder on this computer.': 'このコンピューター上のフォルダーを選んでください。',
    'The server address must start with http:// or https://': 'サーバーのアドレスは http:// または https:// で始めてください',
    'Free limit used up. Continues by itself at {time}': '無料枠を使い切りました。{time} に自動で再開します',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': '編集用タイムラインができました: .xml を DaVinci Resolve か Premiere Pro で開いてください。',
    'Timeline for DaVinci Resolve or Premiere Pro': 'DaVinci Resolve / Premiere Pro 用のタイムライン',
    'Export for editing': '編集用に書き出す',
    'Find topics people search for': 'よく検索されているテーマを探す',
    'Also make vertical Shorts': '縦型のショート動画も作る',
    'How many': '本数',
    'The first Short is cut from the opening, the others from the chapters.': '1本目は冒頭から、残りは各チャプターから切り出します。',
    'Estimated cost': '費用の目安',
    'Estimated cost of {n} videos': '動画{n}本の費用の目安',
    '{r} model requests': 'モデルへのリクエスト{r}回',
    '{f} of them to free models': 'うち無料モデル{f}回',
    'Fits in today\'s free limit ({l} left).': '今日の無料枠に収まります（残り{l}）。',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': '今日の無料枠では足りません（残り{l}）: チームは一時停止し、リセット後に自動で再開します。合計で約{d}日。',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'おおよその値です。実際の費用はテーマで変わります。AI画像はアーカイブに何もないときだけ使います。',
    'Queue': 'キュー',
    'Write at least one topic (one per line).': 'テーマを1つ以上書いてください（1行に1つ）。',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'テーマをいくつか書いて、夜のあいだもチームに任せられます。オートパイロットではプロデューサーが最初の切り口を選び、チームが自分たちのチェックを承認します。公開前に完成した動画はあなたが確認してください。アプリは開いたままにしてください。キューが動いている間はパソコンがスリープしません。',
    'The queue needs an active licence.': 'キューには有効なライセンスが必要です。',
    'Topics, one per line': 'テーマ（1行に1つ）',
    'Add to the queue': 'キューに追加',
    'Open': '開く',
    'The queue is empty.': 'キューは空です。',
    'Remove finished': '完了したものを消す',
    'Pause after this video': 'この動画のあとで一時停止',
    '▶ Start the queue': '▶ キューを開始',
    'Write a word or a name first.': 'まず単語か名前を書いてください。',
    'Added to the queue: {n}': 'キューに追加: {n}',
    'Find topics': 'テーマを探す',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'YouTubeの検索候補から、人々が実際に検索窓に打ち込んでいる言葉を集めます。人物、出来事、場所、テーマを書くと、プロデューサーがよく検索されている言葉を動画のテーマにまとめます（モデルへのリクエスト1回）。',
    'Word or name': '単語または名前',
    'e.g. Titanic, Napoleon, Chernobyl': '例: タイタニック、ナポレオン、チェルノブイリ',
    'Make this video': 'この動画を作る',
    'What people search ({n})': 'よく検索されている言葉（{n}）',
    'Add {n} to the queue': '{n}件をキューに追加',
    'Which version to upload': 'アップロードする版',
    'Original': 'オリジナル',
    'Add the translated titles and descriptions ({l})': '翻訳したタイトルと説明を追加（{l}）',
    'Other languages': '他の言語',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': '他の言語の視聴者向けに同じ動画を作ります。脚本家が台本と画面の文字を翻訳し、ナレーターが録音し、編集者がショート動画、字幕、サムネイル、タイトル、説明つきの別の動画を書き出します。画像は同じです。',
    'About {r} model requests per language ({l} voice lines and 1 translation).': '1言語あたり約{r}リクエスト（ナレーション{l}行と翻訳1回）。',
    'They count against the free daily limit.': '無料の1日上限に数えられます。',
    'Make {n} versions': '{n}言語の版を作る',
    'Channel look': 'チャンネルの見た目',
    'Voice ready: {l}': '音声の準備完了: {l}',
    'Free voice on this computer (Piper)': 'このパソコンで動く無料の音声（Piper）',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'ナレーションをこのパソコンで作ります。無料で1日の上限もなく、最初のダウンロード後はインターネットなしで動きます。オンラインの音声より素朴な声です。無料チームなら動画1本あたり約50回分の無料リクエストを節約できます。収益化した動画に使えるライセンスの声だけを用意しています。',
    'downloaded': 'ダウンロード済み',
    'Download {mb} MB': '{mb} MB をダウンロード',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': '他の言語にはまだ商用ライセンスの無料音声がありません。その言語の動画はオンラインのナレーターを使います。',
    'Back to the default narrator': '通常のナレーターに戻す',
    'Use the free voice on this computer': 'このパソコンの無料音声を使う',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': '新しい動画とサムネイルすべてにチャンネルの見た目を入れます: ロゴ、色、見出しのフォント、短いイントロ、終了画面。書き出し済みの動画は、もう一度書き出すまで変わりません。',
    'Channel name': 'チャンネル名',
    'shown in the intro and on the end card': 'イントロと終了画面に表示',
    'Accent colour': 'アクセントカラー',
    'Headline font': '見出しのフォント',
    'Bold poster (Anton)': '太いポスター体（Anton）',
    'Classic serif (Playfair)': 'クラシックなセリフ体（Playfair）',
    'No logo': 'ロゴなし',
    'Change logo': 'ロゴを変更',
    'Choose logo': 'ロゴを選ぶ',
    'Remove': '外す',
    'PNG with a transparent background looks best.': '背景が透明なPNGがおすすめです。',
    'Intro: 2 seconds with the logo and channel name before the video': 'イントロ: 動画の前にロゴとチャンネル名を2秒',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': '終了画面: チャンネル名と「チャンネル登録」を5秒（YouTubeの終了画面ボタンはStudioで上に置けます）',
    'Small logo in the corner of the video and the thumbnail': '動画とサムネイルの隅に小さなロゴ',
    'The free limit has reset: continuing': '無料枠がリセットされました: 再開します',
    'This language version is not finished yet.': 'この言語版はまだできていません。',
    'Autopilot approved: {s}': 'オートパイロットが承認: {s}',
    'No voice on this computer for {l}: using {m}': '{l} の音声がこのパソコンにありません: {m} を使います',
    'Other languages need a licence.': '他の言語にはライセンスが必要です。',
    'Version ready: {l}': '版ができました: {l}',
    'Translating into {l}': '{l} に翻訳中',
    'Rendering Short {k}/{n}': 'ショート {k}/{n} を書き出し中',
    'Wait until the team has finished.': 'チームの作業が終わるまでお待ちください。',
    'Export: scene {k}/{n}': '書き出し: シーン {k}/{n}',
    'Edit timeline exported: {f}': '編集用タイムラインを書き出しました: {f}',
    'The queue needs an active licence (Settings → Licence).': 'キューには有効なライセンスが必要です（設定 → ライセンス）。',
    'The logo file is too big (over 8 MB).': 'ロゴのファイルが大きすぎます（8 MB超）。',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'この言葉にはYouTubeの検索候補がありません。短い言葉や一般的な言葉で試してください。',
    'Downloading {l}: {p}%': '{l} をダウンロード中: {p}%',
    'the voice engine': '音声エンジン',
    'The download was incomplete. Try again.': 'ダウンロードが途中で終わりました。もう一度試してください。',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'このパソコンの無料音声はまだ {l} を話せません。設定で別のナレーターを選んでください。',
    'The voice engine download did not match its checksum. Try again.': '音声エンジンのダウンロードがチェックサムと一致しません。もう一度試してください。',
    'The voice engine could not be unpacked.': '音声エンジンを展開できませんでした。',
    'The voice download did not match its checksum. Try again.': '音声のダウンロードがチェックサムと一致しません。もう一度試してください。',
    'The voice on this computer failed: {e}': 'このパソコンの音声でエラー: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': '今日の無料モデルの上限に達しました（OpenRouterの無料リクエストは1日50、一度$10をチャージすると1000）。アプリが開いていれば、上限がリセットされたときにチームが自動で再開します。',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': '全員が無料モデル: 動画1本$0。無料のOpenRouterキーが必要です。無料モデルは1日50リクエストまで（OpenRouterに一度だけ$10をチャージすると1日1000）。6分の動画には約80必要なので、1日50では一時停止して翌日に自動で完成します。このパソコンの無料音声（Piper）を使えば約30で済みます。出典はウィキペディアから取ります。',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'マヤが検索ワードを動画のテーマにまとめています。無料モデルは1分ほどかかることがあります。',
    'Finding topics': 'テーマを探しています',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'ショート: 大きな字幕を1語ずつ表示し、話している語をアクセント色で強調',
    'Pixabay key (optional, more stock video)': 'Pixabayキー（任意、ストック動画を増やす）',
    'from pixabay.com/api/docs': 'pixabay.com/api/docs で取得',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': '時代を問わないカット（海、空、火、風景）に Pexels と Pixabay のストック動画を使います。特定の人物や出来事には使いません。Pexels か Pixabay のキーと、画像を見られるチームが必要です。',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Upload-Postキー（任意、ショートを TikTok と Instagram に投稿）',
    'from app.upload-post.com → API Keys': 'app.upload-post.com → API Keys で取得',
    'profile name': 'プロフィール名',
    'AI agents (Claude Code and others)': 'AIエージェント（Claude Code など）',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'スクリプトや AI エージェントも動画をキューに入れられます: SmartestCatAI.exe --make "テーマ" --minutes 6 --language English --shorts 2。アプリの動かし方と完成ファイルの場所がわかるよう、エージェントにスキルファイルを渡してください。',
    'Show the skill file': 'スキルファイルを表示',
    'TikTok and Instagram': 'TikTok と Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'ショートは Upload-Post 経由で TikTok と Instagram リールに投稿します。upload-post.com で一度アカウントを連携し、API キーとプロフィール名を設定に貼り付けてください。無料プラン: Instagram、月10投稿。TikTok には Upload-Post の有料プランが必要です。キャプションはショートのタイトルとタグから作ったハッシュタグです。',
    'Add your Upload-Post API key and profile name in Settings first.': 'まず設定に Upload-Post の API キーとプロフィール名を追加してください。',
    'Post Short': 'ショートを投稿',
    'posted': '投稿済み',
    'Posting… TikTok and Instagram can take a few minutes.': '投稿中… TikTok と Instagram は数分かかることがあります。',
    'Pick TikTok, Instagram or both.': 'TikTok、Instagram、または両方を選んでください。',
    'The Short is not rendered yet.': 'ショートはまだ書き出されていません。',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post が API キーを受け付けませんでした。設定で確認してください。',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post はまだ処理中です。もう一度投稿する前に Upload-Post のダッシュボード（リクエスト {r}）を確認してください。',
    'Only Shorts can be posted to TikTok and Instagram.': 'TikTok と Instagram に投稿できるのはショートだけです。',
    'The agent skill file is missing. Reinstall the app.': 'エージェント用スキルファイルがありません。アプリを再インストールしてください。',
    'Downloading a video clip': '動画クリップをダウンロード中',
    'Posted to {p}: {u}': '{p} に投稿: {u}',
    'Posted to {p}': '{p} に投稿',
    'No connection to {name}. Check your internet.': '{name} に接続できません。インターネットを確認してください。',
    'The connection to {name} dropped.': '{name} との接続が切れました。',
    'The model provider is busy.': 'モデルのプロバイダーが混雑しています。',
    'The model provider had an error.': 'モデルのプロバイダーでエラーが起きました。',
    'The model did not answer in time.': 'モデルが時間内に応答しませんでした。',
    'The model stopped answering.': 'モデルの応答が止まりました。',
    'The model returned an empty answer.': 'モデルが空の応答を返しました。',
    '{m} Press Retry to try again.': '{m} 「再試行」を押してもう一度試してください。',
  },
}
export default ja
```

---

## src/renderer/src/locales/ko.ts

```ts
import type { Locale } from '../i18n'

const ko: Locale = {
  roles: {
    producer: ['프로듀서', '영상을 기획하고 모든 결과를 확인하며, 부족하면 다시 하라고 돌려보냅니다.'],
    researcher: ['리서처', '웹에서 1차 자료를 찾고 링크와 함께 정확한 인용문을 모읍니다.'],
    writer: ['작가', '리서치 내용만으로 내레이션을 장별로 씁니다.'],
    factchecker: ['팩트체커', '모든 이름, 날짜, 숫자, 인용을 자료와 대조합니다.'],
    storyboarder: ['스토리보더', '문장마다 시청자가 볼 것을 정합니다. 사진, 문서, 인용, 지도, 숫자.'],
    archivist: ['아키비스트', '공개 아카이브에서 자유 라이선스 이미지를 찾아 살펴보고 라이선스를 확인합니다.'],
    artist: ['일러스트레이터', '실제 이미지가 없는 곳에 그림임이 분명한 일러스트를 그리고, 썸네일 그림도 그립니다.'],
    narrator: ['내레이터', '대본을 한 줄씩 읽어 녹음합니다.'],
    sound: ['사운드 믹서', '음악을 고르고 볼륨을 맞춥니다. 목소리는 위에, 음악은 작게 아래에.'],
    editor: ['편집자', '편집을 구성하고 이 컴퓨터에서 영상을 렌더링합니다.'],
    inspector: ['품질 검사', '완성된 영상의 스틸 컷을 보고 빈 화면, 오타, 불일치를 표시합니다.'],
    packager: ['패키징', '제목, 출처가 담긴 설명, 챕터, 태그, 썸네일 문구를 씁니다.'],
  },
  stages: {
    angles: '관점', research: '리서치', script: '대본', factcheck: '팩트체크', shotlist: '스토리보드',
    assets: '이미지', voice: '내레이션', render: '편집과 렌더링', inspect: '품질 검사', package: '패키징',
  },
  dict: {
    'Thinking of angles': '관점을 구상하는 중', 'Searching sources': '자료를 찾는 중', 'Checking the research': '리서치를 확인하는 중',
    'Writing the script': '대본을 쓰는 중', 'Reading the script': '대본을 읽는 중', 'Checking facts': '사실을 확인하는 중',
    'Fixing the script': '대본을 고치는 중', 'Drawing the storyboard': '스토리보드를 그리는 중', 'Choosing the music': '음악을 고르는 중',
    'Rendering the video': '영상 렌더링 중', 'Rendering the Short': '쇼츠 렌더링 중', Done: '완료', 'Checking the stills': '스틸 컷을 확인하는 중',
    'Writing title and description': '제목과 설명을 쓰는 중', 'Looking at candidates': '후보를 살펴보는 중', 'Searching again': '다시 찾는 중',
    'Searching archives': '아카이브를 찾는 중', 'Drawing an illustration': '일러스트를 그리는 중', 'Stopped by you': '사용자가 중지함',
    'Your video is finished.': '영상이 완성되었습니다.', 'sources.md': '출처', research: '리서치', script: '대본',
    'music + levels': '음악과 볼륨', report: '보고서',
    '{s} is ready for your review.': '{s}: 검토할 준비가 되었습니다.', '{s}: finished': '{s}: 완료', 'You approved: {s}': '승인함: {s}',
    'Error: {e}': '오류: {e}', 'Research sent back: {r}': '리서치를 다시 돌려보냄: {r}', 'Script sent back: {r}': '대본을 다시 돌려보냄: {r}',
    'No illustration: {r}': '일러스트 없음: {r}', 'Uploaded to YouTube: {u}': 'YouTube에 업로드됨: {u}', 'Images {a}/{b}': '이미지 {a}/{b}',
    'Recording line {a}/{b}': '{a}/{b}번째 줄 녹음 중', 'Looking at frame {a}/{b}': '{a}/{b}번째 프레임 확인 중', 'Thumbnail {n}': '썸네일 {n}',
    '{n} fixes': '수정 {n}건', '{n} shots': '컷 {n}개',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': '이 프로젝트가 예산(${b})에 도달했습니다. 계속하려면 프로젝트 패널에서 예산을 늘리세요.',
    'Choose an angle first.': '먼저 관점을 고르세요.', 'Finish the video first.': '먼저 영상을 완성하세요.',
    'Project not found.': '프로젝트를 찾을 수 없습니다.', 'This project has no Short.': '이 프로젝트에는 쇼츠가 없습니다.', 'The video file is missing.': '영상 파일이 없습니다.',
    'Activate your licence first (Settings → Licence).': '먼저 라이선스를 활성화하세요(설정 → 라이선스).',
    'The free trial video is already made. Buy a licence to make more videos.': '무료 체험 영상은 이미 만들었습니다. 더 만들려면 라이선스를 구매하세요.',
    'Add your {name} key in Settings first.': '먼저 설정에서 {name} 키를 추가하세요.',
    'Add the address of your custom server in Settings first.': '먼저 설정에서 사용자 서버 주소를 추가하세요.',
    '{name} rejected the API key. Check it in Settings.': '{name}에서 API 키를 거부했습니다. 설정에서 확인하세요.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': '이 모델에 쓸 OpenRouter 잔액이 부족합니다(이미지 모델은 잔액이 최소 $1 필요합니다). openrouter.ai/settings/credits에서 충전한 뒤 다시 시도를 누르세요.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': '이 모델에 쓸 {name} 잔액이 부족합니다. 충전한 뒤 다시 시도를 누르세요.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name}에서 요청을 거부했습니다(검열, 지역 또는 요금제). 이 에이전트에 다른 모델을 써 보세요.',
    'This model is not available on {name}. Pick another model for this agent.': '이 모델은 {name}에서 사용할 수 없습니다. 이 에이전트에 다른 모델을 고르세요.',
    '{name} error {status}: {body}': '{name} 오류 {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name}이(가) 이 컴퓨터에서 실행 중이 아닙니다. 실행한 뒤 다시 시도를 누르세요.',
    'No connection to {name}. Check your internet. Retrying…': '{name}에 연결할 수 없습니다. 인터넷을 확인하세요. 다시 시도하는 중…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name}에서 이 모델의 요청 설정을 받아들이지 않았습니다. 이 에이전트에 다른 모델을 고르세요.',
    'The connection to {name} dropped. Retrying…': '{name}과(와)의 연결이 끊겼습니다. 다시 시도하는 중…',
    '{name} rejected this key.': '{name}에서 이 키를 거부했습니다.', '{name} answered with error {status}.': '{name}에서 오류 {status}을(를) 반환했습니다.',
    '{name} is running.': '{name} 실행 중입니다.', 'No connection to {name}.': '{name}에 연결할 수 없습니다.', 'Key works.': '키가 작동합니다.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name}은(는) 음성을 만들 수 없습니다. OpenRouter, OpenAI, ElevenLabs의 음성 모델을 고르세요.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name}은(는) 이미지를 그릴 수 없습니다. OpenRouter, OpenAI, Google, xAI의 이미지 모델을 고르세요.',
    'The model provider is busy. Retrying…': '모델 제공자가 혼잡합니다. 다시 시도하는 중…', 'The model provider had an error. Retrying…': '모델 제공자에 오류가 발생했습니다. 다시 시도하는 중…',
    'Stopped.': '중지되었습니다.', 'The model did not answer in time. Retrying…': '모델이 제때 응답하지 않았습니다. 다시 시도하는 중…',
    'The model stopped answering. Retrying…': '모델 응답이 멈췄습니다. 다시 시도하는 중…', 'The model returned an empty answer. Retrying…': '모델이 빈 응답을 반환했습니다. 다시 시도하는 중…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': '모델이 두 번이나 쓸 수 없는 데이터를 반환했습니다. 다시 시도하거나 이 에이전트에 다른 모델을 고르세요.',
    'Could not load the model list from OpenRouter.': 'OpenRouter에서 모델 목록을 불러오지 못했습니다.',
    'The voice service did not answer. Press Retry in a minute.': '음성 서비스가 응답하지 않았습니다. 잠시 후 다시 시도를 누르세요.',
    'The illustrator model did not return an image.': '일러스트 모델이 이미지를 반환하지 않았습니다.',
    'This licence key was not found. Copy it again from your Whop orders.': '이 라이선스 키를 찾을 수 없습니다. Whop 주문 내역에서 다시 복사하세요.',
    'This licence is not active (cancelled or expired).': '이 라이선스는 활성 상태가 아닙니다(취소 또는 만료).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': '이 키는 이미 다른 컴퓨터에서 사용 중입니다. Whop 주문 내역에서 초기화한 뒤 다시 시도하세요.',
    'The licence service is busy. Try again in a minute.': '라이선스 서비스가 혼잡합니다. 잠시 후 다시 시도하세요.', 'The licence key looks wrong.': '라이선스 키 형식이 잘못된 것 같습니다.',
    'This licence key is not valid.': '이 라이선스 키는 유효하지 않습니다.', 'No connection to the licence service. Check your internet.': '라이선스 서비스에 연결할 수 없습니다. 인터넷을 확인하세요.',
    'Licence activated. Thank you!': '라이선스가 활성화되었습니다. 감사합니다!', 'Developer build: no licence needed.': '개발자 빌드: 라이선스가 필요 없습니다.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'YouTube 업로드가 설정되지 않았습니다. 설정 → YouTube에서 Google OAuth 클라이언트를 추가하세요.',
    'YouTube access expired. Connect your channel again.': 'YouTube 접근 권한이 만료되었습니다. 채널을 다시 연결하세요.', 'Connect your YouTube channel first.': '먼저 YouTube 채널을 연결하세요.',
    'Google sign-in was cancelled.': 'Google 로그인이 취소되었습니다.', 'Google sign-in timed out. Try again.': 'Google 로그인 시간이 초과되었습니다. 다시 시도하세요.',
    'Google sign-in failed: {e}': 'Google 로그인 실패: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google이 장기 접근 권한을 주지 않았습니다. myaccount.google.com/permissions에서 앱을 삭제하고 다시 연결하세요.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'YouTube 일일 업로드 할당량을 모두 썼습니다. 내일 다시 시도하거나 설정 → YouTube에서 내 Google 클라이언트를 추가하세요.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': '채널이 YouTube 일일 업로드 한도에 도달했습니다. 내일 다시 시도하세요.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': '이 Google 계정에는 아직 YouTube 채널이 없습니다. youtube.com에서 만든 뒤 다시 시도하세요.',
    'YouTube refused the upload ({r}).': 'YouTube에서 업로드를 거부했습니다({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube에서 업로드를 시작하지 않았습니다. 다시 시도하세요.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'YouTube 연결이 계속 끊겼습니다. 인터넷을 확인하고 업로드를 다시 누르세요.',
    'YouTube did not confirm the upload.': 'YouTube에서 업로드를 확인하지 않았습니다.', 'Thumbnail file is missing.': '썸네일 파일이 없습니다.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube에서 맞춤 썸네일을 받지 않았습니다. youtube.com/verify에서 전화로 채널을 인증한 뒤 YouTube 스튜디오에서 설정하세요.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': '썸네일이 업로드되지 않았습니다({n}). YouTube 스튜디오에서 설정하세요.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': '썸네일이 업로드되지 않았습니다. YouTube 스튜디오에서 설정하세요.',
    'Something went wrong': '문제가 발생했습니다', 'AI video team': 'AI 영상 팀', '+ New video': '+ 새 영상', 'No projects yet.': '아직 프로젝트가 없습니다.',
    '⚙ Settings': '⚙ 설정', 'Waiting for you: {s}': '확인 대기: {s}', 'Waiting for you': '확인 대기', 'Not started': '시작 전', Working: '작업 중',
    Paused: '일시 정지', Finished: '완료', 'Needs attention': '확인 필요', 'Review now': '지금 검토', '■ Stop': '■ 중지', '▶ Start': '▶ 시작',
    '↻ Retry': '↻ 다시 시도', '▶ Continue': '▶ 계속', 'Open folder': '폴더 열기', 'Team log': '팀 기록',
    'Press Start and watch the team work.': '시작을 누르고 팀이 일하는 모습을 지켜보세요.', 'Quality check': '품질 검사', Studio: '스튜디오',
    Status: '상태', 'Spent on this project': '이 프로젝트에 쓴 금액', 'Default: {m}': '기본값: {m}',
    '${a} in / ${b} out per 1M tokens': '100만 토큰당 입력 ${a} / 출력 ${b}',
    'Works on this computer, no model costs.': '이 컴퓨터에서 작동하며 모델 비용이 없습니다.',
    'Live output': '실시간 출력', 'Nothing yet.': '아직 없습니다.', idle: '대기', thinking: '작업 중', waiting: '대기 중', done: '완료', error: '오류',
    'Create a project to put the team to work': '프로젝트를 만들면 팀이 일을 시작합니다', Project: '프로젝트', 'of {m}': '/ {m}', Balance: '잔액',
    'Spent on this project / budget': '이 프로젝트에 쓴 금액 / 예산', 'OpenRouter balance': 'OpenRouter 잔액', 'You approve this step': '이 단계는 직접 승인합니다',
    'runs on this PC': '이 PC에서 실행', '(free)': '(무료)', Error: '오류', Video: '영상',
    'Updating to {v}… {p}%': '{v}(으)로 업데이트 중… {p}%', 'Version {v} is ready': '버전 {v} 준비 완료', 'Restart to update': '재시작하여 업데이트',
    'Free trial: 1 video': '무료 체험: 영상 1개', 'Free trial used': '무료 체험 사용함', 'Buy a licence': '라이선스 구매', 'Enter licence key': '라이선스 키 입력',
    Provider: '제공자', Model: '모델', 'Choose a model': '모델 선택', 'Model name': '모델 이름',
    'Connect more providers in Settings to see them here.': '설정에서 다른 제공자를 연결하면 여기에 표시됩니다.',
    Voice: '목소리', 'Choose a voice': '목소리 선택', Listen: '들어 보기', '{n} voices. A preview costs a fraction of a cent.': '목소리 {n}개. 미리 듣기는 1센트도 안 됩니다.',
    'Hello! This is how I will narrate your video.': '안녕하세요! 이렇게 영상을 내레이션하겠습니다.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': '테오에게는 웹을 검색하는 모델이 필요합니다. Perplexity를 직접 쓰거나 OpenRouter를 통해 쓰세요.',
    'AI providers': 'AI 제공자', Narrator: '내레이터', Other: '기타', Text: '텍스트', Vision: '이미지 인식', 'Web search': '웹 검색', Images: '이미지',
    'not connected': '연결 안 됨', 'not set': '설정 안 됨', 'on this computer': '이 컴퓨터에서', 'API key': 'API 키',
    'API key (if the server needs one)': 'API 키(서버가 요구하는 경우)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': '이 컴퓨터에서 실행되며 키가 필요 없습니다. 설치하고 모델을 내려받은 뒤 계속 실행해 두세요.',
    Download: '다운로드', 'Get a key': '키 받기', 'Remove key': '키 삭제', Check: '확인', 'Use for the whole team': '팀 전체에 사용',
    '{n} agents now use {p}.': '이제 에이전트 {n}명이 {p}을(를) 사용합니다.', 'Team models reset to defaults': '팀 모델을 기본값으로 되돌렸습니다',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': '키는 이 컴퓨터에 암호화되어 저장됩니다. 비용은 각 제공자에게 직접 냅니다. OpenRouter 하나로 모든 에이전트를 쓸 수 있고, 다른 제공자는 팀의 일부를 맡으며 에이전트별로 섞어 쓸 수 있습니다.',
    'Connect an AI provider in Settings first.': '먼저 설정에서 AI 제공자를 연결하세요.',
    'New video': '새 영상', Topic: '주제', "e.g. Why the Titanic's lookouts had no binoculars": '예: 타이태닉호 망보는 선원들은 왜 쌍안경이 없었을까',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': '역사, 과학, 비즈니스, 자연, 기술 등 어떤 분야든 좋습니다. 팀이 관점 3가지를 제안합니다.',
    'Length: {n} min': '길이: {n}분', 'Narration language': '내레이션 언어', Audience: '시청자', Tone: '분위기',
    'Also make a vertical Short from the opening': '도입부로 세로형 쇼츠도 만들기', 'Budget limit for this video (USD)': '이 영상의 예산 한도(USD)',
    'Estimated model cost': '예상 모델 비용', 'plus voice. AI illustrations only if archives have no picture.': '+ 내레이션. AI 일러스트는 아카이브에 이미지가 없을 때만.',
    'Start the team': '팀 시작', 'Describe the topic in a few words.': '주제를 짧게 적어 주세요.',
    'Curious adults who like history and true stories': '역사와 실화를 좋아하는 호기심 많은 성인', 'Calm, serious documentary': '차분하고 진지한 다큐멘터리',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': '무료 체험: 최대 3분짜리 영상 1개, 작은 "Made with The Smartest Cat AI" 표시 포함.',
    'Nothing to review': '검토할 항목이 없습니다', 'The team will ask you when a step needs your decision.': '결정이 필요한 단계가 오면 팀이 알려 드립니다.',
    'Choose the angle': '관점 고르기', 'Maya the producer suggests three ways to tell this story.': '프로듀서 마야가 이 이야기를 풀어갈 세 가지 방법을 제안합니다.',
    'Or write your own title (optional)': '또는 직접 제목 쓰기(선택)', 'Your own title and angle': '나만의 제목과 관점', 'New ideas': '다른 아이디어',
    'Use this angle': '이 관점으로 하기', 'Review the script': '대본 검토',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w}단어, 약 {m}분. 팩트체커 오마르가 문제 {n}개를 찾았고 레나가 고쳤습니다(초록색 표시). 원하는 대로 고친 뒤 승인하세요.',
    'What was fixed': '수정한 내용', 'Fix: {f}': '수정: {f}', Hook: '도입', 'Chapter {n}: {t}': '{n}장: {t}', Ending: '마무리',
    'Rewrite from scratch': '처음부터 다시 쓰기', 'Approve script': '대본 승인', 'Review the images': '이미지 검토',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': '샘이 무료 아카이브에서 각각의 라이선스와 함께 찾았습니다. 새로 검색해 이미지를 바꾸거나 카이에게 일러스트를 부탁하세요(화면에 AI로 표시됩니다).',
    'no image': '이미지 없음', 'text card': '텍스트 카드', 'working…': '작업 중…', Search: '검색', AI: 'AI',
    'Approve images and record the voice': '이미지 승인 후 내레이션 녹음', 'loading…': '불러오는 중…', 'Final review': '최종 검토',
    'Watch the video before you publish. Everything is saved in the project folder.': '공개하기 전에 영상을 확인하세요. 모든 것이 프로젝트 폴더에 저장되어 있습니다.',
    'Title options': '제목 후보', Description: '설명', Chapters: '챕터',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube 스튜디오: AI 사용 = {v}. 출처, 이미지와 음악 크레딧은 out/upload.txt에 있습니다. 자막: out/captions.srt.',
    'Yes (AI illustrations are in the video)': '예(영상에 AI 일러스트가 있음)', No: '아니요', 'Render again': '다시 렌더링', 'Approve and finish': '승인하고 마치기',
    Settings: '설정', Saved: '저장됨', 'saved {h}': '저장됨 {h}', 'Check and save': '확인 후 저장',
    'Default budget per video (USD)': '영상당 기본 예산(USD)',
    'Pexels key (optional, more stock photos)': 'Pexels 키(선택, 스톡 사진이 늘어남)', saved: '저장됨', Save: '저장', 'from pexels.com/api': 'pexels.com/api에서 발급',
    'Projects folder': '프로젝트 폴더', Change: '변경', 'Team models': '팀 모델',
    "Click any desk in the office to change that agent's provider and model.": '사무실의 책상을 누르면 그 에이전트의 제공자와 모델을 바꿀 수 있습니다.',
    'Reset all models to defaults': '모든 모델을 기본값으로', Licence: '라이선스', 'Active ({h})': '활성({h})', 'Not activated': '활성화 안 됨',
    'Developer build': '개발자 빌드', 'Version {v}': '버전 {v}', 'Interface language': '화면 언어',
    Welcome: '환영합니다', 'AI provider': 'AI 제공자', Ready: '준비 완료', 'Meet your cat video team': '고양이 영상 팀을 소개합니다',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': '고양이 열두 마리가 YouTube용 다큐멘터리 영상을 조사하고, 쓰고, 사실을 확인하고, 이미지를 찾고, 내레이션하고, 편집하고, 포장합니다. 관점, 대본, 이미지, 최종 편집은 직접 승인합니다. 영상은 이 컴퓨터에서 렌더링됩니다.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': '내 AI 제공자 키(OpenRouter, OpenAI, Claude, Gemini 등)를 쓰고 사용한 만큼만 냅니다(보통 영상당 $1 미만, + 내레이션).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': '이미지는 라이선스와 함께 무료 아카이브에서 가져오며, AI 일러스트에는 항상 표시가 붙습니다.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': '팀이 일부러 사실을 지어내지는 않지만, 공개하는 내용의 책임은 사용자에게 있습니다. 대본과 출처를 확인하세요.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': '라이선스 계약에 동의하며, 공개하는 콘텐츠에 대한 책임이 나에게 있음을 이해합니다.',
    Continue: '계속', 'Activate your licence': '라이선스 활성화', 'Paste the licence key from your Whop orders.': 'Whop 주문 내역의 라이선스 키를 붙여 넣으세요.',
    'Licence key': '라이선스 키', Activate: '활성화', 'Try free: 1 video': '무료로 체험: 영상 1개',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': '아직 구매할 준비가 안 됐다면 최대 3분짜리 영상 1개를 무료로 만들어 보세요. 작은 워터마크가 들어갑니다.',
    'Connect an AI provider': 'AI 제공자 연결', recommended: '추천', 'Create a free account at': '무료 계정 만들기:',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': '잔액을 충전하세요($5로 시작, AI 일러스트에는 잔액이 최소 $1 필요).',
    'Create a key at': '키 만들기:', 'and paste it here.': '여기에 붙여 넣으세요.', 'Check key': '키 확인',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'OpenRouter 키 하나로 텍스트, 웹 검색, 이미지, 목소리까지 모든 에이전트를 쓸 수 있습니다. {p}은(는) 팀의 일부를 맡고 나머지는 OpenRouter에 남으며, 다른 제공자는 설정에서 추가할 수 있습니다.',
    'The team is at their desks': '팀이 자리에 앉았습니다', 'Start your first video: give a topic, choose the length, and watch the office work.': '첫 영상을 시작하세요. 주제를 정하고 길이를 고른 뒤 사무실이 일하는 모습을 지켜보세요.',
    'Create my first video': '첫 영상 만들기',
    'Upload to YouTube': 'YouTube에 업로드', 'Connect YouTube': 'YouTube 연결', 'Connected: {c}': '연결됨: {c}', Disconnect: '연결 해제',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': '브라우저에서 Google에 로그인하고 업로드를 허용하세요. 앱은 이 컴퓨터에 암호화한 액세스 토큰만 보관합니다.',
    Title: '제목', Tags: '태그', 'comma separated': '쉼표로 구분', Visibility: '공개 상태', Private: '비공개', Unlisted: '일부 공개', Public: '공개',
    'Schedule (optional)': '예약 공개(선택)', 'Upload video': '영상 업로드', 'Upload Short': '쇼츠 업로드', 'Uploading… {p}%': '업로드 중… {p}%',
    'Setting the thumbnail…': '썸네일 설정 중…', 'Uploaded: {u}': '업로드됨: {u}', 'Open on YouTube': 'YouTube에서 열기', 'Already uploaded': '이미 업로드됨',
    'AI disclosure': 'AI 사용 고지', 'Tell YouTube the video contains realistic AI-generated content': '영상에 사실적인 AI 생성 콘텐츠가 있다고 YouTube에 알리기',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': '앱이 Google 인증을 받기 전까지 YouTube는 업로드된 모든 영상을 비공개로 둡니다. YouTube 스튜디오에서 공개로 바꾸세요.',
    'Own Google client (optional)': '내 Google 클라이언트(선택)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': '나만의 업로드 할당량을 쓰려면 Google Cloud Console에서 YouTube Data API를 켜고 "Desktop app" 유형의 OAuth 클라이언트를 만든 뒤 ID와 보안 비밀을 여기에 붙여 넣으세요.',
    'Client ID': '클라이언트 ID', 'Client secret': '클라이언트 보안 비밀', 'Use built-in client': '내장 클라이언트 사용',
    'YouTube upload needs a Google client: add one below.': 'YouTube에 업로드하려면 Google 클라이언트가 필요합니다. 아래에서 추가하세요.',
    'Short: title gets #Shorts': '쇼츠: 제목에 #Shorts가 붙습니다',
    'Enter a budget in dollars, for example 5': '예산을 달러로 입력하세요(예: 5)',
    'Delete the project "{n}" and all its files? This cannot be undone.': '프로젝트 "{n}"와 모든 파일을 삭제할까요? 되돌릴 수 없습니다.',
    'Stop the project first': '먼저 프로젝트를 멈추세요',
    'Delete': '삭제',
    'Team preset applied: {p}': '팀 적용됨: {p}',
    'Free requests left today: {r} of {l}': '오늘 남은 무료 요청: {r} / {l}',
    'Needs an OpenRouter key (sign-up is free).': 'OpenRouter 키가 필요합니다(가입 무료).',
    'In use': '사용 중',
    'Use this team': '이 팀 사용',
    '{n} of 5000 bytes': '{n} / 5000바이트',
    'Ready-made teams': '준비된 팀',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': '무료 팀은 크레딧이 필요 없습니다. 무료 모델은 하루 50회 요청이 가능하고, $10을 한 번 충전하면 1000회로 늘어납니다.',
    'The app could not start': '앱을 시작할 수 없습니다',
    'Try again': '다시 시도',
    'Open the error log': '오류 기록 열기',
    'Free': '무료',
    'Cheap': '저렴',
    'Best quality': '최고 품질',
    'Every agent on a free model, $0 per video': '모든 에이전트가 무료 모델, 영상당 $0',
    'Cheapest paid models, usually under $1 per video': '가장 저렴한 유료 모델, 보통 영상당 $1 미만',
    'Strongest models, several times the cost': '가장 강력한 모델, 비용은 몇 배',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': '모든 에이전트가 무료 모델: 영상당 $0. 무료 OpenRouter 키가 필요합니다. 무료 모델은 하루 50회 요청이 가능하고 6분 영상에는 약 45회가 필요하므로, 긴 영상은 다음 날 완성될 수 있습니다(계속을 누르세요). OpenRouter에 $10을 한 번 충전하면 한도가 하루 1000회로 늘어납니다. 출처는 위키백과에서 가져옵니다.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': '기본 팀: 각 작업을 잘 해내는 가장 저렴한 유료 모델, Perplexity로 웹 검색. 보통 영상당 $1 미만.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': '글쓰기와 검토에 가장 강력한 모델, 더 깊은 웹 검색, 더 자연스러운 목소리. 저렴한 팀의 몇 배 비용.',
    'Reading Wikipedia': '위키백과를 읽는 중',
    'Reading the articles': '글을 읽는 중',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': '오늘 무료 모델 한도를 다 썼습니다(OpenRouter는 하루 50회 무료 요청, $10을 한 번 충전하면 1000회). 내일 계속을 누르면 멈춘 곳에서 이어서 합니다.',
    'Write a topic first.': '먼저 주제를 적어 주세요.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': '이 주제는 위키백과 내용이 너무 적습니다. 특정 인물, 장소, 사건을 적거나 설정에서 Theo에게 웹 검색 모델(Perplexity)을 지정하세요.',
    'Stop the running project first, then change the folder.': '실행 중인 프로젝트를 먼저 멈춘 뒤 폴더를 바꾸세요.',
    'Unknown video.': '알 수 없는 영상입니다.',
    'Unknown stage.': '알 수 없는 단계입니다.',
    'File not found.': '파일을 찾을 수 없습니다.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': '프로젝트가 예산에 도달했습니다(${b}). 예산을 올리고(멈춤 옆 $ 버튼) 계속을 누르세요.',
    'Budget: ${b}': '예산: ${b}',
    'Write a title first.': '먼저 제목을 적어 주세요.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': '키가 없는 제공업체를 쓰는 에이전트가 있습니다: {list}. 설정 → AI 제공업체에서 키를 추가하거나 준비된 팀을 고르세요.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': '설명이 YouTube에 너무 깁니다: {n} / 5000바이트(라틴 문자가 아닌 글자는 2-3바이트). 크레딧 위의 글을 줄이세요.',
    'Pick a folder on this computer.': '이 컴퓨터의 폴더를 고르세요.',
    'The server address must start with http:// or https://': '서버 주소는 http:// 또는 https://로 시작해야 합니다',
    'Free limit used up. Continues by itself at {time}': '무료 한도를 다 썼습니다. {time}에 자동으로 이어집니다',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': '편집 타임라인 준비 완료: .xml 파일을 DaVinci Resolve 또는 Premiere Pro에서 여세요.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'DaVinci Resolve 또는 Premiere Pro용 타임라인',
    'Export for editing': '편집용으로 내보내기',
    'Find topics people search for': '사람들이 검색하는 주제 찾기',
    'Also make vertical Shorts': '세로 Shorts도 만들기',
    'How many': '개수',
    'The first Short is cut from the opening, the others from the chapters.': '첫 Short는 도입부에서, 나머지는 챕터에서 만듭니다.',
    'Estimated cost': '예상 비용',
    'Estimated cost of {n} videos': '영상 {n}개 예상 비용',
    '{r} model requests': '모델 요청 {r}회',
    '{f} of them to free models': '그중 무료 모델 {f}회',
    'Fits in today\'s free limit ({l} left).': '오늘 무료 한도 안에 들어갑니다({l}회 남음).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': '오늘 무료 한도로는 부족합니다({l}회 남음): 팀이 멈췄다가 초기화 뒤 자동으로 이어 가며, 모두 약 {d}일 걸립니다.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': '대략적인 값입니다. 실제 비용은 주제에 따라 다릅니다. AI 그림은 자료실에 아무것도 없을 때만 씁니다.',
    'Queue': '대기열',
    'Write at least one topic (one per line).': '주제를 하나 이상 쓰세요(한 줄에 하나).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': '주제를 여러 개 쓰고 팀에게 맡기세요. 밤에도 됩니다. 자동 모드에서는 프로듀서가 첫 번째 방향을 고르고 팀이 스스로 검토를 승인합니다. 게시 전에 완성된 영상은 직접 확인하세요. 앱은 켜 두어야 하며, 대기열이 도는 동안 컴퓨터는 절전 모드로 들어가지 않습니다.',
    'The queue needs an active licence.': '대기열에는 활성 라이선스가 필요합니다.',
    'Topics, one per line': '주제, 한 줄에 하나',
    'Add to the queue': '대기열에 추가',
    'Open': '열기',
    'The queue is empty.': '대기열이 비어 있습니다.',
    'Remove finished': '완료된 항목 지우기',
    'Pause after this video': '이 영상 다음에 일시 정지',
    '▶ Start the queue': '▶ 대기열 시작',
    'Write a word or a name first.': '먼저 단어나 이름을 쓰세요.',
    'Added to the queue: {n}': '대기열에 추가됨: {n}',
    'Find topics': '주제 찾기',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'YouTube 자체 검색 추천어로 사람들이 실제로 검색창에 치는 말을 모읍니다. 사람, 사건, 장소, 주제를 쓰면 프로듀서가 가장 많이 검색된 표현을 영상 주제로 바꿉니다(모델 요청 1회).',
    'Word or name': '단어 또는 이름',
    'e.g. Titanic, Napoleon, Chernobyl': '예: 타이타닉, 나폴레옹, 체르노빌',
    'Make this video': '이 영상 만들기',
    'What people search ({n})': '사람들이 검색하는 것({n})',
    'Add {n} to the queue': '{n}개를 대기열에 추가',
    'Which version to upload': '업로드할 버전',
    'Original': '원본',
    'Add the translated titles and descriptions ({l})': '번역한 제목과 설명 추가({l})',
    'Other languages': '다른 언어',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': '다른 언어를 쓰는 시청자를 위한 같은 영상: 작가가 대본과 화면 글자를 번역하고, 내레이터가 녹음하고, 편집자가 자체 Shorts, 자막, 썸네일, 제목, 설명이 있는 별도 영상을 만듭니다. 그림은 그대로입니다.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': '언어당 요청 약 {r}회(음성 {l}줄과 번역 1회).',
    'They count against the free daily limit.': '하루 무료 한도에 포함됩니다.',
    'Make {n} versions': '버전 {n}개 만들기',
    'Channel look': '채널 스타일',
    'Voice ready: {l}': '음성 준비 완료: {l}',
    'Free voice on this computer (Piper)': '이 컴퓨터의 무료 음성(Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': '내레이션을 이 컴퓨터에서 만듭니다. 무료이고 하루 한도가 없으며 첫 다운로드 뒤에는 인터넷 없이 작동합니다. 온라인 음성보다 담백하게 들립니다. 무료 팀과 쓰면 영상마다 무료 요청을 약 50회 아낍니다. 수익 창출 영상에 쓸 수 있는 라이선스의 음성만 제공합니다.',
    'downloaded': '다운로드됨',
    'Download {mb} MB': '{mb}MB 다운로드',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': '다른 내레이션 언어에는 아직 상업용 라이선스의 무료 음성이 없습니다. 그 언어의 영상은 온라인 내레이터를 씁니다.',
    'Back to the default narrator': '기본 내레이터로 돌아가기',
    'Use the free voice on this computer': '이 컴퓨터의 무료 음성 사용',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': '새 영상과 썸네일마다 채널 스타일을 넣습니다: 로고, 색, 제목 글꼴, 짧은 인트로와 엔딩 카드. 이미 만든 영상은 다시 렌더링할 때까지 바뀌지 않습니다.',
    'Channel name': '채널 이름',
    'shown in the intro and on the end card': '인트로와 엔딩 카드에 표시',
    'Accent colour': '강조 색',
    'Headline font': '제목 글꼴',
    'Bold poster (Anton)': '굵은 포스터체(Anton)',
    'Classic serif (Playfair)': '클래식 세리프(Playfair)',
    'No logo': '로고 없음',
    'Change logo': '로고 바꾸기',
    'Choose logo': '로고 선택',
    'Remove': '제거',
    'PNG with a transparent background looks best.': '배경이 투명한 PNG가 가장 좋습니다.',
    'Intro: 2 seconds with the logo and channel name before the video': '인트로: 영상 앞에 로고와 채널 이름 2초',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': '엔딩 카드: 채널 이름과 구독하기 5초(YouTube 최종 화면 버튼은 Studio에서 위에 얹으세요)',
    'Small logo in the corner of the video and the thumbnail': '영상과 썸네일 모서리에 작은 로고',
    'The free limit has reset: continuing': '무료 한도가 초기화되었습니다: 이어서 진행',
    'This language version is not finished yet.': '이 언어 버전은 아직 완성되지 않았습니다.',
    'Autopilot approved: {s}': '자동 모드가 승인함: {s}',
    'No voice on this computer for {l}: using {m}': '{l}용 음성이 이 컴퓨터에 없습니다: {m} 사용',
    'Other languages need a licence.': '다른 언어에는 라이선스가 필요합니다.',
    'Version ready: {l}': '버전 완성: {l}',
    'Translating into {l}': '{l}로 번역 중',
    'Rendering Short {k}/{n}': 'Short {k}/{n} 렌더링 중',
    'Wait until the team has finished.': '팀이 끝낼 때까지 기다리세요.',
    'Export: scene {k}/{n}': '내보내기: 장면 {k}/{n}',
    'Edit timeline exported: {f}': '편집 타임라인을 내보냈습니다: {f}',
    'The queue needs an active licence (Settings → Licence).': '대기열에는 활성 라이선스가 필요합니다(설정 → 라이선스).',
    'The logo file is too big (over 8 MB).': '로고 파일이 너무 큽니다(8MB 초과).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube에 이 단어의 추천어가 없습니다. 더 짧거나 흔한 단어로 해 보세요.',
    'Downloading {l}: {p}%': '{l} 다운로드 중: {p}%',
    'the voice engine': '음성 엔진',
    'The download was incomplete. Try again.': '다운로드가 끝나지 않았습니다. 다시 시도하세요.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': '이 컴퓨터의 무료 음성은 아직 {l}를 말하지 못합니다. 설정에서 다른 내레이터를 고르세요.',
    'The voice engine download did not match its checksum. Try again.': '음성 엔진 다운로드가 체크섬과 맞지 않습니다. 다시 시도하세요.',
    'The voice engine could not be unpacked.': '음성 엔진의 압축을 풀 수 없습니다.',
    'The voice download did not match its checksum. Try again.': '음성 다운로드가 체크섬과 맞지 않습니다. 다시 시도하세요.',
    'The voice on this computer failed: {e}': '이 컴퓨터의 음성이 실패했습니다: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': '오늘 무료 모델 한도를 다 썼습니다(OpenRouter는 하루 50회 무료, $10을 한 번 충전하면 1000회). 앱이 켜져 있으면 한도가 초기화될 때 팀이 자동으로 이어 갑니다.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': '모든 에이전트가 무료 모델: 영상당 $0. 무료 OpenRouter 키가 필요합니다. 무료 모델은 하루 50회 요청(OpenRouter에 $10을 한 번 충전하면 하루 1000회)이 가능합니다. 6분 영상에는 약 80회가 필요해서, 하루 50회면 멈췄다가 다음 날 스스로 완성합니다. 이 컴퓨터의 무료 음성(Piper)을 쓰면 약 30회면 됩니다. 출처는 위키백과에서 가져옵니다.',
    'Maya is turning the searches into video topics. Free models can take a minute.': '마야가 검색어를 영상 주제로 바꾸는 중입니다. 무료 모델은 1분쯤 걸릴 수 있습니다.',
    'Finding topics': '주제 찾는 중',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: 단어별 큰 자막, 말하는 단어는 강조 색으로 표시',
    'Pixabay key (optional, more stock video)': 'Pixabay 키 (선택, 스톡 영상 추가)',
    'from pixabay.com/api/docs': 'pixabay.com/api/docs 에서',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': '시대와 상관없는 장면(바다, 하늘, 불, 풍경)에 Pexels와 Pixabay 스톡 영상 클립을 씁니다. 특정 인물이나 사건에는 쓰지 않습니다. Pexels 또는 Pixabay 키와 그림을 볼 수 있는 팀이 필요합니다.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Upload-Post 키 (선택, Shorts를 TikTok과 Instagram에 게시)',
    'from app.upload-post.com → API Keys': 'app.upload-post.com → API Keys 에서',
    'profile name': '프로필 이름',
    'AI agents (Claude Code and others)': 'AI 에이전트 (Claude Code 등)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': '스크립트와 AI 에이전트도 영상을 대기열에 넣을 수 있습니다: SmartestCatAI.exe --make "주제" --minutes 6 --language English --shorts 2. 앱 실행 방법과 완성 파일 위치를 알 수 있도록 에이전트에게 스킬 파일을 주세요.',
    'Show the skill file': '스킬 파일 보기',
    'TikTok and Instagram': 'TikTok 및 Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Shorts는 Upload-Post를 통해 TikTok과 Instagram 릴스에 올라갑니다. upload-post.com에서 계정을 한 번 연결한 뒤 API 키와 프로필 이름을 설정에 붙여 넣으세요. 무료 요금제: Instagram, 월 10회 게시. TikTok은 Upload-Post 유료 요금제가 필요합니다. 캡션은 Short 제목과 태그에서 만든 해시태그입니다.',
    'Add your Upload-Post API key and profile name in Settings first.': '먼저 설정에 Upload-Post API 키와 프로필 이름을 추가하세요.',
    'Post Short': 'Short 게시',
    'posted': '게시됨',
    'Posting… TikTok and Instagram can take a few minutes.': '게시 중… TikTok과 Instagram은 몇 분 걸릴 수 있습니다.',
    'Pick TikTok, Instagram or both.': 'TikTok, Instagram 또는 둘 다 선택하세요.',
    'The Short is not rendered yet.': 'Short가 아직 렌더링되지 않았습니다.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post가 API 키를 받지 않았습니다. 설정에서 확인하세요.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post가 아직 처리 중입니다. 다시 게시하기 전에 Upload-Post 대시보드(요청 {r})를 확인하세요.',
    'Only Shorts can be posted to TikTok and Instagram.': 'TikTok과 Instagram에는 Shorts만 게시할 수 있습니다.',
    'The agent skill file is missing. Reinstall the app.': '에이전트 스킬 파일이 없습니다. 앱을 다시 설치하세요.',
    'Downloading a video clip': '영상 클립 다운로드 중',
    'Posted to {p}: {u}': '{p}에 게시됨: {u}',
    'Posted to {p}': '{p}에 게시됨',
    'No connection to {name}. Check your internet.': '{name}에 연결할 수 없습니다. 인터넷을 확인하세요.',
    'The connection to {name} dropped.': '{name}과(와)의 연결이 끊겼습니다.',
    'The model provider is busy.': '모델 제공자가 혼잡합니다.',
    'The model provider had an error.': '모델 제공자에 오류가 발생했습니다.',
    'The model did not answer in time.': '모델이 제때 응답하지 않았습니다.',
    'The model stopped answering.': '모델 응답이 멈췄습니다.',
    'The model returned an empty answer.': '모델이 빈 응답을 반환했습니다.',
    '{m} Press Retry to try again.': '{m} 다시 하려면 “다시 시도”을(를) 누르세요.',
  },
}
export default ko
```

---

## src/renderer/src/locales/pt.ts

```ts
import type { Locale } from '../i18n'

const pt: Locale = {
  roles: {
    producer: ['Produtora', 'Planeja o vídeo, revisa cada resultado e devolve o trabalho quando não está bom o bastante.'],
    researcher: ['Pesquisador', 'Busca fontes primárias na web e reúne citações exatas com links.'],
    writer: ['Roteirista', 'Escreve a narração capítulo por capítulo, apenas com base na pesquisa.'],
    factchecker: ['Checador de fatos', 'Confere cada nome, data, número e citação com as fontes.'],
    storyboarder: ['Storyboarder', 'Decide o que o espectador vê em cada frase: foto, documento, citação, mapa ou número.'],
    archivist: ['Arquivista', 'Encontra imagens de licença livre em acervos públicos, analisa e confere a licença.'],
    artist: ['Ilustrador', 'Desenha ilustrações claramente estilizadas onde não há imagem real, e a arte da miniatura.'],
    narrator: ['Narrador', 'Grava a narração do roteiro linha por linha.'],
    sound: ['Mixadora de som', 'Escolhe a música e ajusta os níveis: voz por cima, música baixa por baixo.'],
    editor: ['Editor de vídeo', 'Monta a edição e renderiza o vídeo neste computador.'],
    inspector: ['Controle de qualidade', 'Analisa quadros do vídeo pronto e aponta quadros vazios, erros de digitação e incoerências.'],
    packager: ['Embalagem', 'Escreve títulos, descrição com fontes, capítulos, tags e o texto da miniatura.'],
  },
  stages: {
    angles: 'Abordagem', research: 'Pesquisa', script: 'Roteiro', factcheck: 'Checagem', shotlist: 'Storyboard',
    assets: 'Imagens', voice: 'Narração', render: 'Edição e render', inspect: 'Controle de qualidade', package: 'Embalagem',
  },
  dict: {
    'Thinking of angles': 'Pensando em abordagens', 'Searching sources': 'Buscando fontes', 'Checking the research': 'Revisando a pesquisa',
    'Writing the script': 'Escrevendo o roteiro', 'Reading the script': 'Lendo o roteiro', 'Checking facts': 'Checando fatos',
    'Fixing the script': 'Corrigindo o roteiro', 'Drawing the storyboard': 'Desenhando o storyboard', 'Choosing the music': 'Escolhendo a música',
    'Rendering the video': 'Renderizando o vídeo', 'Rendering the Short': 'Renderizando o Short', Done: 'Pronto', 'Checking the stills': 'Conferindo os quadros',
    'Writing title and description': 'Escrevendo título e descrição', 'Looking at candidates': 'Olhando candidatas', 'Searching again': 'Buscando de novo',
    'Searching archives': 'Buscando nos acervos', 'Drawing an illustration': 'Desenhando uma ilustração', 'Stopped by you': 'Parado por você',
    'Your video is finished.': 'Seu vídeo está pronto.', 'sources.md': 'fontes', research: 'pesquisa', script: 'roteiro',
    'music + levels': 'música e níveis', report: 'relatório',
    '{s} is ready for your review.': '{s}: pronto para sua revisão.', '{s}: finished': '{s}: concluído', 'You approved: {s}': 'Você aprovou: {s}',
    'Error: {e}': 'Erro: {e}', 'Research sent back: {r}': 'Pesquisa devolvida: {r}', 'Script sent back: {r}': 'Roteiro devolvido: {r}',
    'No illustration: {r}': 'Sem ilustração: {r}', 'Uploaded to YouTube: {u}': 'Enviado ao YouTube: {u}', 'Images {a}/{b}': 'Imagens {a}/{b}',
    'Recording line {a}/{b}': 'Gravando linha {a}/{b}', 'Looking at frame {a}/{b}': 'Olhando quadro {a}/{b}', 'Thumbnail {n}': 'Miniatura {n}',
    '{n} fixes': '{n} correções', '{n} shots': '{n} planos',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Este projeto atingiu o orçamento (${b}). Aumente o orçamento no painel do projeto para continuar.',
    'Choose an angle first.': 'Escolha uma abordagem primeiro.', 'Finish the video first.': 'Termine o vídeo primeiro.',
    'Project not found.': 'Projeto não encontrado.', 'This project has no Short.': 'Este projeto não tem Short.', 'The video file is missing.': 'O arquivo de vídeo não foi encontrado.',
    'Activate your licence first (Settings → Licence).': 'Ative sua licença primeiro (Configurações → Licença).',
    'The free trial video is already made. Buy a licence to make more videos.': 'O vídeo de teste grátis já foi feito. Compre uma licença para fazer mais vídeos.',
    'Add your {name} key in Settings first.': 'Adicione primeiro sua chave da {name} nas Configurações.',
    'Add the address of your custom server in Settings first.': 'Adicione primeiro o endereço do seu servidor nas Configurações.',
    '{name} rejected the API key. Check it in Settings.': '{name} recusou a chave de API. Confira nas Configurações.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'Saldo insuficiente na OpenRouter para este modelo (modelos de imagem precisam de pelo menos $1). Adicione créditos em openrouter.ai/settings/credits e clique em Tentar de novo.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'Saldo insuficiente na {name} para este modelo. Recarregue e clique em Tentar de novo.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} recusou o pedido (moderação, região ou plano). Tente outro modelo para este agente.',
    'This model is not available on {name}. Pick another model for this agent.': 'Este modelo não está disponível na {name}. Escolha outro modelo para este agente.',
    '{name} error {status}: {body}': 'Erro da {name} {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} não está aberto neste computador. Abra e clique em Tentar de novo.',
    'No connection to {name}. Check your internet. Retrying…': 'Sem conexão com {name}. Verifique sua internet. Tentando de novo…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} não aceitou os parâmetros para este modelo. Escolha outro modelo para este agente.',
    'The connection to {name} dropped. Retrying…': 'A conexão com {name} caiu. Tentando de novo…',
    '{name} rejected this key.': '{name} recusou esta chave.', '{name} answered with error {status}.': '{name} respondeu com o erro {status}.',
    '{name} is running.': '{name} está aberto.', 'No connection to {name}.': 'Sem conexão com {name}.', 'Key works.': 'A chave funciona.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} não gera voz. Escolha um modelo de voz da OpenRouter, OpenAI ou ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} não desenha imagens. Escolha um modelo de imagem da OpenRouter, OpenAI, Google ou xAI.',
    'The model provider is busy. Retrying…': 'O provedor do modelo está ocupado. Tentando de novo…', 'The model provider had an error. Retrying…': 'O provedor do modelo teve um erro. Tentando de novo…',
    'Stopped.': 'Parado.', 'The model did not answer in time. Retrying…': 'O modelo não respondeu a tempo. Tentando de novo…',
    'The model stopped answering. Retrying…': 'O modelo parou de responder. Tentando de novo…', 'The model returned an empty answer. Retrying…': 'O modelo devolveu uma resposta vazia. Tentando de novo…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'O modelo não devolveu dados utilizáveis duas vezes. Tente de novo ou escolha outro modelo para este agente.',
    'Could not load the model list from OpenRouter.': 'Não foi possível carregar a lista de modelos da OpenRouter.',
    'The voice service did not answer. Press Retry in a minute.': 'O serviço de voz não respondeu. Clique em Tentar de novo em um minuto.',
    'The illustrator model did not return an image.': 'O modelo do ilustrador não devolveu nenhuma imagem.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Esta chave de licença não foi encontrada. Copie de novo nos seus pedidos da Whop.',
    'This licence is not active (cancelled or expired).': 'Esta licença não está ativa (cancelada ou expirada).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Esta chave já está em uso em outro computador. Redefina nos seus pedidos da Whop e tente de novo.',
    'The licence service is busy. Try again in a minute.': 'O serviço de licenças está ocupado. Tente em um minuto.', 'The licence key looks wrong.': 'A chave de licença parece errada.',
    'This licence key is not valid.': 'Esta chave de licença não é válida.', 'No connection to the licence service. Check your internet.': 'Sem conexão com o serviço de licenças. Verifique sua internet.',
    'Licence activated. Thank you!': 'Licença ativada. Obrigado!', 'Developer build: no licence needed.': 'Versão de desenvolvimento: não precisa de licença.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'O envio ao YouTube não está configurado: adicione um cliente OAuth do Google em Configurações → YouTube.',
    'YouTube access expired. Connect your channel again.': 'O acesso ao YouTube expirou. Conecte seu canal de novo.', 'Connect your YouTube channel first.': 'Conecte seu canal do YouTube primeiro.',
    'Google sign-in was cancelled.': 'O login com Google foi cancelado.', 'Google sign-in timed out. Try again.': 'O login com Google expirou. Tente de novo.',
    'Google sign-in failed: {e}': 'O login com Google falhou: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'O Google não deu acesso permanente. Remova o app em myaccount.google.com/permissions e conecte de novo.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'A cota diária de envios do YouTube acabou. Tente amanhã ou adicione seu próprio cliente Google em Configurações → YouTube.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Seu canal atingiu o limite diário de envios no YouTube. Tente amanhã.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Esta conta Google ainda não tem canal no YouTube. Crie um em youtube.com e tente de novo.',
    'YouTube refused the upload ({r}).': 'O YouTube recusou o envio ({r}).',
    'YouTube did not start the upload. Try again.': 'O YouTube não iniciou o envio. Tente de novo.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'A conexão com o YouTube caiu várias vezes. Verifique sua internet e clique em Enviar de novo.',
    'YouTube did not confirm the upload.': 'O YouTube não confirmou o envio.', 'Thumbnail file is missing.': 'O arquivo da miniatura não foi encontrado.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'O YouTube não aceitou a miniatura personalizada: verifique seu canal por telefone em youtube.com/verify e defina no YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'A miniatura não foi enviada ({n}). Defina no YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'A miniatura não foi enviada. Defina no YouTube Studio.',
    'Something went wrong': 'Algo deu errado', 'AI video team': 'Equipe de vídeo com IA', '+ New video': '+ Novo vídeo', 'No projects yet.': 'Ainda não há projetos.',
    '⚙ Settings': '⚙ Configurações', 'Waiting for you: {s}': 'Aguardando você: {s}', 'Waiting for you': 'Aguardando você', 'Not started': 'Não iniciado', Working: 'Trabalhando',
    Paused: 'Pausado', Finished: 'Concluído', 'Needs attention': 'Precisa de atenção', 'Review now': 'Revisar agora', '■ Stop': '■ Parar', '▶ Start': '▶ Iniciar',
    '↻ Retry': '↻ Tentar de novo', '▶ Continue': '▶ Continuar', 'Open folder': 'Abrir pasta', 'Team log': 'Registro da equipe',
    'Press Start and watch the team work.': 'Clique em Iniciar e veja a equipe trabalhar.', 'Quality check': 'Controle de qualidade', Studio: 'Estúdio',
    Status: 'Status', 'Spent on this project': 'Gasto neste projeto', 'Default: {m}': 'Padrão: {m}',
    '${a} in / ${b} out per 1M tokens': '${a} entrada / ${b} saída por 1M de tokens',
    'Works on this computer, no model costs.': 'Funciona neste computador, sem custo de modelos.',
    'Live output': 'Saída ao vivo', 'Nothing yet.': 'Nada ainda.', idle: 'parado', thinking: 'trabalhando', waiting: 'aguardando', done: 'pronto', error: 'erro',
    'Create a project to put the team to work': 'Crie um projeto para colocar a equipe para trabalhar', Project: 'Projeto', 'of {m}': 'de {m}', Balance: 'Saldo',
    'Spent on this project / budget': 'Gasto neste projeto / orçamento', 'OpenRouter balance': 'Saldo da OpenRouter', 'You approve this step': 'Você aprova esta etapa',
    'runs on this PC': 'roda neste PC', '(free)': '(grátis)', Error: 'Erro', Video: 'Vídeo',
    'Updating to {v}… {p}%': 'Atualizando para {v}… {p}%', 'Version {v} is ready': 'A versão {v} está pronta', 'Restart to update': 'Reiniciar para atualizar',
    'Free trial: 1 video': 'Teste grátis: 1 vídeo', 'Free trial used': 'Teste grátis usado', 'Buy a licence': 'Comprar licença', 'Enter licence key': 'Inserir chave',
    Provider: 'Provedor', Model: 'Modelo', 'Choose a model': 'Escolha um modelo', 'Model name': 'Nome do modelo',
    'Connect more providers in Settings to see them here.': 'Conecte mais provedores nas Configurações para vê-los aqui.',
    Voice: 'Voz', 'Choose a voice': 'Escolha uma voz', Listen: 'Ouvir', '{n} voices. A preview costs a fraction of a cent.': '{n} vozes. Uma prévia custa uma fração de centavo.',
    'Hello! This is how I will narrate your video.': 'Olá! É assim que vou narrar seu vídeo.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo precisa de um modelo que pesquise na web: Perplexity, direto ou pela OpenRouter.',
    'AI providers': 'Provedores de IA', Narrator: 'Narrador', Other: 'Outros', Text: 'Texto', Vision: 'Visão', 'Web search': 'Busca na web', Images: 'Imagens',
    'not connected': 'não conectado', 'not set': 'não definido', 'on this computer': 'neste computador', 'API key': 'Chave de API',
    'API key (if the server needs one)': 'Chave de API (se o servidor pedir)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Roda neste computador, sem chave. Instale, baixe um modelo nele e deixe aberto.',
    Download: 'Baixar', 'Get a key': 'Obter chave', 'Remove key': 'Remover chave', Check: 'Verificar', 'Use for the whole team': 'Usar para toda a equipe',
    '{n} agents now use {p}.': '{n} agentes agora usam {p}.', 'Team models reset to defaults': 'Modelos da equipe redefinidos',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'As chaves ficam criptografadas neste computador. Você paga cada provedor diretamente. Só a OpenRouter cobre todos os agentes; outros provedores cobrem parte da equipe, e dá para misturá-los por agente.',
    'Connect an AI provider in Settings first.': 'Conecte primeiro um provedor de IA nas Configurações.',
    'New video': 'Novo vídeo', Topic: 'Tema', "e.g. Why the Titanic's lookouts had no binoculars": 'ex.: Por que os vigias do Titanic não tinham binóculos',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Qualquer nicho: história, ciência, negócios, natureza, tecnologia. A equipe vai propor 3 abordagens.',
    'Length: {n} min': 'Duração: {n} min', 'Narration language': 'Idioma da narração', Audience: 'Público', Tone: 'Tom',
    'Also make a vertical Short from the opening': 'Fazer também um Short vertical com a abertura', 'Budget limit for this video (USD)': 'Limite de orçamento para este vídeo (USD)',
    'Estimated model cost': 'Custo estimado dos modelos', 'plus voice. AI illustrations only if archives have no picture.': 'mais a voz. Ilustrações com IA só se os acervos não tiverem imagem.',
    'Start the team': 'Colocar a equipe para trabalhar', 'Describe the topic in a few words.': 'Descreva o tema em poucas palavras.',
    'Curious adults who like history and true stories': 'Adultos curiosos que gostam de história e de histórias reais', 'Calm, serious documentary': 'Documentário calmo e sério',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Teste grátis: um vídeo de até 3 minutos, com uma pequena marca «Made with The Smartest Cat AI».',
    'Nothing to review': 'Nada para revisar', 'The team will ask you when a step needs your decision.': 'A equipe vai chamar você quando uma etapa precisar da sua decisão.',
    'Choose the angle': 'Escolha a abordagem', 'Maya the producer suggests three ways to tell this story.': 'Maya, a produtora, sugere três jeitos de contar esta história.',
    'Or write your own title (optional)': 'Ou escreva seu próprio título (opcional)', 'Your own title and angle': 'Seu título e abordagem', 'New ideas': 'Outras ideias',
    'Use this angle': 'Usar esta abordagem', 'Review the script': 'Revise o roteiro',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} palavras, cerca de {m} min. Omar, o checador, encontrou {n} problemas; Lena corrigiu (marcado em verde). Edite o que quiser e aprove.',
    'What was fixed': 'O que foi corrigido', 'Fix: {f}': 'Correção: {f}', Hook: 'Gancho', 'Chapter {n}: {t}': 'Capítulo {n}: {t}', Ending: 'Final',
    'Rewrite from scratch': 'Reescrever do zero', 'Approve script': 'Aprovar roteiro', 'Review the images': 'Revise as imagens',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam encontrou estas em acervos gratuitos, cada uma com sua licença. Troque qualquer imagem com uma nova busca ou peça a Kai uma ilustração (marcada na tela como IA).',
    'no image': 'sem imagem', 'text card': 'cartão de texto', 'working…': 'trabalhando…', Search: 'Buscar', AI: 'IA',
    'Approve images and record the voice': 'Aprovar imagens e gravar a voz', 'loading…': 'carregando…', 'Final review': 'Revisão final',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Assista ao vídeo antes de publicar. Tudo está salvo na pasta do projeto.',
    'Title options': 'Opções de título', Description: 'Descrição', Chapters: 'Capítulos',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: uso de IA = {v}. Fontes, créditos das imagens e da música estão em out/upload.txt. Legendas: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Sim (o vídeo tem ilustrações com IA)', No: 'Não', 'Render again': 'Renderizar de novo', 'Approve and finish': 'Aprovar e concluir',
    Settings: 'Configurações', Saved: 'Salvo', 'saved {h}': 'salva {h}', 'Check and save': 'Verificar e salvar',
    'Default budget per video (USD)': 'Orçamento padrão por vídeo (USD)',
    'Pexels key (optional, more stock photos)': 'Chave do Pexels (opcional, mais fotos de banco)', saved: 'salva', Save: 'Salvar', 'from pexels.com/api': 'em pexels.com/api',
    'Projects folder': 'Pasta de projetos', Change: 'Alterar', 'Team models': 'Modelos da equipe',
    "Click any desk in the office to change that agent's provider and model.": 'Clique em qualquer mesa do escritório para trocar o provedor e o modelo desse agente.',
    'Reset all models to defaults': 'Redefinir todos os modelos', Licence: 'Licença', 'Active ({h})': 'Ativa ({h})', 'Not activated': 'Não ativada',
    'Developer build': 'Versão de desenvolvimento', 'Version {v}': 'Versão {v}', 'Interface language': 'Idioma da interface',
    Welcome: 'Boas-vindas', 'AI provider': 'Provedor de IA', Ready: 'Pronto', 'Meet your cat video team': 'Conheça sua equipe de gatos para vídeos',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Doze gatos pesquisam, escrevem, checam fatos, encontram imagens, narram, editam e embalam um vídeo documental para o YouTube. Você aprova a abordagem, o roteiro, as imagens e a edição final. O vídeo é renderizado neste computador.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Você usa sua própria chave de um provedor de IA (OpenRouter, OpenAI, Claude, Gemini e outros) e paga só pelo que usa (normalmente menos de $1 por vídeo, mais a voz).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'As imagens vêm de acervos gratuitos com suas licenças; ilustrações com IA sempre são marcadas.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'A equipe nunca inventa fatos de propósito, mas você responde pelo que publica. Revise o roteiro e as fontes.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Aceito o contrato de licença e entendo que sou responsável pelo conteúdo que publico.',
    Continue: 'Continuar', 'Activate your licence': 'Ative sua licença', 'Paste the licence key from your Whop orders.': 'Cole a chave de licença dos seus pedidos da Whop.',
    'Licence key': 'Chave de licença', Activate: 'Ativar', 'Try free: 1 video': 'Testar grátis: 1 vídeo',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Ainda não quer comprar? Faça grátis um vídeo de até 3 minutos. Ele terá uma pequena marca-d’água.',
    'Connect an AI provider': 'Conecte um provedor de IA', recommended: 'recomendado', 'Create a free account at': 'Crie uma conta grátis em',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Adicione créditos (comece com $5; ilustrações com IA precisam de pelo menos $1 no saldo).',
    'Create a key at': 'Crie uma chave em', 'and paste it here.': 'e cole aqui.', 'Check key': 'Verificar chave',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Uma única chave da OpenRouter cobre todos os agentes: texto, busca na web, imagens e voz. {p} cobre parte da equipe; o restante fica na OpenRouter, e você pode adicionar mais provedores nas Configurações.',
    'The team is at their desks': 'A equipe está nas mesas', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Comece seu primeiro vídeo: dê um tema, escolha a duração e veja o escritório trabalhar.',
    'Create my first video': 'Criar meu primeiro vídeo',
    'Upload to YouTube': 'Enviar ao YouTube', 'Connect YouTube': 'Conectar YouTube', 'Connected: {c}': 'Conectado: {c}', Disconnect: 'Desconectar',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Entre com o Google no navegador e permita os envios. O app guarda só um token de acesso, criptografado neste computador.',
    Title: 'Título', Tags: 'Tags', 'comma separated': 'separadas por vírgula', Visibility: 'Visibilidade', Private: 'Privado', Unlisted: 'Não listado', Public: 'Público',
    'Schedule (optional)': 'Agendar (opcional)', 'Upload video': 'Enviar vídeo', 'Upload Short': 'Enviar Short', 'Uploading… {p}%': 'Enviando… {p}%',
    'Setting the thumbnail…': 'Definindo a miniatura…', 'Uploaded: {u}': 'Enviado: {u}', 'Open on YouTube': 'Abrir no YouTube', 'Already uploaded': 'Já enviado',
    'AI disclosure': 'Aviso de IA', 'Tell YouTube the video contains realistic AI-generated content': 'Informar ao YouTube que o vídeo tem conteúdo realista gerado por IA',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Até o Google verificar o app, o YouTube deixa todo vídeo enviado como privado. Abra o YouTube Studio e torne-o público lá.',
    'Own Google client (optional)': 'Cliente Google próprio (opcional)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Para ter sua própria cota de envios: crie um cliente OAuth do tipo «Desktop app» no Google Cloud Console com a YouTube Data API ativada e cole aqui o ID e o segredo.',
    'Client ID': 'ID do cliente', 'Client secret': 'Segredo do cliente', 'Use built-in client': 'Usar o cliente integrado',
    'YouTube upload needs a Google client: add one below.': 'Para enviar ao YouTube é preciso um cliente Google: adicione abaixo.',
    'Short: title gets #Shorts': 'Short: o título recebe #Shorts',
    'Enter a budget in dollars, for example 5': 'Digite um orçamento em dólares, por exemplo 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'Excluir o projeto "{n}" e todos os seus arquivos? Isso não pode ser desfeito.',
    'Stop the project first': 'Primeiro pare o projeto',
    'Delete': 'Excluir',
    'Team preset applied: {p}': 'Equipe aplicada: {p}',
    'Free requests left today: {r} of {l}': 'Solicitações grátis restantes hoje: {r} de {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Precisa de uma chave OpenRouter (o cadastro é grátis).',
    'In use': 'Em uso',
    'Use this team': 'Usar esta equipe',
    '{n} of 5000 bytes': '{n} de 5000 bytes',
    'Ready-made teams': 'Equipes prontas',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'A equipe grátis não precisa de créditos. Modelos grátis permitem 50 solicitações por dia; uma recarga única de $10 aumenta para 1000.',
    'The app could not start': 'O aplicativo não conseguiu iniciar',
    'Try again': 'Tentar de novo',
    'Open the error log': 'Abrir o registro de erros',
    'Free': 'Grátis',
    'Cheap': 'Barato',
    'Best quality': 'Melhor qualidade',
    'Every agent on a free model, $0 per video': 'Todos os agentes em modelos grátis, $0 por vídeo',
    'Cheapest paid models, usually under $1 per video': 'Os modelos pagos mais baratos, geralmente menos de $1 por vídeo',
    'Strongest models, several times the cost': 'Os modelos mais fortes, várias vezes mais caro',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Todos os agentes em modelos grátis: $0 por vídeo. Precisa de uma chave grátis do OpenRouter. Modelos grátis permitem 50 solicitações por dia e um vídeo de 6 minutos precisa de cerca de 45, então um vídeo mais longo pode terminar no dia seguinte (clique em Continuar). Uma recarga única de $10 no OpenRouter aumenta o limite para 1000 por dia. As fontes vêm da Wikipédia.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'A equipe padrão: o modelo pago mais barato que faz bem cada tarefa, busca na web com Perplexity. Geralmente menos de $1 por vídeo.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Os modelos mais fortes para escrever e verificar, busca na web mais profunda, uma voz mais natural. Várias vezes o custo da equipe barata.',
    'Reading Wikipedia': 'Lendo a Wikipédia',
    'Reading the articles': 'Lendo os artigos',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'O limite de modelos grátis de hoje acabou (o OpenRouter dá 50 solicitações grátis por dia, ou 1000 após uma recarga única de $10). Clique em Continuar amanhã: a equipe retoma de onde parou.',
    'Write a topic first.': 'Primeiro escreva um tema.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'A Wikipédia tem pouco sobre este tema. Cite uma pessoa, lugar ou evento específico, ou dê ao Theo um modelo com busca na web (Perplexity) nas Configurações.',
    'Stop the running project first, then change the folder.': 'Primeiro pare o projeto em andamento e depois mude a pasta.',
    'Unknown video.': 'Vídeo desconhecido.',
    'Unknown stage.': 'Etapa desconhecida.',
    'File not found.': 'Arquivo não encontrado.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'O projeto atingiu o orçamento (${b}). Aumente o orçamento (o botão $ ao lado de Parar) e clique em Continuar.',
    'Budget: ${b}': 'Orçamento: ${b}',
    'Write a title first.': 'Primeiro escreva um título.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Alguns agentes usam um provedor sem chave: {list}. Adicione a chave em Configurações → Provedores de IA ou escolha uma equipe pronta.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'A descrição é longa demais para o YouTube: {n} de 5000 bytes (letras fora do alfabeto latino contam 2-3 bytes). Encurte o texto acima dos créditos.',
    'Pick a folder on this computer.': 'Escolha uma pasta neste computador.',
    'The server address must start with http:// or https://': 'O endereço do servidor deve começar com http:// ou https://',
    'Free limit used up. Continues by itself at {time}': 'Limite grátis esgotado. Continua sozinho às {time}',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Linha do tempo pronta: abra o .xml no DaVinci Resolve ou no Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Linha do tempo para DaVinci Resolve ou Premiere Pro',
    'Export for editing': 'Exportar para edição',
    'Find topics people search for': 'Encontrar temas que as pessoas buscam',
    'Also make vertical Shorts': 'Fazer também Shorts verticais',
    'How many': 'Quantos',
    'The first Short is cut from the opening, the others from the chapters.': 'O primeiro Short sai da abertura, os outros dos capítulos.',
    'Estimated cost': 'Custo estimado',
    'Estimated cost of {n} videos': 'Custo estimado de {n} vídeos',
    '{r} model requests': '{r} solicitações a modelos',
    '{f} of them to free models': '{f} a modelos grátis',
    'Fits in today\'s free limit ({l} left).': 'Cabe no limite grátis de hoje (restam {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'O limite grátis de hoje não basta (restam {l}): a equipe pausa e continua sozinha depois da renovação, cerca de {d} dias no total.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Aproximado: o custo real depende do tema. Imagens de IA só onde os arquivos não têm nada.',
    'Queue': 'Fila',
    'Write at least one topic (one per line).': 'Escreva pelo menos um tema (um por linha).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Escreva vários temas e deixe a equipe trabalhando, até de noite. No piloto automático a produtora escolhe a primeira abordagem e a equipe aceita as próprias revisões; você confere os vídeos prontos antes de publicar. O app precisa ficar aberto; o computador não entra em suspensão enquanto a fila trabalha.',
    'The queue needs an active licence.': 'A fila precisa de uma licença ativa.',
    'Topics, one per line': 'Temas, um por linha',
    'Add to the queue': 'Adicionar à fila',
    'Open': 'Abrir',
    'The queue is empty.': 'A fila está vazia.',
    'Remove finished': 'Remover concluídos',
    'Pause after this video': 'Pausar após este vídeo',
    '▶ Start the queue': '▶ Iniciar a fila',
    'Write a word or a name first.': 'Escreva primeiro uma palavra ou um nome.',
    'Added to the queue: {n}': 'Adicionados à fila: {n}',
    'Find topics': 'Encontrar temas',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'O que as pessoas realmente digitam na busca do YouTube, pelas sugestões do próprio YouTube. Escreva uma pessoa, um evento, um lugar ou um assunto; a produtora transforma as frases mais buscadas em temas de vídeo (uma solicitação ao modelo).',
    'Word or name': 'Palavra ou nome',
    'e.g. Titanic, Napoleon, Chernobyl': 'ex.: Titanic, Napoleão, Chernobyl',
    'Make this video': 'Fazer este vídeo',
    'What people search ({n})': 'O que as pessoas buscam ({n})',
    'Add {n} to the queue': 'Adicionar {n} à fila',
    'Which version to upload': 'Qual versão enviar',
    'Original': 'Original',
    'Add the translated titles and descriptions ({l})': 'Adicionar os títulos e descrições traduzidos ({l})',
    'Other languages': 'Outros idiomas',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'O mesmo vídeo para quem fala outros idiomas: a roteirista traduz o roteiro e os textos na tela, o narrador grava e o editor renderiza um vídeo separado com seus próprios Shorts, legendas, miniatura, título e descrição. As imagens continuam as mesmas.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Cerca de {r} solicitações por idioma ({l} falas e 1 tradução).',
    'They count against the free daily limit.': 'Eles contam no limite grátis diário.',
    'Make {n} versions': 'Fazer {n} versões',
    'Channel look': 'Visual do canal',
    'Voice ready: {l}': 'Voz pronta: {l}',
    'Free voice on this computer (Piper)': 'Voz grátis neste computador (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Narração feita no seu computador: grátis, sem limite diário, funciona sem internet após o primeiro download. Soa mais simples que as vozes online. Com a equipe grátis economiza cerca de 50 solicitações grátis por vídeo. Só são oferecidas vozes cuja licença permite vídeos monetizados.',
    'downloaded': 'baixada',
    'Download {mb} MB': 'Baixar {mb} MB',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Os outros idiomas ainda não têm voz grátis com licença comercial: vídeos nesses idiomas usam o narrador online.',
    'Back to the default narrator': 'Voltar ao narrador padrão',
    'Use the free voice on this computer': 'Usar a voz grátis deste computador',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'O visual do seu canal em cada vídeo e miniatura novos: logo, cor, fonte dos títulos, uma vinheta curta e uma tela final. Vídeos já renderizados não mudam até você renderizá-los de novo.',
    'Channel name': 'Nome do canal',
    'shown in the intro and on the end card': 'aparece na vinheta e na tela final',
    'Accent colour': 'Cor de destaque',
    'Headline font': 'Fonte dos títulos',
    'Bold poster (Anton)': 'Pôster em negrito (Anton)',
    'Classic serif (Playfair)': 'Serifada clássica (Playfair)',
    'No logo': 'Sem logo',
    'Change logo': 'Trocar logo',
    'Choose logo': 'Escolher logo',
    'Remove': 'Remover',
    'PNG with a transparent background looks best.': 'PNG com fundo transparente fica melhor.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Vinheta: 2 segundos com o logo e o nome do canal antes do vídeo',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Tela final: 5 segundos com o nome do canal e Inscreva-se (coloque os botões da tela final do YouTube por cima no Studio)',
    'Small logo in the corner of the video and the thumbnail': 'Logo pequeno no canto do vídeo e da miniatura',
    'The free limit has reset: continuing': 'O limite grátis foi renovado: continuando',
    'This language version is not finished yet.': 'Esta versão de idioma ainda não está pronta.',
    'Autopilot approved: {s}': 'Piloto automático aprovou: {s}',
    'No voice on this computer for {l}: using {m}': 'Sem voz neste computador para {l}: usando {m}',
    'Other languages need a licence.': 'Outros idiomas precisam de licença.',
    'Version ready: {l}': 'Versão pronta: {l}',
    'Translating into {l}': 'Traduzindo para {l}',
    'Rendering Short {k}/{n}': 'Renderizando Short {k}/{n}',
    'Wait until the team has finished.': 'Espere a equipe terminar.',
    'Export: scene {k}/{n}': 'Exportando: cena {k}/{n}',
    'Edit timeline exported: {f}': 'Linha do tempo exportada: {f}',
    'The queue needs an active licence (Settings → Licence).': 'A fila precisa de uma licença ativa (Configurações → Licença).',
    'The logo file is too big (over 8 MB).': 'O arquivo do logo é grande demais (mais de 8 MB).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'O YouTube não tem sugestões para esta palavra. Tente uma mais curta ou comum.',
    'Downloading {l}: {p}%': 'Baixando {l}: {p}%',
    'the voice engine': 'o motor de voz',
    'The download was incomplete. Try again.': 'O download ficou incompleto. Tente de novo.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'A voz grátis deste computador ainda não fala {l}. Escolha outro narrador nas Configurações.',
    'The voice engine download did not match its checksum. Try again.': 'O download do motor de voz não bateu com a soma de verificação. Tente de novo.',
    'The voice engine could not be unpacked.': 'Não foi possível descompactar o motor de voz.',
    'The voice download did not match its checksum. Try again.': 'O download da voz não bateu com a soma de verificação. Tente de novo.',
    'The voice on this computer failed: {e}': 'A voz deste computador falhou: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'O limite de modelos grátis de hoje acabou (o OpenRouter dá 50 solicitações grátis por dia, ou 1000 após uma recarga única de $10). A equipe continua sozinha quando o limite renovar, se o app estiver aberto.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Todos os agentes em modelos grátis: $0 por vídeo. Precisa de uma chave grátis do OpenRouter. Modelos grátis permitem 50 solicitações por dia (1000 por dia após uma recarga única de $10 no OpenRouter). Um vídeo de 6 minutos precisa de cerca de 80, então com 50 por dia ele pausa e termina sozinho no dia seguinte; com a voz grátis deste computador (Piper) precisa de cerca de 30. As fontes vêm da Wikipédia.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya está transformando as buscas em temas de vídeo. Modelos grátis podem levar um minuto.',
    'Finding topics': 'Buscando temas',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: legendas grandes palavra por palavra, a palavra falada destacada na cor de destaque',
    'Pixabay key (optional, more stock video)': 'Chave do Pixabay (opcional, mais vídeos de banco)',
    'from pixabay.com/api/docs': 'de pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Clipes de vídeo do Pexels e Pixabay para cenas atemporais (mar, céu, fogo, paisagens); nunca para pessoas ou eventos específicos. Precisa de uma chave do Pexels ou Pixabay e de uma equipe que vê imagens.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Chave do Upload-Post (opcional, publica Shorts no TikTok e Instagram)',
    'from app.upload-post.com → API Keys': 'de app.upload-post.com → API Keys',
    'profile name': 'nome do perfil',
    'AI agents (Claude Code and others)': 'Agentes de IA (Claude Code e outros)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Scripts e agentes de IA podem colocar vídeos na fila: SmartestCatAI.exe --make "tema" --minutes 6 --language English --shorts 2. Dê ao seu agente o arquivo de habilidade para ele saber usar o app e onde ficam os arquivos prontos.',
    'Show the skill file': 'Mostrar o arquivo de habilidade',
    'TikTok and Instagram': 'TikTok e Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Os Shorts vão para o TikTok e Instagram Reels pelo Upload-Post: conecte suas contas uma vez em upload-post.com e cole a chave de API e o nome do perfil nas Configurações. Plano grátis: Instagram, 10 posts por mês; o TikTok precisa de um plano pago do Upload-Post. A legenda é o título do Short com hashtags das tags.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Primeiro adicione sua chave de API do Upload-Post e o nome do perfil nas Configurações.',
    'Post Short': 'Publicar Short',
    'posted': 'publicado',
    'Posting… TikTok and Instagram can take a few minutes.': 'Publicando… TikTok e Instagram podem levar alguns minutos.',
    'Pick TikTok, Instagram or both.': 'Escolha TikTok, Instagram ou os dois.',
    'The Short is not rendered yet.': 'O Short ainda não foi renderizado.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'O Upload-Post não aceitou a chave de API. Confira nas Configurações.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'O Upload-Post ainda está processando. Confira o painel do Upload-Post (solicitação {r}) antes de publicar de novo.',
    'Only Shorts can be posted to TikTok and Instagram.': 'Só Shorts podem ser publicados no TikTok e Instagram.',
    'The agent skill file is missing. Reinstall the app.': 'O arquivo de habilidade está faltando. Reinstale o app.',
    'Downloading a video clip': 'Baixando um clipe de vídeo',
    'Posted to {p}: {u}': 'Publicado no {p}: {u}',
    'Posted to {p}': 'Publicado no {p}',
    'No connection to {name}. Check your internet.': 'Sem conexão com {name}. Verifique sua internet.',
    'The connection to {name} dropped.': 'A conexão com {name} caiu.',
    'The model provider is busy.': 'O provedor do modelo está ocupado.',
    'The model provider had an error.': 'O provedor do modelo teve um erro.',
    'The model did not answer in time.': 'O modelo não respondeu a tempo.',
    'The model stopped answering.': 'O modelo parou de responder.',
    'The model returned an empty answer.': 'O modelo devolveu uma resposta vazia.',
    '{m} Press Retry to try again.': '{m} Clique em «Tentar de novo» para tentar de novo.',
  },
}
export default pt
```

---

## src/renderer/src/locales/ru.ts

```ts
import type { Locale } from '../i18n'

const ru: Locale = {
  roles: {
    producer: ['Продюсер', 'Планирует видео, проверяет каждый результат и возвращает работу, если она недостаточно хороша.'],
    researcher: ['Исследователь', 'Ищет в интернете первоисточники и собирает точные цитаты со ссылками.'],
    writer: ['Сценарист', 'Пишет текст глава за главой, только по собранным источникам.'],
    factchecker: ['Фактчекер', 'Сверяет с источниками каждое имя, дату, число и цитату.'],
    storyboarder: ['Раскадровщица', 'Решает, что зритель видит на каждой фразе: фото, документ, цитату, карту, число.'],
    archivist: ['Архивист', 'Находит картинки со свободной лицензией в открытых архивах, смотрит их и проверяет лицензию.'],
    artist: ['Иллюстратор', 'Рисует явно стилизованные иллюстрации там, где настоящей картинки нет, и арт для обложки.'],
    narrator: ['Диктор', 'Озвучивает сценарий строка за строкой.'],
    sound: ['Звукорежиссёр', 'Подбирает музыку и выставляет уровни: голос сверху, музыка тихо под ним.'],
    editor: ['Монтажёр', 'Собирает монтаж и рендерит видео на этом компьютере.'],
    inspector: ['Контроль качества', 'Смотрит кадры готового видео и отмечает пустые кадры, опечатки и несоответствия.'],
    packager: ['Упаковка', 'Пишет названия, описание с источниками, главы, теги и текст для обложки.'],
  },
  stages: {
    angles: 'Подача', research: 'Исследование', script: 'Сценарий', factcheck: 'Фактчек', shotlist: 'Раскадровка',
    assets: 'Картинки', voice: 'Озвучка', render: 'Монтаж и рендер', inspect: 'Проверка качества', package: 'Упаковка',
  },
  dict: {
    // engine labels and logs
    'Thinking of angles': 'Придумываю подачу', 'Searching sources': 'Ищу источники', 'Checking the research': 'Проверяю исследование',
    'Writing the script': 'Пишу сценарий', 'Reading the script': 'Читаю сценарий', 'Checking facts': 'Проверяю факты',
    'Fixing the script': 'Исправляю сценарий', 'Drawing the storyboard': 'Рисую раскадровку', 'Choosing the music': 'Подбираю музыку',
    'Rendering the video': 'Рендерю видео', 'Rendering the Short': 'Рендерю Shorts', Done: 'Готово', 'Checking the stills': 'Проверяю кадры',
    'Writing title and description': 'Пишу название и описание', 'Looking at candidates': 'Смотрю варианты', 'Searching again': 'Ищу заново',
    'Searching archives': 'Ищу в архивах', 'Drawing an illustration': 'Рисую иллюстрацию', 'Stopped by you': 'Остановлено вами',
    'Your video is finished.': 'Видео готово.', 'sources.md': 'источники', research: 'исследование', script: 'сценарий',
    'music + levels': 'музыка и уровни', report: 'отчёт',
    '{s} is ready for your review.': '{s}: готово, ждёт вашей проверки.', '{s}: finished': '{s}: готово', 'You approved: {s}': 'Вы одобрили: {s}',
    'Error: {e}': 'Ошибка: {e}', 'Research sent back: {r}': 'Исследование возвращено на доработку: {r}', 'Script sent back: {r}': 'Сценарий возвращён на доработку: {r}',
    'No illustration: {r}': 'Без иллюстрации: {r}', 'Uploaded to YouTube: {u}': 'Загружено на YouTube: {u}', 'Images {a}/{b}': 'Картинки {a}/{b}',
    'Recording line {a}/{b}': 'Записываю строку {a}/{b}', 'Looking at frame {a}/{b}': 'Смотрю кадр {a}/{b}', 'Thumbnail {n}': 'Обложка {n}',
    '{n} fixes': 'исправлений: {n}', '{n} shots': 'кадров: {n}',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Проект израсходовал бюджет (${b}). Увеличьте бюджет, чтобы продолжить.',
    // engine and main-process errors
    'Choose an angle first.': 'Сначала выберите подачу.', 'Finish the video first.': 'Сначала доделайте видео.',
    'Project not found.': 'Проект не найден.', 'This project has no Short.': 'В этом проекте нет Shorts.', 'The video file is missing.': 'Файл видео не найден.',
    'Activate your licence first (Settings → Licence).': 'Сначала активируйте лицензию (Настройки → Лицензия).',
    'The free trial video is already made. Buy a licence to make more videos.': 'Бесплатное пробное видео уже сделано. Купите лицензию, чтобы делать больше видео.',
    'Add your {name} key in Settings first.': 'Сначала добавьте ключ {name} в настройках.',
    'Add the address of your custom server in Settings first.': 'Сначала впишите адрес своего сервера в настройках.',
    '{name} rejected the API key. Check it in Settings.': '{name} отклонил API-ключ. Проверьте его в настройках.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'На OpenRouter не хватает денег для этой модели (моделям картинок нужно хотя бы $1 на балансе). Пополните баланс на openrouter.ai/settings/credits и нажмите «Повторить».',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'На {name} не хватает денег для этой модели. Пополните баланс и нажмите «Повторить».',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} отказал в запросе (модерация, регион или тариф). Выберите этому агенту другую модель.',
    'This model is not available on {name}. Pick another model for this agent.': 'Этой модели нет на {name}. Выберите этому агенту другую модель.',
    '{name} error {status}: {body}': 'Ошибка {name} {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} не запущен на этом компьютере. Запустите его и нажмите «Повторить».',
    'No connection to {name}. Check your internet. Retrying…': 'Нет связи с {name}. Проверьте интернет. Пробую снова…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} не принял параметры запроса для этой модели. Выберите этому агенту другую модель.',
    'The connection to {name} dropped. Retrying…': 'Связь с {name} оборвалась. Пробую снова…',
    '{name} rejected this key.': '{name} отклонил этот ключ.', '{name} answered with error {status}.': '{name} ответил ошибкой {status}.',
    '{name} is running.': '{name} запущен.', 'No connection to {name}.': 'Нет связи с {name}.', 'Key works.': 'Ключ работает.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} не умеет озвучивать. Выберите модель голоса из OpenRouter, OpenAI или ElevenLabs.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} не умеет рисовать. Выберите модель картинок из OpenRouter, OpenAI, Google или xAI.',
    'The model provider is busy. Retrying…': 'Провайдер модели занят. Пробую снова…', 'The model provider had an error. Retrying…': 'У провайдера модели ошибка. Пробую снова…',
    'Stopped.': 'Остановлено.', 'The model did not answer in time. Retrying…': 'Модель не ответила вовремя. Пробую снова…',
    'The model stopped answering. Retrying…': 'Модель перестала отвечать. Пробую снова…', 'The model returned an empty answer. Retrying…': 'Модель вернула пустой ответ. Пробую снова…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'Модель дважды вернула непригодный ответ. Попробуйте снова или выберите этому агенту другую модель.',
    'Could not load the model list from OpenRouter.': 'Не удалось загрузить список моделей с OpenRouter.',
    'The voice service did not answer. Press Retry in a minute.': 'Сервис озвучки не ответил. Нажмите «Повторить» через минуту.',
    'The illustrator model did not return an image.': 'Модель иллюстратора не вернула картинку.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Такой ключ лицензии не найден. Скопируйте его ещё раз из заказов на Whop.',
    'This licence is not active (cancelled or expired).': 'Лицензия не активна (отменена или истекла).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Этот ключ уже используется на другом компьютере. Сбросьте его в заказах Whop и попробуйте снова.',
    'The licence service is busy. Try again in a minute.': 'Сервис лицензий занят. Попробуйте через минуту.', 'The licence key looks wrong.': 'Ключ лицензии выглядит неверно.',
    'This licence key is not valid.': 'Ключ лицензии недействителен.', 'No connection to the licence service. Check your internet.': 'Нет связи с сервисом лицензий. Проверьте интернет.',
    'Licence activated. Thank you!': 'Лицензия активирована. Спасибо!', 'Developer build: no licence needed.': 'Сборка разработчика: лицензия не нужна.',
    // YouTube errors
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'Загрузка на YouTube не настроена: добавьте Google OAuth-клиент в Настройки → YouTube.',
    'YouTube access expired. Connect your channel again.': 'Доступ к YouTube истёк. Подключите канал снова.', 'Connect your YouTube channel first.': 'Сначала подключите канал YouTube.',
    'Google sign-in was cancelled.': 'Вход в Google отменён.', 'Google sign-in timed out. Try again.': 'Время входа в Google истекло. Попробуйте снова.',
    'Google sign-in failed: {e}': 'Вход в Google не удался: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google не дал постоянного доступа. Удалите приложение на myaccount.google.com/permissions и подключите снова.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'Дневная квота загрузок YouTube исчерпана. Попробуйте завтра или добавьте свой Google-клиент в Настройки → YouTube.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Канал достиг дневного лимита загрузок на YouTube. Попробуйте завтра.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'У этого аккаунта Google ещё нет канала YouTube. Создайте его на youtube.com и попробуйте снова.',
    'YouTube refused the upload ({r}).': 'YouTube отклонил загрузку ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube не начал загрузку. Попробуйте снова.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'Связь с YouTube постоянно обрывалась. Проверьте интернет и нажмите «Загрузить» снова.',
    'YouTube did not confirm the upload.': 'YouTube не подтвердил загрузку.', 'Thumbnail file is missing.': 'Файл обложки не найден.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube не принял свою обложку: подтвердите канал по телефону на youtube.com/verify и поставьте обложку в YouTube Studio.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'Обложка не загрузилась ({n}). Поставьте её в YouTube Studio.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'Обложка не загрузилась. Поставьте её в YouTube Studio.',
    // sidebar, project bar, office
    'Something went wrong': 'Что-то пошло не так', 'AI video team': 'Команда для видео', '+ New video': '+ Новое видео', 'No projects yet.': 'Проектов пока нет.',
    '⚙ Settings': '⚙ Настройки', 'Waiting for you: {s}': 'Ждёт вас: {s}', 'Waiting for you': 'Ждёт вас', 'Not started': 'Не начат', Working: 'В работе',
    Paused: 'На паузе', Finished: 'Готово', 'Needs attention': 'Нужно внимание', 'Review now': 'Проверить', '■ Stop': '■ Стоп', '▶ Start': '▶ Старт',
    '↻ Retry': '↻ Повторить', '▶ Continue': '▶ Продолжить', 'Open folder': 'Открыть папку', 'Team log': 'Журнал команды',
    'Press Start and watch the team work.': 'Нажмите «Старт» и смотрите, как работает команда.', 'Quality check': 'Проверка качества', Studio: 'Студия',
    Status: 'Статус', 'Spent on this project': 'Потрачено на проект', 'Default: {m}': 'По умолчанию: {m}',
    '${a} in / ${b} out per 1M tokens': '${a} вход / ${b} выход за 1 млн токенов',
    'Works on this computer, no model costs.': 'Работает на этом компьютере, без затрат на модели.',
    'Live output': 'Что пишет сейчас', 'Nothing yet.': 'Пока ничего.', idle: 'ждёт', thinking: 'работает', waiting: 'ждёт', done: 'готово', error: 'ошибка',
    'Create a project to put the team to work': 'Создайте проект, чтобы команда взялась за работу', Project: 'Проект', 'of {m}': 'из {m}', Balance: 'Баланс',
    'Spent on this project / budget': 'Потрачено на проект / бюджет', 'OpenRouter balance': 'Баланс OpenRouter', 'You approve this step': 'Этот шаг одобряете вы',
    'runs on this PC': 'работает на этом ПК', '(free)': '(бесплатно)', Error: 'Ошибка', Video: 'Видео',
    'Updating to {v}… {p}%': 'Обновление до {v}… {p}%', 'Version {v} is ready': 'Версия {v} готова', 'Restart to update': 'Перезапустить и обновить',
    'Free trial: 1 video': 'Бесплатно: 1 видео', 'Free trial used': 'Пробное видео сделано', 'Buy a licence': 'Купить лицензию', 'Enter licence key': 'Ввести ключ',
    // agent card, providers, voice
    Provider: 'Провайдер', Model: 'Модель', 'Choose a model': 'Выберите модель', 'Model name': 'Название модели',
    'Connect more providers in Settings to see them here.': 'Подключите других провайдеров в настройках, и они появятся здесь.',
    Voice: 'Голос', 'Choose a voice': 'Выберите голос', Listen: 'Послушать', '{n} voices. A preview costs a fraction of a cent.': 'Голосов: {n}. Прослушивание стоит доли цента.',
    'Hello! This is how I will narrate your video.': 'Привет! Вот так я озвучу ваше видео.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Тео нужна модель, которая ищет в интернете: Perplexity, напрямую или через OpenRouter.',
    'AI providers': 'ИИ-провайдеры', Narrator: 'Диктор', Other: 'Прочее', Text: 'Текст', Vision: 'Зрение', 'Web search': 'Поиск в интернете', Images: 'Картинки',
    'not connected': 'не подключён', 'not set': 'не задан', 'on this computer': 'на этом компьютере', 'API key': 'API-ключ',
    'API key (if the server needs one)': 'API-ключ (если сервер его требует)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Работает на этом компьютере, ключ не нужен. Установите программу, скачайте в ней модель и держите её запущенной.',
    Download: 'Скачать', 'Get a key': 'Получить ключ', 'Remove key': 'Удалить ключ', Check: 'Проверить', 'Use for the whole team': 'Отдать всей команде',
    '{n} agents now use {p}.': 'Агентов на {p}: {n}.', 'Team models reset to defaults': 'Модели команды сброшены по умолчанию',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Ключи хранятся зашифрованными на этом компьютере. Каждому провайдеру вы платите напрямую. Один OpenRouter покрывает всех агентов; другие провайдеры покрывают часть команды, и их можно смешивать по агентам.',
    'Connect an AI provider in Settings first.': 'Сначала подключите ИИ-провайдера в настройках.',
    // new project
    'New video': 'Новое видео', Topic: 'Тема', "e.g. Why the Titanic's lookouts had no binoculars": 'Например: почему у впередсмотрящих «Титаника» не было бинокля',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Любая ниша: история, наука, бизнес, природа, технологии. Команда предложит 3 варианта подачи.',
    'Length: {n} min': 'Длина: {n} мин', 'Narration language': 'Язык озвучки', Audience: 'Аудитория', Tone: 'Тон',
    'Also make a vertical Short from the opening': 'Сделать ещё вертикальный Shorts из начала', 'Budget limit for this video (USD)': 'Бюджет на это видео (USD)',
    'Estimated model cost': 'Примерная стоимость моделей', 'plus voice. AI illustrations only if archives have no picture.': 'плюс озвучка. ИИ-иллюстрации только если в архивах нет картинки.',
    'Start the team': 'Запустить команду', 'Describe the topic in a few words.': 'Опишите тему в нескольких словах.',
    'Curious adults who like history and true stories': 'Любознательные взрослые, которые любят историю и реальные истории', 'Calm, serious documentary': 'Спокойная серьёзная документалка',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Бесплатная проба: одно видео до 3 минут с небольшой пометкой «Made with The Smartest Cat AI».',
    // gates
    'Nothing to review': 'Проверять нечего', 'The team will ask you when a step needs your decision.': 'Команда позовёт вас, когда понадобится ваше решение.',
    'Choose the angle': 'Выберите подачу', 'Maya the producer suggests three ways to tell this story.': 'Продюсер Майя предлагает три способа рассказать эту историю.',
    'Or write your own title (optional)': 'Или напишите своё название (необязательно)', 'Your own title and angle': 'Ваше название и подача', 'New ideas': 'Другие идеи',
    'Use this angle': 'Взять эту подачу', 'Review the script': 'Проверьте сценарий',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} слов, примерно {m} мин. Фактчекер Омар нашёл проблем: {n}; Лена их исправила (отмечено зелёным). Поправьте что угодно и одобрите.',
    'What was fixed': 'Что исправлено', 'Fix: {f}': 'Исправление: {f}', Hook: 'Начало', 'Chapter {n}: {t}': 'Глава {n}: {t}', Ending: 'Концовка',
    'Rewrite from scratch': 'Переписать заново', 'Approve script': 'Одобрить сценарий', 'Review the images': 'Проверьте картинки',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Сэм нашёл их в бесплатных архивах, у каждой своя лицензия. Замените любую картинку новым поиском или попросите Кая нарисовать иллюстрацию (на экране она подписана как ИИ).',
    'no image': 'нет картинки', 'text card': 'текстовая карточка', 'working…': 'работаю…', Search: 'Найти', AI: 'ИИ',
    'Approve images and record the voice': 'Одобрить картинки и записать голос', 'loading…': 'загрузка…', 'Final review': 'Финальная проверка',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Посмотрите видео перед публикацией. Всё сохранено в папке проекта.',
    'Title options': 'Варианты названия', Description: 'Описание', Chapters: 'Главы',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: использование ИИ = {v}. Источники, авторы картинок и музыки в out/upload.txt. Субтитры: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Да (в видео есть ИИ-иллюстрации)', No: 'Нет', 'Render again': 'Отрендерить заново', 'Approve and finish': 'Одобрить и закончить',
    // settings
    Settings: 'Настройки', Saved: 'Сохранено', 'saved {h}': 'сохранён {h}', 'Check and save': 'Проверить и сохранить',
    'Default budget per video (USD)': 'Бюджет на видео по умолчанию (USD)',
    'Pexels key (optional, more stock photos)': 'Ключ Pexels (необязательно, больше стоковых фото)', saved: 'сохранён', Save: 'Сохранить', 'from pexels.com/api': 'с pexels.com/api',
    'Projects folder': 'Папка проектов', Change: 'Изменить', 'Team models': 'Модели команды',
    "Click any desk in the office to change that agent's provider and model.": 'Нажмите на любой стол в офисе, чтобы сменить провайдера и модель этого агента.',
    'Reset all models to defaults': 'Вернуть все модели по умолчанию', Licence: 'Лицензия', 'Active ({h})': 'Активна ({h})', 'Not activated': 'Не активирована',
    'Developer build': 'Сборка разработчика', 'Version {v}': 'Версия {v}', 'Interface language': 'Язык интерфейса',
    // wizard
    Welcome: 'Привет', 'AI provider': 'ИИ-провайдер', Ready: 'Готово', 'Meet your cat video team': 'Знакомьтесь: ваша кошачья команда',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'Двенадцать котов ищут источники, пишут, проверяют факты, находят картинки, озвучивают, монтируют и упаковывают документальное видео для YouTube. Вы одобряете подачу, сценарий, картинки и финальный монтаж. Видео рендерится на этом компьютере.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Вы используете свой ключ ИИ-провайдера (OpenRouter, OpenAI, Claude, Gemini и другие) и платите только за то, что используете (обычно меньше $1 за видео плюс озвучка).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Картинки берутся из бесплатных архивов вместе с лицензиями; ИИ-иллюстрации всегда подписаны.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'Команда не выдумывает факты намеренно, но за публикацию отвечаете вы. Проверяйте сценарий и источники.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Я принимаю лицензионное соглашение и понимаю, что отвечаю за публикуемый контент.',
    Continue: 'Продолжить', 'Activate your licence': 'Активируйте лицензию', 'Paste the licence key from your Whop orders.': 'Вставьте ключ лицензии из заказов на Whop.',
    'Licence key': 'Ключ лицензии', Activate: 'Активировать', 'Try free: 1 video': 'Попробовать бесплатно: 1 видео',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Пока не готовы купить? Сделайте одно видео до 3 минут бесплатно. На нём будет небольшой водяной знак.',
    'Connect an AI provider': 'Подключите ИИ-провайдера', recommended: 'рекомендуем', 'Create a free account at': 'Создайте бесплатный аккаунт на',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Пополните баланс (начните с $5; ИИ-иллюстрациям нужно хотя бы $1 на балансе).',
    'Create a key at': 'Создайте ключ на', 'and paste it here.': 'и вставьте его сюда.', 'Check key': 'Проверить ключ',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Один ключ OpenRouter покрывает всех агентов: текст, поиск в интернете, картинки и голос. {p} покрывает часть команды; остальные остаются на OpenRouter, а других провайдеров можно добавить в настройках.',
    'The team is at their desks': 'Команда за столами', 'Start your first video: give a topic, choose the length, and watch the office work.': 'Начните первое видео: задайте тему, выберите длину и смотрите, как работает офис.',
    'Create my first video': 'Создать первое видео',
    // YouTube panel
    'Upload to YouTube': 'Загрузить на YouTube', 'Connect YouTube': 'Подключить YouTube', 'Connected: {c}': 'Подключён: {c}', Disconnect: 'Отключить',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Войдите в Google в браузере и разрешите загрузку. Программа хранит только токен доступа, зашифрованный на этом компьютере.',
    Title: 'Название', Tags: 'Теги', 'comma separated': 'через запятую', Visibility: 'Доступ', Private: 'Ограниченный доступ', Unlisted: 'По ссылке', Public: 'Открытый доступ',
    'Schedule (optional)': 'Отложенная публикация (необязательно)', 'Upload video': 'Загрузить видео', 'Upload Short': 'Загрузить Shorts', 'Uploading… {p}%': 'Загружаю… {p}%',
    'Setting the thumbnail…': 'Ставлю обложку…', 'Uploaded: {u}': 'Загружено: {u}', 'Open on YouTube': 'Открыть на YouTube', 'Already uploaded': 'Уже загружено',
    'AI disclosure': 'Пометка об ИИ', 'Tell YouTube the video contains realistic AI-generated content': 'Сообщить YouTube, что в видео есть реалистичный контент, созданный ИИ',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Пока программа не прошла проверку Google, YouTube оставляет каждое загруженное видео с ограниченным доступом. Откройте YouTube Studio и сделайте его открытым там.',
    'Own Google client (optional)': 'Свой Google-клиент (необязательно)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Для своей квоты загрузок: создайте OAuth-клиент типа «Desktop app» в Google Cloud Console с включённым YouTube Data API и вставьте сюда его ID и секрет.',
    'Client ID': 'ID клиента', 'Client secret': 'Секрет клиента', 'Use built-in client': 'Использовать встроенный клиент',
    'YouTube upload needs a Google client: add one below.': 'Для загрузки на YouTube нужен Google-клиент: добавьте его ниже.',
    'Short: title gets #Shorts': 'Shorts: к названию добавится #Shorts',
    'Enter a budget in dollars, for example 5': 'Введите бюджет в долларах, например 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': 'Удалить проект «{n}» и все его файлы? Отменить это нельзя.',
    'Stop the project first': 'Сначала остановите проект',
    'Delete': 'Удалить',
    'Team preset applied: {p}': 'Команда настроена: {p}',
    'Free requests left today: {r} of {l}': 'Бесплатных запросов на сегодня: {r} из {l}',
    'Needs an OpenRouter key (sign-up is free).': 'Нужен ключ OpenRouter (регистрация бесплатная).',
    'In use': 'Используется',
    'Use this team': 'Выбрать эту команду',
    '{n} of 5000 bytes': '{n} из 5000 байт',
    'Ready-made teams': 'Готовые команды',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'Для бесплатной команды пополнять баланс не нужно. Бесплатные модели дают 50 запросов в день; разовое пополнение на $10 поднимает лимит до 1000.',
    'The app could not start': 'Программа не смогла запуститься',
    'Try again': 'Попробовать снова',
    'Open the error log': 'Открыть журнал ошибок',
    'Free': 'Бесплатно',
    'Cheap': 'Дёшево',
    'Best quality': 'Лучшее качество',
    'Every agent on a free model, $0 per video': 'Все агенты на бесплатных моделях, $0 за видео',
    'Cheapest paid models, usually under $1 per video': 'Самые дешёвые платные модели, обычно меньше $1 за видео',
    'Strongest models, several times the cost': 'Самые сильные модели, в несколько раз дороже',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Все агенты на бесплатных моделях: $0 за видео. Нужен бесплатный ключ OpenRouter. Бесплатные модели дают 50 запросов в день, а видео на 6 минут требует около 45, поэтому длинное видео может доделаться на следующий день (нажмите «Продолжить»). Разовое пополнение OpenRouter на $10 поднимает лимит до 1000 в день. Источники берутся из Википедии.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'Команда по умолчанию: для каждой работы самая дешёвая платная модель, которая с ней справляется, поиск в интернете через Perplexity. Обычно меньше $1 за видео.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Самые сильные модели для текста и проверки, более глубокий поиск, более живой голос. В несколько раз дороже дешёвой команды.',
    'Reading Wikipedia': 'Читаю Википедию',
    'Reading the articles': 'Читаю статьи',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'Лимит бесплатных моделей на сегодня исчерпан (OpenRouter даёт 50 бесплатных запросов в день или 1000 после разового пополнения на $10). Нажмите «Продолжить» завтра: команда продолжит с того места, где остановилась.',
    'Write a topic first.': 'Сначала напишите тему.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'В Википедии слишком мало по этой теме. Назовите конкретного человека, место или событие, или дайте Тео модель с поиском в интернете (Perplexity) в настройках.',
    'Stop the running project first, then change the folder.': 'Сначала остановите работающий проект, потом меняйте папку.',
    'Unknown video.': 'Неизвестное видео.',
    'Unknown stage.': 'Неизвестный этап.',
    'File not found.': 'Файл не найден.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'Проект израсходовал бюджет (${b}). Увеличьте бюджет (кнопка с $ рядом со «Стоп») и нажмите «Продолжить».',
    'Budget: ${b}': 'Бюджет: ${b}',
    'Write a title first.': 'Сначала напишите название.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Некоторые агенты работают через провайдера без ключа: {list}. Добавьте ключ в «Настройки → ИИ-провайдеры» или выберите готовую команду.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'Описание слишком длинное для YouTube: {n} из 5000 байт (буквы не латинского алфавита занимают 2-3 байта). Сократите текст над титрами.',
    'Pick a folder on this computer.': 'Выберите папку на этом компьютере.',
    'The server address must start with http:// or https://': 'Адрес сервера должен начинаться с http:// или https://',
    'Free limit used up. Continues by itself at {time}': 'Бесплатный лимит исчерпан. Продолжит сам в {time}',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Монтажный проект готов: откройте .xml в DaVinci Resolve или Premiere Pro.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'Монтажный проект для DaVinci Resolve или Premiere Pro',
    'Export for editing': 'Экспорт для монтажа',
    'Find topics people search for': 'Найти темы, которые ищут',
    'Also make vertical Shorts': 'Сделать ещё вертикальные Shorts',
    'How many': 'Сколько',
    'The first Short is cut from the opening, the others from the chapters.': 'Первый Short из начала видео, остальные из глав.',
    'Estimated cost': 'Примерная стоимость',
    'Estimated cost of {n} videos': 'Примерная стоимость {n} видео',
    '{r} model requests': '{r} запросов к моделям',
    '{f} of them to free models': 'из них {f} к бесплатным моделям',
    'Fits in today\'s free limit ({l} left).': 'Укладывается в сегодняшний бесплатный лимит (осталось {l}).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'Сегодняшнего бесплатного лимита не хватит (осталось {l}): команда встанет на паузу и сама продолжит после сброса, всего около {d} дн.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Приблизительно: реальная цена зависит от темы. ИИ-картинки только там, где в архивах ничего нет.',
    'Queue': 'Очередь',
    'Write at least one topic (one per line).': 'Напишите хотя бы одну тему (по одной на строку).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Напишите несколько тем и оставьте команду работать, хоть на ночь. На автопилоте продюсер берёт первую подачу, а команда сама принимает свои проверки; готовые видео вы смотрите перед публикацией. Программа должна оставаться открытой; пока очередь работает, компьютер не уснёт.',
    'The queue needs an active licence.': 'Для очереди нужна активная лицензия.',
    'Topics, one per line': 'Темы, по одной на строку',
    'Add to the queue': 'Добавить в очередь',
    'Open': 'Открыть',
    'The queue is empty.': 'Очередь пуста.',
    'Remove finished': 'Убрать готовые',
    'Pause after this video': 'Пауза после этого видео',
    '▶ Start the queue': '▶ Запустить очередь',
    'Write a word or a name first.': 'Сначала напишите слово или имя.',
    'Added to the queue: {n}': 'Добавлено в очередь: {n}',
    'Find topics': 'Найти темы',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'Что люди на самом деле вводят в поиск YouTube, по подсказкам самого YouTube. Напишите человека, событие, место или предмет; продюсер превратит самые частые запросы в темы для видео (один запрос к модели).',
    'Word or name': 'Слово или имя',
    'e.g. Titanic, Napoleon, Chernobyl': 'например: Титаник, Наполеон, Чернобыль',
    'Make this video': 'Сделать это видео',
    'What people search ({n})': 'Что ищут люди ({n})',
    'Add {n} to the queue': 'Добавить {n} в очередь',
    'Which version to upload': 'Какую версию загрузить',
    'Original': 'Оригинал',
    'Add the translated titles and descriptions ({l})': 'Добавить переведённые названия и описания ({l})',
    'Other languages': 'Другие языки',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'То же видео для зрителей на других языках: сценаристка переводит текст и надписи, диктор озвучивает, монтажёр рендерит отдельное видео со своими Shorts, субтитрами, обложкой, названием и описанием. Картинки остаются те же.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Около {r} запросов на язык ({l} строк озвучки и 1 перевод).',
    'They count against the free daily limit.': 'Они расходуют бесплатный дневной лимит.',
    'Make {n} versions': 'Сделать версий: {n}',
    'Channel look': 'Оформление канала',
    'Voice ready: {l}': 'Голос готов: {l}',
    'Free voice on this computer (Piper)': 'Бесплатный голос на этом компьютере (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Озвучка делается прямо на вашем компьютере: бесплатно, без дневного лимита, после первой загрузки работает без интернета. Звучит проще, чем онлайн-голоса. С бесплатной командой экономит около 50 бесплатных запросов на каждое видео. Предлагаются только голоса, лицензия которых разрешает монетизированные видео.',
    'downloaded': 'скачан',
    'Download {mb} MB': 'Скачать {mb} МБ',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Для других языков озвучки бесплатного голоса с коммерческой лицензией пока нет: видео на этих языках озвучивает онлайн-диктор.',
    'Back to the default narrator': 'Вернуть обычного диктора',
    'Use the free voice on this computer': 'Озвучивать бесплатным голосом на этом компьютере',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'Стиль вашего канала в каждом новом видео и обложке: логотип, цвет, шрифт заголовков, короткая заставка и концовка. Уже готовые видео не меняются, пока вы их не перерендерите.',
    'Channel name': 'Название канала',
    'shown in the intro and on the end card': 'показывается в заставке и в концовке',
    'Accent colour': 'Акцентный цвет',
    'Headline font': 'Шрифт заголовков',
    'Bold poster (Anton)': 'Жирный плакатный (Anton)',
    'Classic serif (Playfair)': 'Классический с засечками (Playfair)',
    'No logo': 'Нет логотипа',
    'Change logo': 'Сменить логотип',
    'Choose logo': 'Выбрать логотип',
    'Remove': 'Убрать',
    'PNG with a transparent background looks best.': 'Лучше всего PNG с прозрачным фоном.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Заставка: 2 секунды с логотипом и названием канала перед видео',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Концовка: 5 секунд с названием канала и «Подпишитесь» (кнопки конечной заставки YouTube ставятся поверх в Studio)',
    'Small logo in the corner of the video and the thumbnail': 'Маленький логотип в углу видео и обложки',
    'The free limit has reset: continuing': 'Бесплатный лимит обновился: продолжаю',
    'This language version is not finished yet.': 'Эта языковая версия ещё не готова.',
    'Autopilot approved: {s}': 'Автопилот принял: {s}',
    'No voice on this computer for {l}: using {m}': 'Для языка {l} нет голоса на этом компьютере: озвучивает {m}',
    'Other languages need a licence.': 'Для других языков нужна лицензия.',
    'Version ready: {l}': 'Версия готова: {l}',
    'Translating into {l}': 'Перевожу на {l}',
    'Rendering Short {k}/{n}': 'Рендер Short {k}/{n}',
    'Wait until the team has finished.': 'Подождите, пока команда закончит.',
    'Export: scene {k}/{n}': 'Экспорт: сцена {k}/{n}',
    'Edit timeline exported: {f}': 'Монтажный проект сохранён: {f}',
    'The queue needs an active licence (Settings → Licence).': 'Для очереди нужна активная лицензия (Настройки → Лицензия).',
    'The logo file is too big (over 8 MB).': 'Файл логотипа слишком большой (больше 8 МБ).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'У YouTube нет подсказок для этого слова. Попробуйте короче или проще.',
    'Downloading {l}: {p}%': 'Загрузка: {l}, {p}%',
    'the voice engine': 'голосовой движок',
    'The download was incomplete. Try again.': 'Загрузка не завершилась. Попробуйте ещё раз.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'Бесплатный голос на этом компьютере пока не говорит на языке {l}. Выберите другого диктора в настройках.',
    'The voice engine download did not match its checksum. Try again.': 'Скачанный голосовой движок не совпал с контрольной суммой. Попробуйте ещё раз.',
    'The voice engine could not be unpacked.': 'Не удалось распаковать голосовой движок.',
    'The voice download did not match its checksum. Try again.': 'Скачанный голос не совпал с контрольной суммой. Попробуйте ещё раз.',
    'The voice on this computer failed: {e}': 'Голос на этом компьютере не сработал: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'Лимит бесплатных моделей на сегодня исчерпан (OpenRouter даёт 50 бесплатных запросов в день или 1000 после разового пополнения на $10). Команда продолжит сама, когда лимит обновится, если программа открыта.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Все агенты на бесплатных моделях: $0 за видео. Нужен бесплатный ключ OpenRouter. Бесплатные модели дают 50 запросов в день (1000 в день после разового пополнения OpenRouter на $10). Видео на 6 минут требует около 80, поэтому при 50 в день команда встаёт на паузу и сама доделывает его на следующий день; с бесплатным голосом на этом компьютере (Piper) нужно около 30. Источники берутся из Википедии.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Майя превращает запросы в темы для видео. Бесплатные модели могут думать около минуты.',
    'Finding topics': 'Ищу темы',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: крупные субтитры по словам, произносимое слово подсвечено цветом канала',
    'Pixabay key (optional, more stock video)': 'Ключ Pixabay (необязательно, больше стоковых видео)',
    'from pixabay.com/api/docs': 'с pixabay.com/api/docs',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Стоковые видеоклипы с Pexels и Pixabay для вне-временных кадров (море, небо, огонь, пейзажи); никогда для конкретных людей и событий. Нужен ключ Pexels или Pixabay и команда, которая видит картинки.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Ключ Upload-Post (необязательно, публикует Shorts в TikTok и Instagram)',
    'from app.upload-post.com → API Keys': 'с app.upload-post.com → API Keys',
    'profile name': 'имя профиля',
    'AI agents (Claude Code and others)': 'ИИ-агенты (Claude Code и другие)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Скрипты и ИИ-агенты могут ставить видео в очередь: SmartestCatAI.exe --make "тема" --minutes 6 --language English --shorts 2. Дайте агенту файл навыка: в нём написано, как запускать программу и где лежат готовые файлы.',
    'Show the skill file': 'Показать файл навыка',
    'TikTok and Instagram': 'TikTok и Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Shorts уходят в TikTok и Instagram Reels через Upload-Post: один раз подключите аккаунты на upload-post.com, затем вставьте его API-ключ и имя профиля в Настройках. Бесплатный тариф: Instagram, 10 публикаций в месяц; для TikTok нужен платный тариф Upload-Post. Подпись: название Short и хэштеги из тегов.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Сначала добавьте API-ключ Upload-Post и имя профиля в Настройках.',
    'Post Short': 'Опубликовать Short',
    'posted': 'опубликовано',
    'Posting… TikTok and Instagram can take a few minutes.': 'Публикую… TikTok и Instagram могут занять несколько минут.',
    'Pick TikTok, Instagram or both.': 'Выберите TikTok, Instagram или оба.',
    'The Short is not rendered yet.': 'Short ещё не отрендерен.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post не принял API-ключ. Проверьте его в Настройках.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post ещё обрабатывает публикацию. Проверьте панель Upload-Post (запрос {r}), прежде чем публиковать снова.',
    'Only Shorts can be posted to TikTok and Instagram.': 'В TikTok и Instagram можно публиковать только Shorts.',
    'The agent skill file is missing. Reinstall the app.': 'Файл навыка для агентов не найден. Переустановите программу.',
    'Downloading a video clip': 'Скачиваю видеоклип',
    'Posted to {p}: {u}': 'Опубликовано в {p}: {u}',
    'Posted to {p}': 'Опубликовано в {p}',
    'No connection to {name}. Check your internet.': 'Нет связи с {name}. Проверьте интернет.',
    'The connection to {name} dropped.': 'Связь с {name} оборвалась.',
    'The model provider is busy.': 'Провайдер модели занят.',
    'The model provider had an error.': 'У провайдера модели ошибка.',
    'The model did not answer in time.': 'Модель не ответила вовремя.',
    'The model stopped answering.': 'Модель перестала отвечать.',
    'The model returned an empty answer.': 'Модель вернула пустой ответ.',
    '{m} Press Retry to try again.': '{m} Нажмите «Повторить», чтобы попробовать снова.',
  },
}
export default ru
```

---

## src/renderer/src/locales/tr.ts

```ts
import type { Locale } from '../i18n'

const tr: Locale = {
  roles: {
    producer: ['Yapımcı', 'Videoyu planlar, her sonucu kontrol eder ve yeterince iyi olmayan işi geri gönderir.'],
    researcher: ['Araştırmacı', 'Web’de birincil kaynakları arar ve bağlantılarıyla birlikte birebir alıntılar toplar.'],
    writer: ['Senarist', 'Anlatımı bölüm bölüm, yalnızca araştırmaya dayanarak yazar.'],
    factchecker: ['Doğrulayıcı', 'Her ismi, tarihi, sayıyı ve alıntıyı kaynaklarla karşılaştırır.'],
    storyboarder: ['Storyboard sanatçısı', 'İzleyicinin her cümlede ne göreceğine karar verir: fotoğraf, belge, alıntı, harita veya sayı.'],
    archivist: ['Arşivci', 'Açık arşivlerde özgür lisanslı görseller bulur, inceler ve lisansı kontrol eder.'],
    artist: ['İllüstratör', 'Gerçek görsel olmayan yerlere açıkça stilize illüstrasyonlar ve küçük resim görseli çizer.'],
    narrator: ['Seslendirmen', 'Senaryoyu satır satır seslendirir.'],
    sound: ['Ses miksajcısı', 'Müziği seçer ve seviyeleri ayarlar: ses önde, müzik altta kısık.'],
    editor: ['Kurgucu', 'Kurguyu yapar ve videoyu bu bilgisayarda render eder.'],
    inspector: ['Kalite kontrol', 'Bitmiş videodan kareler inceler; boş kareleri, yazım hatalarını ve uyumsuzlukları işaretler.'],
    packager: ['Paketleme', 'Başlıklar, kaynaklı açıklama, bölümler, etiketler ve küçük resim metnini yazar.'],
  },
  stages: {
    angles: 'Yaklaşım', research: 'Araştırma', script: 'Senaryo', factcheck: 'Doğrulama', shotlist: 'Storyboard',
    assets: 'Görseller', voice: 'Seslendirme', render: 'Kurgu ve render', inspect: 'Kalite kontrol', package: 'Paketleme',
  },
  dict: {
    'Thinking of angles': 'Yaklaşımlar düşünüyorum', 'Searching sources': 'Kaynak arıyorum', 'Checking the research': 'Araştırmayı kontrol ediyorum',
    'Writing the script': 'Senaryoyu yazıyorum', 'Reading the script': 'Senaryoyu okuyorum', 'Checking facts': 'Bilgileri doğruluyorum',
    'Fixing the script': 'Senaryoyu düzeltiyorum', 'Drawing the storyboard': 'Storyboard çiziyorum', 'Choosing the music': 'Müziği seçiyorum',
    'Rendering the video': 'Video render ediliyor', 'Rendering the Short': 'Short render ediliyor', Done: 'Bitti', 'Checking the stills': 'Kareleri kontrol ediyorum',
    'Writing title and description': 'Başlık ve açıklama yazıyorum', 'Looking at candidates': 'Adaylara bakıyorum', 'Searching again': 'Yeniden arıyorum',
    'Searching archives': 'Arşivlerde arıyorum', 'Drawing an illustration': 'İllüstrasyon çiziyorum', 'Stopped by you': 'Sen durdurdun',
    'Your video is finished.': 'Videon hazır.', 'sources.md': 'kaynaklar', research: 'araştırma', script: 'senaryo',
    'music + levels': 'müzik ve seviyeler', report: 'rapor',
    '{s} is ready for your review.': '{s}: incelemene hazır.', '{s}: finished': '{s}: bitti', 'You approved: {s}': 'Onayladın: {s}',
    'Error: {e}': 'Hata: {e}', 'Research sent back: {r}': 'Araştırma geri gönderildi: {r}', 'Script sent back: {r}': 'Senaryo geri gönderildi: {r}',
    'No illustration: {r}': 'İllüstrasyon yok: {r}', 'Uploaded to YouTube: {u}': 'YouTube’a yüklendi: {u}', 'Images {a}/{b}': 'Görseller {a}/{b}',
    'Recording line {a}/{b}': '{a}/{b}. satır kaydediliyor', 'Looking at frame {a}/{b}': '{a}/{b}. kareye bakıyorum', 'Thumbnail {n}': 'Küçük resim {n}',
    '{n} fixes': '{n} düzeltme', '{n} shots': '{n} çekim',
    'This project reached its budget (${b}). Raise the budget in the project panel to continue.': 'Bu proje bütçesine ulaştı (${b}). Devam etmek için proje panelinden bütçeyi artır.',
    'Choose an angle first.': 'Önce bir yaklaşım seç.', 'Finish the video first.': 'Önce videoyu bitir.',
    'Project not found.': 'Proje bulunamadı.', 'This project has no Short.': 'Bu projede Short yok.', 'The video file is missing.': 'Video dosyası bulunamadı.',
    'Activate your licence first (Settings → Licence).': 'Önce lisansını etkinleştir (Ayarlar → Lisans).',
    'The free trial video is already made. Buy a licence to make more videos.': 'Ücretsiz deneme videosu zaten yapıldı. Daha fazla video için lisans satın al.',
    'Add your {name} key in Settings first.': 'Önce Ayarlar’da {name} anahtarını ekle.',
    'Add the address of your custom server in Settings first.': 'Önce Ayarlar’da kendi sunucunun adresini ekle.',
    '{name} rejected the API key. Check it in Settings.': '{name} API anahtarını reddetti. Ayarlar’dan kontrol et.',
    'Not enough OpenRouter credits for this model (image models need at least $1 on the balance). Add credits at openrouter.ai/settings/credits, then press Retry.': 'Bu model için OpenRouter bakiyesi yetersiz (görsel modelleri en az $1 ister). openrouter.ai/settings/credits adresinden yükleme yap ve Yeniden dene’ye bas.',
    'Not enough credits on {name} for this model. Top up the balance, then press Retry.': 'Bu model için {name} bakiyesi yetersiz. Yükleme yap ve Yeniden dene’ye bas.',
    '{name} refused this request (moderation, region or plan). Try another model for this agent.': '{name} isteği reddetti (moderasyon, bölge veya plan). Bu ajan için başka bir model dene.',
    'This model is not available on {name}. Pick another model for this agent.': 'Bu model {name} üzerinde yok. Bu ajan için başka bir model seç.',
    '{name} error {status}: {body}': '{name} hatası {status}: {body}',
    '{name} is not running on this computer. Start it, then press Retry.': '{name} bu bilgisayarda çalışmıyor. Başlat ve Yeniden dene’ye bas.',
    'No connection to {name}. Check your internet. Retrying…': '{name} ile bağlantı yok. İnternetini kontrol et. Yeniden deniyorum…',
    '{name} rejected the request settings for this model. Pick another model for this agent.': '{name} bu modelin istek ayarlarını kabul etmedi. Bu ajan için başka bir model seç.',
    'The connection to {name} dropped. Retrying…': '{name} ile bağlantı koptu. Yeniden deniyorum…',
    '{name} rejected this key.': '{name} bu anahtarı reddetti.', '{name} answered with error {status}.': '{name} {status} hatasıyla yanıt verdi.',
    '{name} is running.': '{name} çalışıyor.', 'No connection to {name}.': '{name} ile bağlantı yok.', 'Key works.': 'Anahtar çalışıyor.',
    '{name} cannot make speech. Pick a voice model from OpenRouter, OpenAI or ElevenLabs.': '{name} ses üretemez. OpenRouter, OpenAI veya ElevenLabs’ten bir ses modeli seç.',
    '{name} cannot draw images. Pick an image model from OpenRouter, OpenAI, Google or xAI.': '{name} görsel çizemez. OpenRouter, OpenAI, Google veya xAI’den bir görsel modeli seç.',
    'The model provider is busy. Retrying…': 'Model sağlayıcısı meşgul. Yeniden deniyorum…', 'The model provider had an error. Retrying…': 'Model sağlayıcısında hata oluştu. Yeniden deniyorum…',
    'Stopped.': 'Durduruldu.', 'The model did not answer in time. Retrying…': 'Model zamanında yanıt vermedi. Yeniden deniyorum…',
    'The model stopped answering. Retrying…': 'Model yanıt vermeyi bıraktı. Yeniden deniyorum…', 'The model returned an empty answer. Retrying…': 'Model boş yanıt verdi. Yeniden deniyorum…',
    'The model did not return usable data twice. Try again or pick another model for this agent.': 'Model iki kez kullanılabilir veri vermedi. Tekrar dene veya bu ajan için başka bir model seç.',
    'Could not load the model list from OpenRouter.': 'OpenRouter’dan model listesi yüklenemedi.',
    'The voice service did not answer. Press Retry in a minute.': 'Ses servisi yanıt vermedi. Bir dakika sonra Yeniden dene’ye bas.',
    'The illustrator model did not return an image.': 'İllüstratör modeli görsel döndürmedi.',
    'This licence key was not found. Copy it again from your Whop orders.': 'Bu lisans anahtarı bulunamadı. Whop siparişlerinden tekrar kopyala.',
    'This licence is not active (cancelled or expired).': 'Bu lisans etkin değil (iptal edilmiş veya süresi dolmuş).',
    'This key is already used on another computer. Reset it in your Whop orders, then try again.': 'Bu anahtar başka bir bilgisayarda kullanılıyor. Whop siparişlerinden sıfırla ve tekrar dene.',
    'The licence service is busy. Try again in a minute.': 'Lisans servisi meşgul. Bir dakika sonra tekrar dene.', 'The licence key looks wrong.': 'Lisans anahtarı hatalı görünüyor.',
    'This licence key is not valid.': 'Bu lisans anahtarı geçerli değil.', 'No connection to the licence service. Check your internet.': 'Lisans servisiyle bağlantı yok. İnternetini kontrol et.',
    'Licence activated. Thank you!': 'Lisans etkinleştirildi. Teşekkürler!', 'Developer build: no licence needed.': 'Geliştirici sürümü: lisans gerekmez.',
    'YouTube upload is not set up: add a Google OAuth client in Settings → YouTube.': 'YouTube yüklemesi ayarlanmamış: Ayarlar → YouTube bölümüne bir Google OAuth istemcisi ekle.',
    'YouTube access expired. Connect your channel again.': 'YouTube erişiminin süresi doldu. Kanalını yeniden bağla.', 'Connect your YouTube channel first.': 'Önce YouTube kanalını bağla.',
    'Google sign-in was cancelled.': 'Google ile giriş iptal edildi.', 'Google sign-in timed out. Try again.': 'Google ile girişin süresi doldu. Tekrar dene.',
    'Google sign-in failed: {e}': 'Google ile giriş başarısız: {e}',
    'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.': 'Google kalıcı erişim vermedi. Uygulamayı myaccount.google.com/permissions adresinden kaldır ve yeniden bağlan.',
    'YouTube daily upload quota is used up. Try again tomorrow, or add your own Google client in Settings → YouTube.': 'YouTube günlük yükleme kotası doldu. Yarın tekrar dene veya Ayarlar → YouTube bölümüne kendi Google istemcini ekle.',
    'Your channel reached its daily upload limit on YouTube. Try again tomorrow.': 'Kanalın YouTube’daki günlük yükleme sınırına ulaştı. Yarın tekrar dene.',
    'This Google account has no YouTube channel yet. Create one at youtube.com, then try again.': 'Bu Google hesabının henüz YouTube kanalı yok. youtube.com’da bir kanal oluştur ve tekrar dene.',
    'YouTube refused the upload ({r}).': 'YouTube yüklemeyi reddetti ({r}).',
    'YouTube did not start the upload. Try again.': 'YouTube yüklemeyi başlatmadı. Tekrar dene.',
    'The connection to YouTube kept dropping. Check your internet and press Upload again.': 'YouTube bağlantısı sürekli koptu. İnternetini kontrol et ve tekrar Yükle’ye bas.',
    'YouTube did not confirm the upload.': 'YouTube yüklemeyi onaylamadı.', 'Thumbnail file is missing.': 'Küçük resim dosyası bulunamadı.',
    'YouTube did not accept the custom thumbnail: verify your channel by phone at youtube.com/verify, then set it in YouTube Studio.': 'YouTube özel küçük resmi kabul etmedi: kanalını youtube.com/verify adresinde telefonla doğrula ve YouTube Studio’dan ayarla.',
    'The thumbnail was not uploaded ({n}). Set it in YouTube Studio.': 'Küçük resim yüklenmedi ({n}). YouTube Studio’dan ayarla.',
    'The thumbnail was not uploaded. Set it in YouTube Studio.': 'Küçük resim yüklenmedi. YouTube Studio’dan ayarla.',
    'Something went wrong': 'Bir şeyler ters gitti', 'AI video team': 'Yapay zekâ video ekibi', '+ New video': '+ Yeni video', 'No projects yet.': 'Henüz proje yok.',
    '⚙ Settings': '⚙ Ayarlar', 'Waiting for you: {s}': 'Seni bekliyor: {s}', 'Waiting for you': 'Seni bekliyor', 'Not started': 'Başlamadı', Working: 'Çalışıyor',
    Paused: 'Duraklatıldı', Finished: 'Bitti', 'Needs attention': 'İlgi gerekiyor', 'Review now': 'Şimdi incele', '■ Stop': '■ Durdur', '▶ Start': '▶ Başlat',
    '↻ Retry': '↻ Yeniden dene', '▶ Continue': '▶ Devam et', 'Open folder': 'Klasörü aç', 'Team log': 'Ekip günlüğü',
    'Press Start and watch the team work.': 'Başlat’a bas ve ekibin çalışmasını izle.', 'Quality check': 'Kalite kontrol', Studio: 'Stüdyo',
    Status: 'Durum', 'Spent on this project': 'Bu projeye harcanan', 'Default: {m}': 'Varsayılan: {m}',
    '${a} in / ${b} out per 1M tokens': '1M token başına ${a} giriş / ${b} çıkış',
    'Works on this computer, no model costs.': 'Bu bilgisayarda çalışır, model maliyeti yok.',
    'Live output': 'Canlı çıktı', 'Nothing yet.': 'Henüz bir şey yok.', idle: 'boşta', thinking: 'çalışıyor', waiting: 'bekliyor', done: 'bitti', error: 'hata',
    'Create a project to put the team to work': 'Ekibi çalıştırmak için bir proje oluştur', Project: 'Proje', 'of {m}': '{m} içinden', Balance: 'Bakiye',
    'Spent on this project / budget': 'Bu projeye harcanan / bütçe', 'OpenRouter balance': 'OpenRouter bakiyesi', 'You approve this step': 'Bu adımı sen onaylarsın',
    'runs on this PC': 'bu bilgisayarda çalışır', '(free)': '(ücretsiz)', Error: 'Hata', Video: 'Video',
    'Updating to {v}… {p}%': '{v} sürümüne güncelleniyor… %{p}', 'Version {v} is ready': '{v} sürümü hazır', 'Restart to update': 'Güncellemek için yeniden başlat',
    'Free trial: 1 video': 'Ücretsiz deneme: 1 video', 'Free trial used': 'Ücretsiz deneme kullanıldı', 'Buy a licence': 'Lisans satın al', 'Enter licence key': 'Lisans anahtarı gir',
    Provider: 'Sağlayıcı', Model: 'Model', 'Choose a model': 'Bir model seç', 'Model name': 'Model adı',
    'Connect more providers in Settings to see them here.': 'Burada görmek için Ayarlar’dan başka sağlayıcılar bağla.',
    Voice: 'Ses', 'Choose a voice': 'Bir ses seç', Listen: 'Dinle', '{n} voices. A preview costs a fraction of a cent.': '{n} ses. Bir ön dinleme bir sentin çok küçük bir kısmına mal olur.',
    'Hello! This is how I will narrate your video.': 'Merhaba! Videonu böyle anlatacağım.',
    'Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.': 'Theo’nun web’de arama yapan bir modele ihtiyacı var: doğrudan veya OpenRouter üzerinden Perplexity.',
    'AI providers': 'Yapay zekâ sağlayıcıları', Narrator: 'Seslendirmen', Other: 'Diğer', Text: 'Metin', Vision: 'Görme', 'Web search': 'Web araması', Images: 'Görseller',
    'not connected': 'bağlı değil', 'not set': 'ayarlanmadı', 'on this computer': 'bu bilgisayarda', 'API key': 'API anahtarı',
    'API key (if the server needs one)': 'API anahtarı (sunucu istiyorsa)',
    'Runs on this computer, no key needed. Install it, download a model in it and keep it running.': 'Bu bilgisayarda çalışır, anahtar gerekmez. Kur, içinde bir model indir ve açık tut.',
    Download: 'İndir', 'Get a key': 'Anahtar al', 'Remove key': 'Anahtarı kaldır', Check: 'Kontrol et', 'Use for the whole team': 'Tüm ekip için kullan',
    '{n} agents now use {p}.': 'Artık {n} ajan {p} kullanıyor.', 'Team models reset to defaults': 'Ekip modelleri varsayılana döndü',
    'Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.': 'Anahtarlar bu bilgisayarda şifreli saklanır. Her sağlayıcıya doğrudan ödeme yaparsın. Tek başına OpenRouter tüm ajanları karşılar; diğer sağlayıcılar ekibin bir kısmını karşılar ve ajan bazında karıştırılabilir.',
    'Connect an AI provider in Settings first.': 'Önce Ayarlar’dan bir yapay zekâ sağlayıcısı bağla.',
    'New video': 'Yeni video', Topic: 'Konu', "e.g. Why the Titanic's lookouts had no binoculars": 'ör. Titanik’in gözcülerinin neden dürbünü yoktu',
    'Any niche: history, science, business, nature, technology. The team will propose 3 angles.': 'Her niş: tarih, bilim, iş dünyası, doğa, teknoloji. Ekip 3 yaklaşım önerecek.',
    'Length: {n} min': 'Süre: {n} dk', 'Narration language': 'Anlatım dili', Audience: 'Hedef kitle', Tone: 'Ton',
    'Also make a vertical Short from the opening': 'Girişten dikey bir Short da yap', 'Budget limit for this video (USD)': 'Bu video için bütçe sınırı (USD)',
    'Estimated model cost': 'Tahmini model maliyeti', 'plus voice. AI illustrations only if archives have no picture.': 'artı seslendirme. Yapay zekâ illüstrasyonları yalnızca arşivlerde görsel yoksa.',
    'Start the team': 'Ekibi başlat', 'Describe the topic in a few words.': 'Konuyu birkaç kelimeyle anlat.',
    'Curious adults who like history and true stories': 'Tarihi ve gerçek hikâyeleri seven meraklı yetişkinler', 'Calm, serious documentary': 'Sakin, ciddi belgesel',
    'Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.': 'Ücretsiz deneme: küçük bir "Made with The Smartest Cat AI" işaretiyle, en fazla 3 dakikalık bir video.',
    'Nothing to review': 'İncelenecek bir şey yok', 'The team will ask you when a step needs your decision.': 'Bir adım kararını gerektirdiğinde ekip sana soracak.',
    'Choose the angle': 'Yaklaşımı seç', 'Maya the producer suggests three ways to tell this story.': 'Yapımcı Maya bu hikâyeyi anlatmanın üç yolunu öneriyor.',
    'Or write your own title (optional)': 'Ya da kendi başlığını yaz (isteğe bağlı)', 'Your own title and angle': 'Kendi başlığın ve yaklaşımın', 'New ideas': 'Yeni fikirler',
    'Use this angle': 'Bu yaklaşımı kullan', 'Review the script': 'Senaryoyu incele',
    '{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.': '{w} kelime, yaklaşık {m} dk. Doğrulayıcı Omar {n} sorun buldu; Lena düzeltti (yeşille işaretli). İstediğini düzenle, sonra onayla.',
    'What was fixed': 'Neler düzeltildi', 'Fix: {f}': 'Düzeltme: {f}', Hook: 'Giriş kancası', 'Chapter {n}: {t}': 'Bölüm {n}: {t}', Ending: 'Kapanış',
    'Rewrite from scratch': 'Baştan yaz', 'Approve script': 'Senaryoyu onayla', 'Review the images': 'Görselleri incele',
    'Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).': 'Sam bunları ücretsiz arşivlerde, her biri kendi lisansıyla buldu. Herhangi bir görseli yeni bir aramayla değiştir veya Kai’den illüstrasyon iste (ekranda yapay zekâ olarak etiketlenir).',
    'no image': 'görsel yok', 'text card': 'metin kartı', 'working…': 'çalışıyorum…', Search: 'Ara', AI: 'YZ',
    'Approve images and record the voice': 'Görselleri onayla ve sesi kaydet', 'loading…': 'yükleniyor…', 'Final review': 'Son inceleme',
    'Watch the video before you publish. Everything is saved in the project folder.': 'Yayınlamadan önce videoyu izle. Her şey proje klasörüne kaydedildi.',
    'Title options': 'Başlık seçenekleri', Description: 'Açıklama', Chapters: 'Bölümler',
    'YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.': 'YouTube Studio: yapay zekâ kullanımı = {v}. Kaynaklar, görsel ve müzik künyeleri out/upload.txt dosyasında. Altyazı: out/captions.srt.',
    'Yes (AI illustrations are in the video)': 'Evet (videoda yapay zekâ illüstrasyonları var)', No: 'Hayır', 'Render again': 'Yeniden render et', 'Approve and finish': 'Onayla ve bitir',
    Settings: 'Ayarlar', Saved: 'Kaydedildi', 'saved {h}': 'kayıtlı {h}', 'Check and save': 'Kontrol et ve kaydet',
    'Default budget per video (USD)': 'Video başına varsayılan bütçe (USD)',
    'Pexels key (optional, more stock photos)': 'Pexels anahtarı (isteğe bağlı, daha fazla stok fotoğraf)', saved: 'kayıtlı', Save: 'Kaydet', 'from pexels.com/api': 'pexels.com/api adresinden',
    'Projects folder': 'Proje klasörü', Change: 'Değiştir', 'Team models': 'Ekip modelleri',
    "Click any desk in the office to change that agent's provider and model.": 'O ajanın sağlayıcısını ve modelini değiştirmek için ofisteki bir masaya tıkla.',
    'Reset all models to defaults': 'Tüm modelleri varsayılana döndür', Licence: 'Lisans', 'Active ({h})': 'Etkin ({h})', 'Not activated': 'Etkin değil',
    'Developer build': 'Geliştirici sürümü', 'Version {v}': 'Sürüm {v}', 'Interface language': 'Arayüz dili',
    Welcome: 'Hoş geldin', 'AI provider': 'Yapay zekâ sağlayıcısı', Ready: 'Hazır', 'Meet your cat video team': 'Kedi video ekibinle tanış',
    'Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.': 'On iki kedi YouTube için bir belgesel videoyu araştırır, yazar, doğrular, görsellerini bulur, seslendirir, kurgular ve paketler. Yaklaşımı, senaryoyu, görselleri ve son kurguyu sen onaylarsın. Video bu bilgisayarda render edilir.',
    'You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).': 'Kendi yapay zekâ sağlayıcı anahtarını (OpenRouter, OpenAI, Claude, Gemini ve diğerleri) kullanırsın ve yalnızca kullandığın kadar ödersin (genelde video başına $1’ın altında, artı seslendirme).',
    'Images come from free archives with their licences; AI illustrations are always labelled.': 'Görseller lisanslarıyla birlikte ücretsiz arşivlerden gelir; yapay zekâ illüstrasyonları her zaman etiketlenir.',
    'The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.': 'Ekip hiçbir zaman bilerek bilgi uydurmaz, ama yayınladığından sen sorumlusun. Senaryoyu ve kaynakları kontrol et.',
    'I accept the licence agreement and understand that I am responsible for the content I publish.': 'Lisans sözleşmesini kabul ediyorum ve yayınladığım içerikten sorumlu olduğumu anlıyorum.',
    Continue: 'Devam et', 'Activate your licence': 'Lisansını etkinleştir', 'Paste the licence key from your Whop orders.': 'Whop siparişlerindeki lisans anahtarını yapıştır.',
    'Licence key': 'Lisans anahtarı', Activate: 'Etkinleştir', 'Try free: 1 video': 'Ücretsiz dene: 1 video',
    'Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.': 'Satın almaya hazır değil misin? En fazla 3 dakikalık bir videoyu ücretsiz yap. Üzerinde küçük bir filigran olur.',
    'Connect an AI provider': 'Bir yapay zekâ sağlayıcısı bağla', recommended: 'önerilen', 'Create a free account at': 'Ücretsiz hesap oluştur:',
    'Add credits (start with $5; AI illustrations need at least $1 on the balance).': 'Bakiye yükle ($5 ile başla; yapay zekâ illüstrasyonları en az $1 ister).',
    'Create a key at': 'Anahtar oluştur:', 'and paste it here.': 've buraya yapıştır.', 'Check key': 'Anahtarı kontrol et',
    'One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.': 'Tek bir OpenRouter anahtarı tüm ajanları karşılar: metin, web araması, görseller ve ses. {p} ekibin bir kısmını karşılar; geri kalanı OpenRouter’da kalır ve Ayarlar’dan başka sağlayıcılar ekleyebilirsin.',
    'The team is at their desks': 'Ekip masalarında', 'Start your first video: give a topic, choose the length, and watch the office work.': 'İlk videona başla: bir konu ver, süreyi seç ve ofisin çalışmasını izle.',
    'Create my first video': 'İlk videomu oluştur',
    'Upload to YouTube': 'YouTube’a yükle', 'Connect YouTube': 'YouTube’u bağla', 'Connected: {c}': 'Bağlı: {c}', Disconnect: 'Bağlantıyı kes',
    'Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.': 'Tarayıcında Google ile giriş yap ve yüklemelere izin ver. Uygulama yalnızca bu bilgisayarda şifreli bir erişim jetonu saklar.',
    Title: 'Başlık', Tags: 'Etiketler', 'comma separated': 'virgülle ayrılmış', Visibility: 'Görünürlük', Private: 'Gizli', Unlisted: 'Liste dışı', Public: 'Herkese açık',
    'Schedule (optional)': 'Zamanla (isteğe bağlı)', 'Upload video': 'Videoyu yükle', 'Upload Short': 'Short’u yükle', 'Uploading… {p}%': 'Yükleniyor… %{p}',
    'Setting the thumbnail…': 'Küçük resim ayarlanıyor…', 'Uploaded: {u}': 'Yüklendi: {u}', 'Open on YouTube': 'YouTube’da aç', 'Already uploaded': 'Zaten yüklendi',
    'AI disclosure': 'Yapay zekâ beyanı', 'Tell YouTube the video contains realistic AI-generated content': 'YouTube’a videoda gerçekçi yapay zekâ içeriği olduğunu bildir',
    'Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.': 'Uygulama Google tarafından doğrulanana kadar YouTube her yüklenen videoyu gizli tutar. YouTube Studio’yu aç ve videoyu oradan herkese açık yap.',
    'Own Google client (optional)': 'Kendi Google istemcin (isteğe bağlı)',
    'For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.': 'Kendi yükleme kotan için: Google Cloud Console’da YouTube Data API açıkken "Desktop app" türünde bir OAuth istemcisi oluştur ve kimliğini ve gizli anahtarını buraya yapıştır.',
    'Client ID': 'İstemci kimliği', 'Client secret': 'İstemci gizli anahtarı', 'Use built-in client': 'Yerleşik istemciyi kullan',
    'YouTube upload needs a Google client: add one below.': 'YouTube’a yüklemek için bir Google istemcisi gerekir: aşağıdan ekle.',
    'Short: title gets #Shorts': 'Short: başlığa #Shorts eklenir',
    'Enter a budget in dollars, for example 5': 'Dolar cinsinden bir bütçe girin, örneğin 5',
    'Delete the project "{n}" and all its files? This cannot be undone.': '"{n}" projesi ve tüm dosyaları silinsin mi? Bu geri alınamaz.',
    'Stop the project first': 'Önce projeyi durdurun',
    'Delete': 'Sil',
    'Team preset applied: {p}': 'Ekip uygulandı: {p}',
    'Free requests left today: {r} of {l}': 'Bugün kalan ücretsiz istek: {r} / {l}',
    'Needs an OpenRouter key (sign-up is free).': 'OpenRouter anahtarı gerekir (kayıt ücretsiz).',
    'In use': 'Kullanımda',
    'Use this team': 'Bu ekibi kullan',
    '{n} of 5000 bytes': '{n} / 5000 bayt',
    'Ready-made teams': 'Hazır ekipler',
    'No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.': 'Ücretsiz ekip için kredi gerekmez. Ücretsiz modeller günde 50 istek verir; tek seferlik 10 $ yükleme bunu 1000’e çıkarır.',
    'The app could not start': 'Uygulama başlatılamadı',
    'Try again': 'Tekrar dene',
    'Open the error log': 'Hata kaydını aç',
    'Free': 'Ücretsiz',
    'Cheap': 'Ucuz',
    'Best quality': 'En iyi kalite',
    'Every agent on a free model, $0 per video': 'Tüm ajanlar ücretsiz modellerde, video başına 0 $',
    'Cheapest paid models, usually under $1 per video': 'En ucuz ücretli modeller, genelde video başına 1 $’ın altında',
    'Strongest models, several times the cost': 'En güçlü modeller, birkaç kat maliyet',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day and a 6-minute video needs about 45, so a longer video may finish the next day (press Continue). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day. Sources come from Wikipedia.': 'Tüm ajanlar ücretsiz modellerde: video başına 0 $. Ücretsiz bir OpenRouter anahtarı gerekir. Ücretsiz modeller günde 50 istek verir, 6 dakikalık bir video yaklaşık 45 ister; bu yüzden uzun bir video ertesi gün bitebilir (Devam’a basın). OpenRouter’a tek seferlik 10 $ yüklemek limiti günde 1000’e çıkarır. Kaynaklar Vikipedi’den gelir.',
    'The default team: the cheapest paid model that does each job well, web search with Perplexity. Usually under $1 per video.': 'Varsayılan ekip: her işi iyi yapan en ucuz ücretli model, Perplexity ile web araması. Genelde video başına 1 $’ın altında.',
    'Strongest models for writing and checking, deeper web search, a more natural voice. Several times the cost of the cheap team.': 'Yazma ve kontrol için en güçlü modeller, daha derin web araması, daha doğal bir ses. Ucuz ekibin birkaç katı maliyet.',
    'Reading Wikipedia': 'Vikipedi’yi okuyorum',
    'Reading the articles': 'Makaleleri okuyorum',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). Press Continue tomorrow: the team picks up where it stopped.': 'Bugünkü ücretsiz model limiti doldu (OpenRouter günde 50 ücretsiz istek verir, tek seferlik 10 $ yüklemeden sonra 1000). Yarın Devam’a basın: ekip kaldığı yerden devam eder.',
    'Write a topic first.': 'Önce bir konu yazın.',
    'Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.': 'Vikipedi’de bu konu hakkında çok az bilgi var. Belirli bir kişi, yer ya da olay yazın veya Ayarlar’da Theo’ya web araması yapan bir model (Perplexity) verin.',
    'Stop the running project first, then change the folder.': 'Önce çalışan projeyi durdurun, sonra klasörü değiştirin.',
    'Unknown video.': 'Bilinmeyen video.',
    'Unknown stage.': 'Bilinmeyen aşama.',
    'File not found.': 'Dosya bulunamadı.',
    'This project reached its budget (${b}). Raise the budget (the $ button next to Stop) and press Continue.': 'Proje bütçesine ulaştı (${b}). Bütçeyi artırın (Durdur’un yanındaki $ düğmesi) ve Devam’a basın.',
    'Budget: ${b}': 'Bütçe: ${b}',
    'Write a title first.': 'Önce bir başlık yazın.',
    'Some agents use a provider without a key: {list}. Add the key in Settings → AI providers, or pick a ready-made team preset.': 'Bazı ajanlar anahtarı olmayan bir sağlayıcı kullanıyor: {list}. Anahtarı Ayarlar → Yapay zekâ sağlayıcıları bölümüne ekleyin veya hazır bir ekip seçin.',
    'The description is too long for YouTube: {n} of 5000 bytes (letters outside the Latin alphabet count 2-3 bytes each). Shorten the text above the credits.': 'Açıklama YouTube için çok uzun: {n} / 5000 bayt (Latin alfabesi dışındaki harfler 2-3 bayt sayılır). Krediler üstündeki metni kısaltın.',
    'Pick a folder on this computer.': 'Bu bilgisayarda bir klasör seçin.',
    'The server address must start with http:// or https://': 'Sunucu adresi http:// veya https:// ile başlamalı',
    'Free limit used up. Continues by itself at {time}': 'Ücretsiz limit bitti. {time} itibarıyla kendiliğinden devam eder',
    'Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.': 'Kurgu dosyası hazır: .xml dosyasını DaVinci Resolve veya Premiere Pro’da açın.',
    'Timeline for DaVinci Resolve or Premiere Pro': 'DaVinci Resolve veya Premiere Pro için kurgu',
    'Export for editing': 'Kurgu için dışa aktar',
    'Find topics people search for': 'İnsanların aradığı konuları bul',
    'Also make vertical Shorts': 'Dikey Shorts da yap',
    'How many': 'Kaç tane',
    'The first Short is cut from the opening, the others from the chapters.': 'İlk Short açılıştan, diğerleri bölümlerden kesilir.',
    'Estimated cost': 'Tahmini maliyet',
    'Estimated cost of {n} videos': '{n} videonun tahmini maliyeti',
    '{r} model requests': '{r} model isteği',
    '{f} of them to free models': 'bunların {f} tanesi ücretsiz modellere',
    'Fits in today\'s free limit ({l} left).': 'Bugünkü ücretsiz limite sığar ({l} kaldı).',
    'Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.': 'Bugünkü ücretsiz limit yetmez ({l} kaldı): ekip duraklar ve sıfırlanınca kendiliğinden devam eder, toplam yaklaşık {d} gün.',
    'Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.': 'Yaklaşık: gerçek maliyet konuya bağlıdır. Yapay zeka görselleri yalnızca arşivlerde bir şey olmadığında.',
    'Queue': 'Sıra',
    'Write at least one topic (one per line).': 'En az bir konu yazın (her satıra bir tane).',
    'Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.': 'Birkaç konu yazın ve ekibi, geceleri de, çalışır bırakın. Otomatik pilotta yapımcı ilk yaklaşımı seçer, ekip kendi kontrollerini kendisi onaylar; yayınlamadan önce bitmiş videoları siz izlersiniz. Uygulama açık kalmalı; sıra çalışırken bilgisayar uyku moduna geçmez.',
    'The queue needs an active licence.': 'Sıra için etkin bir lisans gerekir.',
    'Topics, one per line': 'Konular, her satıra bir tane',
    'Add to the queue': 'Sıraya ekle',
    'Open': 'Aç',
    'The queue is empty.': 'Sıra boş.',
    'Remove finished': 'Bitenleri kaldır',
    'Pause after this video': 'Bu videodan sonra duraklat',
    '▶ Start the queue': '▶ Sırayı başlat',
    'Write a word or a name first.': 'Önce bir kelime veya isim yazın.',
    'Added to the queue: {n}': 'Sıraya eklendi: {n}',
    'Find topics': 'Konu bul',
    'What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).': 'İnsanların YouTube aramasına gerçekten yazdıkları, YouTube’un kendi arama önerilerinden. Bir kişi, olay, yer veya konu yazın; yapımcı en çok aranan ifadeleri video konularına çevirir (bir model isteği).',
    'Word or name': 'Kelime veya isim',
    'e.g. Titanic, Napoleon, Chernobyl': 'örn. Titanik, Napolyon, Çernobil',
    'Make this video': 'Bu videoyu yap',
    'What people search ({n})': 'İnsanların aradıkları ({n})',
    'Add {n} to the queue': '{n} tanesini sıraya ekle',
    'Which version to upload': 'Hangi sürüm yüklenecek',
    'Original': 'Orijinal',
    'Add the translated titles and descriptions ({l})': 'Çevrilmiş başlık ve açıklamaları ekle ({l})',
    'Other languages': 'Diğer diller',
    'The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.': 'Başka dil konuşan izleyiciler için aynı video: yazar metni ve ekran yazılarını çevirir, anlatıcı seslendirir, kurgucu kendi Shorts’ları, altyazısı, küçük resmi, başlığı ve açıklaması olan ayrı bir video çıkarır. Görseller aynı kalır.',
    'About {r} model requests per language ({l} voice lines and 1 translation).': 'Dil başına yaklaşık {r} istek ({l} ses satırı ve 1 çeviri).',
    'They count against the free daily limit.': 'Günlük ücretsiz limitten düşer.',
    'Make {n} versions': '{n} sürüm yap',
    'Channel look': 'Kanal görünümü',
    'Voice ready: {l}': 'Ses hazır: {l}',
    'Free voice on this computer (Piper)': 'Bu bilgisayarda ücretsiz ses (Piper)',
    'Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.': 'Seslendirme bilgisayarınızda yapılır: ücretsiz, günlük limit yok, ilk indirmeden sonra internetsiz çalışır. Çevrimiçi seslerden daha sade duyulur. Ücretsiz ekiple video başına yaklaşık 50 ücretsiz istek tasarruf eder. Yalnızca lisansı para kazanılan videolara izin veren sesler sunulur.',
    'downloaded': 'indirildi',
    'Download {mb} MB': '{mb} MB indir',
    'Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.': 'Diğer anlatım dillerinin henüz ticari lisanslı ücretsiz sesi yok: o dillerdeki videolar çevrimiçi anlatıcıyı kullanır.',
    'Back to the default narrator': 'Varsayılan anlatıcıya dön',
    'Use the free voice on this computer': 'Bu bilgisayardaki ücretsiz sesi kullan',
    'Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.': 'Kanalınızın görünümü her yeni videoda ve küçük resimde: logo, renk, başlık yazı tipi, kısa bir giriş ve kapanış kartı. Hazır videolar yeniden işlenene kadar değişmez.',
    'Channel name': 'Kanal adı',
    'shown in the intro and on the end card': 'girişte ve kapanış kartında görünür',
    'Accent colour': 'Vurgu rengi',
    'Headline font': 'Başlık yazı tipi',
    'Bold poster (Anton)': 'Kalın afiş (Anton)',
    'Classic serif (Playfair)': 'Klasik tırnaklı (Playfair)',
    'No logo': 'Logo yok',
    'Change logo': 'Logoyu değiştir',
    'Choose logo': 'Logo seç',
    'Remove': 'Kaldır',
    'PNG with a transparent background looks best.': 'Şeffaf arka planlı PNG en iyi görünür.',
    'Intro: 2 seconds with the logo and channel name before the video': 'Giriş: videodan önce logo ve kanal adıyla 2 saniye',
    'End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)': 'Kapanış kartı: kanal adı ve Abone Ol ile 5 saniye (YouTube bitiş ekranı düğmelerini Studio’da üstüne yerleştirin)',
    'Small logo in the corner of the video and the thumbnail': 'Videonun ve küçük resmin köşesinde küçük logo',
    'The free limit has reset: continuing': 'Ücretsiz limit yenilendi: devam ediliyor',
    'This language version is not finished yet.': 'Bu dil sürümü henüz bitmedi.',
    'Autopilot approved: {s}': 'Otomatik pilot onayladı: {s}',
    'No voice on this computer for {l}: using {m}': '{l} için bu bilgisayarda ses yok: {m} kullanılıyor',
    'Other languages need a licence.': 'Diğer diller lisans gerektirir.',
    'Version ready: {l}': 'Sürüm hazır: {l}',
    'Translating into {l}': '{l} diline çeviriyor',
    'Rendering Short {k}/{n}': 'Short işleniyor {k}/{n}',
    'Wait until the team has finished.': 'Ekip bitirene kadar bekleyin.',
    'Export: scene {k}/{n}': 'Dışa aktarma: sahne {k}/{n}',
    'Edit timeline exported: {f}': 'Kurgu dışa aktarıldı: {f}',
    'The queue needs an active licence (Settings → Licence).': 'Sıra için etkin lisans gerekir (Ayarlar → Lisans).',
    'The logo file is too big (over 8 MB).': 'Logo dosyası çok büyük (8 MB’tan fazla).',
    'YouTube has no search suggestions for this word. Try a shorter or more common word.': 'YouTube’un bu kelime için önerisi yok. Daha kısa veya yaygın bir kelime deneyin.',
    'Downloading {l}: {p}%': '{l} indiriliyor: %{p}',
    'the voice engine': 'ses motoru',
    'The download was incomplete. Try again.': 'İndirme tamamlanmadı. Tekrar deneyin.',
    'The free voice on this computer does not speak {l} yet. Pick another narrator in Settings.': 'Bu bilgisayardaki ücretsiz ses henüz {l} konuşmuyor. Ayarlar’dan başka bir anlatıcı seçin.',
    'The voice engine download did not match its checksum. Try again.': 'Ses motoru indirmesi sağlama toplamıyla eşleşmedi. Tekrar deneyin.',
    'The voice engine could not be unpacked.': 'Ses motoru açılamadı.',
    'The voice download did not match its checksum. Try again.': 'Ses indirmesi sağlama toplamıyla eşleşmedi. Tekrar deneyin.',
    'The voice on this computer failed: {e}': 'Bu bilgisayardaki ses başarısız oldu: {e}',
    'The free models limit for today is used up (OpenRouter gives 50 free requests a day, or 1000 a day after a one-time $10 top-up). The team continues by itself when the limit resets, if the app is open.': 'Bugünkü ücretsiz model limiti doldu (OpenRouter günde 50 ücretsiz istek verir, tek seferlik 10 $ yüklemeden sonra 1000). Limit sıfırlanınca, uygulama açıksa ekip kendiliğinden devam eder.',
    'Every agent on a free model: $0 per video. Needs a free OpenRouter key. Free models allow 50 requests a day (1000 a day after a one-time $10 top-up on OpenRouter). A 6-minute video needs about 80, so on 50 a day it pauses and finishes by itself the next day; with the free voice on this computer (Piper) it needs about 30. Sources come from Wikipedia.': 'Tüm ajanlar ücretsiz modellerde: video başına 0 $. Ücretsiz bir OpenRouter anahtarı gerekir. Ücretsiz modeller günde 50 istek verir (OpenRouter’a tek seferlik 10 $ yüklemeden sonra günde 1000). 6 dakikalık bir video yaklaşık 80 ister; günde 50 ile duraklar ve ertesi gün kendiliğinden biter. Bu bilgisayardaki ücretsiz sesle (Piper) yaklaşık 30 ister. Kaynaklar Vikipedi’den gelir.',
    'Maya is turning the searches into video topics. Free models can take a minute.': 'Maya aramaları video konularına çeviriyor. Ücretsiz modeller bir dakika sürebilir.',
    'Finding topics': 'Konu arıyor',
    'Shorts: big captions word by word, the spoken word lit in the accent colour': 'Shorts: kelime kelime büyük altyazı, söylenen kelime vurgu renginde',
    'Pixabay key (optional, more stock video)': 'Pixabay anahtarı (isteğe bağlı, daha fazla stok video)',
    'from pixabay.com/api/docs': 'pixabay.com/api/docs adresinden',
    'Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.': 'Zamansız çekimler için Pexels ve Pixabay stok video klipleri (deniz, gökyüzü, ateş, manzara); belirli kişi ya da olaylar için asla. Pexels veya Pixabay anahtarı ve görselleri görebilen bir ekip gerekir.',
    'Upload-Post key (optional, posts Shorts to TikTok and Instagram)': 'Upload-Post anahtarı (isteğe bağlı, Shorts’u TikTok ve Instagram’a gönderir)',
    'from app.upload-post.com → API Keys': 'app.upload-post.com → API Keys',
    'profile name': 'profil adı',
    'AI agents (Claude Code and others)': 'Yapay zekâ ajanları (Claude Code ve diğerleri)',
    'Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.': 'Betikler ve yapay zekâ ajanları videoları sıraya ekleyebilir: SmartestCatAI.exe --make "konu" --minutes 6 --language English --shorts 2. Ajanınıza beceri dosyasını verin; uygulamayı nasıl çalıştıracağını ve bitmiş dosyaların nerede olduğunu bilsin.',
    'Show the skill file': 'Beceri dosyasını göster',
    'TikTok and Instagram': 'TikTok ve Instagram',
    'Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.': 'Shorts, Upload-Post üzerinden TikTok ve Instagram Reels’e gider: hesaplarınızı upload-post.com’da bir kez bağlayın, sonra API anahtarını ve profil adını Ayarlar’a yapıştırın. Ücretsiz plan: Instagram, ayda 10 gönderi; TikTok için ücretli Upload-Post planı gerekir. Açıklama, Short başlığı ve etiketlerden hashtag’lerdir.',
    'Add your Upload-Post API key and profile name in Settings first.': 'Önce Ayarlar’a Upload-Post API anahtarınızı ve profil adını ekleyin.',
    'Post Short': 'Short’u paylaş',
    'posted': 'paylaşıldı',
    'Posting… TikTok and Instagram can take a few minutes.': 'Paylaşılıyor… TikTok ve Instagram birkaç dakika sürebilir.',
    'Pick TikTok, Instagram or both.': 'TikTok, Instagram ya da ikisini seçin.',
    'The Short is not rendered yet.': 'Short henüz oluşturulmadı.',
    'Upload-Post did not accept the API key. Check it in Settings.': 'Upload-Post API anahtarını kabul etmedi. Ayarlar’dan kontrol edin.',
    'Upload-Post is still working on it. Check the Upload-Post dashboard (request {r}) before posting again.': 'Upload-Post hâlâ üzerinde çalışıyor. Tekrar paylaşmadan önce Upload-Post panelini kontrol edin (istek {r}).',
    'Only Shorts can be posted to TikTok and Instagram.': 'TikTok ve Instagram’a yalnızca Shorts gönderilebilir.',
    'The agent skill file is missing. Reinstall the app.': 'Beceri dosyası eksik. Uygulamayı yeniden yükleyin.',
    'Downloading a video clip': 'Video klip indiriliyor',
    'Posted to {p}: {u}': '{p} paylaşıldı: {u}',
    'Posted to {p}': '{p} paylaşıldı',
    'No connection to {name}. Check your internet.': '{name} ile bağlantı yok. İnternetini kontrol et.',
    'The connection to {name} dropped.': '{name} ile bağlantı koptu.',
    'The model provider is busy.': 'Model sağlayıcısı meşgul.',
    'The model provider had an error.': 'Model sağlayıcısında hata oluştu.',
    'The model did not answer in time.': 'Model zamanında yanıt vermedi.',
    'The model stopped answering.': 'Model yanıt vermeyi bıraktı.',
    'The model returned an empty answer.': 'Model boş yanıt verdi.',
    '{m} Press Retry to try again.': '{m} Tekrar denemek için “Yeniden dene” düğmesine basın.',
  },
}
export default tr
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
