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
