import { NO_MODEL, type AgentId, type AgentInfo, type ModelInfo } from '../shared/types'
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
      artist: NO_MODEL, narrator: 'heygen/heygen-voice-1-turbo:free', inspector: 'nvidia/nemotron-3.5-super-vl:free',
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

// Image models are priced per picture, so their token prices are 0 even when they cost money: only ":free" counts there.
const free = (m: ModelInfo): boolean => /:free$/.test(m.id) || (m.promptUsd === 0 && m.completionUsd === 0 && !m.outputs.includes('image'))
function fits(m: ModelInfo, kind: AgentInfo['kind']): boolean {
  if (kind === 'image') return m.outputs.includes('image')
  if (kind === 'speech') return m.outputs.includes('speech')
  return m.outputs.includes('text') && (kind !== 'vision' || m.vision)
}

// Models and voice to store for a preset; a model missing from today's list is replaced by one of the same kind.
export async function resolvePreset(id: string, agents: AgentInfo[]): Promise<{ models: Record<string, string>; voice: string; replaced: string[] }> {
  const p = PRESETS.find((x) => x.id === id)
  if (!p) throw new Error('Unknown preset.')
  return pickPresetModels(p, agents, await listModels())
}

// The same against a given model list (no network: tested on its own).
export function pickPresetModels(p: Preset, agents: AgentInfo[], list: ModelInfo[]): { models: Record<string, string>; voice: string; replaced: string[] } {
  const models: Record<string, string> = {}
  const replaced: string[] = []
  for (const a of agents.filter((x) => x.usesModel)) {
    const want = p.models[a.id] ?? ''
    // No free image model on OpenRouter (Dec 2026): the free team's artist is off, and turns on by itself once one appears.
    if (want === NO_MODEL) {
      models[a.id] = list.find((m) => fits(m, a.kind) && free(m))?.id ?? NO_MODEL
      continue
    }
    if (!want || list.some((m) => m.id === want)) {
      models[a.id] = want
      continue
    }
    const alt = list.filter((m) => fits(m, a.kind) && (p.id !== 'free' || free(m)) && !/:batch$/.test(m.id) && (a.kind !== 'search' || p.id === 'free' || m.id.startsWith('perplexity/')))
    let pick = alt[0]?.id ?? ''
    // The free team must never fall back to a paid model: an empty id would mean the agent's paid default. With no
    // free replacement today the narrator uses the free voice on this computer, and any other agent keeps its free
    // model (if OpenRouter really dropped it, that agent's calls fail instead of costing money).
    if (!pick && p.id === 'free') pick = a.kind === 'speech' ? 'piper:local' : a.kind === 'image' ? NO_MODEL : want
    models[a.id] = pick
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
