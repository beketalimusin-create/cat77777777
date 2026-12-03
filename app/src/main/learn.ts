// Learn from your channel (paid licence only): which lengths and videos worked on the buyer's own channel.
// Plain arithmetic on YouTube's numbers, no AI. The summary text goes to Maya when she proposes angles.
// Covered by scripts/test-text.mjs.
import type { ChannelLessons, ChannelVideoStat } from '../shared/types'
import { median } from './radar'

const DAY = 86400000
const BUCKETS: [number, number, string][] = [[180, 480, '3-8 min'], [480, 720, '8-12 min'], [720, 1200, '12-20 min'], [1200, Infinity, '20+ min']]
const r1 = (x: number): number => Math.round(x * 10) / 10

export function channelLessons(stats: ChannelVideoStat[], now = Date.now()): Omit<ChannelLessons, 'use'> {
  // Long videos at least 3 days old; views per day since publishing makes old and new videos comparable.
  const long = stats
    .filter((v) => v.seconds > 180 && now - v.published >= 3 * DAY)
    .map((v) => ({ ...v, perDay: r1(v.views / Math.max(1, (now - v.published) / DAY)) }))
  const analytics = long.some((v) => typeof v.avgPct === 'number')
  const pct = (xs: typeof long): number | undefined => {
    const a = xs.map((v) => v.avgPct).filter((x): x is number => typeof x === 'number')
    return a.length ? r1(median(a)) : undefined
  }
  const buckets = BUCKETS.map(([lo, hi, label]) => {
    const xs = long.filter((v) => v.seconds >= lo && v.seconds < hi)
    return { label, videos: xs.length, perDay: r1(median(xs.map((v) => v.perDay))), avgPct: pct(xs) }
  }).filter((b) => b.videos > 0)
  const sorted = [...long].sort((a, b) => b.perDay - a.perDay)
  const pick = (v: (typeof long)[number]): { title: string; perDay: number; avgPct?: number } => ({ title: v.title, perDay: v.perDay, avgPct: v.avgPct })
  const best = sorted.slice(0, 5).map(pick)
  const worst = long.length >= 6 ? sorted.slice(-3).reverse().map(pick) : []
  const avgPct = pct(long)
  const watched = (p?: number): string => (typeof p === 'number' ? `, ${p}% watched on average` : '')
  const text = long.length < 3 ? '' : [
    `The buyer's own channel (${long.length} long videos):`,
    `- Lengths: ${buckets.map((b) => `${b.label}: ${b.videos} videos, median ${b.perDay} views a day${watched(b.avgPct)}`).join('; ')}.`,
    `- Best videos (views a day): ${best.map((v) => `"${v.title}" (${v.perDay}${typeof v.avgPct === 'number' ? `, ${v.avgPct}% watched` : ''})`).join('; ')}.`,
    worst.length ? `- Weakest: ${worst.map((v) => `"${v.title}" (${v.perDay})`).join('; ')}.` : '',
    'Lean towards the kinds of topics, angles and lengths that worked for this channel, and away from what did not. Never repeat a topic it already covered.',
  ].filter(Boolean).join('\n')
  return { at: now, videos: long.length, analytics, buckets, best, worst, avgPct, text }
}
