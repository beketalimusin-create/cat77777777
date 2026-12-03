import { useEffect, useState, useSyncExternalStore } from 'react'
import type { AgentId, AgentInfo, AgentState, EngineEvent, Project, QueueState, Settings, StageId } from '../../shared/types'
import { tr } from './i18n'

// One small global store fed by engine events. Components subscribe with useStore().
export interface Meta { agents: AgentInfo[]; stages: { id: StageId; agent: AgentId; title: string; gate: boolean }[]; version: string; licenseRequired: boolean; purchaseUrl: string; debug?: boolean; logDir?: string }
export interface Toast { id: number; level: 'info' | 'error' | 'success'; text: string }
export interface Flight { id: number; from: AgentId; to: AgentId; label: string }

interface State {
  meta: Meta | null
  settings: Settings | null
  projects: Project[]
  current: string | null
  agents: Record<string, { state: AgentState; label?: string }>
  stream: Record<string, string>
  flights: Flight[]
  render: { progress: number; label: string } | null
  toasts: Toast[]
  panel: { kind: 'none' | 'agent' | 'settings' | 'new' | 'review' | 'youtube' | 'queue' | 'topics' | 'help'; agent?: AgentId; prefill?: string }
  balance: { total: number; used: number } | null
  update: { status: string; version?: string; progress?: number }
  yt: Record<string, { stage: string; progress?: number; url?: string; message?: string }>   // key: projectId:which
  queue: QueueState | null
  draftTopic: string   // a topic picked in the topic finder, for the New video form
}

let state: State = { meta: null, settings: null, projects: [], current: null, agents: {}, stream: {}, flights: [], render: null, toasts: [], panel: { kind: 'none' }, balance: null, update: { status: 'off' }, yt: {}, queue: null, draftTopic: '' }
const subs = new Set<() => void>()
export const set = (patch: Partial<State> | ((s: State) => Partial<State>)): void => {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  subs.forEach((f) => f())
}
export const get = (): State => state
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => sel(state))
}

export async function call<T = unknown>(ch: string, ...args: unknown[]): Promise<T> {
  const r = await window.api.call(ch, ...args)
  if (!r.ok) {
    toast('error', tr(r.error) || tr('Something went wrong'))
    throw new Error(r.error)
  }
  return r.data as T
}

let tid = 1
export function toast(level: Toast['level'], text: string): void {
  const t = { id: tid++, level, text }
  set((s) => ({ toasts: [...s.toasts, t].slice(-4) }))
  setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })), level === 'error' ? 9000 : 5000)
}

let fid = 1
function onEvent(e: EngineEvent): void {
  if (e.type === 'agent') {
    if (e.projectId && state.current && e.projectId !== state.current) return
    set((s) => ({ agents: { ...s.agents, [e.agent]: { state: e.state, label: e.label } } }))
  } else if (e.type === 'stream') {
    set((s) => ({ stream: { ...s.stream, [e.agent]: e.reset ? e.delta : ((s.stream[e.agent] ?? '') + e.delta).slice(-2400) } }))
  } else if (e.type === 'handoff') {
    const f = { id: fid++, from: e.from, to: e.to, label: e.label }
    set((s) => ({ flights: [...s.flights, f] }))
    setTimeout(() => set((s) => ({ flights: s.flights.filter((x) => x.id !== f.id) })), 1800)
  } else if (e.type === 'project') {
    set((s) => {
      const prev = s.projects.find((p) => p.id === e.project.id)
      const list = prev ? s.projects.map((p) => (p.id === e.project.id ? e.project : p)) : [e.project, ...s.projects]
      const current = s.current ?? e.project.id
      // Open the review panel automatically when the current project starts waiting for the user.
      let panel = current === e.project.id && e.project.status === 'review' && prev?.status !== 'review' ? { kind: 'review' as const } : s.panel
      if (panel.kind === 'review' && current === e.project.id && e.project.status !== 'review') panel = { kind: 'none' }
      return { projects: list, current, panel }
    })
  } else if (e.type === 'render') {
    if (e.projectId && state.current && e.projectId !== state.current) return
    set({ render: e.progress >= 1 ? null : { progress: e.progress, label: e.label } })
  } else if (e.type === 'toast') {
    toast(e.level, tr(e.text))
  } else if (e.type === 'update') {
    set({ update: { status: e.status, version: e.version, progress: e.progress } })
  } else if (e.type === 'queue') {
    set({ queue: e.queue })
  } else if (e.type === 'settings') {
    set({ settings: e.settings })
  } else if (e.type === 'youtube') {
    set((s) => ({ yt: { ...s.yt, [`${e.projectId}:${e.which}`]: { stage: e.stage, progress: e.progress, url: e.url, message: e.message } } }))
  }
}

let booted = false
// Start-up: a failure shows an error screen with the reason instead of an endless loading screen.
export function useBoot(): { ready: boolean; error: string } {
  const [st, setSt] = useState(() => ({ ready: booted, error: '' }))
  useEffect(() => {
    if (booted) return
    booted = true
    window.api.on(onEvent)
    void (async () => {
      try {
        const [meta, settings, projects, update, queue] = await Promise.all([call<Meta>('meta'), call<Settings>('settings:get'), call<Project[]>('projects'), call<State['update']>('update:state'), call<QueueState>('queue:get')])
        set({ meta, settings, projects, update, queue, current: projects[0]?.id ?? null })
        if (meta.debug) (window as unknown as { __studio: unknown }).__studio = { set } // screenshot hook, developer builds only
        setSt({ ready: true, error: '' })
        refreshBalance()
      } catch (e) {
        booted = false
        setSt({ ready: false, error: (e as Error).message || String(e) })
      }
    })()
  }, [])
  return st
}

export function refreshBalance(): void {
  void window.api.call<State['balance']>('balance').then((r) => r.ok && set({ balance: r.data ?? null }))
}

export const currentProject = (s: State): Project | undefined => s.projects.find((p) => p.id === s.current)
export const money = (v: number): string => '$' + (v < 0.1 ? v.toFixed(3) : v.toFixed(2))

// Paid features: a valid licence, or a developer build (no licence needed).
export function usePaid(): boolean {
  const meta = useStore((s) => s.meta)
  const lic = useStore((s) => s.settings?.license.status)
  return !meta?.licenseRequired || lic === 'valid'
}
