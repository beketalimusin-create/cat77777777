import { useLayoutEffect, useRef, useState } from 'react'
import type { AgentId, AgentInfo, Project } from '../../../shared/types'
import { CatRig } from './CatRig'
import { set, useStore, money, currentProject } from '../store'
import { t, tr, roleOf, descOf, stageTitle } from '../i18n'

const shortModel = (m: string): string => (m === 'local' ? t('runs on this PC') : m.split('/').pop()!.replace(/:free$/, ' ' + t('(free)')))

function Desk({ a, seed, onRef }: { a: AgentInfo; seed: number; onRef: (el: HTMLDivElement | null) => void }): React.JSX.Element {
  const st = useStore((s) => s.agents[a.id]?.state ?? 'idle')
  const label = useStore((s) => s.agents[a.id]?.label)
  const text = useStore((s) => s.stream[a.id] ?? '')
  const model = useStore((s) => s.settings?.models[a.id] || a.defaultModel)
  const selected = useStore((s) => s.panel.kind === 'agent' && s.panel.agent === a.id)
  const bubble = st === 'thinking' ? (text ? text.replace(/\s+/g, ' ').slice(-150) : tr(label) || '…') : st === 'error' ? tr(label) || t('Error') : ''
  return (
    <div ref={onRef} className={`desk desk-${st} ${selected ? 'desk-sel' : ''}`} onClick={() => set({ panel: { kind: 'agent', agent: a.id } })} title={descOf(a.id, a.description)}>
      {bubble ? <div className={`bubble ${st === 'error' ? 'bubble-err' : ''}`}><span>{bubble}</span></div> : null}
      <CatRig id={a.id} state={st} seed={seed} />
      {st === 'done' ? <div className="badge badge-ok">✓</div> : null}
      {st === 'error' ? <div className="badge badge-err">!</div> : null}
      {st === 'waiting' ? <div className="badge badge-wait">⌛</div> : null}
      <div className="plate">
        <b>{a.name}</b> · {roleOf(a.id, a.role)}
        <small>{label && st === 'thinking' ? tr(label) : shortModel(model)}</small>
      </div>
    </div>
  )
}

function StageBoard({ p }: { p: Project }): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  return (
    <div className="board">
      {meta?.stages.map((s) => {
        const st = p.stages.find((x) => x.id === s.id)!
        return (
          <div key={s.id} className={`chip chip-${st.status}`} onClick={() => st.status === 'review' && set({ panel: { kind: 'review' } })}>
            <span>{stageTitle(s.id, s.title)}</span>
            {s.gate ? <em title={t('You approve this step')}>●</em> : null}
          </div>
        )
      })}
    </div>
  )
}

export function Office(): React.JSX.Element {
  const meta = useStore((s) => s.meta)
  const p = useStore(currentProject)
  const flights = useStore((s) => s.flights)
  const render = useStore((s) => s.render)
  const balance = useStore((s) => s.balance)
  const refs = useRef<Record<string, HTMLDivElement | null>>({})
  const box = useRef<HTMLDivElement | null>(null)
  // Desk centres for the flying documents, measured after layout and again whenever the office changes size.
  const [spots, setSpots] = useState<Record<string, { x: number; y: number }>>({})
  useLayoutEffect(() => {
    const b = box.current
    if (!b) return
    const measure = (): void => {
      const bb = b.getBoundingClientRect()
      const next: Record<string, { x: number; y: number }> = {}
      for (const [id, el] of Object.entries(refs.current)) {
        if (!el) continue
        const r = el.getBoundingClientRect()
        next[id] = { x: r.left - bb.left + r.width / 2, y: r.top - bb.top + r.height * 0.55 }
      }
      setSpots(next)
    }
    const ro = new ResizeObserver(measure)
    ro.observe(b)
    return () => ro.disconnect()
  }, [meta])
  const center = (id: AgentId): { x: number; y: number } => spots[id] ?? { x: 0, y: 0 }
  return (
    <div className="office" ref={box}>
      <div className="office-head">
        {p ? <StageBoard p={p} /> : <div className="board board-empty">{t('Create a project to put the team to work')}</div>}
        <div className="meters">
          {p ? (
            <div className="meter" title={t('Spent on this project / budget')}>
              <span>{t('Project')}</span>
              <b>{money(p.spentUsd)}</b>
              <small>{t('of {m}', { m: money(p.budgetUsd) })}</small>
            </div>
          ) : null}
          <div className="meter" title={t('OpenRouter balance')}>
            <span>{t('Balance')}</span>
            <b>{balance ? money(balance.total - balance.used) : '—'}</b>
            <small>OpenRouter</small>
          </div>
        </div>
      </div>
      <div className="floor" style={{ backgroundImage: 'url(./office/bg.webp)' }}>
        <div className="desks">
          {meta?.agents.map((a, i) => <Desk key={a.id} a={a} seed={i} onRef={(el) => {
            refs.current[a.id] = el
          }} />)}
        </div>
      </div>
      {flights.map((f) => {
        const a = center(f.from), b = center(f.to)
        return (
          <div key={f.id} className="flight" style={{ '--x0': `${a.x}px`, '--y0': `${a.y}px`, '--x1': `${b.x}px`, '--y1': `${b.y}px` } as React.CSSProperties}>
            <div className="doc">📄</div>
            <span>{tr(f.label)}</span>
          </div>
        )
      })}
      {render ? (
        <div className="render-bar">
          <span>{tr(render.label)}</span>
          <div><i style={{ width: `${Math.round(render.progress * 100)}%` }} /></div>
          <b>{Math.round(render.progress * 100)}%</b>
        </div>
      ) : null}
    </div>
  )
}
