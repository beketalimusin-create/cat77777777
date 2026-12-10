// Trial funnel: tells our licence server (license-server/worker.js, POST /event and /trial) that this computer
// started the app, asks whether its one free trial video is still available, and says when the trial video is done.
// Sent: the hashed machine id the licence check already uses, the random install id, app version, interface
// language. Never topics, keys, names or files. No licence server (developer build) = nothing is sent.
// Everything fails open: no answer from the server never blocks the trial or the app.

export type Ident = { hwid: string; install: string; version: string; lang: string }
export type FunnelEvent = 'app_start' | 'trial_done'

async function post(endpoint: string, path: string, body: object): Promise<Record<string, unknown> | null> {
  if (!endpoint) return null
  try {
    const r = await fetch(endpoint.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) })
    if (!r.ok) return null
    return (await r.json()) as Record<string, unknown>
  } catch {
    return null
  }
}

// false only when the server answers that this computer already used its free trial video
export async function askTrial(endpoint: string, id: Ident): Promise<boolean> {
  const j = await post(endpoint, '/trial', id)
  return !(j && j.allowed === false)
}

export async function sendEvent(endpoint: string, id: Ident, event: FunnelEvent): Promise<{ trialUsed: boolean } | null> {
  const j = await post(endpoint, '/event', { ...id, event })
  return j && j.ok ? { trialUsed: j.trialUsed === true } : null
}
