import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { Project, QueueDefaults, QueueItem, QueueState } from '../shared/types'
import type { Engine } from './engine'
import { log } from './log'
import { publicSettings } from './settings'

// Queue of topics: the team makes them one after another on autopilot (it picks the first angle and accepts its
// own reviews). A project that hits the free daily limit waits for the reset; the queue waits with it.
// Saved in userData/queue.json, so a closed app picks the queue up again (paused) on the next start.

const file = (): string => path.join(app.getPath('userData'), 'queue.json')

const DEFAULTS: QueueDefaults = { minutes: 6, language: 'English', makeShort: true, shorts: 1, budget: 3, audience: 'Curious adults who like history and true stories', tone: 'Calm, serious documentary' }

export class Queue {
  private st: QueueState = { items: [], running: false, defaults: { ...DEFAULTS } }

  constructor(private engine: Engine, private emit: (q: QueueState) => void, private canRun: () => Promise<boolean>) {
    try {
      const saved = JSON.parse(fs.readFileSync(file(), 'utf8')) as QueueState
      this.st = { items: Array.isArray(saved.items) ? saved.items : [], running: false, defaults: { ...DEFAULTS, ...(saved.defaults ?? {}) } }
    } catch {
      /* first run */
    }
  }

  state(): QueueState {
    const working = this.st.items.find((i) => i.status === 'working')
    const p = working?.projectId ? this.engine.get(working.projectId) : undefined
    return { ...this.st, resumeAt: p?.resumeAt }
  }

  private save(): void {
    const tmp = file() + '.tmp'
    fs.writeFileSync(tmp, JSON.stringify(this.st, null, 1))
    fs.renameSync(tmp, file())
    this.emit(this.state())
  }

  add(topics: string[], defaults?: Partial<QueueDefaults>): QueueState {
    if (defaults) this.setDefaults(defaults, false)
    const clean = topics.map((t) => String(t).replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 8).slice(0, 100)
    for (const topic of clean) this.st.items.push({ id: crypto.randomBytes(4).toString('hex'), topic: topic.slice(0, 300), status: 'waiting' })
    this.save()
    return this.state()
  }

  setDefaults(d: Partial<QueueDefaults>, save = true): QueueState {
    const x = { ...this.st.defaults, ...d }
    x.minutes = Math.min(30, Math.max(1, Math.round(Number(x.minutes) || 6)))
    x.shorts = Math.min(5, Math.max(1, Math.round(Number(x.shorts) || 1)))
    x.budget = Math.min(1000, Math.max(0.1, Number(x.budget) || 3))
    x.makeShort = !!x.makeShort
    this.st.defaults = x
    if (save) this.save()
    return this.state()
  }

  remove(id: string): QueueState {
    this.st.items = this.st.items.filter((i) => i.id !== id || i.status === 'working')
    this.save()
    return this.state()
  }

  clearFinished(): QueueState {
    this.st.items = this.st.items.filter((i) => i.status === 'waiting' || i.status === 'working')
    this.save()
    return this.state()
  }

  async start(): Promise<QueueState> {
    this.st.running = true
    this.save()
    this.resume = true
    try {
      await this.tick()
    } finally {
      this.resume = false
    }
    return this.state()
  }

  pause(): QueueState {
    this.st.running = false
    this.save()
    return this.state()
  }

  // Called after every run of any project, and by the start button. One step at a time: a second call while a step
  // is between its awaits (the licence check) would otherwise pick the same waiting topic and start it twice.
  // A call that comes in meanwhile is not lost: the step simply runs once more when the current one ends.
  private ticking = false
  private again = false
  private resume = false // Start was pressed: a paused video of the queue is continued, not taken as a stop
  async tick(): Promise<void> {
    if (this.ticking) {
      this.again = true
      return
    }
    this.ticking = true
    try {
      do {
        this.again = false
        await this.step()
      } while (this.again)
    } finally {
      this.ticking = false
    }
  }

  private async step(): Promise<void> {
    if (!this.st.running) return
    const working = this.st.items.find((i) => i.status === 'working')
    if (working) {
      const p = working.projectId ? this.engine.get(working.projectId) : undefined
      if (!p) return this.finish(working, 'error', 'The project was deleted.')
      if (this.engine.isRunning(p.id) || p.resumeAt) return // still working, or waiting for the free limit
      if (p.status === 'done') return this.finish(working, 'done')
      if (p.status === 'error') return this.finish(working, 'error', p.stages.find((s) => s.status === 'error')?.error ?? 'Error')
      if (p.status === 'paused' && this.resume) {
        // Start pressed while the queue's video is paused (also after a restart: a run cut off by closing the app
        // loads as paused). Continue it; before, the queue stopped again at once and the item blocked it for good.
        this.resume = false
        if (!(await this.canRun())) {
          this.st.running = false
          this.save()
          throw new Error('The queue needs an active licence (Settings → Licence).')
        }
        void this.engine.start(p.id)
        return
      }
      if (p.status === 'paused') {
        // Stopped by the user: the queue stops too.
        this.st.running = false
        this.save()
        return
      }
      // review: a step left for the user (an older project without autopilot) - continue it on autopilot
      p.brief.auto = true
      const st = p.stages.find((s) => s.status === 'review')
      if (st) await this.engine.approve(p.id, st.id, st.id === 'angles' ? 0 : undefined)
      return
    }
    const next = this.st.items.find((i) => i.status === 'waiting')
    // A video started by hand is being made: wait for it (the queue is ticked again when it ends).
    if (next && this.engine.busyWithOther()) return
    if (!next) {
      this.st.running = false
      this.save()
      return
    }
    if (!(await this.canRun())) {
      this.st.running = false
      this.save()
      throw new Error('The queue needs an active licence (Settings → Licence).')
    }
    const missing = this.engine.preflight()
    if (missing) {
      this.st.running = false
      this.save()
      throw new Error(missing)
    }
    const d = this.st.defaults
    let p: Project
    try {
      p = this.engine.create({ topic: next.topic, minutes: d.minutes, language: d.language, audience: d.audience, tone: d.tone, format: 'documentary', makeShort: d.makeShort, shorts: d.shorts, voice: publicSettings().voice, auto: true }, d.budget)
    } catch (e) {
      return this.finish(next, 'error', (e as Error).message)
    }
    next.status = 'working'
    next.projectId = p.id
    this.save()
    log('info', 'queue', `start ${p.id}`)
    void this.engine.start(p.id)
  }

  private async finish(i: QueueItem, status: 'done' | 'error', error?: string): Promise<void> {
    i.status = status
    i.error = error
    this.save()
    await this.tick()
  }

  // Something in the queue is running or waiting: the computer should stay awake.
  busy(): boolean {
    return this.st.running && this.st.items.some((i) => i.status === 'working' || i.status === 'waiting')
  }
}
