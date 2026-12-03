import fs from 'node:fs'
import path from 'node:path'
import { nativeImage } from 'electron'
import crypto from 'node:crypto'
import { NO_MODEL } from '../shared/types'
import type { AgentId, AgentState, Asset, Brief, EngineEvent, Project, Research, Script, ScriptBlock, Shot, StageId, StageState, VoiceClip, Packaging, FactIssue, Angle, LangVersion, MainSource, SceneType } from '../shared/types'
import { AGENTS, PROMPTS, agent } from './agents'
import { chatJson, type ModelJson, ChatResult, FriendlyError, image, speech, generationCost, Part, missingProviders, isFreeModel, searchesWeb } from './ai'
import { modelFor, projectsDir, cleanBudget, trialProjectId, getBrand, getLessons } from './settings'
import { log } from './log'
import { wikiSources, fetchPage, safeUrl } from './research'
import { FREE_FALLBACKS } from './presets'
import { norm, noAngles, fitDescription, descWords, sig, cleanTitle, titleMatches, labelsFor, nextFreeReset, wordChunks, cleanXPost, cleanLinkedin, restoreLocked, type WordChunk } from './text'
import { searchAll, download, downloadVideo, isSpacey } from './sources'
import { trimSilence, writeWav, pcmSeconds, normalise } from './audio'
import { renderVideo, renderStillImage, prepareBrowser, ffTool } from './render'
import { buildXmeml, type XClip } from './xmeml'
import { piperVoice } from './piper'
import { execFile } from 'node:child_process'
import { startServer, fileUrl } from './server'

export const TRIAL_MARK = 'Made with The Smartest Cat AI'

export const STAGES: { id: StageId; agent: AgentId; title: string; gate: boolean }[] = [
  { id: 'angles', agent: 'producer', title: 'Angle', gate: true },
  { id: 'research', agent: 'researcher', title: 'Research', gate: false },
  { id: 'script', agent: 'writer', title: 'Script', gate: false },
  { id: 'factcheck', agent: 'factchecker', title: 'Fact-check', gate: true },
  { id: 'shotlist', agent: 'storyboarder', title: 'Storyboard', gate: false },
  { id: 'assets', agent: 'archivist', title: 'Images', gate: true },
  { id: 'voice', agent: 'narrator', title: 'Voice', gate: false },
  { id: 'render', agent: 'editor', title: 'Edit + render', gate: false },
  { id: 'inspect', agent: 'inspector', title: 'Quality check', gate: false },
  { id: 'package', agent: 'packager', title: 'Packaging', gate: true },
]

const MUSIC = [
  { file: 'Inspired.mp3', credit: '"Inspired" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License' },
  { file: 'Wallpaper.mp3', credit: '"Wallpaper" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License' },
  { file: 'Carefree.mp3', credit: '"Carefree" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License' },
]

type Emit = (e: EngineEvent) => void

export const ONE_AT_A_TIME = 'Another video is being made right now. Wait until it finishes, or add this topic to the queue.'

export class Engine {
  private projects = new Map<string, Project>()
  private aborts = new Map<string, AbortController>()
  private renderCancel = new Map<string, { cancel?: () => void }>()
  private running = new Set<string>()
  private noArt = new Set<string>() // projects whose balance is too low for image models in the current stage

  canRun?: (id: string) => Promise<boolean> // licence (or the trial project) for runs that do not come from a button (set by index.ts)
  onSettled?: (p: Project) => void   // a run ended (finished, paused, waiting for review, error)

  constructor(private emit: Emit, private musicDir: string) {
    this.loadAll()
    // Projects that stopped on the free daily limit continue by themselves when it resets.
    setInterval(() => void this.resumeDue(), 60_000).unref?.()
  }

  private async resumeDue(): Promise<void> {
    for (const p of this.projects.values()) {
      // one video at a time: if another one is being made, try again next minute
      if (!p.resumeAt || p.resumeAt > Date.now() || this.running.size) continue
      // the licence may have ended while the project waited: then it keeps waiting (checked again next minute)
      if (this.canRun && !(await this.canRun(p.id).catch(() => false))) continue
      p.resumeAt = undefined
      this.log(p, 'system', 'The free limit has reset: continuing')
      void this.start(p.id)
    }
  }
  // Something is waiting for the free limit to reset (the computer should not go to sleep).
  waitingForQuota(): boolean {
    return [...this.projects.values()].some((x) => !!x.resumeAt)
  }

  // ---------- persistence ----------
  dir(p: Project | string): string {
    return path.join(projectsDir(), typeof p === 'string' ? p : p.id)
  }
  // Projects folder changed in Settings: show the projects that live in the new folder.
  reload(): void {
    for (const id of [...this.projects.keys()]) if (!this.running.has(id)) this.projects.delete(id)
    this.loadAll()
  }
  isRunning(id: string): boolean {
    return this.running.has(id)
  }
  // Another project is being made right now (only one video at a time: the office, the costs and the renderer are shared).
  busyWithOther(id?: string): boolean {
    return [...this.running].some((x) => x !== id)
  }
  private loadAll(): void {
    const root = projectsDir()
    for (const d of fs.readdirSync(root)) {
      const f = path.join(root, d, 'project.json')
      if (!fs.existsSync(f)) continue
      try {
        const p = JSON.parse(fs.readFileSync(f, 'utf8')) as Project
        if (p.status === 'running') p.status = 'paused' // the app was closed mid-run
        for (const s of p.stages) if (s.status === 'running') s.status = 'pending'
        for (const v of Object.values(p.versions ?? {})) if (v.status === 'running') Object.assign(v, { status: 'error', error: 'Stopped.' })
        this.projects.set(p.id, p)
      } catch (e) {
        log('warn', 'projects', `skipped broken ${f}: ${(e as Error).message}`)
      }
    }
  }
  private save(p: Project): void {
    // A deleted project must not come back: a stage that finishes after the delete would recreate its folder.
    if (this.projects.get(p.id) !== p) return
    p.updatedAt = Date.now()
    fs.mkdirSync(this.dir(p), { recursive: true })
    const f = path.join(this.dir(p), 'project.json')
    fs.writeFileSync(f + '.tmp', JSON.stringify(p, null, 1))
    fs.renameSync(f + '.tmp', f)
    this.emit({ type: 'project', project: p })
  }
  list(): Project[] {
    return [...this.projects.values()].sort((a, b) => b.updatedAt - a.updatedAt)
  }
  get(id: string): Project | undefined {
    return this.projects.get(id)
  }

  create(input: Brief, budget: number, trial = false): Project {
    const link = input?.sourceUrl ? safeUrl(String(input.sourceUrl)) : null
    if (input?.sourceUrl && !link) throw new FriendlyError('This link cannot be used. Paste the address of a public web page (https://…).')
    // No topic but a link: the topic is the page title, filled in when the page is read.
    const topic = String(input?.topic ?? '').trim() || (link ? link.href : '')
    if (!topic) throw new FriendlyError('Write a topic first.')
    const brief: Brief = { ...input, sourceUrl: link ? link.href : undefined, topic: topic.slice(0, 300), minutes: Math.min(30, Math.max(1, Math.round(Number(input.minutes) || 6))), shorts: Math.min(5, Math.max(1, Math.round(Number(input.shorts) || 1))), auto: !!input.auto }
    const budgetUsd = cleanBudget(budget)
    const id = new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(3).toString('hex')
    const p: Project = {
      id, name: brief.topic.slice(0, 80), createdAt: Date.now(), updatedAt: Date.now(), brief, budgetUsd, spentUsd: 0, costs: [],
      ...(trial ? { trial: true } : {}),
      stages: STAGES.map((s) => ({ id: s.id, status: 'pending', agent: s.agent, attempt: 0 })), status: 'idle', log: [],
    }
    for (const sub of ['assets', 'voice', 'out', 'stills']) fs.mkdirSync(path.join(this.dir(p), sub), { recursive: true })
    this.projects.set(id, p)
    this.save(p)
    return p
  }

  // Text for the YouTube upload form: description with chapters, sources and the credits the licences require.
  youtubeDefaults(id: string, language?: string): { titles: string[]; description: string; tags: string[]; aiUse: boolean; hasShort: boolean; shorts: { which: string; title: string }[]; versions: string[]; language: string; localizations: Record<string, { title: string; description: string }>; done: Record<string, string>; social: Record<string, string> } {
    const p0 = this.projects.get(id)
    if (!p0?.packaging || !p0.video) throw new FriendlyError('Finish the video first.')
    const ver = language && language !== p0.brief.language ? p0.versions?.[language] : undefined
    if (language && language !== p0.brief.language && ver?.status !== 'done') throw new FriendlyError('This language version is not finished yet.')
    const p = ver ? this.view(p0, ver) : p0
    const k = p.packaging!
    const credits = [...new Set((p.assets ?? []).filter((a) => a.source !== 'none' && !a.ai).map((a) => `${a.author} · ${a.license} · ${a.pageUrl.replace(/^https?:\/\/(www\.)?/, '')}`))]
    const NL = '\n'
    // The credits the image and music licences require are never shortened; the description text and the source list are.
    // Headings in the language of this video (a language version gets its own).
    const required = (lang: string): string[] => {
      const w = descWords(lang)
      return [credits.length ? w.images + NL + credits.join(NL) : '', p.music?.credit ? w.music + NL + p.music.credit : '', k.aiUse ? w.ai : ''].filter(Boolean)
    }
    const sources = (p.research?.sources ?? []).map((s) => `- ${s.title}: ${s.url}`)
    const description = fitDescription(k.description.trim(), k.chapters.trim(), sources, required(p.brief.language), p.brief.language)
    const shorts = this.shortList(p).map((x, i) => ({ which: shortKey(i), title: x.title }))
    // Titles and descriptions of the finished language versions: YouTube shows them to viewers in those languages.
    const localizations: Record<string, { title: string; description: string }> = {}
    if (!ver) {
      for (const v of Object.values(p0.versions ?? {})) {
        const code = LANG_CODE[v.language]
        if (v.status !== 'done' || !code || !v.packaging) continue
        localizations[code] = { title: noAngles(v.packaging.titles[0] ?? '').slice(0, 100), description: fitDescription(v.packaging.description.trim(), v.packaging.chapters.trim(), sources, required(v.language), v.language) }
      }
    }
    const done = Object.fromEntries(Object.entries(p0.youtube ?? {}).filter(([kk]) => (ver ? kk.endsWith(':' + ver.language) : !kk.includes(':'))).map(([kk, u]) => [kk.split(':')[0], u]))
    // TikTok / Instagram posts of this language: 'short:tiktok' -> URL or 'posted'.
    const social = Object.fromEntries(Object.entries(p0.social ?? {}).filter(([kk]) => (ver ? kk.endsWith(':' + ver.language) : kk.split(':').length === 2)).map(([kk, u]) => [kk.split(':').slice(0, 2).join(':'), u]))
    return { titles: k.titles.map(noAngles), description, tags: k.tags.map(noAngles), aiUse: k.aiUse, hasShort: shorts.length > 0, shorts, versions: Object.values(p0.versions ?? {}).filter((v) => v.status === 'done').map((v) => v.language), language: p.brief.language, localizations, done, social }
  }

  // which: 'video', 'short' (the first Short), 'short2'…, 'thumb'; language: a finished language version.
  mediaFile(id: string, which: string, language?: string): string {
    const p0 = this.projects.get(id)
    if (!p0) throw new FriendlyError('Project not found.')
    const ver = language && language !== p0.brief.language ? p0.versions?.[language] : undefined
    const p = ver ? this.view(p0, ver) : p0
    const si = which === 'short' ? 0 : /^short\d$/.test(which) ? Number(which.slice(5)) - 1 : -1
    const rel = which === 'video' ? p.video?.file : si >= 0 ? this.shortList(p)[si]?.file : which === 'thumb' ? p.thumbs?.[0] : undefined
    if (!rel) throw new FriendlyError(si >= 0 ? 'This project has no Short.' : 'The video file is missing.')
    return path.join(this.dir(p0), rel)
  }

  // The Shorts of a project (older projects have only "short").
  shortList(p: Project): { file: string; duration: number; title: string }[] {
    return p.shorts?.length ? p.shorts : p.short ? [{ ...p.short, title: p.script?.title ?? p.name }] : []
  }

  setYoutube(id: string, which: string, url: string, language?: string): void {
    const p = this.projects.get(id)
    if (!p) return
    const key = language && language !== p.brief.language ? `${which}:${language}` : which
    p.youtube = { ...(p.youtube ?? {}), [key]: url }
    this.log(p, 'packager', `Uploaded to YouTube: ${url}`)
    this.save(p)
  }

  setSocial(id: string, which: string, platform: string, url: string, language?: string): void {
    const p = this.projects.get(id)
    if (!p) return
    const key = `${which}:${platform}` + (language && language !== p.brief.language ? `:${language}` : '')
    p.social = { ...(p.social ?? {}), [key]: url }
    this.log(p, 'packager', `Posted to ${platform === 'tiktok' ? 'TikTok' : 'Instagram'}${url.startsWith('http') ? ': ' + url : ''}`)
    this.save(p)
  }

  remove(id: string): void {
    if (!this.projects.has(id)) return
    this.stop(id)
    // A render may still hold a file open for a moment after Stop: retry instead of failing. The project leaves the
    // list only when its folder is really gone, otherwise it would come back on the next start.
    try {
      fs.rmSync(this.dir(id), { recursive: true, force: true, maxRetries: 5, retryDelay: 400 })
    } catch {
      throw new FriendlyError('Could not delete the project folder. Close programs that use it and try again.')
    }
    this.projects.delete(id)
  }

  // ---------- helpers ----------
  private log(p: Project, a: AgentId | 'system', text: string): void {
    p.log.push({ at: Date.now(), agent: a, text })
    if (p.log.length > 400) p.log.splice(0, p.log.length - 400)
  }
  private setAgent(a: AgentId, state: AgentState, label?: string, projectId?: string): void {
    this.emit({ type: 'agent', agent: a, state, label, projectId })
  }
  private stage(p: Project, id: StageId): StageState {
    return p.stages.find((s) => s.id === id)!
  }
  private model(a: AgentId): { model: string; fallbacks: string[] } {
    const info = agent(a)
    const m = modelFor(a, info.defaultModel)
    // A free model falls back only to other free models: a busy free model must never turn into a paid one.
    const fb = isFreeModel(m) ? FREE_FALLBACKS[info.kind] ?? [] : info.fallbacks
    return { model: m, fallbacks: fb.filter((x) => x !== m) }
  }
  // Free team: the producer's extra review rounds and most image look-ups are skipped to stay inside the
  // free daily request limit (about 45 requests for a 6-minute video instead of about 70).
  private frugal(): boolean {
    return isFreeModel(this.model('producer').model)
  }
  private cost(p: Project, a: AgentId, stage: StageId, r: { usd: number; model: string; tokensIn?: number; tokensOut?: number }): void {
    p.spentUsd += r.usd || 0
    p.costs.push({ agent: a, model: r.model, usd: r.usd || 0, tokensIn: r.tokensIn ?? 0, tokensOut: r.tokensOut ?? 0, at: Date.now(), stage })
    this.save(p)
  }
  private budget(p: Project): void {
    if (this.aborts.get(p.id)?.signal.aborted) throw new FriendlyError('Stopped.')
    if (!Number.isFinite(p.budgetUsd) || p.budgetUsd <= 0) p.budgetUsd = cleanBudget(p.budgetUsd)
    if (p.spentUsd >= p.budgetUsd) throw new FriendlyError(`This project reached its budget ($${p.budgetUsd.toFixed(2)}). Raise the budget (the $ button next to Stop) and press Continue.`)
  }
  private signal(p: Project): AbortSignal {
    return this.aborts.get(p.id)!.signal
  }

  private async ask<T>(p: Project, a: AgentId, stage: StageId, system: string, user: string | Part[], validate: (v: ModelJson) => T, opts: { maxTokens?: number; temperature?: number; label?: string; retries?: number; idleMs?: number } = {}): Promise<T> {
    this.budget(p)
    const { model, fallbacks } = this.model(a)
    this.setAgent(a, 'thinking', opts.label, p.id)
    this.emit({ type: 'stream', agent: a, delta: '', reset: true })
    const out = await chatJson(
      { model, fallbacks, system, user, maxTokens: opts.maxTokens, temperature: opts.temperature, retries: opts.retries, idleMs: opts.idleMs, signal: this.signal(p), onDelta: (d) => this.emit({ type: 'stream', agent: a, delta: d }) },
      validate,
      (r: ChatResult) => this.cost(p, a, stage, r),
    )
    this.setAgent(a, 'done', undefined, p.id)
    return out
  }

  private handoff(from: AgentId, to: AgentId, label: string): void {
    this.emit({ type: 'handoff', from, to, label })
  }

  // ---------- control ----------
  async start(id: string): Promise<void> {
    const p = this.projects.get(id)
    if (!p || this.running.has(id)) return
    if (this.busyWithOther(id)) {
      this.emit({ type: 'toast', level: 'error', text: ONE_AT_A_TIME })
      return
    }
    const missing = this.preflight()
    if (missing) {
      this.emit({ type: 'toast', level: 'error', text: missing })
      return
    }
    this.running.add(id)
    this.aborts.set(id, new AbortController())
    p.status = 'running'
    p.resumeAt = undefined
    this.save(p)
    try {
      for (const def of STAGES) {
        const st = this.stage(p, def.id)
        if (st.status === 'done') continue
        if (st.status === 'review') {
          p.status = 'review'
          break
        }
        st.status = 'running'
        st.attempt++
        st.error = undefined
        st.startedAt = Date.now()
        this.save(p)
        try {
          await this.runStage(p, def.id)
          st.finishedAt = Date.now()
          st.status = def.gate && !p.brief.auto ? 'review' : 'done'
          this.setAgent(def.agent, 'done', undefined, p.id)
          this.log(p, def.agent, `${def.title}: finished`)
          if (def.gate && p.brief.auto) this.autoApprove(p, def.id)
          this.save(p)
          if (def.gate && !p.brief.auto) {
            p.status = 'review'
            this.emit({ type: 'toast', level: 'info', text: `${def.title} is ready for your review.` })
            break
          }
        } catch (e) {
          const raw = (e as Error).message || String(e)
          // A "Retrying…" error that is still there after the retries ran out: say what to do instead.
          const msg = e instanceof FriendlyError && e.retry && / Retrying…$/.test(raw) ? raw.replace(/ Retrying…$/, '') + ' Press Retry to try again.' : raw
          const stopped = this.aborts.get(id)?.signal.aborted
          if (!stopped && e instanceof FriendlyError && e.quota) {
            // Free daily limit: wait for the reset instead of failing; the step starts again from where it was.
            st.status = 'pending'
            p.status = 'paused'
            p.resumeAt = nextFreeReset()
            this.setAgent(def.agent, 'idle', undefined, p.id)
            this.log(p, def.agent, msg)
            this.save(p)
            this.emit({ type: 'toast', level: 'info', text: msg })
            break
          }
          st.status = stopped ? 'pending' : 'error'
          st.error = stopped ? undefined : msg
          p.status = stopped ? 'paused' : 'error'
          this.setAgent(def.agent, stopped ? 'idle' : 'error', stopped ? undefined : msg.slice(0, 120), p.id)
          this.log(p, def.agent, stopped ? 'Stopped by you' : 'Error: ' + msg)
          this.save(p)
          if (!stopped) this.emit({ type: 'toast', level: 'error', text: `${def.title}: ${msg}` })
          if (!stopped) this.emit({ type: 'stage-error', projectId: p.id, stage: def.id, message: msg, model: modelFor(def.agent, AGENTS.find((x) => x.id === def.agent)?.defaultModel ?? '') || undefined })
          break
        }
      }
      if (p.stages.every((s) => s.status === 'done')) {
        p.status = 'done'
        this.emit({ type: 'toast', level: 'success', text: 'Your video is finished.' })
      }
      this.save(p)
    } finally {
      this.running.delete(id)
      for (const a of AGENTS) this.setAgent(a.id, 'idle', undefined, p.id)
      this.onSettled?.(p)
    }
  }

  // Autopilot (queue): take the producer's first angle and accept the reviews as they are.
  private autoApprove(p: Project, stage: StageId): void {
    if (stage === 'angles' && p.angles?.length) {
      p.chosenAngle = p.angles[0]
      p.name = p.chosenAngle.title
    }
    if (stage === 'package') this.writeUpload(p)
    this.log(p, 'system', `Autopilot approved: ${STAGES.find((s) => s.id === stage)!.title}`)
  }

  stop(id: string): void {
    const p = this.projects.get(id)
    if (p?.resumeAt) {
      p.resumeAt = undefined // Stop also cancels the automatic continue
      this.save(p)
    }
    this.aborts.get(id)?.abort()
    this.renderCancel.get(id)?.cancel?.()
  }

  // Approve a gate. Payload: angles -> chosen index; factcheck -> edited script; assets -> nothing; package -> edited packaging.
  async approve(id: string, stage: StageId, payload?: unknown): Promise<void> {
    const p = this.projects.get(id)
    if (!p) return
    const st = this.stage(p, stage)
    // Only a step that is waiting for the user can be approved: a review panel left open must not swap the script
    // or the packaging under a run that has already gone past it.
    if (this.running.has(id) || st.status !== 'review') throw new FriendlyError('This step is not waiting for your approval any more.')
    if (stage === 'angles' && p.angles) {
      if (typeof payload === 'number') p.chosenAngle = p.angles[payload]
      else if (payload && typeof payload === 'object') p.chosenAngle = payload as Angle
      if (!p.chosenAngle) throw new FriendlyError('Choose an angle first.')
      p.name = p.chosenAngle.title
    }
    if (stage === 'factcheck' && payload) p.script = payload as Script
    if (stage === 'package' && payload) {
      p.packaging = payload as Packaging
      this.writeUpload(p)
    }
    st.status = 'done'
    this.log(p, 'system', `You approved: ${STAGES.find((s) => s.id === stage)!.title}`)
    this.save(p)
    void this.start(id)
  }

  // Redo a stage (and mark the stages after it as needing a redo).
  async redo(id: string, stage: StageId): Promise<void> {
    const p = this.projects.get(id)
    if (!p || this.running.has(id)) return
    const i = STAGES.findIndex((s) => s.id === stage)
    const idx = (id: StageId): number => STAGES.findIndex((s) => s.id === id)
    // Redo means redo: drop the outputs of this stage and the ones after it.
    if (i <= idx('factcheck')) p.factIssues = undefined
    if (i <= idx('assets')) p.assets = (p.assets ?? []).filter((a) => this.isLocked(p, a.blockId))
    if (i <= idx('voice')) p.voice = []
    if (i <= idx('render')) {
      p.inspectNotes = undefined
      p.thumbs = undefined
      p.video = undefined
      p.short = undefined
      p.shorts = undefined
    }
    p.stages.forEach((s, k) => {
      if (k >= i) {
        s.status = 'pending'
        s.error = undefined
      }
    })
    p.status = 'paused'
    this.save(p)
    void this.start(id)
  }

  setBudget(id: string, usd: number): Project | undefined {
    const p = this.projects.get(id)
    if (!p) return
    p.budgetUsd = cleanBudget(usd, p.budgetUsd)
    this.log(p, 'system', `Budget: $${p.budgetUsd.toFixed(2)}`)
    this.save(p)
    return p
  }

  // Before a run: every agent's model must belong to a provider that has a key (or runs locally).
  preflight(): string | null {
    const miss = missingProviders(AGENTS.filter((a) => a.usesModel).map((a) => ({ agent: a, model: modelFor(a.id, a.defaultModel) })))
    if (!miss.length) return null
    const lines = miss.map((m) => `${m.agent.name} (${m.agent.role}): ${m.provider}`)
    return `Some agents use a provider without a key: ${lines.join('; ')}. Add the key in Settings → AI providers, or pick a ready-made team preset.`
  }

  // Replace one image during the review: new search query, or an AI illustration.
  async replaceAsset(id: string, blockId: string, query: string, ai: boolean): Promise<void> {
    const p = this.projects.get(id)
    if (!p || !p.shots) return
    if (!this.aborts.get(id) || this.aborts.get(id)!.signal.aborted) this.aborts.set(id, new AbortController())
    const shot = p.shots.find((s) => s.blockId === blockId)
    if (!shot) return
    if (this.isLocked(p, blockId)) throw new FriendlyError('This scene is locked. Unlock it first.')
    this.noArt.delete(id)
    shot.query = query || shot.query
    if (ai) shot.type = 'illustration'
    const used = new Set((p.assets ?? []).filter((a) => a.blockId !== blockId).map((a) => a.pageUrl))
    const a = await this.findAsset(p, shot, used, true)
    p.assets = [...(p.assets ?? []).filter((x) => x.blockId !== blockId), a]
    this.save(p)
    this.setAgent(ai ? 'artist' : 'archivist', 'done', undefined, p.id)
  }

  // ---------- locks and one-block redos (paid licence only) ----------
  private paidProject(p: Project): boolean {
    return !p.trial && p.id !== trialProjectId()
  }

  private isLocked(p: Project, blockId: string): boolean {
    return this.paidProject(p) && !!p.locked?.includes(blockId)
  }

  // The text of every locked block, taken before a script redo replaces the script.
  private lockedTexts(p: Project): Map<string, string> {
    const m = new Map<string, string>()
    if (p.script) for (const blk of this.allBlocks(p.script)) if (this.isLocked(p, blk.id)) m.set(blk.id, blk.text)
    return m
  }

  // Put the locked texts back into a new script. A locked id the new script no longer has loses its lock.
  private keepLocked(p: Project, sc: Script, keep: Map<string, string>): Script {
    if (!keep.size) return sc
    p.locked = restoreLocked(this.allBlocks(sc), keep, p.locked ?? [])
    return sc
  }

  setLock(id: string, blockId: string, on: boolean): Project | undefined {
    const p = this.projects.get(id)
    if (!p) return
    if (!this.paidProject(p)) throw new FriendlyError('Locks are in the full version.')
    if (!p.script || !this.allBlocks(p.script).some((x) => x.id === blockId)) throw new FriendlyError('This block is not in the script.')
    const set = new Set(p.locked ?? [])
    if (on) set.add(blockId)
    else set.delete(blockId)
    p.locked = [...set]
    this.save(p)
    return p
  }

  // Shared checks for a one-block redo: paid project, waiting at the right review, block exists and is not locked.
  private redoTarget(id: string, stage: StageId, blockId: string, instruction: string): { p: Project; text: string } {
    const p = this.projects.get(id)
    if (!p || !p.script) throw new FriendlyError('Project not found.')
    if (!this.paidProject(p)) throw new FriendlyError('Redoing one scene is in the full version.')
    if (this.running.has(id) || this.stage(p, stage).status !== 'review') throw new FriendlyError('This step is not waiting for your approval any more.')
    if (this.isLocked(p, blockId)) throw new FriendlyError('This scene is locked. Unlock it first.')
    const text = this.allBlocks(p.script).find((x) => x.id === blockId)?.text
    if (text === undefined) throw new FriendlyError('This block is not in the script.')
    if (instruction.trim().length < 3) throw new FriendlyError('Write what to change, for example: shorter, or a wide shot of the harbour.')
    if (!this.aborts.get(id) || this.aborts.get(id)!.signal.aborted) this.aborts.set(id, new AbortController())
    return { p, text }
  }

  // Script review: Lena rewrites one block by the user's instruction. Returns the new text.
  async redoBlock(id: string, blockId: string, instruction: string): Promise<string> {
    const { p, text } = this.redoTarget(id, 'factcheck', blockId, instruction)
    const blocks = this.allBlocks(p.script!)
    const i = blocks.findIndex((x) => x.id === blockId)
    const r = p.research
    const facts = r ? `${r.summary}\n${r.facts.map((f) => `- ${f.fact} [${f.sourceId}]`).join('\n')}`.slice(0, 8000) : ''
    const out = await this.ask(p, 'writer', 'factcheck', PROMPTS.redoBlock,
      `Language: ${p.brief.language}\nTone: ${p.brief.tone}\nINSTRUCTION FROM THE USER: ${instruction.trim().slice(0, 400)}\n\nBLOCK BEFORE: ${blocks[i - 1]?.text ?? '(start of the video)'}\nBLOCK TO REWRITE [${blockId}]: ${text}\nBLOCK AFTER: ${blocks[i + 1]?.text ?? '(end of the video)'}\n\nRESEARCH NOTES:\n${facts}`,
      (v) => {
        const s = String(v.text ?? '').replace(/—/g, ',').trim()
        if (!s) throw new Error('empty text')
        return s
      }, { maxTokens: 900, temperature: 0.6, label: 'Rewriting one block' })
    blocks[i].text = out
    this.log(p, 'writer', `Rewrote ${blockId}: ${instruction.trim().slice(0, 80)}`)
    this.setAgent('writer', 'done', undefined, p.id)
    this.save(p)
    return out
  }

  // Image review: Ivy picks a new scene by the user's instruction, then Sam (or Kai) finds it.
  async redoShot(id: string, blockId: string, instruction: string): Promise<void> {
    const { p, text } = this.redoTarget(id, 'assets', blockId, instruction)
    const shot = p.shots?.find((s) => s.blockId === blockId)
    if (!shot) throw new FriendlyError('This block has no scene.')
    const valid = new Set(['photo', 'document', 'map', 'illustration', 'quote', 'stat'])
    const v = await this.ask(p, 'storyboarder', 'assets', PROMPTS.redoShot,
      `On-screen language: ${p.brief.language}\nTopic: ${p.brief.topic}\nNarration line: ${text}\nCurrent scene: ${JSON.stringify(shot)}\nINSTRUCTION FROM THE USER: ${instruction.trim().slice(0, 400)}`,
      (x) => {
        const type = valid.has(x.type) ? x.type : 'photo'
        const overlay = String(x.overlay ?? '').slice(0, 220)
        return { type: (type === 'quote' || type === 'stat') && !overlay.trim() ? 'photo' : type, query: String(x.query ?? '').slice(0, 120), caption: String(x.caption ?? '').slice(0, 90), overlay, sub: String(x.sub ?? '').slice(0, 80) }
      }, { maxTokens: 500, temperature: 0.5, label: 'Choosing a new scene' })
    Object.assign(shot, { type: v.type as SceneType, query: v.query || shot.query, caption: v.caption || shot.caption, overlay: v.overlay, sub: v.sub })
    this.setAgent('storyboarder', 'done', undefined, p.id)
    if (shot.type === 'quote' || shot.type === 'stat') {
      p.assets = (p.assets ?? []).filter((x) => x.blockId !== blockId)
    } else {
      this.noArt.delete(id)
      const used = new Set((p.assets ?? []).filter((a) => a.blockId !== blockId).map((a) => a.pageUrl))
      const a = await this.findAsset(p, shot, used, true)
      p.assets = [...(p.assets ?? []).filter((x) => x.blockId !== blockId), a]
      this.setAgent(shot.type === 'illustration' ? 'artist' : 'archivist', 'done', undefined, p.id)
    }
    this.log(p, 'storyboarder', `New scene for ${blockId}: ${instruction.trim().slice(0, 80)}`)
    this.save(p)
  }

  // ---------- stages ----------
  private allBlocks(s: Script): ScriptBlock[] {
    return [...s.hook, ...s.chapters.flatMap((c) => c.blocks), ...s.outro]
  }

  private async runStage(p: Project, id: StageId): Promise<void> {
    const b = p.brief
    if (id === 'angles') {
      const main = await this.mainSource(p)
      const fromPage = main ? `\n\nMain source: the video is built on this page. Propose angles this page supports.\n${main.title} (${main.url})\n${main.text.slice(0, 6000)}` : ''
      // Paid: what worked on the buyer's own channel (Find topics → Learn from my channel).
      const lessons = getLessons()
      const learned = this.paidProject(p) && lessons?.use && lessons.text ? `\n\n${lessons.text.slice(0, 3000)}` : ''
      const r = await this.ask(p, 'producer', id, PROMPTS.angles, `Topic: ${b.topic}\nAudience: ${b.audience}\nTone: ${b.tone}\nLength: about ${b.minutes} minutes\nNarration language: ${b.language}${fromPage}${learned}`, (v) => {
        if (!Array.isArray(v.angles) || v.angles.length < 2) throw new Error('need 3 angles')
        return v.angles.slice(0, 3).map((a: ModelJson) => ({ title: String(a.title), angle: String(a.angle), why: String(a.why ?? '') })) as Angle[]
      }, { label: 'Thinking of angles' })
      p.angles = r
      return
    }

    if (id === 'research') {
      const ang = p.chosenAngle!
      if (!searchesWeb(this.model('researcher').model)) {
        p.research = await this.researchFromWikipedia(p)
        this.save(p)
        this.writeSources(p)
        this.handoff('researcher', 'writer', 'sources.md')
        return
      }
      let notes = ''
      const main = await this.mainSource(p)
      const fromPage = main ? `\nMain source given by the user: ${main.url} ("${main.title}"). Make it source S0 with exact quotes from the text below, then find other sources that confirm or correct it.\nMAIN SOURCE TEXT:\n${main.text.slice(0, 8000)}` : ''
      for (let round = 0; round < 2; round++) {
        const res = await this.ask(p, 'researcher', id, PROMPTS.research,
          `Video title: ${ang.title}\nAngle: ${ang.angle}\nTopic: ${b.topic}\nFind 6-10 sources.${fromPage}${notes ? '\nThe producer asked for: ' + notes : ''}`,
          (v) => {
            if (!Array.isArray(v.sources) || v.sources.length < 3) throw new Error('need at least 3 sources with urls')
            const sources = v.sources.filter((s: ModelJson) => /^https?:\/\//.test(String(s.url))).map((s: ModelJson, i: number) => ({ id: String(s.id || 'S' + (i + 1)), title: String(s.title ?? ''), url: String(s.url), publisher: String(s.publisher ?? ''), quotes: (s.quotes ?? []).map(String).slice(0, 6), notes: String(s.notes ?? '') }))
            if (sources.length < 3) throw new Error('sources need real urls')
            return { summary: String(v.summary ?? ''), sources, facts: (v.facts ?? []).map((f: ModelJson) => ({ fact: String(f.fact), sourceId: String(f.sourceId ?? '') })) } as Research
          }, { maxTokens: 6000, temperature: 0.2, label: 'Searching sources' })
        // The page the user gave always stays in the sources, even if the model left it out.
        const bare = (u: string): string => u.replace(/\/$/, '')
        if (main && !res.sources.some((s) => bare(s.url) === bare(main.url))) res.sources.unshift({ id: 'S0', title: main.title, url: main.url, publisher: main.publisher, quotes: [], notes: 'Main source given by the user' })
        p.research = res
        this.save(p)
        if (this.frugal()) break
        this.handoff('researcher', 'producer', 'sources.md')
        const rev = await this.ask(p, 'producer', id, PROMPTS.review,
          `Checklist for research: at least 5 sources with real URLs, at least 2 primary or official sources, enough facts for a ${b.minutes}-minute video, quotes look like exact sentences.\n\n${JSON.stringify(res).slice(0, 14000)}`,
          (v) => ({ approve: !!v.approve, notes: String(v.notes ?? '') }), { maxTokens: 600, temperature: 0.1, label: 'Checking the research' })
        if (rev.approve || round === 1) break
        notes = rev.notes
        this.log(p, 'producer', 'Research sent back: ' + notes)
      }
      this.writeSources(p)
      this.handoff('producer', 'writer', 'research')
      return
    }

    if (id === 'script') {
      const r = p.research!
      const words = Math.round(b.minutes * 150)
      const chapters = Math.max(2, Math.min(6, Math.round(b.minutes / 2)))
      const keep = this.lockedTexts(p)
      const notes = `Research summary:\n${r.summary}\n\nSources and exact quotes:\n${r.sources.map((s) => `[${s.id}] ${s.title} (${s.publisher}) ${s.url}\n${s.quotes.map((q) => '  "' + q + '"').join('\n')}\n  notes: ${s.notes}`).join('\n')}\n\nFacts:\n${r.facts.map((f) => `- ${f.fact} [${f.sourceId}]`).join('\n')}`
      let extra = ''
      for (let round = 0; round < 2; round++) {
        const sc = await this.ask(p, 'writer', id, PROMPTS.script,
          `Title: ${p.chosenAngle!.title}\nAngle: ${p.chosenAngle!.angle}\nLanguage: ${b.language}\nTone: ${b.tone}\nTarget: about ${words} words in total, ${chapters} chapters, hook of 3-5 blocks, outro of 1-2 blocks.${extra}\n\n${notes}`,
          (v) => this.normScript(v), { maxTokens: 9000, temperature: 0.7, label: 'Writing the script' })
        p.script = this.keepLocked(p, sc, keep)
        this.save(p)
        if (this.frugal()) break
        this.handoff('writer', 'producer', 'script')
        const total = this.allBlocks(sc).reduce((n, x) => n + x.text.split(/\s+/).length, 0)
        const rev = await this.ask(p, 'producer', id, PROMPTS.review,
          `Checklist for a script: the hook starts inside a scene (no greeting), the promise is clear, each chapter ends with an open question, it answers the title, about ${words} words (it has ${total}), no invented facts compared with the research.\n\nSCRIPT:\n${JSON.stringify(sc).slice(0, 16000)}`,
          (v) => ({ approve: !!v.approve, notes: String(v.notes ?? '') }), { maxTokens: 700, temperature: 0.1, label: 'Reading the script' })
        if (rev.approve || round === 1) break
        extra = '\nThe producer asked you to fix: ' + rev.notes
        this.log(p, 'producer', 'Script sent back: ' + rev.notes)
      }
      this.handoff('producer', 'factchecker', 'script')
      return
    }

    if (id === 'factcheck') {
      const sc = p.script!
      const r = p.research!
      // Code check first: quoted passages must appear in the research quotes.
      const hay = norm(r.sources.flatMap((s) => s.quotes).join(' \n '))
      const codeIssues: FactIssue[] = []
      for (const blk of this.allBlocks(sc)) {
        for (const m of blk.text.matchAll(/["“„«»「『]([^"“”„«»「」『』]{12,})["”“»«」』]/g)) {
          const q = norm(m[1])
          if (q.length >= 8 && !hay.includes(q.slice(0, Math.min(40, q.length)))) codeIssues.push({ blockId: blk.id, claim: m[1], problem: 'This quote is not in the sources word for word.', fix: 'Use an exact quote from the sources or paraphrase without quotation marks.' })
        }
      }
      const issues = await this.ask(p, 'factchecker', id, PROMPTS.factcheck,
        `RESEARCH NOTES:\n${JSON.stringify(r).slice(0, 18000)}\n\nSCRIPT:\n${this.allBlocks(sc).map((x) => `[${x.id}] ${x.text}`).join('\n')}`,
        (v) => (Array.isArray(v.issues) ? v.issues : []).map((i: ModelJson) => ({ blockId: String(i.blockId), claim: String(i.claim ?? ''), problem: String(i.problem ?? ''), fix: String(i.fix ?? '') })) as FactIssue[],
        { maxTokens: 3000, temperature: 0.1, label: 'Checking facts' })
      const all = [...codeIssues, ...issues].filter((i) => this.allBlocks(sc).some((x) => x.id === i.blockId))
      p.factIssues = all
      this.save(p)
      const fixable = all.filter((i) => !this.isLocked(p, i.blockId))
      if (fixable.length) {
        this.handoff('factchecker', 'writer', `${fixable.length} fixes`)
        const fixed = await this.ask(p, 'writer', id, PROMPTS.revise,
          `RESEARCH NOTES:\n${JSON.stringify(r).slice(0, 14000)}\n\nBLOCKS TO FIX:\n${fixable.map((i) => `[${i.blockId}] current: ${this.allBlocks(sc).find((x) => x.id === i.blockId)?.text}\n  problem: ${i.problem}\n  fix: ${i.fix}`).join('\n')}`,
          (v) => (v.blocks ?? []).map((x: ModelJson) => ({ id: String(x.id), text: String(x.text) })) as ScriptBlock[],
          { maxTokens: 4000, temperature: 0.4, label: 'Fixing the script' })
        for (const f of fixed) {
          const blk = this.allBlocks(sc).find((x) => x.id === f.id)
          if (blk && f.text.trim() && !this.isLocked(p, blk.id)) blk.text = f.text.trim().replace(/—/g, ',')
        }
        this.save(p)
      }
      return
    }

    if (id === 'shotlist') {
      const sc = p.script!
      const before = p.shots ?? []
      const blocks = this.allBlocks(sc)
      const shots = await this.ask(p, 'storyboarder', id, PROMPTS.shotlist,
        `Topic: ${b.topic}\nTitle: ${sc.title}\nOn-screen text language: ${b.language}. Write caption, overlay and sub in ${b.language}; keep query in English (it searches English-language archives).\n\nBLOCKS:\n${blocks.map((x) => `[${x.id}] ${x.text}`).join('\n')}`,
        (v) => {
          const arr = Array.isArray(v.shots) ? v.shots : []
          if (arr.length < blocks.length * 0.6) throw new Error('need one shot per block')
          return arr as ModelJson[]
        }, { maxTokens: Math.min(16000, Math.max(7000, 1500 + blocks.length * 90)), temperature: 0.5, label: 'Drawing the storyboard' })
      const valid = new Set(['photo', 'document', 'quote', 'map', 'stat', 'illustration'])
      p.shots = blocks.map((blk, i) => {
        const s = shots.find((x) => String(x.blockId) === blk.id) ?? shots[i] ?? {}
        let type = valid.has(s.type) ? s.type : 'photo'
        if ((type === 'quote' || type === 'stat') && !String(s.overlay ?? '').trim()) type = 'photo'
        const kept = this.isLocked(p, blk.id) ? before.find((x) => x.blockId === blk.id) : undefined
        return kept ?? ({ blockId: blk.id, type, query: String(s.query || b.topic).slice(0, 120), caption: String(s.caption ?? '').slice(0, 90), overlay: String(s.overlay ?? '').slice(0, 220), sub: String(s.sub ?? '').slice(0, 80) } as Shot)
      })
      this.handoff('storyboarder', 'archivist', `${p.shots.length} shots`)
      return
    }

    if (id === 'assets') {
      this.noArt.delete(p.id)
      const shots = p.shots!
      const need = shots.filter((s) => s.type !== 'quote' && s.type !== 'stat')
      const used = new Set<string>()
      const out: Asset[] = (p.assets ?? []).filter((a) => fs.existsSync(path.join(this.dir(p), a.file)))
      for (const a of out) used.add(a.pageUrl)
      const todo = need.filter((s) => !out.some((a) => a.blockId === s.blockId))
      let done = 0
      const worker = async (): Promise<void> => {
        for (;;) {
          if (this.signal(p).aborted) throw new FriendlyError('Stopped.')
          const s = todo.shift()
          if (!s) return
          const a = await this.findAsset(p, s, used, false)
          out.push(a)
          p.assets = out
          done++
          this.setAgent('archivist', 'thinking', `Images ${done}/${need.length}`, p.id)
          this.save(p)
        }
      }
      await Promise.all([worker(), worker(), worker()])
      p.assets = out
      return
    }

    if (id === 'voice') {
      p.voice = await this.record(p, this.allBlocks(p.script!), 'voice', p.voice ?? [], p.brief.language, (v) => (p.voice = v))
      return
    }

    if (id === 'render') {
      await startServer({ p: projectsDir(), music: this.musicDir })
      this.setAgent('sound', 'thinking', 'Choosing the music', p.id)
      const mi = Math.abs([...p.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % MUSIC.length
      p.music = { file: MUSIC[mi].file, credit: MUSIC[mi].credit }
      this.save(p)
      this.handoff('sound', 'editor', 'music + levels')
      this.setAgent('sound', 'done', undefined, p.id)
      await prepareBrowser((l) => this.setAgent('editor', 'thinking', l, p.id))
      const doc = this.buildTimeline(p, false)
      const sig: { cancel?: () => void } = {}
      this.renderCancel.set(p.id, sig)
      this.setAgent('editor', 'thinking', 'Rendering the video', p.id)
      const trial = p.trial || p.id === trialProjectId()
      if (trial) Object.assign(doc, { watermark: TRIAL_MARK })
      const r = await this.renderAll(p, p, 'out', sig, trial)
      p.video = r.video
      p.shorts = r.shorts
      p.short = r.shorts[0] ? { file: r.shorts[0].file, duration: r.shorts[0].duration } : undefined
      this.save(p)
      this.writeCaptions(p, r.doc, path.join(this.dir(p), 'out', 'captions.srt'))
      this.handoff('editor', 'inspector', 'video.mp4')
      return
    }

    if (id === 'inspect') {
      const doc = this.buildTimeline(p, false)
      const picks = doc.scenes.filter((s) => s.type !== 'card' && s.type !== 'intro' && s.type !== 'endcard').slice(0, 40)
      const step = Math.max(1, Math.floor(picks.length / 6))
      const frames = picks.filter((_, i) => i % step === 0).slice(0, 6)
      const parts: Part[] = [{ type: 'text', text: `Write the notes in ${p.brief.language}. Stills from the video, each with the narration line spoken at that moment:` }]
      const blocks = this.allBlocks(p.script!)
      let k = 0
      for (const s of frames) {
        k++
        const file = path.join(this.dir(p), 'stills', `qc${k}.jpg`)
        this.setAgent('inspector', 'thinking', `Looking at frame ${k}/${frames.length}`, p.id)
        await renderStillImage('doc', doc, Math.round((s.at + s.dur * 0.6) * 30), file, 0.5)
        const line = blocks.find((x) => x.id === s.blockId)?.text ?? ''
        parts.push({ type: 'text', text: `Frame ${k}. Narration: ${line}` }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64') } })
      }
      try {
        const r = await this.ask(p, 'inspector', id, PROMPTS.inspect, parts, (v) => ({ notes: (v.notes ?? []).map(String) as string[] }), { maxTokens: 1200, temperature: 0.1, label: 'Checking the stills' })
        p.inspectNotes = r.notes.length ? r.notes : ['No problems found.']
      } catch (e) {
        if (this.signal(p).aborted) throw e
        if (e instanceof FriendlyError && (e.quota || /budget/i.test(e.message))) throw e
        p.inspectNotes = ['The quality check model was not available: ' + (e as Error).message]
      }
      this.handoff('inspector', 'packager', 'report')
      return
    }

    if (id === 'package') {
      const sc = p.script!
      const r = await this.ask(p, 'packager', id, PROMPTS.package,
        `Video: ${sc.title}\nAngle: ${p.chosenAngle?.angle}\nSummary: ${p.research?.summary}\nChapters: ${sc.chapters.map((c) => c.title).join('; ')}`,
        (v) => ({ titles: (v.titles ?? []).map(String).slice(0, 3), description: String(v.description ?? ''), tags: (v.tags ?? []).map(String).slice(0, 15), thumbText: (v.thumbText ?? []).map(String).slice(0, 4), xPost: cleanXPost(v.xPost ?? ''), linkedin: cleanLinkedin(v.linkedin ?? '') }),
        { maxTokens: 2200, temperature: 0.7, label: 'Writing title and description' })
      const doc = this.buildTimeline(p, false)
      p.packaging = { titles: r.titles.length ? r.titles : [sc.title], description: r.description, tags: r.tags, thumbText: r.thumbText.length ? r.thumbText : ['WATCH'], chapters: this.chapters(doc), aiUse: (p.assets ?? []).some((a) => a.ai) }
      // Posts for X and LinkedIn: a paid feature, so never kept for the free trial video.
      if (!p.trial && p.id !== trialProjectId()) {
        if (r.xPost) p.packaging.xPost = r.xPost
        if (r.linkedin) p.packaging.linkedin = r.linkedin
      }
      // Thumbnails: the two best photos with two text options.
      const photos = (p.assets ?? []).filter((a) => a.source !== 'none')
      const thumbs: string[] = []
      for (let i = 0; i < Math.min(2, Math.max(1, p.packaging.thumbText.length)); i++) {
        const a = photos[i] ?? photos[0]
        const file = `out/thumb_${'AB'[i]}.png`
        this.setAgent('packager', 'thinking', `Thumbnail ${i + 1}`, p.id)
        await renderStillImage('thumb', thumbProps(a ? fileUrl('p', `${p.id}/${a.file}`) : undefined, p.packaging.thumbText[i] ?? p.packaging.thumbText[0]), 0, path.join(this.dir(p), file))
        thumbs.push(file)
      }
      p.thumbs = thumbs
      this.writeUpload(p)
      return
    }
  }

  // Record narration lines (the voice stage and language versions). Keeps lines already recorded.
  private async record(p: Project, blocks: ScriptBlock[], dir: string, have: VoiceClip[], language: string, onSave: (v: VoiceClip[]) => void): Promise<VoiceClip[]> {
    let { model } = this.model('narrator')
    let voiceName = voiceFor(model, p.brief.voice || 'bram', language)
    if (/^piper:/.test(model) && !piperVoice(language)) {
      // No free offline voice for this language: the online narrator (the free one for the free team).
      model = this.frugal() ? 'heygen/heygen-voice-1-turbo:free' : agent('narrator').defaultModel
      voiceName = 'bram'
      this.log(p, 'narrator', `No voice on this computer for ${language}: using ${model}`)
    }
    const voice = have.filter((v) => fs.existsSync(path.join(this.dir(p), v.file)))
    const todo = blocks.filter((x) => !voice.some((v) => v.blockId === x.id))
    fs.mkdirSync(path.join(this.dir(p), dir), { recursive: true })
    let n = voice.length
    const worker = async (): Promise<void> => {
      for (;;) {
        const blk = todo.shift()
        if (!blk) return
        this.budget(p)
        this.setAgent('narrator', 'thinking', `Recording line ${n + 1}/${blocks.length}`, p.id)
        this.emit({ type: 'stream', agent: 'narrator', delta: blk.text, reset: true })
        const { pcm, genId, usd } = await speech(model, voiceName, speakable(blk.text), this.signal(p))
        const clean = normalise(trimSilence(pcm))
        const file = `${dir}/${blk.id}.wav`
        writeWav(path.join(this.dir(p), file), clean)
        voice.push({ blockId: blk.id, file, duration: pcmSeconds(clean) })
        n++
        onSave(voice)
        this.save(p)
        // OpenRouter reports the price a moment later; other providers get an estimate from the price table.
        if (genId) void generationCost(genId).then((c) => this.cost(p, 'narrator', 'voice', { usd: c, model }))
        else this.cost(p, 'narrator', 'voice', { usd, model })
      }
    }
    // A voice that runs on this computer works one line at a time (it already uses every CPU core).
    const local = /^piper:/.test(model)
    await Promise.all(local ? [worker()] : [worker(), worker(), worker()])
    return voice
  }

  // Long video plus the Shorts, into folder `out` of the project. v is the project or a language view of it.
  private async renderAll(p: Project, v: Project, out: string, sig: { cancel?: () => void }, trial: boolean): Promise<{ doc: Timeline; video: { file: string; duration: number }; shorts: { file: string; duration: number; title: string }[] }> {
    const doc = this.buildTimeline(v, false)
    const count = v.brief.makeShort ? Math.max(1, Math.min(5, v.brief.shorts ?? 1)) : 0
    const shortDocs: Timeline[] = []
    for (let k = 0; k < count; k++) {
      const d = this.timeline(v, k)
      if (d) shortDocs.push(d)
    }
    const share = shortDocs.length ? 0.75 : 1
    this.setAgent('editor', 'thinking', 'Rendering the video', p.id)
    if (trial) Object.assign(doc, { watermark: TRIAL_MARK })
    await renderVideo('doc', doc, path.join(this.dir(p), out, 'video.mp4'), (pr) => this.emit({ type: 'render', projectId: p.id, progress: pr * share, label: 'Rendering the video' }), sig)
    const shorts: { file: string; duration: number; title: string }[] = []
    for (let k = 0; k < shortDocs.length; k++) {
      const sh = shortDocs[k]
      const file = `${out}/${k === 0 ? 'short' : 'short_' + (k + 1)}.mp4`
      this.setAgent('editor', 'thinking', shortDocs.length > 1 ? `Rendering Short ${k + 1}/${shortDocs.length}` : 'Rendering the Short', p.id)
      if (trial) Object.assign(sh, { watermark: TRIAL_MARK })
      await renderVideo('short', sh, path.join(this.dir(p), file), (pr) => this.emit({ type: 'render', projectId: p.id, progress: share + ((k + pr) / shortDocs.length) * (1 - share), label: 'Rendering the Short' }), sig)
      shorts.push({ file, duration: sh.total, title: sh.title })
    }
    this.emit({ type: 'render', projectId: p.id, progress: 1, label: 'Done' })
    return { doc, video: { file: `${out}/video.mp4`, duration: doc.total }, shorts }
  }

  // The project as it looks in another narration language (same pictures, translated text and voice).
  private view(p: Project, v: LangVersion): Project {
    return { ...p, brief: { ...p.brief, language: v.language }, script: v.script, shots: v.shots, voice: v.voice, packaging: v.packaging, video: v.video, shorts: v.shorts, short: v.shorts?.[0], thumbs: v.video ? [`out/${langDir(v.language)}/thumb_A.png`] : [] }
  }

  // The same finished video in other languages: the writer translates, the narrator records, the editor renders.
  async makeVersions(id: string, languages: string[]): Promise<void> {
    const p = this.projects.get(id)
    if (!p || this.running.has(id)) return
    if (p.status !== 'done' || !p.script || !p.packaging) throw new FriendlyError('Finish the video first.')
    if (p.trial || p.id === trialProjectId()) throw new FriendlyError('Other languages need a licence.')
    if (this.canRun && !(await this.canRun(id))) throw new FriendlyError('Activate your licence first (Settings → Licence).')
    const langs = [...new Set(languages.map(String))].filter((l) => LANG_CODE[l] && l !== p.brief.language).slice(0, 11)
    if (!langs.length) return
    this.running.add(id)
    this.aborts.set(id, new AbortController())
    p.versions = p.versions ?? {}
    for (const l of langs) if (p.versions[l]?.status !== 'done') p.versions[l] = { ...(p.versions[l] ?? {}), language: l, status: 'running', error: undefined }
    this.save(p)
    try {
      for (const l of langs) {
        const v = p.versions[l]
        if (v.status === 'done') continue
        try {
          await this.makeVersion(p, v)
          v.status = 'done'
          this.log(p, 'system', `Version ready: ${l}`)
          this.emit({ type: 'toast', level: 'success', text: `Version ready: ${l}` })
        } catch (e) {
          const stopped = this.signal(p).aborted
          const quota = e instanceof FriendlyError && e.quota
          v.status = 'error'
          v.error = stopped ? 'Stopped.' : (e as Error).message
          this.log(p, 'system', `${l}: ${v.error}`)
          if (!stopped) this.emit({ type: 'toast', level: 'error', text: `${l}: ${v.error}` })
          this.save(p)
          if (stopped || quota) break
        }
        this.save(p)
      }
    } finally {
      this.running.delete(id)
      for (const a of AGENTS) this.setAgent(a.id, 'idle', undefined, p.id)
      this.save(p)
    }
  }

  private async makeVersion(p: Project, v: LangVersion): Promise<void> {
    const code = langDir(v.language)
    const blocks = this.allBlocks(p.script!)
    if (!v.script || !v.shots || !v.packaging) {
      this.handoff('editor', 'writer', v.language)
      const src = {
        title: p.script!.title,
        hook: p.script!.hook, chapters: p.script!.chapters.map((c) => ({ title: c.title, blocks: c.blocks })), outro: p.script!.outro,
        shots: (p.shots ?? []).map((s) => ({ blockId: s.blockId, caption: s.caption, overlay: s.overlay, sub: s.sub ?? '' })),
        packaging: { titles: p.packaging!.titles, description: p.packaging!.description, tags: p.packaging!.tags, thumbText: p.packaging!.thumbText },
      }
      const r = await this.ask(p, 'writer', 'script', PROMPTS.translate, `From: ${p.brief.language}\nInto: ${v.language}\n\n${JSON.stringify(src)}`, (x) => {
        // Every line must come back under its own id, so pictures and timing stay with the right words.
        const byId = new Map<string, string>()
        const flat = (arr: ModelJson[]): void => (Array.isArray(arr) ? arr : []).forEach((b: ModelJson) => b?.id && byId.set(String(b.id), String(b.text ?? '').replace(/—/g, ',').trim()))
        flat(x.hook)
        for (const c of Array.isArray(x.chapters) ? x.chapters : []) flat(c?.blocks)
        flat(x.outro)
        const missing = blocks.filter((b) => !byId.get(b.id))
        if (missing.length) throw new Error(`keep every block id; missing: ${missing.slice(0, 5).map((b) => b.id).join(', ')}`)
        const script: Script = {
          title: String(x.title || p.script!.title),
          hook: p.script!.hook.map((b) => ({ id: b.id, text: byId.get(b.id)! })),
          chapters: p.script!.chapters.map((c, i) => ({ title: String(x.chapters?.[i]?.title || c.title), blocks: c.blocks.map((b) => ({ id: b.id, text: byId.get(b.id)! })) })),
          outro: p.script!.outro.map((b) => ({ id: b.id, text: byId.get(b.id)! })),
        }
        const sh = new Map<string, ModelJson>((Array.isArray(x.shots) ? x.shots : []).map((s: ModelJson) => [String(s?.blockId), s]))
        const shots: Shot[] = (p.shots ?? []).map((s) => ({ ...s, caption: String(sh.get(s.blockId)?.caption ?? s.caption).slice(0, 90), overlay: String(sh.get(s.blockId)?.overlay ?? s.overlay).slice(0, 220), sub: String(sh.get(s.blockId)?.sub ?? s.sub ?? '').slice(0, 80) }))
        const k = x.packaging ?? {}
        const packaging: Packaging = { ...p.packaging!, titles: (k.titles ?? []).map(String).slice(0, 3), description: String(k.description ?? ''), tags: (k.tags ?? []).map(String).slice(0, 15), thumbText: (k.thumbText ?? []).map(String).slice(0, 4) }
        if (!packaging.titles.length) packaging.titles = [script.title]
        if (!packaging.thumbText.length) packaging.thumbText = p.packaging!.thumbText
        return { script, shots, packaging }
      }, { maxTokens: Math.min(32000, 4000 + blocks.length * 160), temperature: 0.3, label: `Translating into ${v.language}` })
      Object.assign(v, r)
      this.save(p)
    }
    this.handoff('writer', 'narrator', v.language)
    v.voice = await this.record(p, this.allBlocks(v.script!), `voice_${code}`, v.voice ?? [], v.language, (x) => (v.voice = x))
    this.save(p)
    this.handoff('narrator', 'editor', v.language)
    await prepareBrowser((l) => this.setAgent('editor', 'thinking', l, p.id))
    await startServer({ p: projectsDir(), music: this.musicDir })
    const view = this.view(p, v)
    const sig: { cancel?: () => void } = {}
    this.renderCancel.set(p.id, sig)
    const r = await this.renderAll(p, view, `out/${code}`, sig, false)
    v.video = r.video
    v.shorts = r.shorts
    v.packaging = { ...v.packaging!, chapters: this.chapters(r.doc) }
    this.writeCaptions(view, r.doc, path.join(this.dir(p), 'out', code, 'captions.srt'))
    // Thumbnail with the translated words on the same picture.
    const photos = (p.assets ?? []).filter((a) => a.source !== 'none')
    const a = photos[0]
    await renderStillImage('thumb', thumbProps(a ? fileUrl('p', `${p.id}/${a.file}`) : undefined, v.packaging.thumbText[0] ?? ''), 0, path.join(this.dir(p), 'out', code, 'thumb_A.png'))
    this.writeUpload({ ...this.view(p, v) }, `out/${code}`)
  }

  // Edit timeline for DaVinci Resolve / Premiere Pro: the pictures, stills of the text cards, every voice line and
  // the music on their own tracks, the rendered video switched off on top for reference. Folder: export/.
  async exportEdit(id: string, language?: string): Promise<string> {
    const p0 = this.projects.get(id)
    if (!p0?.video || !p0.script) throw new FriendlyError('Finish the video first.')
    if (this.running.has(id)) throw new FriendlyError('Wait until the team has finished.')
    // A paid feature: the trial video carries the trial mark, its clips and voice in an edit timeline would not.
    if (p0.trial || id === trialProjectId()) throw new FriendlyError('This is in the full version.')
    if (this.canRun && !(await this.canRun(id))) throw new FriendlyError('Activate your licence first (Settings → Licence).')
    const ver = language && language !== p0.brief.language ? p0.versions?.[language] : undefined
    const p = ver?.status === 'done' ? this.view(p0, ver) : p0
    const root = this.dir(p0)
    const sub = ver ? `export/${langDir(ver.language)}` : 'export'
    const ex = path.join(root, sub)
    fs.mkdirSync(path.join(ex, 'pictures'), { recursive: true })
    fs.mkdirSync(path.join(ex, 'cards'), { recursive: true })
    this.running.add(id)
    try {
      await startServer({ p: projectsDir(), music: this.musicDir })
      await prepareBrowser((l) => this.setAgent('editor', 'thinking', l, p0.id))
      const doc = this.buildTimeline(p, false)
      const clips: XClip[] = []
      const amap = new Map((p.assets ?? []).map((a) => [a.blockId, a] as [string, Asset]))
      let k = 0
      for (const sc of doc.scenes) {
        k++
        this.setAgent('editor', 'thinking', `Export: scene ${k}/${doc.scenes.length}`, p0.id)
        const a = sc.blockId ? amap.get(sc.blockId) : undefined
        let file: string
        if (sc.type === 'photo' || sc.type === 'document' || sc.type === 'map') {
          // The picture itself (WebP is turned into PNG: Premiere does not open WebP).
          const own = a?.file ? path.join(root, a.file) : ''
          const src = own && fs.existsSync(own) ? own : ''
          if (!src) file = await this.cardStill(doc, sc, path.join(ex, 'cards', `scene_${String(k).padStart(3, '0')}.png`))
          else if (/\.webp$/i.test(src)) file = await toPng(src, path.join(ex, 'pictures', path.basename(src).replace(/\.webp$/i, '.png')))
          else file = src
        } else file = await this.cardStill(doc, sc, path.join(ex, 'cards', `scene_${String(k).padStart(3, '0')}.png`))
        const clip = a?.video && sc.type === 'photo' ? path.join(root, a.video) : ''
        if (clip && fs.existsSync(clip)) {
          // A stock video clip, repeated back to back when the line is longer than the clip (as in the rendered video).
          const len = Math.max(0.5, a!.seconds || (await mediaSeconds(clip)) || sc.dur)
          for (let at = 0; at < sc.dur - 0.02; at += len) clips.push({ kind: 'video', track: 1, file: clip, start: sc.at + at, dur: Math.min(len, sc.dur - at), srcDur: len, name: `${k} clip` })
        } else clips.push({ kind: 'video', track: 1, file, start: sc.at, dur: sc.dur, still: true, name: `${k} ${sc.type}` })
      }
      for (const v of doc.voice) {
        const blk = (p.voice ?? []).find((x) => v.src.endsWith('/' + x.file))
        if (blk) clips.push({ kind: 'audio', track: 1, file: path.join(root, blk.file), start: v.at, dur: v.dur, srcDur: v.dur })
      }
      if (p.music) {
        const music = path.join(ex, p.music.file)
        fs.copyFileSync(path.join(this.musicDir, p.music.file), music)
        const len = (await mediaSeconds(music)) || doc.total
        for (let at = 0; at < doc.total; at += len) clips.push({ kind: 'audio', track: 2, file: music, start: at, dur: Math.min(len, doc.total - at), srcDur: len, level: 0.16, name: 'music' })
      }
      const video = path.join(root, p.video!.file)
      clips.push({ kind: 'video', track: 2, file: video, start: 0, dur: doc.total, srcDur: doc.total, enabled: false, name: 'rendered video (reference)' })
      const name = (p.script!.title || p.name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'timeline'
      const xml = path.join(ex, `${name}.xml`)
      fs.writeFileSync(xml, buildXmeml({ name, fps: 30, width: 1920, height: 1080, total: doc.total, clips }))
      const srt = path.join(root, ver ? `out/${langDir(ver.language)}` : 'out', 'captions.srt')
      if (fs.existsSync(srt)) fs.copyFileSync(srt, path.join(ex, 'captions.srt'))
      fs.writeFileSync(path.join(ex, 'README.txt'), [
        `Edit timeline: ${name}.xml (1920x1080, 30 fps)`, '',
        'DaVinci Resolve: File → Import → Timeline…, pick the .xml file. Premiere Pro: File → Import…, pick the .xml file.',
        'Keep this folder and the project folder where they are: the timeline points to the pictures and voice files in them.', '',
        'Video 1: the pictures and stills of the text cards (titles, quotes, numbers, chapter cards).',
        'Video 2: the video the app rendered, switched off. Switch it on to compare.',
        'Audio 1: the narration, one clip per line. Audio 2: the music, already turned down under the voice.',
        'Captions: captions.srt (Resolve: File → Import → Subtitle; Premiere: File → Import).', '',
        'The camera moves, captions on pictures and the music ducking are not in the timeline: add them in your editor.',
        'Picture credits and licences: out/upload.txt in the project folder.', '',
      ].join('\n'))
      this.log(p0, 'editor', `Edit timeline exported: ${sub}/${name}.xml`)
      this.save(p0)
      return ex
    } finally {
      this.running.delete(id)
      this.setAgent('editor', 'idle', undefined, p0.id)
    }
  }

  // A still of a text scene (title, quote, number, chapter card, intro, end card) after its words are in.
  private async cardStill(doc: Timeline, sc: TScene, out: string): Promise<string> {
    const at = sc.at + Math.min(1.4, sc.dur * 0.6)
    await renderStillImage('doc', doc, Math.round(at * 30), out)
    return out
  }

  // Sources for a researcher model without web search: Wikipedia articles fetched by the app; quotes are kept only
  // when they really appear in the fetched text.
  // The page from brief.sourceUrl (paid "video from a link"): read once, kept in the project.
  private async mainSource(p: Project): Promise<MainSource | null> {
    const b = p.brief
    if (!b.sourceUrl || p.trial) return null
    if (p.mainSource) return p.mainSource
    this.setAgent('researcher', 'thinking', 'Reading the page', p.id)
    const f = await fetchPage(b.sourceUrl, this.signal(p))
    if (!f) throw new FriendlyError('Could not read the page at this link. Some sites block programs from reading them. Check that it opens without a login, or paste another page (Wikipedia always works).')
    p.mainSource = { title: f.title, url: f.url, publisher: f.publisher, text: f.text }
    if (b.topic === b.sourceUrl) {
      b.topic = f.title.slice(0, 300)
      p.name = f.title.slice(0, 80)
    }
    this.log(p, 'researcher', `Main source: ${f.title} (${f.url})`)
    this.save(p)
    return p.mainSource
  }

  private async researchFromWikipedia(p: Project): Promise<Research> {
    const b = p.brief
    const ang = p.chosenAngle!
    this.setAgent('researcher', 'thinking', 'Reading Wikipedia', p.id)
    const main = await this.mainSource(p)
    const wiki = await wikiSources([b.topic, ang.title, topicEntities(b.topic).slice(0, 2).join(' ')], b.language, this.signal(p), main ? 5 : 6)
    const found = main ? [{ id: 'S0', ...main }, ...wiki.filter((w) => w.url !== main.url)] : wiki
    if (found.length < 2) throw new FriendlyError('Wikipedia has too little about this topic. Name a specific person, place or event, or give Theo a web search model (Perplexity) in Settings.')
    const byId = new Map(found.map((f) => [f.id, f]))
    return this.ask(p, 'researcher', 'research', PROMPTS.researchText,
      `Video title: ${ang.title}\nAngle: ${ang.angle}\nTopic: ${b.topic}\nNarration language: ${b.language}\n\nARTICLES:\n${found.map((f) => `[${f.id}] ${f.title} (${f.url})\n${f.text}`).join('\n\n')}`,
      (v) => {
        const sources = (Array.isArray(v.sources) ? v.sources : []).map((s: ModelJson) => {
          const f = byId.get(String(s.id))
          if (!f) return null
          const hay = norm(f.text)
          const quotes = (s.quotes ?? []).map(String).filter((q: string) => norm(q).length > 10 && hay.includes(norm(q).slice(0, 60))).slice(0, 6)
          return { id: f.id, title: f.title, url: f.url, publisher: f.publisher, quotes, notes: String(s.notes ?? '') }
        }).filter(Boolean) as Research['sources']
        if (sources.length < 2) throw new Error('use at least 2 of the given articles, by their ids S1, S2…')
        const ids = new Set(sources.map((s) => s.id))
        const facts = (v.facts ?? []).map((f: ModelJson) => ({ fact: String(f.fact ?? ''), sourceId: String(f.sourceId ?? '') })).filter((f: ModelJson) => f.fact && ids.has(f.sourceId))
        return { summary: String(v.summary ?? ''), sources, facts } as Research
      }, { maxTokens: 6000, temperature: 0.2, label: 'Reading the articles' })
  }

  private normScript(v: ModelJson): Script {
    const blk = (arr: ModelJson[], prefix: string): ScriptBlock[] => (Array.isArray(arr) ? arr : []).map((x: ModelJson) => ({ id: '', text: String(x?.text ?? x ?? '').replace(/—/g, ',').trim() })).filter((x) => x.text).map((x, i) => ({ ...x, id: prefix + (i + 1) }))
    const s: Script = {
      title: String(v.title ?? ''),
      hook: blk(v.hook, 'h'),
      chapters: (Array.isArray(v.chapters) ? v.chapters : []).map((c: ModelJson, ci: number) => ({ title: String(c.title ?? `Chapter ${ci + 1}`), blocks: blk(c.blocks, `c${ci + 1}b`) })).filter((c: ModelJson) => c.blocks.length),
      outro: blk(v.outro, 'o'),
    }
    if (!s.hook.length || s.chapters.length < 1) throw new Error('script needs a hook and chapters')
    return s
  }

  private async findAsset(p: Project, s: Shot, used: Set<string>, manual: boolean): Promise<Asset> {
    const base = path.join(this.dir(p), 'assets')
    const none: Asset = { blockId: s.blockId, file: '', source: 'none', pageUrl: '', license: '', author: '', credit: '', ai: false }
    if (s.type !== 'illustration') {
      this.setAgent('archivist', 'thinking', manual ? 'Searching again' : 'Searching archives', p.id)
      // Queries from specific to broad: the storyboard query, its first words, then the video topic itself.
      const ents = topicEntities(p.brief.topic)
      const exact = [s.query, s.query.split(' ').slice(0, 3).join(' ')]
      const broad = [ents.slice(0, 2).join(' '), ents[0] ?? '', topicQuery(p.brief.topic)]
      const queries = [...new Set([...exact, ...broad].map((q) => q.trim()).filter((q) => q.length > 2))].slice(0, 5)
      for (const q of queries) {
        const isBroad = !exact.includes(q)
        const sigl = this.signal(p)
        if (sigl.aborted) throw new FriendlyError('Stopped.')
        const found = (await searchAll(q, isSpacey(p.brief.topic), sigl)).filter((c) => !used.has(c.pageUrl) && !used.has(c.full))
        // Keep only candidates whose title shares meaningful words with the query (catches "Gardner Symons" landscapes for
        // "George Symons"); the free team, with no vision check, needs two shared words (see titleMatches).
        let cands = found.filter((c) => c.source === 'nasa' || titleMatches(c.title, q, this.frugal())).slice(0, 5)
        if (!cands.length) continue
        let order: number[]
        const thumbs = await Promise.all(cands.map((c) => thumbData(c.thumb, sigl)))
        const ok = cands.map((_, i) => !!thumbs[i])
        cands = cands.filter((_, i) => ok[i])
        const data = thumbs.filter((t): t is string => !!t)
        order = cands.map((_, i) => i)
        const captions = new Map<number, string>()
        if (cands.length && this.frugal() && !isBroad) {
          // Without a vision check a modern stock clip could land on a historical line: the free team uses still images only.
          cands = cands.filter((c) => !c.video)
          if (!cands.length) continue
          order = [0] // free team: the best keyword match, captioned with its archive title (saves a vision request)
          // Archive titles are English: a video in another language shows the picture without a caption instead.
          if (p.brief.language === 'English') captions.set(0, cleanTitle(cands[0].title))
          else captions.set(0, '')
        } else if (cands.length) {
          try {
            const parts: Part[] = [{ type: 'text', text: `Shot type: ${s.type}. What the viewer should see: ${s.query}. Caption: ${s.caption}. Video topic: ${p.brief.topic}. Write the caption in ${p.brief.language}.${isBroad ? ' No exact match was found, so these come from a broader search: pick an image that clearly belongs to the video topic and suits this moment (the same ship, place, person, object or period), or 0 if none is related to the topic.' : ''} Candidates in order:` }]
            cands.forEach((c, i) => parts.push({ type: 'text', text: `Image ${i + 1}${c.video ? ' (VIDEO, modern stock clip)' : ''}: ${c.title}` }, { type: 'image_url', image_url: { url: data[i] } }))
            const pick = await this.ask(p, 'archivist', 'assets', PROMPTS.pickImage, parts, (v) => ({ best: Number(v.best ?? 0), caption: String(v.caption ?? '').slice(0, 80) }), { maxTokens: 400, temperature: 0, label: 'Looking at candidates', retries: 2, idleMs: 60000 })
            if (pick.best > 0 && pick.best <= cands.length) {
              order = [pick.best - 1]
              if (pick.caption) captions.set(pick.best - 1, pick.caption)
            } else order = []
          } catch (e) {
            if (sigl.aborted) throw e
            order = order.slice(0, 1) // vision unavailable: only the best keyword match, captioned with its archive title
            if (cands[0] && p.brief.language === 'English') captions.set(0, cleanTitle(cands[0].title))
            else captions.set(0, '')
          }
        }
        for (const i of order) {
          const c = cands[i]
          if (used.has(c.pageUrl)) continue
          used.add(c.pageUrl)
          used.add(c.full)
          const ext = c.full.toLowerCase().includes('.png') ? 'png' : 'jpg'
          const file = `assets/${s.blockId}.${ext}`
          if (c.video) {
            // A stock clip: the MP4 plus its still frame (thumbnails, the quality check and the export use the still).
            this.setAgent('archivist', 'thinking', 'Downloading a video clip', p.id)
            const still = await download(c.full, path.join(base, `${s.blockId}.jpg`), sigl)
            if (still && (await downloadVideo(c.video.url, path.join(base, `${s.blockId}.mp4`), sigl))) {
              if (captions.has(i)) s.caption = captions.get(i)!
              return { blockId: s.blockId, file: `assets/${s.blockId}.jpg`, video: `assets/${s.blockId}.mp4`, seconds: c.video.seconds, source: c.source, pageUrl: c.pageUrl, license: c.license, author: c.author, credit: `${c.author} · ${c.license}`.slice(0, 120), ai: false }
            }
            continue
          }
          if (await download(c.full, path.join(base, `${s.blockId}.${ext}`), sigl)) {
            // The caption describes the picture that is really on screen, so it changes only when a picture is used.
            if (captions.has(i)) s.caption = captions.get(i)!
            return { blockId: s.blockId, file, source: c.source, pageUrl: c.pageUrl, license: c.license, author: c.author, credit: `${c.author} · ${c.license}`.slice(0, 120), ai: false }
          }
        }
      }
    }
    // No real image: a clearly stylised illustration (needs at least $1 on the OpenRouter balance).
    // The artist can be off (the free team while OpenRouter has no free image model): then no request at all.
    if (this.noArt.has(p.id) || this.model('artist').model === NO_MODEL) return none
    try {
      this.budget(p)
      this.setAgent('artist', 'thinking', 'Drawing an illustration', p.id)
      const { model } = this.model('artist')
      const r = await image(model, `${s.query}. Style: ink and watercolour illustration, muted documentary palette, clearly a drawing, not a photograph, no text, no logos, 16:9.`, this.signal(p))
      this.cost(p, 'artist', 'assets', { usd: r.usd, model: r.model })
      const ext = r.png.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : r.png[0] === 0xff ? 'jpg' : 'png'
      const file = `assets/${s.blockId}.${ext}`
      fs.writeFileSync(path.join(base, `${s.blockId}.${ext}`), r.png)
      this.setAgent('artist', 'done', undefined, p.id)
      return { blockId: s.blockId, file, source: 'ai', pageUrl: '', license: 'AI illustration', author: 'AI', credit: 'AI illustration', ai: true }
    } catch (e) {
      if (this.signal(p).aborted) throw e
      const msg = (e as Error).message
      // Out of credits, or the model is gone from OpenRouter: say it once and stop trying for the rest of this stage.
      if (/credits|not available/i.test(msg)) this.noArt.add(p.id)
      this.log(p, 'artist', 'No illustration: ' + msg)
      this.setAgent('artist', 'idle', undefined, p.id)
      return none
    }
  }

  // Timeline for the renderer: one scene per voiced block, chapter cards between chapters.
  buildTimeline(p: Project, short: false | number): Timeline {
    return this.timeline(p, short)!
  }
  // short: false = the long video; 0 = the first Short (the opening); k = a Short from chapter k+1 (null if none).
  private timeline(p: Project, short: false | number): Timeline | null {
    const sc = p.script!
    if (short !== false && short > 0 && !sc.chapters[short]) return null
    const L = labelsFor(p.brief.language)
    const vmap = new Map((p.voice ?? []).map((v) => [v.blockId, v] as [string, VoiceClip]))
    const amap = new Map((p.assets ?? []).map((a) => [a.blockId, a] as [string, Asset]))
    const smap = new Map((p.shots ?? []).map((s) => [s.blockId, s] as [string, Shot]))
    const url = (a?: Asset): string | undefined => (a && a.file ? fileUrl('p', `${p.id}/${a.file}`) : undefined)
    const scenes: TScene[] = []
    const voice: TVoice[] = []
    // Shorts get word-by-word captions (Settings → Channel look). The long video gets them only when the brief asks
    // (paid option); YouTube's own captions always come from the .srt.
    const words: WordChunk[] = []
    // Channel look (Settings → Channel look): a logo sting before the long video, an end card after it.
    const br = getBrand()
    const brand = { accent: br.accent, font: br.font, channel: br.channel, logo: br.logo ? fileUrl('brand', br.logo) : undefined, corner: br.corner && !!br.logo }
    const intro = short === false && br.intro ? 2.2 : 0
    if (intro) scenes.push({ at: 0, dur: intro, type: 'intro', overlay: br.channel })
    let t = 0.4 + intro
    let n = 0
    // A line without its own picture reuses one of the video's real pictures (not the one just shown, no caption)
    // instead of an empty text card.
    const real = (p.assets ?? []).filter((x) => x.file && x.source !== 'none')
    let fill = 0
    let prevImg: string | undefined
    const seq = [...sc.hook, ...sc.chapters.flatMap((c) => c.blocks), ...sc.outro].map((b) => b.id)
    const nextImg = (id: string): string | undefined => url(amap.get(seq[seq.indexOf(id) + 1] ?? ''))
    const addBlock = (blk: ScriptBlock, first: boolean): void => {
      const v = vmap.get(blk.id)
      if (!v) return
      const shot = smap.get(blk.id)
      let a = amap.get(blk.id)
      let caption = first ? '' : shot?.caption ?? ''
      const card = shot?.type === 'quote' || shot?.type === 'stat'
      if (!first && !card && !a?.file && real.length) {
        for (let k = 0; k < real.length; k++) {
          const cand = real[(fill + k) % real.length]
          if ((url(cand) !== prevImg && url(cand) !== nextImg(blk.id)) || k === real.length - 1) {
            a = cand
            fill = (fill + k + 1) % real.length
            break
          }
        }
        caption = ''
      }
      const dur = v.duration + 0.45
      const type = first ? 'title' : card ? shot!.type : a?.file ? (shot?.type === 'illustration' || shot?.type === 'chapter' || !shot ? 'photo' : shot.type) : 'card'
      const img = url(a)
      if (img) prevImg = img
      const video = a?.video ? fileUrl('p', `${p.id}/${a.video}`) : undefined
      scenes.push({ at: first ? intro : t, dur: first ? dur + t - intro : dur, type, img, video, seconds: a?.seconds, caption, overlay: first ? firstTitle : type === 'card' ? shot?.caption || '' : shot?.overlay ?? '', sub: shot?.sub ?? '', credit: a?.credit ?? '', ai: !!a?.ai, aiLabel: L.ai, num: n++, blockId: blk.id })
      voice.push({ src: fileUrl('p', `${p.id}/${v.file}`), at: t, dur: v.duration, blockId: blk.id })
      if (short !== false ? br.words : !!p.brief.captions && this.paidProject(p)) words.push(...wordChunks(blk.text, LANG_CODE[p.brief.language] ?? 'en', t, v.duration))
      t += dur
    }
    let firstTitle = sc.title
    if (short !== false && short > 0) {
      // A Short from one chapter: its title on the first line, then the chapter up to about 40 seconds.
      const c = sc.chapters[short]
      firstTitle = c.title
      c.blocks.forEach((blk, i) => {
        if (t <= 38) addBlock(blk, i === 0)
      })
    } else sc.hook.forEach((blk, i) => addBlock(blk, i === 0))
    if (short !== false) {
      if (short === 0) {
        for (const c of sc.chapters) {
          for (const blk of c.blocks) {
            if (t > 38) break
            addBlock(blk, false)
          }
          if (t > 38) break
        }
      }
      if (!scenes.length) return null
      const total = t + 3.4
      return { title: firstTitle, total, scenes: extendLast(scenes, total), voice, words: words.length ? words : undefined, music: p.music ? { src: fileUrl('music', p.music.file), vol: 0.16 } : undefined, cta: L.cta, labels: L, brand }
    }
    sc.chapters.forEach((c, ci) => {
      const firstImg = amap.get(c.blocks[0]?.id)
      scenes.push({ at: t, dur: 2.6, type: 'chapter', overlay: c.title, num: ci + 1, img: url(firstImg), label: L.chapter })
      t += 2.6
      c.blocks.forEach((blk) => addBlock(blk, false))
    })
    sc.outro.forEach((blk) => addBlock(blk, false))
    if (br.outro) {
      // End card: 5 seconds with the channel name; YouTube end-screen elements can be placed over it in Studio.
      extendLast(scenes, t + 0.6)
      t += 0.6
      scenes.push({ at: t, dur: 5.4, type: 'endcard', overlay: br.channel, sub: L.sub })
      t += 5.4
      return { title: sc.title, total: t, scenes, voice, music: p.music ? { src: fileUrl('music', p.music.file), vol: 0.16 } : undefined, labels: L, brand }
    }
    const total = t + 1.8
    return { title: sc.title, total, scenes: extendLast(scenes, total), voice, music: p.music ? { src: fileUrl('music', p.music.file), vol: 0.16 } : undefined, labels: L, brand }
  }

  private chapters(doc: { scenes: TScene[] }): string {
    const out = ['00:00 ' + (doc.scenes.find((s) => s.type === 'title')?.overlay ?? doc.scenes[0]?.overlay ?? 'Intro')]
    for (const s of doc.scenes) if (s.type === 'chapter') out.push(`${mmss(s.at)} ${s.overlay}`)
    return out.join('\n')
  }

  private writeSources(p: Project): void {
    const r = p.research
    if (!r) return
    const md = `# Sources: ${p.chosenAngle?.title ?? p.name}\n\n${r.summary}\n\n${r.sources.map((s) => `## [${s.id}] ${s.title}\n${s.publisher}\n${s.url}\n\n${s.quotes.map((q) => '> ' + q).join('\n\n')}\n\n${s.notes}`).join('\n\n')}\n`
    fs.writeFileSync(path.join(this.dir(p), 'sources.md'), md)
  }

  private writeCaptions(p: Project, doc: { voice: TVoice[]; scenes: TScene[] }, out: string): void {
    const blocks = this.allBlocks(p.script!)
    const lines: string[] = []
    let k = 1
    doc.scenes.forEach((s) => {
      const blk = blocks.find((x) => x.id === s.blockId)
      // matched by block, not by time: the title scene starts before its voice (and later still with a channel intro)
      const v = doc.voice.find((x) => x.blockId === s.blockId)
      if (!blk || !v) return
      const parts = blk.text.split(/(?<=[.!?])\s+/).filter(Boolean)
      const totalLen = parts.reduce((n, x) => n + x.length, 0) || 1
      let t = v.at
      for (const x of parts) {
        const d = (v.dur * x.length) / totalLen
        lines.push(`${k++}\n${srt(t)} --> ${srt(Math.max(t + 0.3, t + d - 0.05))}\n${x}\n`)
        t += d
      }
    })
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, lines.join('\n'))
  }

  private writeUpload(p: Project, dir = 'out'): void {
    const k = p.packaging
    if (!k) return
    const credits = [...new Set((p.assets ?? []).filter((a) => a.source !== 'none' && !a.ai).map((a) => `${a.author} · ${a.license} · ${a.pageUrl.replace(/^https?:\/\/(www\.)?/, '')}`))]
    const txt = `TITLE OPTIONS\n${k.titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nDESCRIPTION\n${k.description}\n\nCHAPTERS\n${k.chapters}\n\nSOURCES\n${(p.research?.sources ?? []).map((s) => `- ${s.title}, ${s.publisher}: ${s.url}`).join('\n')}\n\nIMAGE CREDITS\n${credits.join('\n') || '-'}\n\nMUSIC\n${p.music?.credit ?? '-'}\n\nTAGS\n${k.tags.join(', ')}\n\nYOUTUBE STUDIO\nAI use (altered or synthetic content): ${k.aiUse ? 'YES: the video contains AI illustrations, labelled on screen.' : 'No realistic AI scenes. The narration voice is synthetic, which does not need the label.'}\nCaptions: upload ${dir}/captions.srt\n${k.xPost ? `\nX POST\n${k.xPost}\n` : ''}${k.linkedin ? `\nLINKEDIN POST\n${k.linkedin}\n` : ''}`
    fs.mkdirSync(path.join(this.dir(p), dir), { recursive: true })
    fs.writeFileSync(path.join(this.dir(p), dir, 'upload.txt'), txt)
  }
}

// Proper names in the topic ("Why the Titanic's lookouts had no binoculars" -> ["Titanic"]), most specific first.
function topicEntities(topic: string): string[] {
  // Capitalised words in any alphabet; question words at the start are in STOP, so the first word is kept
  // ("Chernobyl cleanup robots" keeps Chernobyl).
  const words = String(topic).replace(/['’]s\b/gu, '').split(/[^\p{L}\p{N}-]+/u).filter(Boolean)
  return [...new Set(words.filter((w) => /^\p{Lu}/u.test(w) && sig(w).length > 0))]
}
function topicQuery(topic: string): string {
  return sig(topic).slice(0, 3).join(' ')
}
async function thumbData(url: string, stop?: AbortSignal): Promise<string | null> {
  // Small JPEG preview for the vision model: big archive thumbnails (1-2 MB each) make the request stall.
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 20000)
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'SmartestCatAI/1.0 (desktop video tool)' }, signal: stop ? AbortSignal.any([ctl.signal, stop]) : ctl.signal })
    const type = r.headers.get('content-type') || ''
    if (!r.ok || !/image\/(jpeg|png|webp)/.test(type)) return null
    const buf = Buffer.from(await r.arrayBuffer())
    const img = nativeImage.createFromBuffer(buf)
    if (!img.isEmpty()) {
      const sz = img.getSize()
      const small = sz.width > 512 ? img.resize({ width: 512, quality: 'good' }) : img
      return 'data:image/jpeg;base64,' + small.toJPEG(78).toString('base64')
    }
    if (buf.length > 400_000) return null
    return `data:${type.split(';')[0]};base64,${buf.toString('base64')}`
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

function extendLast(scenes: TScene[], total: number): TScene[] {
  if (scenes.length) {
    const l = scenes[scenes.length - 1]
    l.dur = Math.max(l.dur, total - l.at)
  }
  return scenes
}
// One scene and one voice clip of the video timeline (the props of the "doc" and "short" templates, video/src/Doc.tsx).
// blockId ties a scene or clip back to its script line; the templates ignore it.
type TScene = { at: number; dur: number; type: string; img?: string; video?: string; seconds?: number; caption?: string; overlay?: string; sub?: string; credit?: string; ai?: boolean; num?: number; label?: string; aiLabel?: string; blockId?: string }
type TVoice = { src: string; at: number; dur: number; blockId?: string }
type Timeline = { title: string; total: number; scenes: TScene[]; voice: TVoice[]; words?: WordChunk[]; music?: { src: string; vol: number }; cta?: string; labels: { chapter: string; ai: string }; watermark?: string; brand?: { accent: string; font: string; channel: string; logo?: string; corner: boolean } }

// Thumbnail props with the channel look.
function thumbProps(img: string | undefined, text: string): object {
  const b = getBrand()
  return { img, text, accent: b.accent, font: b.font, logo: b.logo && b.corner ? fileUrl('brand', b.logo) : undefined }
}

export const LANG_CODE: Record<string, string> = { English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', French: 'fr', Italian: 'it', Russian: 'ru', Turkish: 'tr', Hindi: 'hi', Indonesian: 'id', Japanese: 'ja', Korean: 'ko' }
const langDir = (l: string): string => l.toLowerCase().replace(/[^a-z]/g, '')
const shortKey = (i: number): string => (i === 0 ? 'short' : 'short' + (i + 1))
// Piper voices speak one language each: pick the one for this language. Other providers' voices speak many.
function voiceFor(model: string, voice: string, language: string): string {
  if (!/^piper:/.test(model)) return voice
  return language
}

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((res, rej) => execFile(cmd, args, { windowsHide: true, timeout: 120000 }, (e, out) => (e ? rej(e) : res(String(out)))))
}
async function toPng(src: string, out: string): Promise<string> {
  if (!fs.existsSync(out)) await run(ffTool('ffmpeg'), ['-y', '-loglevel', 'error', '-i', src, out])
  return out
}
async function mediaSeconds(f: string): Promise<number> {
  try {
    return Number((await run(ffTool('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).trim()) || 0
  } catch {
    return 0
  }
}

const mmss = (s: number): string => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const srt = (s: number): string => {
  const ms = Math.max(0, Math.round(s * 1000))
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`
}
// Small fixes so the voice reads naturally.
function speakable(t: string): string {
  return t.replace(/—/g, ', ').replace(/\s+/g, ' ').trim()
}

