// Final review extras (paid licence only): how the video looks in the YouTube feed, a cost card to share,
// and ready posts for X and LinkedIn.
import { useEffect, useRef, useState } from 'react'
import type { Packaging, Project } from '../../../shared/types'
import { costLabel, clockLabel } from '../../../shared/format'
import { call, useStore, toast } from '../store'
import { t } from '../i18n'

function useFileUrl(id: string, file?: string): string {
  const [u, setU] = useState<{ file: string; url: string }>({ file: '', url: '' })
  useEffect(() => {
    if (file) void call<string>('project:fileUrl', id, file).then((url) => setU({ file, url }))
  }, [id, file])
  return file && u.file === file ? u.url : ''
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }): React.JSX.Element {
  return (
    <div className="seg">
      {options.map(([v, label]) => <button key={v} className={v === value ? 'seg-on' : ''} onClick={() => onChange(v)}>{label}</button>)}
    </div>
  )
}

// ---------- 1. the YouTube feed ----------
export function FeedPreview({ p, titles }: { p: Project; titles: string[] }): React.JSX.Element {
  const channel = useStore((s) => (s.settings?.youtube.connected && s.settings.youtube.channel) || '')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const [ti, setTi] = useState(0)
  const [th, setTh] = useState(0)
  const thumbs = p.thumbs ?? []
  const url = useFileUrl(p.id, thumbs[th])
  const title = titles[ti] || p.name
  const name = channel || t('Your channel')
  return (
    <div className="growth">
      <div className="growth-head">
        <b>{t('How it looks on YouTube')}</b>
        <Seg value={device} onChange={setDevice} options={[['desktop', t('Computer')], ['phone', t('Phone')]]} />
        <Seg value={theme} onChange={setTheme} options={[['dark', t('Dark')], ['light', t('Light')]]} />
      </div>
      <div className="growth-head">
        {titles.length > 1 ? <Seg value={String(ti)} onChange={(v) => setTi(Number(v))} options={titles.map((_, i) => [String(i), t('Title {n}', { n: i + 1 })])} /> : null}
        {thumbs.length > 1 ? <Seg value={String(th)} onChange={(v) => setTh(Number(v))} options={thumbs.map((_, i) => [String(i), t('Thumbnail {n}', { n: 'AB'[i] ?? i + 1 })])} /> : null}
      </div>
      <div className={`yt-feed yt-${theme} yt-${device}`}>
        {[0, 1].map((k) => (
          <div key={k} className={`yt-card ${k ? 'yt-ghost' : ''}`} aria-hidden={k ? true : undefined}>
            <div className="yt-thumb">
              {k === 0 && url ? <img src={url} alt="" /> : null}
              {k === 0 && p.video ? <span className="yt-dur">{clockLabel(p.video.duration)}</span> : null}
            </div>
            <div className="yt-meta">
              <i className="yt-avatar" />
              <div>
                <div className="yt-title">{k === 0 ? title : ' '}</div>
                <div className="yt-sub">{k === 0 ? name : ' '}</div>
                <div className="yt-sub">{k === 0 ? t('0 views · just now') : ' '}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="small muted">{t('Titles longer than two lines are cut off with "…" in the feed.')}</p>
    </div>
  )
}

// ---------- 2. the cost card ----------
const W = 1200, H = 630

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    if (!src) return res(null)
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => res(im)
    im.onerror = () => res(null)
    im.src = src
  })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? cur + ' ' + w : w
    if (ctx.measureText(next).width <= max || !cur) cur = next
    else { out.push(cur); cur = w }
  }
  if (cur) out.push(cur)
  if (out.length > lines) {
    const kept = out.slice(0, lines)
    let last = kept[lines - 1]
    while (last && ctx.measureText(last + '…').width > max) last = last.replace(/\s*\S+$/, '')
    kept[lines - 1] = last + '…'
    return kept
  }
  return out
}

async function drawCostCard(canvas: HTMLCanvasElement, o: { thumb: string; title: string; seconds: number; usd: number; labels: { cost: string; length: string; made: string } }): Promise<void> {
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#0a0d16'); g.addColorStop(1, '#1a2033')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  // the thumbnail on the left
  const tx = 56, ty = 78, tw = 600, thh = 338
  const im = await loadImage(o.thumb)
  ctx.save()
  ctx.beginPath(); ctx.roundRect(tx, ty, tw, thh, 18); ctx.clip()
  if (im) {
    const s = Math.max(tw / im.width, thh / im.height)
    ctx.drawImage(im, tx + (tw - im.width * s) / 2, ty + (thh - im.height * s) / 2, im.width * s, im.height * s)
  } else { ctx.fillStyle = '#262e45'; ctx.fillRect(tx, ty, tw, thh) }
  ctx.restore()
  // the title under it
  ctx.fillStyle = '#ece7de'; ctx.font = '700 30px "Segoe UI", system-ui, sans-serif'; ctx.textBaseline = 'top'
  wrap(ctx, o.title, tw, 2).forEach((l, i) => ctx.fillText(l, tx, ty + thh + 26 + i * 38))
  // the numbers on the right
  const rx = 712
  ctx.fillStyle = '#9aa3b8'; ctx.font = '600 26px "Segoe UI", system-ui, sans-serif'
  ctx.fillText(o.labels.cost, rx, 110)
  ctx.fillStyle = '#ff7a4d'; ctx.font = '800 112px "Segoe UI", system-ui, sans-serif'
  const big = costLabel(o.usd)
  let size = 112
  while (ctx.measureText(big).width > W - rx - 48 && size > 40) { size -= 6; ctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif` }
  ctx.fillText(big, rx, 150)
  ctx.fillStyle = '#9aa3b8'; ctx.font = '600 26px "Segoe UI", system-ui, sans-serif'
  ctx.fillText(o.labels.length, rx, 310)
  ctx.fillStyle = '#ece7de'; ctx.font = '700 54px "Segoe UI", system-ui, sans-serif'
  ctx.fillText(clockLabel(o.seconds), rx, 348)
  // the footer
  ctx.fillStyle = '#ff7a4d'; ctx.fillRect(0, H - 70, W, 70)
  ctx.fillStyle = '#0a0d16'; ctx.font = '700 28px "Segoe UI", system-ui, sans-serif'; ctx.textBaseline = 'middle'
  ctx.fillText(o.labels.made, 56, H - 35)
}

export function CostCard({ p, title }: { p: Project; title: string }): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const url = useFileUrl(p.id, p.thumbs?.[0])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (ref.current) void drawCostCard(ref.current, { thumb: url, title, seconds: p.video?.duration ?? 0, usd: p.spentUsd, labels: { cost: t('AI cost of this video'), length: t('Length'), made: t('Made by 12 AI cats · The Smartest Cat AI') } })
  }, [url, title, p.video?.duration, p.spentUsd])
  const save = async (): Promise<void> => {
    if (!ref.current) return
    setBusy(true)
    try {
      await call('project:saveCard', p.id, ref.current.toDataURL('image/png'))
      toast('success', t('Saved: out/cost_card.png'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="growth">
      <div className="growth-head">
        <b>{t('Cost card for social media')}</b>
        <button className="btn btn-s" disabled={busy} onClick={() => void save()}>{t('Save cost card')}</button>
      </div>
      <canvas ref={ref} className="cost-card" />
    </div>
  )
}

// ---------- 3. posts for X and LinkedIn ----------
export function SocialPosts({ k, setK }: { k: Packaging; setK: (k: Packaging) => void }): React.JSX.Element | null {
  if (!k.xPost && !k.linkedin) return null
  const copy = (s: string): void => void navigator.clipboard.writeText(s).then(() => toast('success', t('Copied')))
  const box = (field: 'xPost' | 'linkedin', label: string, rows: number, max: number): React.JSX.Element | null =>
    k[field] === undefined ? null : (
      <label className="field">
        <span>{label} <small className="muted">{(k[field] ?? '').length}/{max}</small> <a onClick={(e) => { e.preventDefault(); copy(k[field] ?? '') }}>{t('Copy')}</a></span>
        <textarea rows={rows} value={k[field] ?? ''} maxLength={max} onChange={(e) => setK({ ...k, [field]: e.target.value })} />
      </label>
    )
  return (
    <>
      {box('xPost', t('Post for X'), 3, 280)}
      {box('linkedin', t('Post for LinkedIn'), 6, 1300)}
    </>
  )
}
