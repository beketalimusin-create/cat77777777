import { Fragment, useEffect, useMemo, useState } from 'react'
import { NO_MODEL } from '../../../shared/types'
import type { AgentId, AgentInfo, Brief, Cap, Estimate, ModelInfo, Project, ProviderInfo, QueueDefaults, QueueState, Script, Packaging, Settings, VoiceInfo } from '../../../shared/types'
import { call, get, set, useStore, currentProject, money, toast, refreshBalance, usePaid } from '../store'
import { t, tr, roleOf, descOf, stageTitle, LANGS } from '../i18n'
import { FeedPreview, CostCard, SocialPosts } from './Growth'
import { LockButton, RedoBox } from './Redo'
import { Radar } from './Radar'
import { Learn } from './Learn'
import { HelpPanel, GetHelp } from './Help'

// ---------------- Sidebar ----------------
export function Sidebar(): React.JSX.Element {
  const projects = useStore((s) => s.projects)
  const current = useStore((s) => s.current)
  return (
    <aside className="sidebar">
      <div className="brand">
        <img className="logo" src="./cats/producer/portrait.webp" alt="" />
        <div>
          <b>The Smartest Cat AI</b>
          <small>{t('AI video team')}</small>
        </div>
      </div>
      <button className="btn btn-acc" onClick={() => set({ panel: { kind: 'new' } })}>{t('+ New video')}</button>
      <QueueButton />
      <div className="plist">
        {projects.length === 0 ? <p className="muted small">{t('No projects yet.')}</p> : null}
        {projects.map((p) => (
          <div key={p.id} className={`pitem ${p.id === current ? 'pitem-on' : ''}`} onClick={() => set({ current: p.id, panel: { kind: p.status === 'review' ? 'review' : 'none' } })}>
            <b>{p.name}</b>
            <small>
              <span className={`dot dot-${p.status}`} /> {statusText(p)} · {money(p.spentUsd)}
            </small>
          </div>
        ))}
      </div>
      <UpdateBanner />
      <TrialBanner />
      <button className="btn btn-ghost" onClick={() => set({ panel: { kind: 'help' } })}>{t('? Help')}</button>
      <button className="btn btn-ghost" onClick={() => set({ panel: { kind: 'settings' } })}>{t('⚙ Settings')}</button>
    </aside>
  )
}

function UpdateBanner(): React.JSX.Element | null {
  const u = useStore((s) => s.update)
  if (u.status === 'downloading') return <div className="side-note"><span>{t('Updating to {v}… {p}%', { v: u.version ?? '', p: Math.round((u.progress ?? 0) * 100) })}</span><div className="mini-bar"><i style={{ width: `${Math.round((u.progress ?? 0) * 100)}%` }} /></div></div>
  if (u.status === 'ready') return (
    <div className="side-note side-note-ok">
      <b>{t('Version {v} is ready', { v: u.version ?? '' })}</b>
      <button className="btn btn-acc btn-s" onClick={() => void call('update:install')}>{t('Restart to update')}</button>
    </div>
  )
  return null
}

function TrialBanner(): React.JSX.Element | null {
  const s = useStore((x) => x.settings)
  const meta = useStore((x) => x.meta)
  if (!meta?.licenseRequired || s?.license.status === 'valid') return null
  return (
    <div className="side-note side-note-trial">
      <b>{s?.trial.available ? t('Free trial: 1 video') : t('Free trial used')}</b>
      <div className="row-tight">
        <button className="btn btn-acc btn-s" onClick={() => void call('openExternal', meta.purchaseUrl)}>{t('Buy a licence')}</button>
        <button className="btn btn-s" onClick={openLicence}>{t('Enter licence key')}</button>
      </div>
    </div>
  )
}

function statusText(p: Project): string {
  if (p.status === 'review') {
    const st = p.stages.find((s) => s.status === 'review')
    return st ? t('Waiting for you: {s}', { s: titleOf(st.id) }) : t('Waiting for you')
  }
  return t(({ idle: 'Not started', running: 'Working', paused: 'Paused', done: 'Finished', error: 'Needs attention' } as Record<string, string>)[p.status] ?? p.status)
}
const TITLES: Record<string, string> = { angles: 'Angle', research: 'Research', script: 'Script', factcheck: 'Script review', shotlist: 'Storyboard', assets: 'Images', voice: 'Voice', render: 'Render', inspect: 'Quality check', package: 'Final review' }
const titleOf = (id: string): string => stageTitle(id, TITLES[id] ?? id)

// ---------------- Project bar ----------------
export function ProjectBar(): React.JSX.Element | null {
  const p = useStore(currentProject)
  const [editBudget, setEditBudget] = useState<string | null>(null)
  if (!p) return null
  const running = p.status === 'running'
  const errStage = p.stages.find((s) => s.status === 'error')
  const saveBudget = async (): Promise<void> => {
    const v = Number(editBudget)
    if (!Number.isFinite(v) || v <= 0) return toast('error', t('Enter a budget in dollars, for example 5'))
    await call('project:budget', p.id, v)
    setEditBudget(null)
  }
  const remove = async (): Promise<void> => {
    if (!window.confirm(t('Delete the project "{n}" and all its files? This cannot be undone.', { n: p.name }))) return
    await call('project:delete', p.id)
    set((s) => {
      const projects = s.projects.filter((x) => x.id !== p.id)
      return { projects, current: projects[0]?.id ?? null, panel: { kind: 'none' } }
    })
  }
  return (
    <div className="pbar">
      <div className="pbar-title">
        <b>{p.name}</b>
        <small>{statusText(p)}</small>
      </div>
      {errStage ? <div className="pbar-err">⚠ {tr(errStage.error)} <GetHelp /></div> : null}
      {p.resumeAt ? <div className="pbar-wait">⏰ {t('Free limit used up. Continues by itself at {time}', { time: whenText(p.resumeAt) })}</div> : null}
      <div className="pbar-actions">
        {p.status === 'review' ? <button className="btn btn-acc" onClick={() => set({ panel: { kind: 'review' } })}>{t('Review now')}</button> : null}
        {running ? <button className="btn" onClick={() => call('project:stop', p.id)}>{t('■ Stop')}</button> : null}
        {!running && p.status !== 'review' && p.status !== 'done' ? <button className="btn btn-acc" onClick={() => call('project:start', p.id)}>{p.status === 'idle' ? t('▶ Start') : errStage ? t('↻ Retry') : t('▶ Continue')}</button> : null}
        {p.status === 'done' ? <button className="btn btn-yt" onClick={() => set({ panel: { kind: 'youtube' } })}>▶ {t('Upload to YouTube')}</button> : null}
        {p.status === 'done' && !p.trial ? <ExportButton id={p.id} /> : null}
        {editBudget === null ? (
          <button className="btn btn-ghost" title={t('Budget limit for this video (USD)')} onClick={() => setEditBudget(String(p.budgetUsd))}>{money(p.spentUsd)} / {money(p.budgetUsd)}</button>
        ) : (
          <span className="budget-edit">
            $<input type="number" min={0.1} step={0.5} value={editBudget} autoFocus onChange={(e) => setEditBudget(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void saveBudget(); if (e.key === 'Escape') setEditBudget(null) }} />
            <button className="btn btn-s" onClick={() => void saveBudget()}>{t('Save')}</button>
          </span>
        )}
        <button className="btn btn-ghost" onClick={() => call('project:open', p.id)}>{t('Open folder')}</button>
        <button className="btn btn-ghost btn-danger" disabled={running} title={running ? t('Stop the project first') : ''} onClick={() => void remove()}>{t('Delete')}</button>
      </div>
    </div>
  )
}

// Edit timeline for DaVinci Resolve / Premiere Pro (the folder opens when it is ready).
function ExportButton({ id, language, small }: { id: string; language?: string; small?: boolean }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const go = async (): Promise<void> => {
    setBusy(true)
    try {
      await call('project:export', id, language)
      toast('success', t('Edit timeline ready: open the .xml file in DaVinci Resolve or Premiere Pro.'))
    } finally {
      setBusy(false)
    }
  }
  return <button className={`btn btn-ghost ${small ? 'btn-s' : ''}`} disabled={busy} title={t('Timeline for DaVinci Resolve or Premiere Pro')} onClick={() => void go()}>{busy ? t('working…') : t('Export for editing')}</button>
}

// ---------------- Right panel host ----------------
export function RightPanel(): React.JSX.Element | null {
  const panel = useStore((s) => s.panel)
  const p = useStore(currentProject)
  if (panel.kind === 'none') return p ? <LogPanel p={p} /> : null
  return (
    <div className={`rpanel ${panel.kind === 'review' || panel.kind === 'new' || panel.kind === 'settings' || panel.kind === 'youtube' || panel.kind === 'queue' || panel.kind === 'topics' || panel.kind === 'help' ? 'rpanel-wide' : ''}`}>
      <button className="close" onClick={() => set({ panel: { kind: 'none' } })}>×</button>
      {panel.kind === 'agent' && panel.agent ? <AgentPanel id={panel.agent} /> : null}
      {panel.kind === 'settings' ? <SettingsPanel /> : null}
      {panel.kind === 'new' ? <NewProject /> : null}
      {panel.kind === 'review' && p ? <Review p={p} /> : null}
      {panel.kind === 'youtube' && p ? <YoutubePanel p={p} /> : null}
      {panel.kind === 'queue' ? <QueuePanel /> : null}
      {panel.kind === 'topics' ? <TopicsPanel /> : null}
      {panel.kind === 'help' ? <HelpPanel /> : null}
    </div>
  )
}

function LogPanel({ p }: { p: Project }): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const name = (a: string): string => meta?.agents.find((x) => x.id === a)?.name ?? t('Studio')
  return (
    <div className="rpanel rpanel-log">
      <h3>{t('Team log')}</h3>
      <div className="log">
        {[...p.log].reverse().slice(0, 80).map((l, i) => (
          <div key={i}>
            <small>{new Date(l.at).toLocaleTimeString()}</small> <b>{name(l.agent)}</b> {tr(l.text)}
          </div>
        ))}
        {p.log.length === 0 ? <p className="muted">{t('Press Start and watch the team work.')}</p> : null}
      </div>
      {p.inspectNotes?.length ? (
        <>
          <h3>{t('Quality check')}</h3>
          <ul className="small">{p.inspectNotes.map((n, i) => <li key={i}>{tr(n)}</li>)}</ul>
        </>
      ) : null}
    </div>
  )
}

// ---------------- Agent panel ----------------
let providersCache: ProviderInfo[] | null = null
function useProviders(): ProviderInfo[] {
  const [p, setP] = useState<ProviderInfo[]>(providersCache ?? [])
  useEffect(() => {
    if (!providersCache) void call<ProviderInfo[]>('providers').then((x) => ((providersCache = x), setP(x))).catch(() => {})
  }, [])
  return p
}
const modelsCache: Record<string, ModelInfo[]> = {}
function useModels(provider: string): { list: ModelInfo[]; err: string } {
  // The answer is kept with the provider it belongs to, so a slow answer for the previous provider never shows for this one.
  const [st, setSt] = useState<{ provider: string; list: ModelInfo[]; err: string }>({ provider: '', list: [], err: '' })
  useEffect(() => {
    if (modelsCache[provider]) return
    let live = true
    void call<ModelInfo[]>('models', provider)
      .then((x) => {
        modelsCache[provider] = x
        if (live) setSt({ provider, list: x, err: '' })
      })
      .catch((e) => live && setSt({ provider, list: [], err: tr((e as Error).message) }))
    return () => {
      live = false
    }
  }, [provider])
  if (modelsCache[provider]) return { list: modelsCache[provider], err: '' }
  return st.provider === provider ? { list: st.list, err: st.err } : { list: [], err: '' }
}
const providerOf = (m: string, provs: ProviderInfo[]): string => {
  const i = m.indexOf(':')
  const id = i > 0 ? m.slice(0, i) : ''
  return provs.some((p) => p.id === id) ? id : 'openrouter'
}
const usable = (p: ProviderInfo, s: Settings): boolean => p.id === 'openrouter' || !!s.providers[p.id]?.hasKey || (!!p.noKey && (p.id !== 'custom' || !!s.customBase))
const OUT: Record<string, string> = { text: 'text', vision: 'text', search: 'text', image: 'image', speech: 'speech' }

// Provider + model for one agent. Model ids of other providers are stored as "provider:model".
function ModelPicker({ a }: { a: AgentInfo }): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const value = s.models[a.id] || a.defaultModel
  const provs = useProviders()
  // The provider follows the saved model; a provider picked in the list holds until the saved model changes.
  const follow = `${value}|${provs.length}`
  const [picked, setPicked] = useState<{ follow: string; prov: string } | null>(null)
  const prov = picked?.follow === follow ? picked.prov : providerOf(value, provs)
  const setProv = (x: string): void => setPicked({ follow, prov: x })
  const { list, err } = useModels(prov)
  const fit = useMemo(() => list.filter((m) => {
    if (prov !== 'openrouter') return m.outputs.includes(OUT[a.kind])
    if (a.kind === 'speech') return m.outputs.includes('speech')
    if (a.kind === 'image') return m.outputs.includes('image')
    return m.outputs.includes('text') && (a.kind !== 'vision' || m.vision) && (a.kind !== 'search' || m.id.startsWith('perplexity/'))
  }).sort((x, y) => x.promptUsd + x.completionUsd - (y.promptUsd + y.completionUsd)), [list, prov, a.kind])
  const choices = provs.filter((p) => p.caps.includes(a.kind as Cap) && (usable(p, s) || p.id === prov))
  const pick = (m: string): void => void call<Settings>('settings:set', { models: { [a.id]: m } }).then((x) => set({ settings: x }))
  const label = (id: string): string => (prov === 'openrouter' ? id : id.slice(prov.length + 1))
  const info = fit.find((m) => m.id === value)
  const mine = providerOf(value, provs) === prov
  // The artist can be switched off: pictures then come only from the free archives (the free team today).
  const off = a.kind === 'image' && prov === 'openrouter'
  return (
    <>
      <div className="row">
        <label className="field">
          <span>{t('Provider')}</span>
          <select value={prov} onChange={(e) => setProv(e.target.value)}>
            {choices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t('Model')}</span>
          {fit.length || off ? (
            <select value={fit.some((m) => m.id === value) || (off && value === NO_MODEL) ? value : ''} onChange={(e) => e.target.value && pick(e.target.value)}>
              {!fit.some((m) => m.id === value) && !(off && value === NO_MODEL) ? <option value="">{mine ? label(value) : t('Choose a model')}</option> : null}
              {off ? <option value={NO_MODEL}>{t('No AI pictures (archives only)')}</option> : null}
              {fit.slice(0, 200).map((m) => (
                <option key={m.id} value={m.id}>{label(m.id)}{m.promptUsd || m.completionUsd ? ` · $${m.promptUsd.toFixed(2)} / $${m.completionUsd.toFixed(2)}` : ''}</option>
              ))}
            </select>
          ) : (
            <input key={prov} placeholder={t('Model name')} defaultValue={mine ? label(value) : ''} onBlur={(e) => { const v = e.target.value.trim(); if (v) pick(prov === 'openrouter' ? v : prov + ':' + v) }} />
          )}
        </label>
      </div>
      {err ? <small className="bad">{err}</small> : (
        <small className="muted">{info && a.kind !== 'speech' && (info.promptUsd || info.completionUsd) ? t('${a} in / ${b} out per 1M tokens', { a: info.promptUsd.toFixed(2), b: info.completionUsd.toFixed(2) }) : t('Default: {m}', { m: a.defaultModel })}</small>
      )}
      {choices.length <= 1 ? <small className="muted block">{t('Connect more providers in Settings to see them here.')}</small> : null}
    </>
  )
}

// Voice of the narrator model, with a short preview.
function VoicePicker(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const meta = useStore((x) => x.meta)
  const model = s.models.narrator || meta?.agents.find((a) => a.id === 'narrator')?.defaultModel || ''
  const [voices, setVoices] = useState<{ model: string; list: VoiceInfo[]; err: string }>({ model: '', list: [], err: '' })
  const [busy, setBusy] = useState(false)
  const save = (v: string): void => void call<Settings>('settings:set', { voice: v }).then((x) => set({ settings: x }))
  useEffect(() => {
    let live = true
    void call<VoiceInfo[]>('voices', model)
      .then((v) => {
        if (!live) return
        setVoices({ model, list: v, err: '' })
        if (v.length && !v.some((x) => x.id === get().settings?.voice)) save(v[0].id)
      })
      .catch((e) => live && setVoices({ model, list: [], err: tr((e as Error).message) }))
    return () => {
      live = false
    }
  }, [model])
  // Voices of the previous narrator model are never shown for this one while its list loads.
  const list = voices.model === model ? voices.list : []
  const err = voices.model === model ? voices.err : ''
  const preview = async (): Promise<void> => {
    setBusy(true)
    try {
      const url = await call<string>('voice:preview', model, s.voice, t('Hello! This is how I will narrate your video.'))
      // the sample comes back as a data: URL (allowed by media-src in index.html); a failed play must not be silent
      await new Audio(url).play().catch(() => toast('error', t('Something went wrong')))
    } catch (e) {
      toast('error', tr((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <label className="field">
      <span>{t('Voice')}</span>
      <div className="row-tight">
        {list.length ? (
          <select value={list.some((v) => v.id === s.voice) ? s.voice : ''} onChange={(e) => save(e.target.value)}>
            {!list.some((v) => v.id === s.voice) ? <option value="">{s.voice || t('Choose a voice')}</option> : null}
            {list.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        ) : (
          <input key={model} defaultValue={s.voice} onBlur={(e) => save(e.target.value.trim() || 'bram')} />
        )}
        <button className="btn" disabled={busy || !s.voice} onClick={() => void preview()}>{busy ? t('working…') : '▶ ' + t('Listen')}</button>
      </div>
      {err ? <small className="bad">{err}</small> : <small className="muted">{t('{n} voices. A preview costs a fraction of a cent.', { n: list.length })}</small>}
    </label>
  )
}

function AgentPanel({ id }: { id: AgentId }): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const a = meta!.agents.find((x) => x.id === id)!
  const text = useStore((s) => s.stream[id] ?? '')
  const st = useStore((s) => s.agents[id])
  const p = useStore(currentProject)
  const spent = (p?.costs ?? []).filter((c) => c.agent === id).reduce((n, c) => n + c.usd, 0)
  return (
    <div className="agentp">
      <div className="agentp-head">
        <img className="avatar" src={`./cats/${a.id}/portrait.webp`} alt={a.name} />
        <div>
          <h2>{a.name}</h2>
          <p className="muted">{roleOf(a.id, a.role)}</p>
        </div>
      </div>
      <p>{descOf(a.id, a.description)}</p>
      <div className="kv">
        <span>{t('Status')}</span>
        <b>{t(st?.state ?? 'idle')}{st?.label ? ` · ${tr(st.label)}` : ''}</b>
        <span>{t('Spent on this project')}</span>
        <b>{money(spent)}</b>
      </div>
      {a.usesModel ? <ModelPicker a={a} /> : <p className="muted small">{t('Works on this computer, no model costs.')}</p>}
      {a.kind === 'speech' ? <VoicePicker /> : null}
      {a.kind === 'search' ? <p className="small muted">{t('Theo needs a model that searches the web: Perplexity, directly or through OpenRouter.')}</p> : null}
      <h3>{t('Live output')}</h3>
      <pre className="live">{text || t('Nothing yet.')}</pre>
    </div>
  )
}

// Every AI provider: connect a key (or check a local server) and optionally give the whole team to it.
// ---------------- Ready-made teams ----------------
type PresetInfo = { id: string; name: string; description: string }
function PresetsBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [d, setD] = useState<{ list: PresetInfo[]; active: string | null } | null>(null)
  const [busy, setBusy] = useState('')
  const [quota, setQuota] = useState<{ used: number; limit: number; remaining: number } | null>(null)
  const orKey = !!s.providers.openrouter?.hasKey
  useEffect(() => {
    void window.api.call<{ list: PresetInfo[]; active: string | null }>('presets').then((r) => r.ok && setD(r.data ?? null))
  }, [s.models])
  useEffect(() => {
    if (orKey) void window.api.call<{ used: number; limit: number; remaining: number } | null>('freeQuota').then((r) => r.ok && setQuota(r.data ?? null))
  }, [orKey, d?.active])
  const apply = async (p: PresetInfo): Promise<void> => {
    setBusy(p.id)
    try {
      const r = await call<{ settings: Settings; replaced: string[] }>('preset:apply', p.id)
      set({ settings: r.settings })
      toast('success', t('Team preset applied: {p}', { p: tr(p.name) }))
      // some of the preset's models are not offered today: say which agents got another model
      if (r.replaced?.length) toast('info', t('Not available today, replaced with a similar model: {a}', { a: r.replaced.map((id) => get().meta?.agents.find((x) => x.id === id)?.name ?? id).join(', ') }))
    } finally {
      setBusy('')
    }
  }
  return (
    <div className="presets">
      {(d?.list ?? []).map((p) => (
        <div key={p.id} className={`preset ${d?.active === p.id ? 'preset-on' : ''}`}>
          <b>{tr(p.name)} {p.id === 'free' ? <em className="ok">$0</em> : null}</b>
          <p className="small">{tr(p.description)}</p>
          {p.id === 'free' && quota ? <small className="muted">{t('Free requests left today: {r} of {l}', { r: quota.remaining, l: quota.limit })}</small> : null}
          {!orKey ? <small className="muted">{t('Needs an OpenRouter key (sign-up is free).')}</small> : null}
          <button className={`btn btn-s ${d?.active === p.id ? '' : 'btn-acc'}`} disabled={!!busy || d?.active === p.id} onClick={() => void apply(p)}>
            {busy === p.id ? t('working…') : d?.active === p.id ? t('In use') : t('Use this team')}
          </button>
        </div>
      ))}
    </div>
  )
}

function ProvidersBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const provs = useProviders()
  const [open, setOpen] = useState<string | null>(null)
  const [key, setKey] = useState('')
  const [baseUrl, setBase] = useState(s.customBase)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const CAP: Record<string, string> = { text: 'Text', vision: 'Vision', search: 'Web search', image: 'Images', speech: 'Voice' }
  const connect = async (p: ProviderInfo): Promise<void> => {
    setBusy(true)
    setMsg('')
    try {
      if (p.id === 'custom') set({ settings: await call<Settings>('settings:set', { customBase: baseUrl }) })
      const r = await call<{ ok: boolean; message: string }>('key:check', key, p.id)
      setMsg(tr(r.message))
      if (r.ok) {
        if (key) set({ settings: await call<Settings>('settings:set', { providerKey: { id: p.id, key } }) })
        delete modelsCache[p.id]
        setKey('')
        refreshBalance()
      }
    } finally {
      setBusy(false)
    }
  }
  const team = async (p: ProviderInfo): Promise<void> => {
    setBusy(true)
    try {
      const r = await call<{ settings: Settings; changed: string[] }>('provider:preset', p.id)
      set({ settings: r.settings })
      toast('success', p.id === 'openrouter' ? t('Team models reset to defaults') : t('{n} agents now use {p}.', { n: r.changed.length, p: p.name }))
    } catch (e) {
      toast('error', tr((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="provs">
      {provs.map((p) => {
        const st = s.providers[p.id]
        const ok = usable(p, s) && (p.id !== 'openrouter' || !!st?.hasKey)
        return (
          <div key={p.id} className={`prov ${open === p.id ? 'prov-open' : ''}`}>
            <div className="prov-head" onClick={() => (setOpen(open === p.id ? null : p.id), setMsg(''), setKey(''))}>
              <b>{p.name}</b>
              <small className="muted">{p.caps.map((c) => t(CAP[c])).join(' · ')}</small>
              {p.noKey ? <em className="muted">{p.id === 'custom' && !s.customBase ? t('not set') : t('on this computer')}</em> : st?.hasKey ? <em className="ok">{t('saved {h}', { h: st.hint })}</em> : <em className="muted">{t('not connected')}</em>}
            </div>
            {open === p.id ? (
              <div className="prov-body">
                {p.id === 'custom' ? <input placeholder="http://localhost:8000/v1" value={baseUrl} onChange={(e) => setBase(e.target.value)} /> : null}
                {!p.noKey || p.id === 'custom' ? (
                  <input type="password" placeholder={p.id === 'custom' ? t('API key (if the server needs one)') : t('API key')} value={key} onChange={(e) => setKey(e.target.value)} />
                ) : p.builtIn ? (
                  <p className="small muted">{t('Built into the app, no key needed. Its voice downloads by itself the first time it speaks.')}</p>
                ) : (
                  <p className="small muted">{t('Runs on this computer, no key needed. Install it, download a model in it and keep it running.')}</p>
                )}
                {msg ? <p className="small">{msg}</p> : null}
                <div className="row-tight">
                  {p.keyUrl && !p.builtIn ? <a className="small" onClick={() => void call('openExternal', p.keyUrl)}>{p.noKey ? t('Download') : t('Get a key')}</a> : null}
                  <span style={{ flex: 1 }} />
                  {st?.hasKey && !p.noKey ? <button className="btn btn-s" onClick={() => void call<Settings>('settings:set', { providerKey: { id: p.id, key: '' } }).then((x) => set({ settings: x }))}>{t('Remove key')}</button> : null}
                  <button className="btn btn-s" disabled={busy || (!p.noKey && !key)} onClick={() => void connect(p)}>{p.noKey && p.id !== 'custom' ? t('Check') : t('Check and save')}</button>
                  {ok ? <button className="btn btn-s btn-acc" disabled={busy} onClick={() => void team(p)}>{t('Use for the whole team')}</button> : null}
                </div>
              </div>
            ) : null}
          </div>
        )
      })}
      <p className="small muted">{t('Keys are stored encrypted on this computer. You pay each provider directly. OpenRouter alone covers every agent; other providers cover part of the team, and you can mix them per agent.')}</p>
    </div>
  )
}


// ---------------- New project ----------------
function NewProject(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const meta = useStore((s) => s.meta)
  const trial = !!meta?.licenseRequired && settings?.license.status !== 'valid'
  const paid = usePaid()
  const maxMin = trial ? 3 : 15
  const [b, setB] = useState<Brief>({ topic: get().draftTopic, minutes: trial ? 2 : 6, language: settings?.language || 'English', audience: t('Curious adults who like history and true stories'), tone: t('Calm, serious documentary'), format: 'documentary', makeShort: true, voice: settings?.voice || 'bram' })
  const [budget, setBudget] = useState(settings?.budgetDefault ?? 3)
  const est = useEstimate(b.minutes, b.makeShort, b.shorts ?? 1)
  const go = async (): Promise<void> => {
    const link = paid ? (b.sourceUrl ?? '').trim() : ''
    if (link && !/^https?:\/\/\S+\.\S+/.test(link)) return toast('error', t('Paste the full link, starting with https://'))
    if (!link && b.topic.trim().length < 8) return toast('error', t('Describe the topic in a few words.'))
    if (!settings?.hasKey) return toast('error', t('Connect an AI provider in Settings first.'))
    const p = await call<Project>('project:create', { ...b, sourceUrl: link || undefined, captions: paid && b.captions ? true : undefined }, budget)
    set({ current: p.id, panel: { kind: 'none' }, draftTopic: '' })
    await call('project:start', p.id)
    if (trial) set({ settings: await call<Settings>('settings:get') })
  }
  return (
    <div className="form">
      <h2>{t('New video')}</h2>
      {trial ? <div className="trial-note">{settings?.trial.available ? t('Free trial: one video up to 3 minutes, with a small "Made with The Smartest Cat AI" mark.') : tr('The free trial video is already made. Buy a licence to make more videos.')}</div> : null}
      <label className="field">
        <span>{t('Topic')}</span>
        <textarea rows={3} placeholder={t("e.g. Why the Titanic's lookouts had no binoculars")} value={b.topic} onChange={(e) => setB({ ...b, topic: e.target.value })} />
        <small className="muted">{t('Any niche: history, science, business, nature, technology. The team will propose 3 angles.')} <a onClick={() => set({ panel: { kind: 'topics' } })}>{t('Find topics people search for')}</a></small>
      </label>
      {paid ? (
        <label className="field">
          <span>{t('Main source (link), optional')}</span>
          <input type="url" placeholder="https://…" value={b.sourceUrl ?? ''} onChange={(e) => setB({ ...b, sourceUrl: e.target.value })} />
          <small className="muted">{t('An article or a Wikipedia page. The video is built on it, and Theo checks it against other sources. With a link, the topic can stay empty.')}</small>
        </label>
      ) : null}
      <div className="row">
        <label className="field">
          <span>{t('Length: {n} min', { n: b.minutes })}</span>
          <input type="range" min={2} max={maxMin} value={Math.min(b.minutes, maxMin)} onChange={(e) => setB({ ...b, minutes: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t('Narration language')}</span>
          <select value={b.language} onChange={(e) => setB({ ...b, language: e.target.value })}>
            {['English', 'Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Russian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean'].map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>{t('Audience')}</span>
        <input value={b.audience} onChange={(e) => setB({ ...b, audience: e.target.value })} />
      </label>
      <label className="field">
        <span>{t('Tone')}</span>
        <input value={b.tone} onChange={(e) => setB({ ...b, tone: e.target.value })} />
      </label>
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={b.makeShort} onChange={(e) => setB({ ...b, makeShort: e.target.checked })} /> {t('Also make vertical Shorts')}
        </label>
        {b.makeShort ? (
          <label className="field field-inline">
            <span>{t('How many')}</span>
            <select value={b.shorts ?? 1} onChange={(e) => setB({ ...b, shorts: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        ) : null}
      </div>
      {b.makeShort && (b.shorts ?? 1) > 1 ? <small className="muted">{t('The first Short is cut from the opening, the others from the chapters.')}</small> : null}
      {paid ? (
        <label className="check">
          <input type="checkbox" checked={!!b.captions} onChange={(e) => setB({ ...b, captions: e.target.checked })} /> {t('Big word-by-word captions in the long video too')}
          <small className="muted"> {t('(YouTube captions from the .srt file are always made)')}</small>
        </label>
      ) : null}
      <div className="row">
        <label className="field">
          <span>{t('Budget limit for this video (USD)')}</span>
          <input type="number" min={0.5} step={0.5} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
        </label>
        <EstimateBox est={est} />
      </div>
      <button className="btn btn-acc btn-big" disabled={trial && !settings?.trial.available} onClick={() => void go()}>{t('Start the team')}</button>
    </div>
  )
}

// ---------------- Estimate ----------------
function whenText(at: number): string {
  const d = new Date(at)
  const today = new Date()
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === today.toDateString() ? time : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`
}

function useEstimate(minutes: number, makeShort: boolean, shorts: number): (Estimate & { quota?: { remaining: number; limit: number } | null }) | null {
  const models = useStore((s) => s.settings?.models)
  const [e, setE] = useState<(Estimate & { quota?: { remaining: number; limit: number } | null }) | null>(null)
  useEffect(() => {
    let live = true
    const tm = setTimeout(() => {
      void window.api.call<Estimate>('estimate', { minutes, makeShort, shorts }).then(async (r) => {
        if (!r.ok || !live || !r.data) return
        const est = r.data
        const q = est.freeRequests ? await window.api.call<{ remaining: number; limit: number } | null>('freeQuota') : null
        if (live) setE({ ...est, quota: q?.ok ? q.data ?? null : null })
      })
    }, 250)
    return () => {
      live = false
      clearTimeout(tm)
    }
  }, [minutes, makeShort, shorts, models])
  return e
}

function EstimateBox({ est, count = 1 }: { est: ReturnType<typeof useEstimate>; count?: number }): React.JSX.Element {
  if (!est) return <div className="estimate"><span>{t('Estimated cost')}</span><b>…</b></div>
  const free = est.freeRequests * count
  const left = est.quota?.remaining
  const limit = est.quota?.limit
  const days = limit ? Math.max(1, Math.ceil((free - (left ?? limit)) / limit) + 1) : 0
  return (
    <div className="estimate">
      <span>{count > 1 ? t('Estimated cost of {n} videos', { n: count }) : t('Estimated cost')}</span>
      <b>{est.usd * count < 0.005 ? '$0' : '≈ ' + money(est.usd * count)}</b>
      <small>{t('{r} model requests', { r: est.requests * count })}{free ? ' · ' + t('{f} of them to free models', { f: free }) : ''}</small>
      {free && left !== undefined && limit ? (
        free <= left ? <small className="ok">{t('Fits in today\'s free limit ({l} left).', { l: left })}</small>
          : <small className="warn">{t('Today\'s free limit is not enough ({l} left): the team pauses and continues by itself after the reset, about {d} days in total.', { l: left, d: days })}</small>
      ) : null}
      <small className="muted">{t('Rough: the real cost depends on the topic. AI pictures only where the archives have nothing.')}</small>
    </div>
  )
}

// ---------------- Queue ----------------
function QueueButton(): React.JSX.Element {
  const q = useStore((s) => s.queue)
  const waiting = q?.items.filter((i) => i.status === 'waiting' || i.status === 'working').length ?? 0
  return (
    <button className={`btn ${q?.running ? 'btn-on' : ''}`} onClick={() => set({ panel: { kind: 'queue' } })}>
      {t('Queue')}{waiting ? ` · ${waiting}` : ''}{q?.running ? ' ▶' : ''}
    </button>
  )
}

const LANG_NAMES = ['English', 'Spanish', 'Portuguese', 'German', 'French', 'Italian', 'Russian', 'Turkish', 'Hindi', 'Indonesian', 'Japanese', 'Korean']

function QueuePanel(): React.JSX.Element {
  const q = useStore((s) => s.queue)
  const projects = useStore((s) => s.projects)
  const meta = useStore((s) => s.meta)
  const [text, setText] = useState('')
  const d: QueueDefaults = q?.defaults ?? { minutes: 6, language: 'English', makeShort: true, shorts: 1, budget: 3, audience: '', tone: '' }
  const waiting = q?.items.filter((i) => i.status === 'waiting').length ?? 0
  const est = useEstimate(d.minutes, d.makeShort, d.shorts)
  const setD = async (patch: Partial<QueueDefaults>): Promise<void> => {
    set({ queue: await call<QueueState>('queue:defaults', patch) })
  }
  const add = async (): Promise<void> => {
    const topics = text.split('\n').map((x) => x.trim()).filter((x) => x.length >= 8)
    if (!topics.length) return toast('error', t('Write at least one topic (one per line).'))
    set({ queue: await call<QueueState>('queue:add', topics) })
    setText('')
  }
  const status = (s: string): string => t(({ waiting: 'Waiting', working: 'Working', done: 'Finished', error: 'Needs attention' } as Record<string, string>)[s] ?? s)
  return (
    <div className="form">
      <h2>{t('Queue')}</h2>
      <p className="muted small">{t('Write several topics and leave the team working, at night too. On autopilot the producer takes the first angle and the team accepts its own reviews; you check the finished videos before publishing. The app must stay open; the computer will not go to sleep while the queue works.')}</p>
      {meta?.licenseRequired ? <p className="small muted">{t('The queue needs an active licence.')}</p> : null}
      <label className="field">
        <span>{t('Topics, one per line')}</span>
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("e.g. Why the Titanic's lookouts had no binoculars")} />
      </label>
      <div className="row">
        <label className="field">
          <span>{t('Length: {n} min', { n: d.minutes })}</span>
          <input type="range" min={2} max={15} value={d.minutes} onChange={(e) => void setD({ minutes: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t('Narration language')}</span>
          <select value={d.language} onChange={(e) => void setD({ language: e.target.value })}>{LANG_NAMES.map((l) => <option key={l}>{l}</option>)}</select>
        </label>
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={d.makeShort} onChange={(e) => void setD({ makeShort: e.target.checked })} /> {t('Also make vertical Shorts')}</label>
        {d.makeShort ? (
          <label className="field field-inline">
            <span>{t('How many')}</span>
            <select value={d.shorts} onChange={(e) => void setD({ shorts: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
        ) : null}
        <label className="field">
          <span>{t('Budget limit for this video (USD)')}</span>
          <input type="number" min={0.5} step={0.5} defaultValue={d.budget} onBlur={(e) => void setD({ budget: Number(e.target.value) })} />
        </label>
      </div>
      <div className="row-end">
        <button className="btn" onClick={() => void add()}>{t('Add to the queue')}</button>
      </div>
      {waiting ? <EstimateBox est={est} count={waiting} /> : null}
      <div className="qlist">
        {(q?.items ?? []).map((i) => {
          const p = projects.find((x) => x.id === i.projectId)
          return (
            <div key={i.id} className={`qitem qitem-${i.status}`}>
              <span className={`dot dot-${i.status === 'working' ? 'running' : i.status === 'error' ? 'error' : i.status === 'done' ? 'done' : 'idle'}`} />
              <div>
                <b>{p?.name ?? i.topic}</b>
                <small>{status(i.status)}{p && i.status === 'working' ? ' · ' + statusText(p) : ''}{i.error ? ' · ' + tr(i.error) : ''}</small>
              </div>
              {p ? <button className="btn btn-s" onClick={() => set({ current: p.id, panel: { kind: 'none' } })}>{t('Open')}</button> : null}
              {i.status === 'waiting' ? <button className="btn btn-s btn-ghost" onClick={() => void call<QueueState>('queue:remove', i.id).then((x) => set({ queue: x }))}>×</button> : null}
            </div>
          )
        })}
        {!q?.items.length ? <p className="muted small">{t('The queue is empty.')}</p> : null}
      </div>
      {q?.resumeAt ? <p className="small">⏰ {t('Free limit used up. Continues by itself at {time}', { time: whenText(q.resumeAt) })}</p> : null}
      <div className="row-end sticky">
        {q?.items.some((i) => i.status === 'done' || i.status === 'error') ? <button className="btn btn-ghost" onClick={() => void call<QueueState>('queue:clear').then((x) => set({ queue: x }))}>{t('Remove finished')}</button> : null}
        {q?.running ? <button className="btn" onClick={() => void call<QueueState>('queue:pause').then((x) => set({ queue: x }))}>{t('Pause after this video')}</button>
          : <button className="btn btn-acc" disabled={!waiting && !q?.items.some((i) => i.status === 'working')} onClick={() => void call<QueueState>('queue:start').then((x) => set({ queue: x }))}>{t('▶ Start the queue')}</button>}
      </div>
    </div>
  )
}

// ---------------- Topic finder ----------------
type Idea = { topic: string; why: string; searches: string[] }
function TopicsPanel(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const paid = usePaid()
  const [seed, setSeed] = useState('')
  const [language, setLanguage] = useState(settings?.language || 'English')
  const [busy, setBusy] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [res, setRes] = useState<{ searches: { q: string; score: number }[]; ideas: Idea[]; error: string } | null>(null)
  const [pick, setPick] = useState<string[]>([])
  const find = async (): Promise<void> => {
    if (seed.trim().length < 2) return toast('error', t('Write a word or a name first.'))
    setBusy(true)
    setPick([])
    setRes(null)
    try {
      // The searches show at once; the producer's ideas come a little later.
      const searches = await call<{ q: string; score: number }[]>('topics:find', seed, language)
      setRes({ searches, ideas: [], error: '' })
      setThinking(true)
      const r = await window.api.call<Idea[]>('topics:ideas', seed, language, searches)
      setRes({ searches, ideas: r.ok ? r.data ?? [] : [], error: r.ok ? '' : r.error ?? '' })
    } finally {
      setBusy(false)
      setThinking(false)
    }
  }
  const use = (topic: string): void => set({ draftTopic: topic, panel: { kind: 'new' } })
  const queueThem = async (): Promise<void> => {
    set({ queue: await call<QueueState>('queue:add', pick, { language }) })
    toast('success', t('Added to the queue: {n}', { n: pick.length }))
    set({ panel: { kind: 'queue' } })
  }
  const max = res?.searches[0]?.score || 1
  return (
    <div className="form">
      <h2>{t('Find topics')}</h2>
      <p className="muted small">{t('What people really type into YouTube search, from YouTube\'s own search suggestions. Write a person, an event, a place or a subject; the producer turns the most searched phrases into video topics (one model request).')}</p>
      <div className="row">
        <label className="field">
          <span>{t('Word or name')}</span>
          <input value={seed} onChange={(e) => setSeed(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void find()} placeholder={t('e.g. Titanic, Napoleon, Chernobyl')} />
        </label>
        <label className="field">
          <span>{t('Narration language')}</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANG_NAMES.map((l) => <option key={l}>{l}</option>)}</select>
        </label>
      </div>
      <div className="row-end"><button className="btn btn-acc" disabled={busy} onClick={() => void find()}>{busy ? t('working…') : t('Find topics')}</button></div>
      {res?.error ? <p className="small yt-err">{tr(res.error)}</p> : null}
      {thinking ? <p className="small muted">{t('Maya is turning the searches into video topics. Free models can take a minute.')}</p> : null}
      {res?.ideas.length ? (
        <div className="ideas">
          {res.ideas.map((i) => (
            <div key={i.topic} className={`idea ${pick.includes(i.topic) ? 'idea-on' : ''}`}>
              <label className="check"><input type="checkbox" checked={pick.includes(i.topic)} onChange={(e) => setPick(e.target.checked ? [...pick, i.topic] : pick.filter((x) => x !== i.topic))} /> <b>{i.topic}</b></label>
              <small className="muted">{i.why}</small>
              {i.searches.length ? <small className="searches">🔎 {i.searches.join(' · ')}</small> : null}
              <button className="btn btn-s" onClick={() => use(i.topic)}>{t('Make this video')}</button>
            </div>
          ))}
        </div>
      ) : null}
      {res?.searches.length ? (
        <details className="issues" open={!res.ideas.length}>
          <summary>{t('What people search ({n})', { n: res.searches.length })}</summary>
          <div className="search-list">
            {res.searches.map((x) => (
              <div key={x.q} className="search-row" onClick={() => use(x.q)} title={t('Make this video')}>
                <i style={{ width: `${Math.round((x.score / max) * 100)}%` }} /><span>{x.q}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}
      {paid ? <Radar language={language} /> : null}
      {paid ? <Learn /> : null}
      {pick.length ? <div className="row-end sticky"><button className="btn btn-acc" onClick={() => void queueThem()}>{t('Add {n} to the queue', { n: pick.length })}</button></div> : null}
    </div>
  )
}

// ---------------- Review gates ----------------
function Review({ p }: { p: Project }): React.JSX.Element {
  const st = p.stages.find((s) => s.status === 'review')
  if (!st) return <div className="form"><h2>{t('Nothing to review')}</h2><p className="muted">{t('The team will ask you when a step needs your decision.')}</p></div>
  if (st.id === 'angles') return <AnglesGate p={p} />
  if (st.id === 'factcheck') return <ScriptGate p={p} />
  if (st.id === 'assets') return <AssetsGate p={p} />
  return <FinalGate p={p} />
}

function AnglesGate({ p }: { p: Project }): React.JSX.Element {
  const [sel, setSel] = useState(0)
  const [custom, setCustom] = useState('')
  return (
    <div className="form">
      <h2>{t('Choose the angle')}</h2>
      <p className="muted">{t('Maya the producer suggests three ways to tell this story.')}</p>
      <div className="angles">
        {(p.angles ?? []).map((a, i) => (
          <div key={i} className={`angle ${sel === i ? 'angle-on' : ''}`} onClick={() => setSel(i)}>
            <b>{a.title}</b>
            <p>{a.angle}</p>
            <small className="muted">{a.why}</small>
          </div>
        ))}
      </div>
      <label className="field">
        <span>{t('Or write your own title (optional)')}</span>
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('Your own title and angle')} />
      </label>
      <div className="row-end">
        <button className="btn" onClick={() => call('project:redo', p.id, 'angles')}>{t('New ideas')}</button>
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'angles', custom.trim() ? { title: custom.trim(), angle: custom.trim(), why: '' } : sel).then(() => set({ panel: { kind: 'none' } }))}>{t('Use this angle')}</button>
      </div>
    </div>
  )
}

function ScriptRow({ p, id, text, paid, fixed, onEdit }: { p: Project; id: string; text: string; paid: boolean; fixed: boolean; onEdit: (id: string, text: string) => void }): React.JSX.Element {
  const locked = paid && !!p.locked?.includes(id)
  return (
    <div className={`sblock ${fixed ? 'sblock-fixed' : ''} ${locked ? 'sblock-locked' : ''}`}>
      <small>{id}{paid ? <LockButton p={p} blockId={id} /> : null}</small>
      <div>
        <textarea key={text} defaultValue={text} rows={Math.max(2, Math.ceil(text.length / 90))} onBlur={(e) => e.target.value !== text && onEdit(id, e.target.value)} />
        {paid ? <RedoBox disabled={locked} placeholder={t('e.g. shorter, more dramatic, start with the date')} onRun={async (txt) => onEdit(id, await call<string>('project:redoBlock', p.id, id, txt))} /> : null}
      </div>
    </div>
  )
}

function ScriptGate({ p }: { p: Project }): React.JSX.Element {
  const [sc, setSc] = useState<Script>(() => JSON.parse(JSON.stringify(p.script)))
  const words = [...sc.hook, ...sc.chapters.flatMap((c) => c.blocks), ...sc.outro].reduce((n, b) => n + b.text.split(/\s+/).length, 0)
  const paid = usePaid()
  const edit = (id: string, text: string): void => {
    const f = (arr: { id: string; text: string }[]): { id: string; text: string }[] => arr.map((b) => (b.id === id ? { ...b, text } : b))
    setSc((sc) => ({ ...sc, hook: f(sc.hook), chapters: sc.chapters.map((c) => ({ ...c, blocks: f(c.blocks) })), outro: f(sc.outro) }))
  }
  const issues = p.factIssues ?? []
  return (
    <div className="form">
      <h2>{t('Review the script')}</h2>
      <p className="muted">{t('{w} words, about {m} min. Omar the fact-checker found {n} problems; Lena fixed them (marked green). Edit anything, then approve.', { w: words, m: Math.round(words / 150), n: issues.length })}</p>
      {issues.length ? (
        <details className="issues">
          <summary>{t('What was fixed')}</summary>
          {issues.map((i, k) => <p key={k}><b>{i.blockId}</b>: {i.problem} <em>{t('Fix: {f}', { f: i.fix })}</em></p>)}
        </details>
      ) : null}
      <h3>{sc.title}</h3>
      <h4>{t('Hook')}</h4>
      {sc.hook.map((b) => <ScriptRow key={b.id} p={p} id={b.id} text={b.text} paid={paid} fixed={issues.some((i) => i.blockId === b.id)} onEdit={edit} />)}
      {sc.chapters.map((c, ci) => (
        <div key={ci}>
          <h4>{t('Chapter {n}: {t}', { n: ci + 1, t: c.title })}</h4>
          {c.blocks.map((b) => <ScriptRow key={b.id} p={p} id={b.id} text={b.text} paid={paid} fixed={issues.some((i) => i.blockId === b.id)} onEdit={edit} />)}
        </div>
      ))}
      <h4>{t('Ending')}</h4>
      {sc.outro.map((b) => <ScriptRow key={b.id} p={p} id={b.id} text={b.text} paid={paid} fixed={issues.some((i) => i.blockId === b.id)} onEdit={edit} />)}
      <div className="row-end sticky">
        <button className="btn" onClick={() => call('project:redo', p.id, 'script')}>{t('Rewrite from scratch')}</button>
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'factcheck', sc).then(() => set({ panel: { kind: 'none' } }))}>{t('Approve script')}</button>
      </div>
    </div>
  )
}

function Img({ id, file }: { id: string; file: string }): React.JSX.Element {
  const [u, setU] = useState('')
  useEffect(() => {
    if (file) void call<string>('project:fileUrl', id, file).then((x) => setU(x + '?t=' + Date.now()))
  }, [id, file])
  return u ? <img src={u} /> : <div className="noimg">{t('no image')}</div>
}

function AssetsGate({ p }: { p: Project }): React.JSX.Element {
  const [busy, setBusy] = useState<string | null>(null)
  const paid = usePaid()
  const blocks = [...(p.script?.hook ?? []), ...(p.script?.chapters.flatMap((c) => c.blocks) ?? []), ...(p.script?.outro ?? [])]
  const replace = async (blockId: string, query: string, ai: boolean): Promise<void> => {
    setBusy(blockId)
    try {
      await call('project:replaceAsset', p.id, blockId, query, ai)
    } finally {
      setBusy(null)
    }
  }
  const redo = async (blockId: string, text: string): Promise<void> => {
    setBusy(blockId)
    try {
      await call('project:redoShot', p.id, blockId, text)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="form">
      <h2>{t('Review the images')}</h2>
      <p className="muted">{t('Sam found these in free archives, each with its licence. Replace any picture with a new search, or ask Kai for an illustration (labelled on screen as AI).')}</p>
      <div className="grid">
        {(p.shots ?? []).map((s) => {
          const a = p.assets?.find((x) => x.blockId === s.blockId)
          const line = blocks.find((b) => b.id === s.blockId)?.text ?? ''
          const locked = paid && !!p.locked?.includes(s.blockId)
          return (
            <div key={s.blockId} className={`tile ${locked ? 'tile-locked' : ''}`}>
              <div className="tile-img">
                {s.type === 'quote' || s.type === 'stat' ? <div className="card-prev"><b>{s.overlay}</b><small>{s.sub}</small></div> : a?.file ? <Img id={p.id} file={a.file} /> : <div className="noimg">{t('text card')}</div>}
                {busy === s.blockId ? <div className="tile-busy">{t('working…')}</div> : null}
              </div>
              <small className="muted tile-meta">{s.type} · {a?.license || '—'}{paid ? <LockButton p={p} blockId={s.blockId} /> : null}</small>
              <p className="tile-line">{line}</p>
              {paid ? <RedoBox disabled={locked || busy === s.blockId} placeholder={t('e.g. a wide shot of the city, an old map')} onRun={(txt) => redo(s.blockId, txt)} /> : null}
              {s.type !== 'quote' && s.type !== 'stat' && !locked ? (
                <div className="tile-actions">
                  <input defaultValue={s.query} id={'q-' + s.blockId} />
                  <button className="btn btn-s" onClick={() => void replace(s.blockId, (document.getElementById('q-' + s.blockId) as HTMLInputElement).value, false)}>{t('Search')}</button>
                  <button className="btn btn-s" onClick={() => void replace(s.blockId, (document.getElementById('q-' + s.blockId) as HTMLInputElement).value, true)}>{t('AI')}</button>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      <div className="row-end sticky">
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'assets').then(() => set({ panel: { kind: 'none' } }))}>{t('Approve images and record the voice')}</button>
      </div>
    </div>
  )
}

function Video({ id, file }: { id: string; file: string }): React.JSX.Element {
  const [u, setU] = useState('')
  useEffect(() => {
    void call<string>('project:fileUrl', id, file).then(setU)
  }, [id, file])
  return u ? <video src={u} controls /> : <div className="noimg">{t('loading…')}</div>
}

function FinalGate({ p }: { p: Project }): React.JSX.Element {
  const [k, setK] = useState<Packaging>(() => JSON.parse(JSON.stringify(p.packaging)))
  const paid = usePaid()
  return (
    <div className="form">
      <h2>{t('Final review')}</h2>
      <p className="muted">{t('Watch the video before you publish. Everything is saved in the project folder.')}</p>
      {p.video ? <div className="player"><Video id={p.id} file={p.video.file} /></div> : null}
      <div className="row">
        {(p.shorts?.length ? p.shorts : p.short ? [p.short] : []).map((x) => <div key={x.file} className="player player-v"><Video id={p.id} file={x.file} /></div>)}
        <div className="thumbs">{(p.thumbs ?? []).map((th) => <Img key={th} id={p.id} file={th} />)}</div>
      </div>
      {p.inspectNotes?.length ? <div className="notes"><b>{t('Quality check')}</b>{p.inspectNotes.map((n, i) => <p key={i}>{tr(n)}</p>)}</div> : null}
      <label className="field">
        <span>{t('Title options')}</span>
        {k.titles.map((x, i) => <input key={i} value={x} onChange={(e) => setK({ ...k, titles: k.titles.map((y, j) => (j === i ? e.target.value : y)) })} />)}
      </label>
      <label className="field">
        <span>{t('Description')}</span>
        <textarea rows={6} value={k.description} onChange={(e) => setK({ ...k, description: e.target.value })} />
      </label>
      <label className="field">
        <span>{t('Chapters')}</span>
        <textarea rows={4} value={k.chapters} onChange={(e) => setK({ ...k, chapters: e.target.value })} />
      </label>
      <p className="small muted">{t('YouTube Studio: AI use = {v}. Sources, image credits and music credit are in out/upload.txt. Captions: out/captions.srt.', { v: k.aiUse ? t('Yes (AI illustrations are in the video)') : t('No') })}</p>
      {paid ? (
        <>
          <SocialPosts k={k} setK={setK} />
          <FeedPreview p={p} titles={k.titles} />
          <CostCard p={p} title={k.titles[0] || p.name} />
        </>
      ) : <p className="small trial-note">{t('Feed preview, cost card and posts for X and LinkedIn are in the full version.')}</p>}
      <div className="row-end sticky">
        <button className="btn" onClick={() => call('project:open', p.id)}>{t('Open folder')}</button>
        <button className="btn" onClick={() => call('project:redo', p.id, 'render')}>{t('Render again')}</button>
        <button className="btn btn-acc" onClick={() => void call('project:approve', p.id, 'package', k).then(() => set({ panel: { kind: 'youtube' } }))}>{t('Approve and finish')}</button>
      </div>
    </div>
  )
}

// ---------------- YouTube upload ----------------
function YoutubePanel({ p }: { p: Project }): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const yt = useStore((x) => x.yt)
  const [d, setD] = useState<YtDefaults | null>(null)
  const [lang, setLang] = useState('')   // '' = the original language
  const [loc, setLoc] = useState(true)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [tags, setTags] = useState('')
  const [privacy, setPrivacy] = useState<'private' | 'unlisted' | 'public'>('private')
  const [when, setWhen] = useState('')
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const vdone = Object.values(p.versions ?? {}).filter((v) => v.status === 'done').length
  useEffect(() => {
    let live = true
    void call<YtDefaults>('youtube:defaults', p.id, lang || undefined)
      .then((x) => {
        if (!live) return // an answer for the previous language or project
        setD(x); setTitle(x.titles[0] ?? p.name); setDesc(x.description); setTags(x.tags.join(', ')); setAi(x.aiUse)
      })
      .catch((e) => live && toast('error', tr((e as Error).message)))
    return () => {
      live = false
    }
  }, [p.id, p.name, lang, vdone])
  const canUpload = s.youtube.builtInClient || s.youtube.ownClient
  // YouTube counts the description in bytes: Cyrillic, Hindi or Japanese letters take 2-3 bytes each.
  const descBytes = new TextEncoder().encode(desc).length
  const connect = async (): Promise<void> => {
    setBusy(true)
    try {
      await call('youtube:connect')
      set({ settings: await call<Settings>('settings:get') })
    } finally {
      setBusy(false)
    }
  }
  const key = (which: string): string => (lang ? `${which}:${lang}` : which)
  const upload = async (which: string, shortTitle?: string): Promise<void> => {
    const base = which === 'video' ? title : shortTitle || title
    const meta = {
      title: which === 'video' ? title : (base.length > 90 ? base.slice(0, 90) : base) + ' #Shorts',
      description: desc, tags: tags.split(',').map((x) => x.trim()).filter(Boolean), privacy,
      publishAt: when ? new Date(when).toISOString() : undefined, aiUse: ai,
      language: d ? LANG_CODE[d.language] : undefined,
      localizations: which === 'video' && loc && !lang ? d?.localizations : undefined,
    }
    await call('youtube:upload', p.id, which, meta, lang || undefined)
    setD(await call<YtDefaults>('youtube:defaults', p.id, lang || undefined))
  }
  const status = (which: string, label: string): React.JSX.Element | null => {
    const st = yt[`${p.id}:${key(which)}`]
    const url = d?.done[which]
    if (st?.stage === 'upload') return <div className="yt-status"><span>{t('Uploading… {p}%', { p: Math.round((st.progress ?? 0) * 100) })}</span><div className="mini-bar"><i style={{ width: `${Math.round((st.progress ?? 0) * 100)}%` }} /></div></div>
    if (st?.stage === 'thumbnail') return <div className="yt-status">{t('Setting the thumbnail…')}</div>
    if (st?.stage === 'error') return <div className="yt-status yt-err">{tr(st.message)}</div>
    if (url) return <div className="yt-status yt-ok">{label} · {t('Uploaded: {u}', { u: url })} <a onClick={() => void call('openExternal', url)}>{t('Open on YouTube')}</a>{st?.message ? <small className="muted"> {tr(st.message)}</small> : null}</div>
    return null
  }
  const running = (which: string): boolean => ['upload', 'thumbnail'].includes(yt[`${p.id}:${key(which)}`]?.stage ?? '')
  return (
    <div className="form">
      <h2>▶ {t('Upload to YouTube')}</h2>
      {!canUpload ? <p className="trial-note">{t('YouTube upload needs a Google client: add one below.')}</p> : null}
      <div className="yt-account">
        {s.youtube.connected ? (
          <>
            <span>{t('Connected: {c}', { c: s.youtube.channel || 'YouTube' })}</span>
            <button className="btn btn-s" onClick={() => void call('youtube:disconnect').then(async () => set({ settings: await call<Settings>('settings:get') }))}>{t('Disconnect')}</button>
          </>
        ) : (
          <>
            <span className="muted small">{t('Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.')}</span>
            <button className="btn btn-yt" disabled={!canUpload || busy} onClick={() => void connect()}>{t('Connect YouTube')}</button>
          </>
        )}
      </div>
      {!s.youtube.verified || s.youtube.ownClient ? <p className="small muted">{t('Until the app is verified by Google, YouTube keeps every uploaded video private. Open YouTube Studio and switch it to public there.')}</p> : null}
      <VersionsBox p={p} />
      {d && d.versions.length ? (
        <label className="field">
          <span>{t('Which version to upload')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="">{t('Original')} · {p.brief.language}</option>
            {d.versions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      ) : null}
      {d ? (
        <>
          <label className="field">
            <span>{t('Title')}</span>
            <input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} list="yt-titles" />
            <datalist id="yt-titles">{d.titles.map((x) => <option key={x} value={x} />)}</datalist>
          </label>
          <label className="field">
            <span>{t('Description')} <em className={descBytes > 5000 ? 'yt-err' : 'muted'}>{t('{n} of 5000 bytes', { n: descBytes })}</em></span>
            <textarea rows={8} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>
          <label className="field">
            <span>{t('Tags')} <em className="muted">{t('comma separated')}</em></span>
            <input value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <div className="row">
            <label className="field">
              <span>{t('Visibility')}</span>
              <select value={privacy} onChange={(e) => setPrivacy(e.target.value as typeof privacy)}>
                <option value="private">{t('Private')}</option>
                <option value="unlisted">{t('Unlisted')}</option>
                <option value="public">{t('Public')}</option>
              </select>
            </label>
            <label className="field">
              <span>{t('Schedule (optional)')}</span>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </label>
          </div>
          <label className="check"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> {t('AI disclosure')}: {t('Tell YouTube the video contains realistic AI-generated content')}</label>
          {!lang && Object.keys(d.localizations).length ? (
            <label className="check"><input type="checkbox" checked={loc} onChange={(e) => setLoc(e.target.checked)} /> {t('Add the translated titles and descriptions ({l})', { l: Object.keys(d.localizations).join(', ') })}</label>
          ) : null}
          {status('video', t('Video'))}
          {d.shorts.map((x, i) => <Fragment key={x.which}>{status(x.which, d.shorts.length > 1 ? `Short ${i + 1}` : 'Short')}</Fragment>)}
          {d.shorts.length ? (
            <div className="shorts-up">
              {d.shorts.map((x, i) => (
                <button key={x.which} className="btn btn-s" disabled={!s.youtube.connected || running(x.which)} onClick={() => void upload(x.which, i === 0 ? title : x.title)} title={t('Short: title gets #Shorts')}>
                  {d.done[x.which] ? '✓ ' : ''}{t('Upload Short')}{d.shorts.length > 1 ? ` ${i + 1}: ${x.title.slice(0, 40)}` : ''}
                </button>
              ))}
            </div>
          ) : null}
          {d.shorts.length ? <SocialBox p={p} d={d} lang={lang} /> : null}
          <div className="row-end sticky">
            <button className="btn btn-yt" disabled={!s.youtube.connected || running('video')} onClick={() => void upload('video')}>{d.done.video ? t('Already uploaded') + ' · ' : ''}{t('Upload video')}</button>
          </div>
        </>
      ) : <p className="muted">{t('loading…')}</p>}
      <YoutubeClientBox />
    </div>
  )
}

type YtDefaults = { social: Record<string, string>; titles: string[]; description: string; tags: string[]; aiUse: boolean; hasShort: boolean; shorts: { which: string; title: string }[]; versions: string[]; language: string; localizations: Record<string, { title: string; description: string }>; done: Record<string, string> }
const LANG_CODE: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }

// ---------------- TikTok and Instagram ----------------
// Shorts to TikTok and Instagram Reels through Upload-Post (the buyer's own account and key, Settings → Other).
function SocialBox({ p, d, lang }: { p: Project; d: YtDefaults; lang: string }): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [tt, setTt] = useState(true)
  const [ig, setIg] = useState(true)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<Record<string, string>>({})
  // Posts made here are kept until fresh defaults arrive from the app (a new d), which already include them.
  const [mine, setMine] = useState<{ d: YtDefaults; posted: Record<string, string> } | null>(null)
  const posted = mine?.d === d ? mine.posted : d.social
  const setPosted = (x: Record<string, string>): void => setMine({ d, posted: x })
  const ready = s.social.keySet && !!s.social.user
  const post = async (which: string): Promise<void> => {
    setBusy(which)
    setMsg({ ...msg, [which]: t('Posting… TikTok and Instagram can take a few minutes.') })
    try {
      const res = await call<{ platform: string; ok: boolean; url?: string; message?: string }[]>('social:post', p.id, which, [tt ? 'tiktok' : '', ig ? 'instagram' : ''].filter(Boolean), undefined, lang || undefined)
      const next = { ...posted }
      for (const r of res) if (r.ok) next[`${which}:${r.platform}`] = r.url || 'posted'
      setPosted(next)
      setMsg({ ...msg, [which]: res.map((r) => `${r.platform === 'tiktok' ? 'TikTok' : 'Instagram'}: ${r.ok ? t('posted') : tr(r.message)}`).join(' · ') })
    } catch (e) {
      setMsg({ ...msg, [which]: tr((e as Error).message) })
    } finally {
      setBusy('')
    }
  }
  return (
    <details className="issues">
      <summary>{t('TikTok and Instagram')}{Object.keys(posted).length ? ` · ${Object.keys(posted).length} ✓` : ''}</summary>
      <p className="small muted">{t('Shorts go to TikTok and Instagram Reels through Upload-Post: connect your accounts once on upload-post.com, then paste its API key and profile name in Settings. Free plan: Instagram, 10 posts a month; TikTok needs a paid Upload-Post plan. The caption is the title of the Short with hashtags from the tags.')}</p>
      {!ready ? <p className="small trial-note">{t('Add your Upload-Post API key and profile name in Settings first.')}</p> : null}
      <div className="row-tight">
        <label className="check"><input type="checkbox" checked={tt} onChange={(e) => setTt(e.target.checked)} /> TikTok</label>
        <label className="check"><input type="checkbox" checked={ig} onChange={(e) => setIg(e.target.checked)} /> Instagram Reels</label>
      </div>
      {d.shorts.map((x, i) => {
        const done = ['tiktok', 'instagram'].filter((pl) => posted[`${x.which}:${pl}`])
        return (
          <div key={x.which} className="social-row">
            <button className="btn btn-s" disabled={!ready || !!busy || (!tt && !ig)} onClick={() => void post(x.which)}>
              {busy === x.which ? '… ' : done.length ? '✓ ' : ''}{t('Post Short')}{d.shorts.length > 1 ? ` ${i + 1}: ${x.title.slice(0, 36)}` : ''}
            </button>
            {done.map((pl) => posted[`${x.which}:${pl}`].startsWith('http') ? <a key={pl} className="small" onClick={() => void call('openExternal', posted[`${x.which}:${pl}`])}>{pl === 'tiktok' ? 'TikTok' : 'Instagram'}</a> : <span key={pl} className="small muted">{pl === 'tiktok' ? 'TikTok' : 'Instagram'} ✓</span>)}
            {msg[x.which] ? <small className="muted">{msg[x.which]}</small> : null}
          </div>
        )
      })}
    </details>
  )
}

// ---------------- Other languages ----------------
function VersionsBox({ p }: { p: Project }): React.JSX.Element {
  const [pick, setPick] = useState<string[]>([])
  const est = useEstimate(p.brief.minutes, false, 1)
  const busy = Object.values(p.versions ?? {}).some((v) => v.status === 'running')
  const lines = (p.script ? [...p.script.hook, ...p.script.chapters.flatMap((c) => c.blocks), ...p.script.outro].length : 0)
  const vers = p.versions ?? {}
  const others = LANG_NAMES.filter((l) => l !== p.brief.language)
  const free = (est?.freeRequests ?? 0) > 0
  return (
    <details className="issues" open={!!Object.keys(vers).length}>
      <summary>{t('Other languages')}{Object.keys(vers).length ? ` · ${Object.values(vers).filter((v) => v.status === 'done').length}/${Object.keys(vers).length}` : ''}</summary>
      <p className="small muted">{t('The same video for viewers who speak other languages: the writer translates the script and the on-screen text, the narrator records it, the editor renders a separate video with its own Shorts, captions, thumbnail, title and description. The pictures stay the same.')}</p>
      <div className="langs">
        {others.map((l) => {
          const v = vers[l]
          return (
            <label key={l} className={`check lang-opt ${v?.status === 'done' ? 'on' : ''}`}>
              <input type="checkbox" disabled={v?.status === 'done' || busy} checked={v?.status === 'done' || pick.includes(l)} onChange={(e) => setPick(e.target.checked ? [...pick, l] : pick.filter((x) => x !== l))} />
              {l}{v?.status === 'done' ? ' ✓' : v?.status === 'running' && busy ? ' …' : v?.status === 'error' ? ' ⚠' : ''}
            </label>
          )
        })}
      </div>
      {Object.values(vers).filter((v) => v.status === 'error').map((v) => <p key={v.language} className="small yt-err">{v.language}: {tr(v.error)}</p>)}
      {Object.values(vers).filter((v) => v.status === 'done').length && !busy ? (
        <div className="row-tight">{Object.values(vers).filter((v) => v.status === 'done').map((v) => <span key={v.language} className="small">{v.language}: <ExportButton id={p.id} language={v.language} small /></span>)}</div>
      ) : null}
      {pick.length ? <p className="small muted">{t('About {r} model requests per language ({l} voice lines and 1 translation).', { r: lines + 1, l: lines })}{free ? ' ' + t('They count against the free daily limit.') : ''}</p> : null}
      <div className="row-end">
        <button className="btn btn-s" disabled={busy} onClick={() => void call('project:open', p.id)}>{t('Open folder')}</button>
        <button className="btn btn-acc btn-s" disabled={busy || !pick.length} onClick={() => void call('project:versions', p.id, pick).then(() => setPick([]))}>{busy ? t('working…') : t('Make {n} versions', { n: pick.length })}</button>
      </div>
    </details>
  )
}

function YoutubeClientBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [id, setId] = useState('')
  const [sec, setSec] = useState('')
  const save = async (a: string, b: string): Promise<void> => {
    await call('youtube:client', a, b)
    set({ settings: await call<Settings>('settings:get') })
    toast('success', t('Saved'))
  }
  return (
    <details className="issues" open={!s.youtube.builtInClient && !s.youtube.ownClient}>
      <summary>{t('Own Google client (optional)')}{s.youtube.ownClient ? ' ✓' : ''}</summary>
      <p className="small muted">{t('For your own upload quota: create an OAuth client of type "Desktop app" in Google Cloud Console with the YouTube Data API enabled, and paste its ID and secret here.')}</p>
      <div className="row">
        <input placeholder={t('Client ID')} value={id} onChange={(e) => setId(e.target.value)} />
        <input type="password" placeholder={t('Client secret')} value={sec} onChange={(e) => setSec(e.target.value)} />
      </div>
      <div className="row-end">
        {s.youtube.ownClient && s.youtube.builtInClient ? <button className="btn btn-s" onClick={() => void save('', '')}>{t('Use built-in client')}</button> : null}
        <button className="btn btn-s" disabled={!id.trim()} onClick={() => void save(id, sec)}>{t('Save')}</button>
      </div>
    </details>
  )
}

// ---------------- Settings ----------------
export function SettingsPanel(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const meta = useStore((x) => x.meta)
  const [pex, setPex] = useState('')
  const [pix, setPix] = useState('')
  const [upk, setUpk] = useState('')
  const [lic, setLic] = useState('')
  const [licMsg, setLicMsg] = useState('')
  const save = async (patch: object, quiet = false): Promise<void> => {
    const r = await call<Settings>('settings:set', patch)
    set({ settings: r })
    if (!quiet) toast('success', t('Saved'))
    refreshBalance()
  }
  return (
    <div className="form">
      <h2>{t('Settings')}</h2>
      <label className="field">
        <span>{t('Interface language')}</span>
        <select value={s.uiLang} onChange={(e) => void save({ uiLang: e.target.value }, true)}>
          {LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
      </label>
      <h3>{t('Ready-made teams')}</h3>
      <PresetsBox />
      <h3>{t('AI providers')}</h3>
      <ProvidersBox />
      <h3>{t('Narrator')}</h3>
      {meta ? <ModelPicker a={meta.agents.find((a) => a.id === 'narrator')!} /> : null}
      <VoicePicker />
      <PiperBox />
      <h3>{t('Channel look')}</h3>
      <BrandBox />
      <h3>{t('Other')}</h3>
      <label className="field">
        <span>{t('Default budget per video (USD)')}</span>
        <input type="number" min={0.5} step={0.5} defaultValue={s.budgetDefault} onBlur={(e) => void save({ budgetDefault: Number(e.target.value) })} />
      </label>
      <label className="field">
        <span>{t('Pexels key (optional, more stock photos)')} {s.pexelsKeySet ? <em className="ok">{t('saved')}</em> : null}</span>
        <div className="row-tight">
          <input type="password" value={pex} onChange={(e) => setPex(e.target.value)} placeholder={t('from pexels.com/api')} />
          <button className="btn" onClick={() => void save({ pexelsKey: pex })}>{t('Save')}</button>
        </div>
      </label>
      <label className="field">
        <span>{t('Pixabay key (optional, more stock video)')} {s.pixabayKeySet ? <em className="ok">{t('saved')}</em> : null}</span>
        <div className="row-tight">
          <input type="password" value={pix} onChange={(e) => setPix(e.target.value)} placeholder={t('from pixabay.com/api/docs')} />
          <button className="btn" onClick={() => void save({ pixabayKey: pix })}>{t('Save')}</button>
        </div>
      </label>
      <label className="field">
        <span>{t('Upload-Post key (optional, posts Shorts to TikTok and Instagram)')} {s.social.keySet ? <em className="ok">{t('saved')}</em> : null}</span>
        <div className="row-tight">
          <input type="password" value={upk} onChange={(e) => setUpk(e.target.value)} placeholder={t('from app.upload-post.com → API Keys')} />
          <input defaultValue={s.social.user} placeholder={t('profile name')} onBlur={(e) => e.target.value !== s.social.user && void save({ uploadPostUser: e.target.value })} style={{ maxWidth: 180 }} />
          <button className="btn" onClick={() => void save({ uploadPostKey: upk })}>{t('Save')}</button>
        </div>
      </label>
      <div className="field">
        <span>{t('AI agents (Claude Code and others)')}</span>
        <p className="small muted">{t('Scripts and AI agents can queue videos: SmartestCatAI.exe --make "topic" --minutes 6 --language English --shorts 2. Give your agent the skill file so it knows how to run the app and where the finished files are.')}</p>
        <div className="row-tight"><button className="btn btn-s" onClick={() => void call('agentSkill:show')}>{t('Show the skill file')}</button></div>
      </div>
      <label className="check"><input type="checkbox" checked={s.errorReports === 'on'} onChange={(e) => void save({ errorReports: e.target.checked ? 'on' : 'off' })} /> {t('Send error reports to the developer (the error, the app version and the log, without your keys, topics or files)')}</label>
      <label className="check"><input type="checkbox" checked={s.stockVideo} onChange={(e) => void save({ stockVideo: e.target.checked })} /> {t('Stock video clips from Pexels and Pixabay for timeless shots (sea, sky, fire, landscapes); never for specific people or events. Needs a Pexels or Pixabay key and a team that can see pictures.')}</label>
      <label className="field">
        <span>{t('Projects folder')}</span>
        <div className="row-tight">
          <input readOnly value={s.projectsDir} />
          <button className="btn" onClick={() => void call<string | null>('pickFolder').then(async (d) => {
            if (!d) return
            await save({ projectsDir: d })
            const projects = await call<Project[]>('projects')
            set({ projects, current: projects[0]?.id ?? null })
          })}>{t('Change')}</button>
        </div>
      </label>
      <h3>YouTube</h3>
      <div className="yt-account">
        {s.youtube.connected ? (
          <>
            <span>{t('Connected: {c}', { c: s.youtube.channel || 'YouTube' })}</span>
            <button className="btn btn-s" onClick={() => void call('youtube:disconnect').then(async () => set({ settings: await call<Settings>('settings:get') }))}>{t('Disconnect')}</button>
          </>
        ) : (
          <>
            <span className="muted small">{t('Sign in with Google in your browser and allow uploads. The app keeps only an access token, encrypted on this computer.')}</span>
            <button className="btn btn-yt btn-s" disabled={!s.youtube.builtInClient && !s.youtube.ownClient} onClick={() => void call('youtube:connect').then(async () => set({ settings: await call<Settings>('settings:get') }))}>{t('Connect YouTube')}</button>
          </>
        )}
      </div>
      <YoutubeClientBox />
      <h3>{t('Team models')}</h3>
      <p className="muted small">{t("Click any desk in the office to change that agent's provider and model.")}</p>
      <div className="kv">
        {meta?.agents.filter((a) => a.usesModel).map((a) => (
          <div key={a.id} className="kv-row">
            <span>{a.name} · {roleOf(a.id, a.role)}</span>
            <b>{s.models[a.id] === NO_MODEL ? t('No AI pictures (archives only)') : (s.models[a.id] || a.defaultModel).replace(/^(\w+):/, (_, x: string) => x + ' · ')}</b>
          </div>
        ))}
      </div>
      <button className="btn btn-ghost" onClick={() => void save({ models: Object.fromEntries((meta?.agents ?? []).map((a) => [a.id, ''])) })}>{t('Reset all models to defaults')}</button>
      <h3 id="licence">{t('Licence')}</h3>
      <p className="small">{s.license.status === 'valid' ? t('Active ({h})', { h: s.license.keyHint }) : meta?.licenseRequired ? t('Not activated') : t('Developer build')}</p>
      {meta?.licenseRequired && s.license.status !== 'valid' ? (
        <>
          <div className="row-tight">
            <input id="licence-key" value={lic} onChange={(e) => setLic(e.target.value)} placeholder={t('Licence key')} />
            <button className="btn btn-acc" onClick={() => void call<{ ok: boolean; message: string }>('license:activate', lic).then(async (r) => { setLicMsg(tr(r.message)); if (r.ok) set({ settings: await call<Settings>('settings:get') }) })}>{t('Activate')}</button>
          </div>
          {licMsg ? <p className="small">{licMsg}</p> : null}
          <button className="btn btn-ghost" onClick={() => void call('openExternal', meta.purchaseUrl)}>{t('Buy a licence')}</button>
        </>
      ) : null}
      <UpdateCheck />
    </div>
  )
}

// Version line with "Check for updates" (Settings). Updates also run by themselves: see src/main/updater.ts.
function UpdateCheck(): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const u = useStore((s) => s.update)
  const line =
    u.status === 'off' ? t('Updates are off in this build.')
      : u.status === 'checking' ? t('Checking for updates…')
      : u.status === 'latest' ? t('You have the latest version.')
      : u.status === 'downloading' ? t('Updating to {v}… {p}%', { v: u.version ?? '', p: Math.round((u.progress ?? 0) * 100) })
      : u.status === 'ready' ? t('Version {v} is ready', { v: u.version ?? '' })
      : u.status === 'error' ? t('Could not check for updates. Check your internet and try again.')
      : t('Updates install by themselves when you close the app.')
  return (
    <div className="update-check">
      <p className="small muted">{t('Version {v}', { v: meta?.version ?? '' })} · {line}</p>
      {u.status === 'ready' ? (
        <button className="btn btn-acc btn-s" onClick={() => void call('update:install')}>{t('Restart to update')}</button>
      ) : (
        <button className="btn btn-ghost btn-s" disabled={u.status === 'off' || u.status === 'checking' || u.status === 'downloading'} onClick={() => void call('update:check')}>{t('Check for updates')}</button>
      )}
    </div>
  )
}

// "Enter licence key": open Settings and bring the licence field into view. Settings may already be open with the
// licence section scrolled out of sight, so opening it alone looked like the button did nothing.
function openLicence(): void {
  set({ panel: { kind: 'settings' } })
  const go = (n: number): void => {
    const box = document.getElementById('licence')
    if (!box) {
      if (n > 0) setTimeout(() => go(n - 1), 50)
      return
    }
    box.scrollIntoView({ behavior: 'smooth', block: 'start' })
    ;(document.getElementById('licence-key') as HTMLInputElement | null)?.focus({ preventScroll: true })
  }
  setTimeout(() => go(20), 0)
}

// ---------------- Free voice on this computer (Piper) ----------------
type PiperInfo = { engine: boolean; voices: Record<string, boolean>; list: { language: string; speaker: string; licence: string; mb: number }[] }
function PiperBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const [st, setSt] = useState<PiperInfo | null>(null)
  const [busy, setBusy] = useState('')
  const on = (s.models.narrator ?? '').startsWith('piper:')
  useEffect(() => {
    void window.api.call<PiperInfo>('piper:state').then((r) => r.ok && setSt(r.data ?? null))
  }, [])
  const install = async (language: string): Promise<void> => {
    setBusy(language)
    try {
      await call('piper:install', language)
      setSt(await call<PiperInfo>('piper:state'))
      toast('success', t('Voice ready: {l}', { l: language }))
    } finally {
      setBusy('')
    }
  }
  const use = async (yes: boolean): Promise<void> => {
    set({ settings: await call<Settings>('settings:set', { models: { narrator: yes ? 'piper:local' : '' } }) })
  }
  return (
    <details className="issues" open={on}>
      <summary>{t('Free voice on this computer (Piper)')}{on ? ' ✓' : ''}</summary>
      <p className="small muted">{t('Narration made on your computer: free, no daily limit, works without internet after the first download. It sounds plainer than the online voices. With the free team it saves about 50 of the daily free requests per video. Only voices whose licence allows use in monetised videos are offered.')}</p>
      <div className="kv">
        {(st?.list ?? []).map((v) => (
          <div key={v.language} className="kv-row">
            <span>{v.language} · {v.speaker} <small className="muted">({v.licence})</small></span>
            {st?.voices[v.language] ? <b className="ok">{t('downloaded')}</b>
              : <button className="btn btn-s" disabled={!!busy} onClick={() => void install(v.language)}>{busy === v.language ? t('working…') : t('Download {mb} MB', { mb: v.mb + (st?.engine ? 0 : 22) })}</button>}
          </div>
        ))}
      </div>
      <p className="small muted">{t('Other narration languages have no free voice with a commercial licence yet: videos in those languages use the online narrator.')}</p>
      <div className="row-end">
        {on ? <button className="btn btn-s" onClick={() => void use(false)}>{t('Back to the default narrator')}</button>
          : <button className="btn btn-acc btn-s" onClick={() => void use(true)}>{t('Use the free voice on this computer')}</button>}
      </div>
    </details>
  )
}

// ---------------- Channel look ----------------
function BrandBox(): React.JSX.Element {
  const s = useStore((x) => x.settings)!
  const b = s.brand
  const [logo, setLogo] = useState('')
  useEffect(() => {
    void window.api.call<string>('brand:logoUrl').then((r) => r.ok && setLogo(r.data ?? ''))
  }, [b.logo])
  const save = async (patch: Partial<Settings['brand']>): Promise<void> => {
    set({ settings: await call<Settings>('settings:set', { brand: patch }) })
  }
  return (
    <div className="brand-box">
      <p className="muted small">{t('Your channel\'s look in every new video and thumbnail: logo, colour, headline font, a short intro and an end card. Videos already rendered do not change until you render them again.')}</p>
      <div className="row">
        <label className="field">
          <span>{t('Channel name')}</span>
          <input defaultValue={b.channel} maxLength={60} placeholder={t('shown in the intro and on the end card')} onBlur={(e) => e.target.value !== b.channel && void save({ channel: e.target.value })} />
        </label>
        <label className="field field-color">
          <span>{t('Accent colour')}</span>
          <input type="color" value={b.accent} onChange={(e) => void save({ accent: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('Headline font')}</span>
          <select value={b.font} onChange={(e) => void save({ font: e.target.value as 'Anton' | 'Playfair' })}>
            <option value="Anton">{t('Bold poster (Anton)')}</option>
            <option value="Playfair">{t('Classic serif (Playfair)')}</option>
          </select>
        </label>
      </div>
      <div className="brand-logo">
        {logo ? <img src={logo} alt="" /> : <div className="noimg">{t('No logo')}</div>}
        <div>
          <button className="btn btn-s" onClick={() => void call<Settings>('brand:logo').then((x) => set({ settings: x }))}>{b.logo ? t('Change logo') : t('Choose logo')}</button>
          {b.logo ? <button className="btn btn-s btn-ghost" onClick={() => void save({ logo: '' })}>{t('Remove')}</button> : null}
          <small className="muted">{t('PNG with a transparent background looks best.')}</small>
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={b.intro} onChange={(e) => void save({ intro: e.target.checked })} /> {t('Intro: 2 seconds with the logo and channel name before the video')}</label>
      <label className="check"><input type="checkbox" checked={b.outro} onChange={(e) => void save({ outro: e.target.checked })} /> {t('End card: 5 seconds with the channel name and Subscribe (place YouTube end-screen buttons over it in Studio)')}</label>
      <label className="check"><input type="checkbox" checked={b.corner} disabled={!b.logo} onChange={(e) => void save({ corner: e.target.checked })} /> {t('Small logo in the corner of the video and the thumbnail')}</label>
      <label className="check"><input type="checkbox" checked={b.words} onChange={(e) => void save({ words: e.target.checked })} /> {t('Shorts: big captions word by word, the spoken word lit in the accent colour')}</label>
    </div>
  )
}

// ---------------- Wizard ----------------
export function Wizard(): React.JSX.Element {
  const meta = useStore((s) => s.meta)!
  const settings = useStore((s) => s.settings)
  const [step, setStep] = useState(0)
  const [agree, setAgree] = useState(false)
  const [lic, setLic] = useState('')
  const [msg, setMsg] = useState('')
  const steps = ['Welcome', ...(meta.licenseRequired ? ['Licence'] : []), 'AI provider', 'Ready']
  const name = steps[step]
  const next = (): void => {
    setMsg('')
    setStep((x) => x + 1)
  }
  const finish = async (): Promise<void> => {
    const s = await call<Settings>('settings:set', { onboarded: true })
    set({ settings: s, panel: { kind: 'new' } })
  }
  const pickLang = async (v: string): Promise<void> => set({ settings: await call<Settings>('settings:set', { uiLang: v }) })
  return (
    <div className="wizard" style={{ backgroundImage: 'url(./office/bg.webp)' }}>
      <div className="wiz-card">
        <div className="wiz-top">
          <div className="wiz-steps">{steps.map((s, i) => <span key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>{t(s)}</span>)}</div>
          <select className="wiz-lang" value={settings?.uiLang ?? 'en'} onChange={(e) => void pickLang(e.target.value)}>
            {LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </div>
        {name === 'Welcome' ? (
          <>
            <div className="wiz-team">
              {meta.agents.map((a, i) => (
                <figure key={a.id} title={`${a.name} · ${roleOf(a.id, a.role)}`} style={{ '--i': i } as React.CSSProperties}>
                  <img src={`./cats/${a.id}/portrait.webp`} alt={a.name} />
                  <figcaption>{a.name}</figcaption>
                </figure>
              ))}
            </div>
            <h1>{t('Meet your cat video team')}</h1>
            <p>{t('Twelve cats research, write, fact-check, find images, narrate, edit and package a documentary video for YouTube. You approve the angle, the script, the images and the final cut. The video is rendered on this computer.')}</p>
            <ul className="small">
              <li>{t('You use your own AI provider key (OpenRouter, OpenAI, Claude, Gemini and others) and pay only for what you use (typically under $1 per video, plus voice).')}</li>
              <li>{t('Images come from free archives with their licences; AI illustrations are always labelled.')}</li>
              <li>{t('The team never invents facts on purpose, but you are responsible for what you publish. Check the script and sources.')}</li>
              <li>{t('If something goes wrong, the app asks once whether to send error reports to the developer. They never contain your keys, topics or files.')}</li>
            </ul>
            <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> {t('I accept the licence agreement and understand that I am responsible for the content I publish.')}</label>
            <button className="btn btn-acc btn-big" disabled={!agree} onClick={next}>{t('Continue')}</button>
          </>
        ) : null}
        {name === 'Licence' ? (
          <>
            <h1>{t('Activate your licence')}</h1>
            <p>{t('Paste the licence key from your purchase on Whop (section "Your licence key").')}</p>
            <input value={lic} onChange={(e) => setLic(e.target.value)} placeholder={t('Licence key')} />
            {msg ? <p className="small">{msg}</p> : null}
            <div className="row-end">
              <button className="btn" onClick={() => void call('openExternal', meta.purchaseUrl)}>{t('Buy a licence')}</button>
              <button className="btn btn-acc" onClick={() => void call<{ ok: boolean; message: string }>('license:activate', lic).then(async (r) => { setMsg(tr(r.message)); if (r.ok) { set({ settings: await call<Settings>('settings:get') }); next() } })}>{t('Activate')}</button>
            </div>
            {settings?.trial.available ? (
              <div className="wiz-trial">
                <p className="small muted">{t('Not ready to buy? Make one video up to 3 minutes for free. It gets a small watermark.')}</p>
                <button className="btn btn-ghost" onClick={next}>{t('Try free: 1 video')}</button>
              </div>
            ) : null}
          </>
        ) : null}
        {name === 'AI provider' ? <WizardAI onDone={next} /> : null}
        {name === 'Ready' ? (
          <>
            <h1>{t('The team is at their desks')}</h1>
            <p>{t('Start your first video: give a topic, choose the length, and watch the office work.')}</p>
            <button className="btn btn-acc btn-big" onClick={() => void finish()}>{t('Create my first video')}</button>
          </>
        ) : null}
      </div>
    </div>
  )
}

function WizardAI({ onDone }: { onDone: () => void }): React.JSX.Element {
  const provs = useProviders()
  const [pid, setPid] = useState('openrouter')
  const [team, setTeam] = useState<'free' | 'cheap' | 'quality'>('cheap')
  const [key, setKey] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const p = provs.find((x) => x.id === pid)
  const check = async (): Promise<void> => {
    if (!p) return
    setBusy(true)
    setMsg('')
    try {
      const r = await call<{ ok: boolean; message: string }>('key:check', key, p.id)
      setMsg(tr(r.message))
      if (!r.ok) return
      if (key) set({ settings: await call<Settings>('settings:set', { providerKey: { id: p.id, key } }) })
      if (p.id === 'openrouter') set({ settings: (await call<{ settings: Settings }>('preset:apply', team)).settings })
      else {
        const x = await call<{ settings: Settings; changed: string[] }>('provider:preset', p.id)
        set({ settings: x.settings })
        toast('success', t('{n} agents now use {p}.', { n: x.changed.length, p: p.name }))
      }
      refreshBalance()
      onDone()
    } catch (e) {
      setMsg(tr((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1>{t('Connect an AI provider')}</h1>
      <label className="field">
        <span>{t('Provider')}</span>
        <select value={pid} onChange={(e) => (setPid(e.target.value), setMsg(''), setKey(''))}>
          {provs.filter((x) => x.id !== 'custom' && !x.builtIn).map((x) => <option key={x.id} value={x.id}>{x.name}{x.id === 'openrouter' ? ' · ' + t('recommended') : ''}</option>)}
        </select>
      </label>
      {pid === 'openrouter' ? (
        <div className="wiz-teams">
          {([['free', 'Free', 'Every agent on a free model, $0 per video'], ['cheap', 'Cheap', 'Cheapest paid models, usually under $1 per video'], ['quality', 'Best quality', 'Strongest models, several times the cost']] as const).map(([id, n, d]) => (
            <label key={id} className={`check wiz-team-opt ${team === id ? 'on' : ''}`}>
              <input type="radio" name="team" checked={team === id} onChange={() => setTeam(id)} /> <b>{t(n)}</b> <span className="muted small">{t(d)}</span>
            </label>
          ))}
        </div>
      ) : null}
      {pid === 'openrouter' ? (
        <ol className="small">
          <li>{t('Create a free account at')} <a onClick={() => void call('openExternal', 'https://openrouter.ai')}>openrouter.ai</a>.</li>
          <li>{team === 'free' ? t('No credits needed for the free team. Free models allow 50 requests a day; a one-time $10 top-up raises it to 1000.') : t('Add credits (start with $5; AI illustrations need at least $1 on the balance).')}</li>
          <li>{t('Create a key at')} <a onClick={() => void call('openExternal', 'https://openrouter.ai/keys')}>openrouter.ai/keys</a> {t('and paste it here.')}</li>
        </ol>
      ) : p?.noKey ? (
        <p className="small">{t('Runs on this computer, no key needed. Install it, download a model in it and keep it running.')} <a onClick={() => void call('openExternal', p.keyUrl)}>{t('Download')}</a></p>
      ) : (
        <p className="small">{t('Create a key at')} <a onClick={() => p && void call('openExternal', p.keyUrl)}>{p?.keyUrl.replace(/^https:\/\//, '')}</a> {t('and paste it here.')}</p>
      )}
      {pid !== 'openrouter' ? <p className="small muted">{t('One OpenRouter key covers every agent: text, web search, images and voice. {p} covers part of the team; the rest stays on OpenRouter, and you can add more providers in Settings.', { p: p?.name ?? '' })}</p> : null}
      {!p?.noKey ? <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={pid === 'openrouter' ? 'sk-or-…' : t('API key')} /> : null}
      {msg ? <p className="small">{msg}</p> : null}
      <button className="btn btn-acc btn-big" disabled={busy || (!p?.noKey && !key)} onClick={() => void check()}>{busy ? t('working…') : p?.noKey ? t('Check') : t('Check key')}</button>
    </>
  )
}

// ---------------- Toasts ----------------
export function Toasts(): React.JSX.Element {
  const toasts = useStore((s) => s.toasts)
  return <div className="toasts">{toasts.map((x) => <div key={x.id} className={`toast toast-${x.level}`}>{x.text}{x.level === 'error' ? <> <GetHelp /></> : null}</div>)}</div>
}
