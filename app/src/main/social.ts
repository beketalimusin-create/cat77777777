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
export async function postShort(o: { key: string; user: string; file: string; caption: string; platforms: SocialPlatform[]; onState?: (s: string) => void; signal?: AbortSignal; waitMs?: number }): Promise<SocialResult[]> {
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
    await new Promise((res) => setTimeout(res, o.waitMs ?? 10000))
    if (o.signal?.aborted) throw new FriendlyError('Stopped.')
    // The upload is already on Upload-Post's side: a status check lost to a network hiccup is simply asked again
    // (reporting a failure here made buyers post the same Short twice).
    const st: any = await fetch(API + '/api/uploadposts/status?' + new URLSearchParams({ request_id: id }), { headers: auth(o.key), signal: o.signal })
      .then((s) => s.json())
      .catch(() => null)
    if (o.signal?.aborted) throw new FriendlyError('Stopped.')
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
