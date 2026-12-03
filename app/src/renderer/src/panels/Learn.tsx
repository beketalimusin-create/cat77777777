// Learn from your channel (paid licence only): what worked on the buyer's own channel; Maya uses it for angles.
import { useState } from 'react'
import type { Settings } from '../../../shared/types'
import { call, set, useStore } from '../store'
import { t } from '../i18n'

export function Learn(): React.JSX.Element | null {
  const yt = useStore((s) => s.settings?.youtube)
  const l = useStore((s) => s.settings?.lessons)
  const [busy, setBusy] = useState('')
  if (!yt) return null
  const run = async (what: string, ch: string, ...args: unknown[]): Promise<void> => {
    setBusy(what)
    try {
      set({ settings: await call<Settings>(ch, ...args) })
    } catch {
      // call() already showed the error
    } finally {
      setBusy('')
    }
  }
  const pct = (p?: number): string => (typeof p === 'number' ? ` · ${t('{p}% watched', { p })}` : '')
  return (
    <details className="issues radar" open={!!l}>
      <summary>{t('Learn from my channel')}</summary>
      <p className="muted small">{t('Reads your own uploads: which lengths and videos got the most views a day and, with the extra permission, how much of them people watched. Plain numbers from YouTube, no AI. Maya uses the summary when she proposes angles.')}</p>
      {!yt.connected ? (
        <p className="small">{t('Connect your YouTube channel first (Settings → YouTube).')}</p>
      ) : (
        <div className="row-end">
          {!yt.analytics ? <button className="btn btn-s" disabled={!!busy} onClick={() => void run('allow', 'learn:allow')}>{busy === 'allow' ? t('working…') : t('Also read watch time (one more Google permission)')}</button> : null}
          <button className="btn btn-acc" disabled={!!busy} onClick={() => void run('scan', 'learn:scan')}>{busy === 'scan' ? t('working…') : l ? t('Read my channel again') : t('Read my channel')}</button>
        </div>
      )}
      {l ? (
        <div className="learn">
          <small className="muted">{t('{n} long videos, read {d}', { n: l.videos, d: new Date(l.at).toLocaleDateString() })}{l.analytics ? '' : ' · ' + t('views only, no watch time')}</small>
          <table className="learn-table">
            <thead><tr><th>{t('Length')}</th><th>{t('Videos')}</th><th>{t('Views a day')}</th>{l.analytics ? <th>{t('Watched')}</th> : null}</tr></thead>
            <tbody>
              {l.buckets.map((b) => (
                <tr key={b.label}><td>{t(b.label)}</td><td>{b.videos}</td><td>{b.perDay}</td>{l.analytics ? <td>{typeof b.avgPct === 'number' ? b.avgPct + '%' : '—'}</td> : null}</tr>
              ))}
            </tbody>
          </table>
          <b className="small">{t('Best')}</b>
          {l.best.map((v) => <small key={v.title}>▲ {v.title} · {t('{v} views a day', { v: v.perDay })}{pct(v.avgPct)}</small>)}
          {l.worst.length ? <b className="small">{t('Weakest')}</b> : null}
          {l.worst.map((v) => <small key={v.title} className="muted">▼ {v.title} · {t('{v} views a day', { v: v.perDay })}{pct(v.avgPct)}</small>)}
          <label className="check"><input type="checkbox" checked={l.use} disabled={!!busy} onChange={(e) => void run('use', 'learn:use', e.target.checked)} /> {t('Maya uses this when she proposes angles')}</label>
        </div>
      ) : null}
    </details>
  )
}
