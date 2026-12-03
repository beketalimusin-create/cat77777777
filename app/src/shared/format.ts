// Labels shown both in the app and on files it saves (the cost card).

// The AI cost as people read it: "$0" for the free team, never "$0.00" or "NaN".
export function costLabel(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0'
  if (usd < 0.01) return 'under $0.01'
  return '$' + usd.toFixed(2)
}

// A length the way YouTube prints it on a thumbnail: 7:09, 1:02:05.
export function clockLabel(sec: number): string {
  const s = Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  const two = (n: number): string => String(n).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(r)}` : `${m}:${two(r)}`
}
