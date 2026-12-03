import type { AgentPlan } from './estimate'
import type { AgentInfo, Cap, ModelInfo, ProviderInfo, VoiceInfo } from '../shared/types'
import { getProviderKey, getCustomBase } from './settings'
import { PIPER_VOICES, piperSpeak } from './piper'
import { log } from './log'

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
  // Built into the app (engine and voice download by themselves on first use): nothing to install, connect or check.
  { id: 'piper', name: 'Piper (free voice on this computer)', base: '', keyUrl: 'https://github.com/rhasspy/piper', noKey: true, builtIn: true, caps: ['speech'] },
]
export const providerList = (): ProviderInfo[] => PROVIDERS.map(({ base: _b, ...p }) => p)

// Small requests (model lists, balance, key checks, prices) give up after this long instead of hanging the UI.
// Generation calls have their own limits (idle timeout for chat, the project's Stop for speech and images).
const SHORT_MS = 30_000

export class FriendlyError extends Error {
  // quota: the free daily request limit is used up (the team continues by itself when it resets)
  constructor(msg: string, public retry = false, public quota = false) {
    super(msg)
  }
}
// A reasoning model spent the whole token cap on thinking and stopped before the answer (finish_reason "length").
class ThoughtOut extends FriendlyError {}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
// A wait that ends early when the user presses Stop.
const pause = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((r) => {
    const t = setTimeout(r, ms)
    signal?.addEventListener('abort', () => (clearTimeout(t), r()), { once: true })
  })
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

// Shapes of the provider answers read below. Every field is optional: providers differ, change and sometimes send less.
type StreamChunk = {
  error?: { code?: number | string; message?: string }
  model?: string
  choices?: { finish_reason?: string | null; delta?: { content?: string | null } }[]
  citations?: string[]
  search_results?: { url?: string }[]
  usage?: { prompt_tokens?: number; input_tokens?: number; completion_tokens?: number; output_tokens?: number; cost?: number }
}
type OrModel = {
  id: string
  name: string
  pricing?: { prompt?: string | number; completion?: string | number }
  context_length?: number
  architecture?: { input_modalities?: string[]; output_modalities?: string[] }
  supported_voices?: string[]
}
type OtherModel = { id?: string; name?: string; display_name?: string; context_length?: number; context_window?: number }
type ElevenModel = { model_id: string; name?: string; can_do_text_to_speech?: boolean }
type ElevenVoice = { voice_id: string; name?: string; labels?: { accent?: string; gender?: string } }
type OrImageAnswer = { model?: string; usage?: { cost?: number }; choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[] }
type ImageAnswer = { data?: { b64_json?: string; url?: string }[] }
type OrData<T> = { data?: T }

// JSON written by a model. Nothing in it is trusted: validators read every field through String(), Number(),
// Array.isArray() and ?., and a validator that throws makes chatJson ask the model again with the error. A fixed type
// would claim a shape the model never promised, so this one named type is where the app keeps dynamic access.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ModelJson = any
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
  let maxTokens = a.maxTokens
  for (let attempt = 0; attempt < (a.retries ?? 4); attempt++) {
    try {
      return await chatOnce({ ...a, maxTokens })
    } catch (e) {
      last = e as Error
      if (a.signal?.aborted) throw new FriendlyError('Stopped.')
      if (!(e instanceof FriendlyError) || !e.retry) throw e
      // Thinking ate the cap (ernie-5.5-flash-preview:free thinks 1000-2800 tokens on one fact check): give it room.
      if (e instanceof ThoughtOut) {
        maxTokens = Math.min(32000, Math.max(4000, maxTokens ?? 8000) * 2)
        continue
      }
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
  let buf = '', text = '', model = a.model, usd = 0, tin = 0, tout = 0, finish = ''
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
        let j: StreamChunk
        try {
          j = JSON.parse(data) as StreamChunk
        } catch {
          continue
        }
        if (j.error) throw explain(p, Number(j.error.code) || 500, j.error.message || '')
        if (j.model) model = or ? j.model : p.id + ':' + String(j.model).replace(/^models\//, '')
        if (j.choices?.[0]?.finish_reason) finish = String(j.choices[0].finish_reason)
        const d = j.choices?.[0]?.delta?.content
        if (d) {
          text += d
          a.onDelta?.(d)
        }
        if (Array.isArray(j.citations)) citations = j.citations
        else if (Array.isArray(j.search_results)) citations = j.search_results.map((x) => x.url).filter((u): u is string => !!u)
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
  if (!text.trim()) throw new (finish === 'length' ? ThoughtOut : FriendlyError)('The model returned an empty answer. Retrying…', true)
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
export async function chatJson<T>(a: ChatArgs, validate: (v: ModelJson) => T, onCost: (r: ChatResult) => void): Promise<T> {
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

function orInfo(m: OrModel): ModelInfo {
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
    // The plain list has text models only: voice and image models come from their own lists.
    const extra = (kind: string): Promise<OrData<OrModel[]>> => fetch(PROVIDERS[0].base + '/models?output_modalities=' + kind, { signal: AbortSignal.timeout(SHORT_MS) }).then((r) => (r.ok ? r.json() : { data: [] })).catch(() => ({ data: [] }))
    const [a, b, c] = await Promise.all([
      fetch(PROVIDERS[0].base + '/models', { signal: AbortSignal.timeout(SHORT_MS) }).then((r) => (r.ok ? (r.json() as Promise<OrData<OrModel[]>>) : Promise.reject())),
      extra('speech'),
      extra('image'),
    ]).catch(() => {
      throw new FriendlyError('Could not load the model list from OpenRouter.')
    })
    const seen = new Set<string>()
    const list = [...(a.data ?? []), ...(b.data ?? []), ...(c.data ?? [])].filter((m) => !seen.has(m.id) && seen.add(m.id)).map(orInfo)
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
    const r = await fetch(base(p) + '/models', { headers: headers(p), signal: AbortSignal.timeout(SHORT_MS) }).catch(() => null)
    if (!r || !r.ok) throw r ? explain(p, r.status, '') : offline(p)
    const j = (await r.json()) as ElevenModel[]
    list = j.filter((m) => m.can_do_text_to_speech !== false).map((m) => ({ id: m.model_id, name: m.name || m.model_id, promptUsd: 0, completionUsd: 0, context: 0, vision: false, outputs: ['speech'] }))
  } else {
    needKey(p)
    const r = await fetch(base(p) + '/models', { headers: headers(p), signal: AbortSignal.timeout(SHORT_MS) }).catch(() => null)
    if (!r) throw offline(p)
    if (!r.ok) throw explain(p, r.status, await r.text().catch(() => ''))
    const j = (await r.json()) as { data?: OtherModel[]; models?: OtherModel[] }
    const arr = j.data ?? j.models ?? []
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
    const r = await fetch(base(p) + '/voices', { headers: headers(p), signal: AbortSignal.timeout(SHORT_MS) }).catch(() => null)
    if (!r) throw offline(p)
    if (!r.ok) throw explain(p, r.status, '')
    const j = (await r.json()) as { voices?: ElevenVoice[] }
    return (j.voices ?? []).map((v) => ({ id: v.voice_id, name: [v.name, v.labels?.accent, v.labels?.gender].filter(Boolean).join(' · ') }))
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
    const r = await fetch(PROVIDERS[0].base + '/credits', { headers: headers(PROVIDERS[0]), signal: AbortSignal.timeout(SHORT_MS) })
    if (!r.ok) return null
    const j = (await r.json()) as OrData<{ total_credits?: number; total_usage?: number }>
    return { total: Number(j.data?.total_credits ?? 0), used: Number(j.data?.total_usage ?? 0) }
  } catch {
    return null
  }
}

export async function checkKey(key: string, provider = 'openrouter'): Promise<{ ok: boolean; message: string }> {
  const p = PROVIDERS.find((x) => x.id === provider) ?? PROVIDERS[0]
  const k = key.trim()
  if (p.builtIn) return { ok: true, message: fill('{name} is built into the app. Its voice downloads by itself the first time it speaks.', { name: p.name }) }
  try {
    let r: Response
    if (p.id === 'openrouter') r = await fetch(p.base + '/key', { headers: { Authorization: 'Bearer ' + k }, signal: AbortSignal.timeout(SHORT_MS) })
    else if (p.id === 'elevenlabs') r = await fetch(p.base + '/user', { headers: headers(p, k), signal: AbortSignal.timeout(SHORT_MS) })
    else if (p.id === 'perplexity') r = await fetch(p.base + '/chat/completions', { method: 'POST', headers: headers(p, k), body: JSON.stringify({ model: 'sonar', messages: [{ role: 'user', content: 'Hi' }], max_tokens: 1 }), signal: AbortSignal.timeout(SHORT_MS) })
    else {
      if (p.id === 'custom' && !getCustomBase()) return { ok: false, message: 'Add the address of your custom server in Settings first.' }
      r = await fetch(base(p) + '/models', { headers: headers(p, k), signal: AbortSignal.timeout(SHORT_MS) })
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

// Wait before the next voice attempt. Free voices get busy for up to a minute (3 Dec 2026: a retry a minute later
// worked), so the waits grow to cover that: 5, 15, 30, 45 s, or what the provider's Retry-After says (at most 60 s).
export function voiceRetryWait(attempt: number, retryAfter: string | null): number {
  const s = Number(retryAfter)
  if (retryAfter && Number.isFinite(s) && s > 0) return Math.min(60, s) * 1000
  return [5000, 15000, 30000, 45000][Math.min(attempt, 3)]
}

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
  let last = ''
  let retryAfter: string | null = null
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await pause(voiceRetryWait(attempt - 1, retryAfter), signal)
    if (signal?.aborted) throw new FriendlyError('Stopped.')
    retryAfter = null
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
      last = 'network: ' + (e as Error).message
      continue
    }
    if (!r.ok) {
      const body = await r.text().catch(() => '')
      const e = explain(p, r.status, body)
      if (!e.retry) throw e
      retryAfter = r.headers.get('retry-after')
      last = `${r.status} ${body.replace(/\s+/g, ' ').slice(0, 160)}`
      continue
    }
    const raw = Buffer.from(await r.arrayBuffer())
    if (raw.length < 4000) {
      last = `${r.status} short audio, ${raw.length} bytes`
      continue
    }
    const pcm = resample(raw.subarray(0, raw.length - (raw.length % 2)), rateOf(r.headers.get('content-type'), dflt))
    return { pcm, usd: speechCost(p, model, input.length), genId: p.id === 'openrouter' ? r.headers.get('x-generation-id') || '' : '' }
  }
  // What the provider last said, so a support report shows why (busy, rate limit, outage).
  log('warn', 'speech', `${p.id} ${model}: gave up after 5 tries, last answer ${last}`)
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
      const j = (await r.json()) as OrImageAnswer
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
    const j = (await r.json()) as ImageAnswer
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
      const r = await fetch(PROVIDERS[0].base + '/generation?id=' + encodeURIComponent(id), { headers: headers(PROVIDERS[0]), signal: AbortSignal.timeout(SHORT_MS) })
      if (r.ok) {
        const j = (await r.json()) as OrData<{ total_cost?: number; usage?: number }>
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
    const r = await fetch(PROVIDERS[0].base + '/key', { headers: headers(PROVIDERS[0]), signal: AbortSignal.timeout(SHORT_MS) })
    if (!r.ok) return null
    const f = ((await r.json()) as OrData<{ free_model_daily_requests?: { used?: number; limit?: number; remaining?: number } }>).data?.free_model_daily_requests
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
