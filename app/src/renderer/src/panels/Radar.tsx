// Topic radar (paid licence only): competitor channels and their outlier videos, turned into the user's own topics.
import { useState } from 'react'
import type { RadarVideo, Settings } from '../../../shared/types'
import { call, set, useStore, toast } from '../store'
import { t } from '../i18n'

const views = (n: number): string => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n))

export function Radar({ language }: { language: string }): React.JSX.Element | null {
  const radar = useStore((s) => s.settings?.radar)
  const [key, setKey] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [res, setRes] = useState<{ videos: number; outliers: RadarVideo[] } | null>(null)
  const [ideas, setIdeas] = useState<Record<string, { topic: string; why: string }>>({})
  if (!radar) return null
  const run = async (what: string, fn: () => Promise<void>): Promise<void> => {
    setBusy(what)
    try {
      await fn()
    } catch {
      // call() already showed the error
    } finally {
      setBusy('')
    }
  }
  const saveKey = (): Promise<void> => run('key', async () => {
    set({ settings: await call<Settings>('settings:set', { ytApiKey: key.trim() }) })
    setKey('')
    toast('success', t('Saved'))
  })
  const add = (): Promise<void> => run('add', async () => {
    set({ settings: await call<Settings>('radar:add', url.trim()) })
    setUrl('')
  })
  const remove = (id: string): Promise<void> => run('rm', async () => set({ settings: await call<Settings>('radar:remove', id) }))
  const scan = (): Promise<void> => run('scan', async () => setRes(await call<{ videos: number; outliers: RadarVideo[] }>('radar:scan')))
  const idea = (v: RadarVideo): Promise<void> => run('idea:' + v.id, async () => {
    const r = await call<{ topic: string; why: string }>('radar:idea', { title: v.title, channel: v.channel, views: v.views, median: v.median }, language)
    setIdeas((m) => ({ ...m, [v.id]: r }))
  })
  return (
    <details className="issues radar" open>
      <summary>{t('Competitor radar')}</summary>
      <p className="muted small">{t('Add channels in your niche. The radar shows their recent videos that got 3 times or more their usual views, and Maya turns one into your own topic with a different angle (never a copy of the title).')}</p>
      {!radar.keySet ? (
        <div className="radar-key">
          <p className="small">{t('The radar needs a free YouTube Data API key: Google Cloud Console → APIs & Services → enable "YouTube Data API v3" → Credentials → Create API key. The free quota is 10,000 units a day; one scan uses about 2 per channel.')}</p>
          <div className="redo-row">
            <input type="password" value={key} placeholder={t('YouTube Data API key')} onChange={(e) => setKey(e.target.value)} />
            <button className="btn btn-s" disabled={!key.trim() || !!busy} onClick={() => void saveKey()}>{t('Save')}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="redo-row">
            <input value={url} placeholder={t('Channel link, e.g. https://www.youtube.com/@channel')} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && url.trim() && void add()} />
            <button className="btn btn-s" disabled={!url.trim() || !!busy} onClick={() => void add()}>{busy === 'add' ? t('working…') : t('Add')}</button>
          </div>
          {radar.channels.length ? (
            <div className="radar-chips">
              {radar.channels.map((c) => (
                <span key={c.id} className="radar-chip">
                  {c.thumb ? <img src={c.thumb} alt="" /> : null}
                  {c.title}
                  <a title={t('Remove')} onClick={() => !busy && void remove(c.id)}>×</a>
                </span>
              ))}
            </div>
          ) : null}
          <div className="row-end">
            <a className="small" onClick={() => !busy && void run('key', async () => set({ settings: await call<Settings>('settings:set', { ytApiKey: '' }) }))}>{t('Change the API key')}</a>
            <button className="btn btn-acc" disabled={!radar.channels.length || !!busy} onClick={() => void scan()}>{busy === 'scan' ? t('working…') : t('Scan the channels')}</button>
          </div>
        </>
      )}
      {res ? (
        <>
          <p className="small muted">{t('{v} recent videos checked, {n} outliers.', { v: res.videos, n: res.outliers.length })}</p>
          <div className="radar-list">
            {res.outliers.map((v) => (
              <div key={v.id} className="radar-row">
                {v.thumb ? <img src={v.thumb} alt="" /> : <i />}
                <div>
                  <b>{v.title}</b>
                  <small className="muted">{v.channel} · {t('{v} views', { v: views(v.views) })} · <em className="radar-x">×{v.ratio}</em> {t('of usual ({m})', { m: views(v.median) })}</small>
                  {ideas[v.id] ? (
                    <div className="radar-idea">
                      <span>{ideas[v.id].topic}</span>
                      <small className="muted">{ideas[v.id].why}</small>
                      <button className="btn btn-s btn-acc" onClick={() => set({ draftTopic: ideas[v.id].topic, panel: { kind: 'new' } })}>{t('Make this video')}</button>
                    </div>
                  ) : (
                    <button className="btn btn-s" disabled={!!busy} onClick={() => void idea(v)}>{busy === 'idea:' + v.id ? t('working…') : t('My own topic from this')}</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </details>
  )
}
