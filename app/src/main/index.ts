import { app, shell, BrowserWindow, ipcMain, dialog, Menu, session, powerSaveBlocker } from 'electron'
import { join } from 'path'
import fs from 'node:fs'
import path from 'node:path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { NO_MODEL, type Brief, type EngineEvent, type StageId } from '../shared/types'
import { AGENTS } from './agents'
import { Engine, STAGES, ONE_AT_A_TIME } from './engine'
import { publicSettings, update, projectsDir, trialProjectId, setTrialProject, trialUsedHere, markTrialUsedHere, trialDoneSent, markTrialDoneSent, installId, modelFor, brandDir, getUploadPost, getYtApiKey, getRadar, setRadar, getLessons, setLessons, ytGet } from './settings'
import { resolveChannel, channelVideos, findOutliers, RadarError } from './radar'
import { channelLessons } from './learn'
import { initUpdater, installUpdate, updateState, checkForUpdates } from './updater'
import { connect as ytConnect, disconnect as ytDisconnect, setOwnClient, uploadVideo, setThumbnail, type UploadMeta, myVideoStats } from './youtube'
import { listModels, balance, checkKey, voices, speech, presetFor, providerList, freeQuota, agentPlan, searchesWeb, isFreeModel, splitModel, chatJson, type ModelJson } from './ai'
import { estimateVideo, type AgentPlan } from './estimate'
import { PRESETS, resolvePreset, activePreset, FREE_FALLBACKS } from './presets'
import { writeWavBuffer } from './audio'
import { activate, recheck, licenseRequired, purchaseUrl, hwid } from './license'
import { askTrial, sendEvent, type Ident } from './funnel'
import { LICENSE_ENDPOINT } from './config'
import { startServer, fileUrl } from './server'
import { FriendlyError } from './ai'
import { installCrashLog, log, logDir } from './log'
import { initSupport, reportError, messageJson, sendMessage, askMaya, type DevMessage, type HelpTurn } from './support'
import { FAQ } from './guide'
import { Queue } from './queue'
import { piperState, installPiper, PIPER_VOICES } from './piper'
import { suggestions } from './topics'
import { postShort, type SocialPlatform } from './social'
import { socialCaption, parseCli } from './text'
import { PROMPTS } from './agents'

let win: BrowserWindow | null = null
let engine: Engine
let queue: Queue

// While the queue works or a project waits for the free limit to reset, Windows must not put the computer to sleep.
let awake = -1
function keepAwake(): void {
  const need = !!(queue?.busy() || engine?.waitingForQuota())
  if (need && awake < 0) awake = powerSaveBlocker.start('prevent-app-suspension')
  if (!need && awake >= 0) {
    powerSaveBlocker.stop(awake)
    awake = -1
  }
}

// Test and debug hooks (AGENT_STUDIO_SHOT, _AUTOTEST, _PROBE, window.__studio) work only in developer builds.
const DEBUG = !app.isPackaged

// One running copy only: two copies would write the same projects and settings at the same time.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()
else {
  installCrashLog((e) => void reportError('app', e instanceof Error ? e.message : String(e)))
  initSupport(() => win)
  app.on('second-instance', (_e, argv) => {
    runCli(argv)
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
}

// Topics given on the command line (by a script or an AI agent) go to the queue and start on autopilot.
// The first launch reads its own arguments once the queue exists; later launches pass them here and quit.
let cliPending: string[] | null = null
function runCli(argv: string[]): void {
  const cmd = parseCli(argv.slice(1))
  if (!cmd) return
  if (!queue) {
    cliPending = argv
    return
  }
  queue.add(cmd.topics, cmd.defaults)
  void queue.start().catch((e) => send({ type: 'toast', level: 'error', text: (e as Error).message }))
  send({ type: 'toast', level: 'info', text: `Added to the queue: ${cmd.topics.length}` })
}

const musicDir = (): string => (app.isPackaged ? path.join(process.resourcesPath, 'music') : path.join(app.getAppPath(), 'resources', 'music'))

let lastStatus = ''
let afterDone = false
function send(e: EngineEvent): void {
  // a stage that ended in an error: an automatic report (after the one-time question); the window already got a toast
  if (e.type === 'stage-error') return void reportError(e.stage, e.message, e.model)
  win?.webContents.send('engine', e)
  if (e.type === 'toast' && e.level === 'error') log('error', 'engine', e.text)
  if (DEBUG && process.env.AGENT_STUDIO_AUTOTEST && e.type === 'project') autotestStep(e.project)
}

// Automated end-to-end test: AGENT_STUDIO_AUTOTEST="topic" creates a project, approves every gate, and saves screenshots.
function snap(name: string): void {
  const dir = process.env.AGENT_STUDIO_AUTOTEST_DIR
  if (!dir || !win) return
  void win.webContents.capturePage().then((img) => fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG()))
}
function autotestStep(p: import('../shared/types').Project): void {
  const key = p.status + ':' + p.stages.map((s) => s.status[0]).join('')
  if (key === lastStatus) return
  lastStatus = key
  const review = p.stages.find((s) => s.status === 'review')
  const running = p.stages.find((s) => s.status === 'running')
  if (running) setTimeout(() => snap('run_' + running.id), 2500)
  if (p.status === 'review' && review) {
    setTimeout(() => snap('review_' + review.id), 2500)
    setTimeout(() => void engine.approve(p.id, review.id, review.id === 'angles' ? 0 : undefined).catch(() => {}), 5000)
  }
  if (p.status === 'done') {
    setTimeout(() => snap('done'), 2000)
    // AGENT_STUDIO_AUTOTEST_AFTER="Russian": also make that language version and export the edit timeline, then quit.
    const after = process.env.AGENT_STUDIO_AUTOTEST_AFTER
    if (after && !afterDone) {
      afterDone = true
      setTimeout(async () => {
        try {
          await engine.makeVersions(p.id, after.split(','))
          await engine.exportEdit(p.id)
          await engine.exportEdit(p.id, after.split(',')[0])
        } catch (e) {
          fs.writeFileSync(path.join(process.env.AGENT_STUDIO_AUTOTEST_DIR || '.', 'error.txt'), String((e as Error).stack))
        }
        snap('after')
        setTimeout(() => app.quit(), 3000)
      }, 3000)
      return
    }
    if (!after) setTimeout(() => app.quit(), 5000)
  }
  if (p.status === 'error') {
    fs.writeFileSync(path.join(process.env.AGENT_STUDIO_AUTOTEST_DIR || '.', 'error.txt'), JSON.stringify(p.stages.filter((s) => s.error), null, 1))
    setTimeout(() => snap('error'), 1500)
    setTimeout(() => app.quit(), 4000)
  }
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1480, height: 920, minWidth: 1180, minHeight: 760, show: false, autoHideMenuBar: true, backgroundColor: '#14171b', title: 'The Smartest Cat AI',
    icon,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false },
  })
  win.on('ready-to-show', () => win?.show())
  win.webContents.setWindowOpenHandler((d) => {
    if (/^https:\/\//.test(d.url)) void shell.openExternal(d.url)
    return { action: 'deny' }
  })
  // The window only ever shows the app itself: links open in the browser, never inside the app.
  win.webContents.on('will-navigate', (e, url) => {
    if (url === win?.webContents.getURL()) return
    e.preventDefault()
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
  })
  win.webContents.on('render-process-gone', (_e, d) => {
    log('error', 'renderer', d.reason)
    if (d.reason !== 'clean-exit') void reportError('window', 'Window closed unexpectedly: ' + d.reason)
  })
  if (!DEBUG) win.webContents.on('devtools-opened', () => win?.webContents.closeDevTools())
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else void win.loadFile(join(__dirname, '../renderer/index.html'))

  // Debug: AGENT_STUDIO_SHOT=<file.png> saves a screenshot after load and quits (used for automated UI checks).
  const shot = DEBUG ? process.env.AGENT_STUDIO_SHOT : undefined
  if (shot) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        if (process.env.AGENT_STUDIO_JS) {
          await win!.webContents.executeJavaScript(process.env.AGENT_STUDIO_JS).catch(() => {})
          await new Promise((r) => setTimeout(r, 900))
        }
        const img = await win!.webContents.capturePage()
        fs.writeFileSync(shot, img.toPNG())
        if (!process.env.AGENT_STUDIO_KEEP) app.quit()
      }, Number(process.env.AGENT_STUDIO_SHOT_DELAY || 3500))
    })
  }
}

// Free trial: without a licence the buyer may make exactly one short video (max 3 min, watermarked).
const licensed = async (): Promise<boolean> => !licenseRequired() || (await recheck()) === 'valid'
// Trial funnel (funnel.ts): the same hashed machine id as the licence check, so one trial per computer.
const ident = (): Ident => ({ hwid: hwid(), install: installId(), version: app.getVersion(), lang: publicSettings().uiLang })

function handlers(): void {
  // Arguments come from the renderer: each handler declares what it expects and checks what matters (pid() below).
  const h = <A extends unknown[]>(ch: string, fn: (...a: A) => unknown): void => {
    ipcMain.handle(ch, async (_e, ...args) => {
      try {
        return { ok: true, data: await fn(...(args as A)) }
      } catch (e) {
        if (!(e instanceof FriendlyError)) log('warn', ch, e)
        return { ok: false, error: (e as Error).message || String(e) }
      }
    })
  }
  // Every call that names a project must name a real one: an id like ".." must never reach a file path.
  const pid = (id: unknown): string => {
    if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id) || !engine.get(id)) throw new FriendlyError('Project not found.')
    return id
  }
  h('meta', () => ({ agents: AGENTS, stages: STAGES, version: app.getVersion(), licenseRequired: licenseRequired(), purchaseUrl: purchaseUrl(), debug: DEBUG, logDir: logDir() }))
  h('settings:get', () => publicSettings())
  h('settings:set', async (patch: Parameters<typeof update>[0]) => {
    const moving = patch && typeof patch.projectsDir === 'string' && patch.projectsDir !== projectsDir()
    if (moving && engine.list().some((p) => engine.isRunning(p.id))) throw new FriendlyError('Stop the running project first, then change the folder.')
    const s = update(patch)
    if (moving) {
      // New folder: the list now shows the projects that live there; the old ones stay on disk untouched.
      await startServer({ p: projectsDir(), music: musicDir() })
      engine.reload()
    }
    return s
  })
  h('logs:open', () => shell.openPath(logDir()))
  // Help panel: "Write to the developer" (preview = the exact JSON that is sent), Maya, and the FAQ shown without a key
  const devMsg = (m: Partial<Record<'message' | 'email' | 'chat' | 'projectId', unknown> & { attachLog: unknown }> | undefined): DevMessage => {
    const p = typeof m?.projectId === 'string' ? engine.get(m.projectId) : undefined
    const err = p?.stages.find((x) => x.status === 'error')
    return { message: String(m?.message ?? ''), email: String(m?.email ?? ''), attachLog: m?.attachLog !== false, chat: typeof m?.chat === 'string' ? m.chat : undefined, stage: err?.id, error: err?.error }
  }
  h('support:preview', (m: Parameters<typeof devMsg>[0]) => messageJson(devMsg(m)))
  h('support:send', (m: Parameters<typeof devMsg>[0]) => sendMessage(devMsg(m)))
  h('help:faq', () => FAQ)
  h('help:ask', (history: HelpTurn[], projectId?: string) => {
    const s = publicSettings()
    const p = typeof projectId === 'string' ? engine.get(projectId) : undefined
    const cur = p?.stages.find((x) => x.status === 'error') ?? p?.stages.find((x) => x.status !== 'done')
    const state = [
      `Version ${app.getVersion()}, licence ${s.license.status === 'valid' || s.license.status === 'dev' ? 'paid' : 'trial'}, interface language ${s.uiLang}`,
      'Providers with a key: ' + (Object.entries(s.providers).filter(([, v]) => v.hasKey).map(([k]) => k).join(', ') || 'none'),
      'Agent models: ' + AGENTS.filter((a) => a.usesModel).map((a) => `${a.name} (${a.role}) ${modelFor(a.id, a.defaultModel)}`).join('; '),
      p ? `Open project: status ${p.status}, stage ${cur?.id ?? 'none'} (${cur?.status ?? ''})${cur?.error ? ', error: ' + cur.error : ''}${p.resumeAt ? ', paused on the free limit until ' + new Date(p.resumeAt).toISOString() : ''}, spent $${p.spentUsd.toFixed(2)} of $${p.budgetUsd}` : 'No project open',
    ].join('\n')
    return askMaya(history, state, s.uiLang)
  })
  // Channel logo: copied into userData/brand, so the video still renders when the original file moves.
  h('brand:logo', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] })
    if (r.canceled || !r.filePaths[0]) return publicSettings()
    const src = r.filePaths[0]
    if (fs.statSync(src).size > 8 * 1024 * 1024) throw new FriendlyError('The logo file is too big (over 8 MB).')
    const ext = path.extname(src).toLowerCase().replace('.jpeg', '.jpg')
    fs.mkdirSync(brandDir(), { recursive: true })
    for (const f of fs.readdirSync(brandDir())) if (/^logo\./.test(f)) fs.unlinkSync(path.join(brandDir(), f))
    fs.copyFileSync(src, path.join(brandDir(), 'logo' + ext))
    return update({ brand: { logo: 'logo' + ext } })
  })
  h('brand:logoUrl', async () => {
    const b = publicSettings().brand
    if (!b.logo) return ''
    await startServer({ brand: brandDir() })
    return fileUrl('brand', b.logo) + '?v=' + fs.statSync(path.join(brandDir(), b.logo)).mtimeMs
  })
  h('key:check', (key: string, provider?: string) => checkKey(key, provider))
  h('models', (provider?: string) => listModels(provider))
  h('providers', () => providerList())
  h('voices', (model: string) => voices(model))
  // Short sample of a voice, returned as a WAV data URL for the renderer to play.
  h('voice:preview', async (model: string, voice: string, text: string) => {
    const r = await speech(model, voice, text.slice(0, 200))
    return 'data:audio/wav;base64,' + writeWavBuffer(r.pcm).toString('base64')
  })
  // One provider for the whole team: picks a model per agent from that provider's list.
  h('provider:preset', async (provider: string) => {
    const models = await presetFor(provider, AGENTS)
    const patch: Parameters<typeof update>[0] = { models }
    if (models.narrator) {
      const v = await voices(models.narrator).catch(() => [])
      if (v.length) patch.voice = v[0].id
    } else if (provider === 'openrouter') patch.voice = 'bram'
    const s = update(patch)
    return { settings: s, changed: Object.keys(models).filter((k) => models[k]) }
  })
  // Cost and requests of a video before it starts, for the current team.
  h('estimate', async (b: { minutes?: number; makeShort?: boolean; shorts?: number }) => {
    const plan: Partial<Record<string, AgentPlan>> = {}
    // An agent switched off (NO_MODEL) makes no requests and costs nothing.
    for (const a of AGENTS.filter((x) => x.usesModel)) if (modelFor(a.id, a.defaultModel) !== NO_MODEL) plan[a.id] = await agentPlan(modelFor(a.id, a.defaultModel))
    const m = (id: string): string => modelFor(id as never, AGENTS.find((a) => a.id === id)!.defaultModel)
    return estimateVideo({
      minutes: Math.min(30, Math.max(1, Number(b?.minutes) || 6)), shorts: b?.makeShort ? Number(b.shorts) || 1 : 0,
      webResearch: searchesWeb(m('researcher')), frugal: isFreeModel(m('producer')), localVoice: splitModel(m('narrator')).p.id === 'piper', plan,
    })
  })
  // Topic finder, step 1: YouTube search suggestions (free, about a second).
  h('topics:find', async (seed: string, language: string) => {
    const t0 = Date.now()
    log('info', 'topics', `find (${language})`)
    const searches = await suggestions(String(seed ?? ''), String(language || 'English'))
    log('info', 'topics', `${searches.length} searches in ${Date.now() - t0} ms`)
    if (!searches.length) throw new FriendlyError('YouTube has no search suggestions for this word. Try a shorter or more common word.')
    return searches
  })
  // Step 2: the producer turns the most searched phrases into video topics (one request; free models can take a minute).
  h('topics:ideas', async (seed: string, language: string, searches: { q: string; score: number }[]) => {
    const missing = engine.preflight()
    if (missing) throw new FriendlyError(missing)
    const prod = AGENTS.find((a) => a.id === 'producer')!
    const m = modelFor('producer', prod.defaultModel)
    const list = (Array.isArray(searches) ? searches : []).slice(0, 40).map((x) => `${String(x.q).slice(0, 120)} (${Number(x.score) || 0})`).join(String.fromCharCode(10))
    send({ type: 'agent', agent: 'producer', state: 'thinking', label: 'Finding topics' })
    const t0 = Date.now()
    try {
      return await chatJson({ model: m, fallbacks: isFreeModel(m) ? FREE_FALLBACKS.text ?? [] : prod.fallbacks, system: PROMPTS.topics, user: `Narration language: ${String(language || 'English')}
Seed word: ${String(seed ?? '').slice(0, 80)}

SEARCHES (score):
${list}`, maxTokens: 2000, temperature: 0.6, retries: 3 },
        (v) => (Array.isArray(v.ideas) ? v.ideas : []).map((i: ModelJson) => ({ topic: String(i.topic ?? '').trim().slice(0, 200), why: String(i.why ?? ''), searches: (i.searches ?? []).map(String).slice(0, 3) })).filter((i: { topic: string }) => i.topic.length >= 8),
        () => {})
    } finally {
      log('info', 'topics', `ideas from ${m} in ${Date.now() - t0} ms`)
      send({ type: 'agent', agent: 'producer', state: 'idle' })
    }
  })
  // Free voice on this computer (Piper): which voices are downloaded, and download one (engine + voice).
  h('piper:state', () => ({ ...piperState(), list: PIPER_VOICES.map(({ language, speaker, licence, bytes }) => ({ language, speaker, licence, mb: Math.round(bytes / 1e6) })) }))
  h('piper:install', async (language: string) => {
    // Progress as a toast every 25% (the download is 85-135 MB the first time).
    let last = -1
    await installPiper(String(language), (label, f) => {
      const step = Math.floor(f * 4)
      if (step === last) return
      last = step
      send({ type: 'toast', level: 'info', text: `Downloading ${label}: ${step * 25}%` })
    })
    return piperState()
  })
  h('balance', () => balance())
  h('freeQuota', () => freeQuota())
  // Ready-made teams (free / cheap / best quality).
  h('presets', () => {
    const cur = Object.fromEntries(AGENTS.map((a) => [a.id, modelFor(a.id, '')]))
    return { list: PRESETS.map(({ id, name, description }) => ({ id, name, description })), active: activePreset(cur, AGENTS) }
  })
  h('preset:apply', async (id: string) => {
    const r = await resolvePreset(String(id), AGENTS)
    return { settings: update({ models: r.models, voice: r.voice }), replaced: r.replaced }
  })
  h('license:activate', (key: string) => activate(key))
  h('license:check', () => recheck())
  h('projects', () => engine.list())
  // Queue of topics (autopilot). Needs a licence: the trial is one video.
  h('queue:get', () => queue.state())
  h('queue:add', (topics: string[], defaults: Parameters<typeof queue.add>[1]) => queue.add(Array.isArray(topics) ? topics : [], defaults))
  h('queue:defaults', (d) => queue.setDefaults(d ?? {}))
  h('queue:remove', (id: string) => queue.remove(String(id)))
  h('queue:clear', () => queue.clearFinished())
  h('queue:start', () => queue.start())
  h('queue:pause', () => queue.pause())
  h('project:create', async (brief: Brief, budget: number) => {
    if (await licensed()) return engine.create(brief, budget)
    if (trialProjectId()) throw new FriendlyError('The free trial video is already made. Buy a licence to make more videos.')
    // One free trial video per computer: a reinstall or deleted settings do not give a second one.
    if (trialUsedHere() || !(await askTrial(LICENSE_ENDPOINT, ident()))) {
      markTrialUsedHere()
      send({ type: 'settings', settings: publicSettings() })
      throw new FriendlyError('The free trial video is already made. Buy a licence to make more videos.')
    }
    const p = engine.create({ ...brief, sourceUrl: undefined, captions: undefined, minutes: Math.min(3, Number(brief.minutes) || 2) }, budget, true)
    setTrialProject(p.id)
    return p
  })
  h('project:start', async (raw: unknown) => {
    const id = pid(raw)
    if (!(await licensed()) && id !== trialProjectId()) throw new FriendlyError('Activate your licence first (Settings → Licence).')
    if (engine.busyWithOther(id)) throw new FriendlyError(ONE_AT_A_TIME)
    const missing = engine.preflight()
    if (missing) throw new FriendlyError(missing)
    void engine.start(id)
  })
  h('update:state', () => updateState())
  h('update:install', () => installUpdate())
  h('update:check', () => checkForUpdates())
  h('youtube:connect', () => ytConnect())
  h('youtube:disconnect', () => ytDisconnect())
  h('youtube:client', (id: string, secret: string) => setOwnClient(id, secret))
  h('youtube:defaults', (id: string, language?: string) => engine.youtubeDefaults(pid(id), language ? String(language) : undefined))
  // which: 'video', 'short', 'short2'…'short5'; language: a finished language version (or the original)
  h('youtube:upload', async (id: string, which: string, meta: UploadMeta, language?: string) => {
    pid(id)
    if (!/^(video|short[2-5]?)$/.test(String(which))) throw new FriendlyError('Unknown video.')
    const lang = language ? String(language) : undefined
    const file = engine.mediaFile(id, which, lang)
    const key = lang ? `${which}:${lang}` : which
    const ev = (e: Omit<Extract<EngineEvent, { type: 'youtube' }>, 'type' | 'projectId' | 'which'>): void => send({ type: 'youtube', projectId: id, which: key, ...e })
    try {
      ev({ stage: 'upload', progress: 0 })
      const vid = await uploadVideo(file, meta, (f) => ev({ stage: 'upload', progress: f }))
      const url = which === 'video' ? `https://youtu.be/${vid}` : `https://youtube.com/shorts/${vid}`
      let message: string | undefined
      if (which === 'video') {
        ev({ stage: 'thumbnail', progress: 1 })
        try { message = (await setThumbnail(vid, engine.mediaFile(id, 'thumb', lang))) ?? undefined } catch { /* no thumbnail */ }
      }
      engine.setYoutube(id, which, url, lang)
      ev({ stage: 'done', progress: 1, url, message })
      return { url, message }
    } catch (e) {
      ev({ stage: 'error', message: (e as Error).message })
      throw e
    }
  })
  const stageOk = (s: unknown): StageId => {
    if (!STAGES.some((x) => x.id === s)) throw new FriendlyError('Unknown stage.')
    return s as StageId
  }
  // Stop also cancels a TikTok/Instagram post of that project that is still uploading or waiting for its status.
  const socialAborts = new Map<string, AbortController>()
  h('project:stop', (raw: unknown) => {
    // checked first: with no post in flight the loop below never ran pid(), so any id reached engine.stop
    const id = pid(raw)
    for (const [k, c] of socialAborts) if (k.startsWith(id + ':')) c.abort()
    engine.stop(id)
  })
  // The skill file for AI agents (Claude Code and others): shown in Explorer so the buyer can copy it to their agent.
  h('agentSkill:show', () => {
    const f = app.isPackaged ? path.join(process.resourcesPath, 'agent-skill', 'SKILL.md') : path.join(app.getAppPath(), 'resources', 'agent-skill', 'SKILL.md')
    if (!fs.existsSync(f)) throw new FriendlyError('The agent skill file is missing. Reinstall the app.')
    shell.showItemInFolder(f)
  })
  // A Short to TikTok and/or Instagram Reels through Upload-Post. Progress comes as 'social' events.
  h('social:post', async (id: string, which: string, platforms: string[], caption?: string, language?: string) => {
    pid(id)
    if (!/^short[2-5]?$/.test(String(which))) throw new FriendlyError('Only Shorts can be posted to TikTok and Instagram.')
    const pls = (Array.isArray(platforms) ? platforms : []).filter((x): x is SocialPlatform => x === 'tiktok' || x === 'instagram')
    const lang = language ? String(language) : undefined
    const d = engine.youtubeDefaults(id, lang)
    const title = d.shorts.find((x) => x.which === which)?.title ?? d.titles[0] ?? ''
    const text = typeof caption === 'string' && caption.trim() ? caption.trim() : socialCaption(title, d.tags)
    const key = (lang ? `${which}:${lang}` : which)
    const ev = (state: string, extra: object = {}): void => send({ type: 'social', projectId: id, which: key, state, ...extra })
    const up = getUploadPost()
    // one controller per post (several Shorts of one project may be posting at the same time)
    const ctl = new AbortController()
    const slot = `${id}:${key}:${Date.now()}`
    socialAborts.set(slot, ctl)
    try {
      const res = await postShort({ key: up.key, user: up.user, file: engine.mediaFile(id, which, lang), caption: text, platforms: pls, onState: (st) => ev(st), signal: ctl.signal })
      for (const r of res) if (r.ok) engine.setSocial(id, which, r.platform, r.url || 'posted', lang)
      ev('done', { results: res })
      return res
    } catch (e) {
      ev('error', { message: (e as Error).message })
      throw e
    } finally {
      socialAborts.delete(slot)
    }
  })
  // The finished video in other narration languages (runs in the background; errors come as toasts).
  h('project:versions', (id, langs: string[]) => {
    engine.makeVersions(pid(id), Array.isArray(langs) ? langs : []).catch((e) => send({ type: 'toast', level: 'error', text: (e as Error).message }))
  })
  h('project:approve', (id, stage, payload) => engine.approve(pid(id), stageOk(stage), payload))
  h('project:redo', (id, stage) => engine.redo(pid(id), stageOk(stage)))
  h('project:budget', (id: unknown, usd: unknown) => engine.setBudget(pid(id), Number(usd)))
  h('project:delete', (id) => engine.remove(pid(id)))
  // Paid licence only: lock a block, or redo one block or one scene with an instruction.
  const paidOnly = async (): Promise<void> => {
    if (!(await licensed())) throw new FriendlyError('This is in the full version.')
  }
  h('project:lock', async (id, blockId, on) => (await paidOnly(), engine.setLock(pid(id), String(blockId), !!on)))
  h('project:redoBlock', async (id, blockId, text) => (await paidOnly(), engine.redoBlock(pid(id), String(blockId), String(text ?? ''))))
  h('project:redoShot', async (id, blockId, text) => (await paidOnly(), engine.redoShot(pid(id), String(blockId), String(text ?? ''))))
  // Topic radar (paid): competitor channels, their outlier videos, and an own topic from one of them.
  const radarKey = async (): Promise<string> => {
    await paidOnly()
    const key = getYtApiKey()
    if (!key) throw new FriendlyError('Add your YouTube Data API key first.')
    return key
  }
  const radarSafe = async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn()
    } catch (e) {
      throw e instanceof RadarError ? new FriendlyError(e.message) : e
    }
  }
  h('radar:add', async (url) => {
    const key = await radarKey()
    if (getRadar().length >= 20) throw new FriendlyError('The radar watches up to 20 channels. Remove one first.')
    const c = await radarSafe(() => resolveChannel(String(url ?? ''), key))
    setRadar([...getRadar().filter((x) => x.id !== c.id), c])
    return publicSettings()
  })
  h('radar:remove', async (id) => {
    await paidOnly()
    setRadar(getRadar().filter((x) => x.id !== String(id)))
    return publicSettings()
  })
  h('radar:scan', async () => {
    const key = await radarKey()
    const all: Parameters<typeof findOutliers>[0] = []
    for (const ch of getRadar()) all.push(...(await radarSafe(() => channelVideos(ch, key))))
    return { videos: all.length, outliers: findOutliers(all).slice(0, 40) }
  })
  // Learn from your channel (paid): read the buyer's own uploads; Maya uses the summary for angles.
  h('learn:allow', async () => {
    await paidOnly()
    await ytConnect(true)
    return publicSettings()
  })
  h('learn:scan', async () => {
    await paidOnly()
    if (!ytGet().refresh) throw new FriendlyError('Connect your YouTube channel first (Settings → YouTube).')
    const { stats } = await myVideoStats()
    const l = channelLessons(stats)
    if (l.videos < 3) throw new FriendlyError('Your channel needs at least 3 long videos older than 3 days to learn from.')
    setLessons({ ...l, use: getLessons()?.use ?? true })
    return publicSettings()
  })
  h('learn:use', async (on) => {
    await paidOnly()
    const l = getLessons()
    if (l) setLessons({ ...l, use: !!on })
    return publicSettings()
  })
  h('radar:idea', async (v: { title?: string; channel?: string; views?: number; median?: number }, language: string) => {
    await paidOnly()
    const missing = engine.preflight()
    if (missing) throw new FriendlyError(missing)
    const prod = AGENTS.find((a) => a.id === 'producer')!
    const m = modelFor('producer', prod.defaultModel)
    send({ type: 'agent', agent: 'producer', state: 'thinking', label: 'Finding topics' })
    try {
      return await chatJson({ model: m, fallbacks: isFreeModel(m) ? FREE_FALLBACKS.text ?? [] : prod.fallbacks, system: PROMPTS.radar,
        user: `Narration language: ${String(language || 'English')}
Competitor video: ${String(v?.title ?? '').slice(0, 200)}
Channel: ${String(v?.channel ?? '').slice(0, 100)}
Views: ${Number(v?.views) || 0} (the channel's median is ${Number(v?.median) || 0})`,
        maxTokens: 600, temperature: 0.7, retries: 3 },
      (x) => {
        const topic = String(x.topic ?? '').trim().slice(0, 200)
        if (topic.length < 8) throw new Error('no topic')
        return { topic, why: String(x.why ?? '').slice(0, 300) }
      }, () => {})
    } finally {
      send({ type: 'agent', agent: 'producer', state: 'idle' })
    }
  })
  h('project:replaceAsset', (id, blockId, query, ai) => engine.replaceAsset(pid(id), String(blockId), String(query ?? ''), !!ai))
  h('project:open', (id) => shell.openPath(engine.dir(pid(id))))
  h('project:export', async (id, language?: string) => {
    const dir = await engine.exportEdit(pid(id), language ? String(language) : undefined)
    void shell.openPath(dir)
    return dir
  })
  h('project:fileUrl', async (id, rel) => {
    pid(id)
    const r = String(rel ?? '')
    if (!r || path.isAbsolute(r) || r.split(/[\\/]/).includes('..')) throw new FriendlyError('File not found.')
    await startServer({ p: projectsDir(), music: musicDir() })
    return fileUrl('p', `${id}/${r}`)
  })
  // Cost card (paid feature): the renderer draws it, main writes it, always to out/cost_card.png of that project.
  h('project:saveCard', async (id, png) => {
    if (!(await licensed())) throw new FriendlyError('Activate your licence first (Settings → Licence).')
    const b64 = String(png ?? '').replace(/^data:image\/png;base64,/, '')
    if (!b64.startsWith('iVBORw0KGgo') || b64.length > 12_000_000) throw new FriendlyError('Could not save the card.')
    const out = path.join(engine.dir(pid(id)), 'out')
    fs.mkdirSync(out, { recursive: true })
    const file = path.join(out, 'cost_card.png')
    fs.writeFileSync(file, Buffer.from(b64, 'base64'))
    void shell.showItemInFolder(file)
    return file
  })
  h('pickFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'] })
    return r.canceled ? null : r.filePaths[0]
  })
  h('openExternal', (url: string) => (/^https:\/\//.test(url) ? shell.openExternal(url) : null))
}

app.whenReady().then(async () => {
  if (!gotLock) return
  if (DEBUG && process.env.AGENT_STUDIO_PROBE) {
    const { chat } = await import('./ai')
    try {
      const r = await chat({ model: 'perplexity/sonar', fallbacks: ['perplexity/sonar-pro'], system: 'Answer with JSON only: {"sources":[{"title":"","url":""}]}', user: 'Six sources about Titanic lookout binoculars.', maxTokens: 6000, temperature: 0.2 })
      console.error('[probe ok]', r.text.length, r.usd)
    } catch (e) {
      console.error('[probe err]', (e as Error).message)
    }
    app.quit()
    return
  }
  electronApp.setAppUserModelId('ai.thesmartestcat.app')
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))
  // No application menu in the shipped app: its hidden View menu would open the developer tools (Ctrl+Shift+I).
  if (!DEBUG) Menu.setApplicationMenu(null)
  // The page never needs the camera, microphone, location or notifications.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'clipboard-sanitized-write'))
  await startServer({ p: projectsDir(), music: musicDir(), brand: brandDir() })
  engine = new Engine(send, musicDir())
  queue = new Queue(engine, (q) => {
    send({ type: 'queue', queue: q })
    keepAwake()
  }, licensed)
  engine.canRun = async (id) => (await licensed()) || id === trialProjectId()
  engine.onSettled = (p): void => {
    keepAwake()
    if ((p.trial || p.id === trialProjectId()) && p.video && !trialDoneSent()) {
      markTrialDoneSent()
      void sendEvent(LICENSE_ENDPOINT, ident(), 'trial_done')
    }
    queue.tick().catch((e) => send({ type: 'toast', level: 'error', text: (e as Error).message }))
  }
  handlers()
  createWindow()
  initUpdater(send)
  // Trial funnel: this computer started the app. The answer says whether its free trial was already used.
  void sendEvent(LICENSE_ENDPOINT, ident(), 'app_start').then((r) => {
    if (r?.trialUsed && !trialProjectId() && !trialUsedHere()) {
      markTrialUsedHere()
      send({ type: 'settings', settings: publicSettings() })
    }
  })
  // Command line topics (see runCli) once the window can show the toast.
  win!.webContents.once('did-finish-load', () => setTimeout(() => runCli(cliPending ?? process.argv), 1500))
  if (DEBUG && process.env.AGENT_STUDIO_AUTOTEST) {
    win!.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        const prev = process.env.AGENT_STUDIO_AUTOTEST_RESUME ? engine.list()[0] : undefined
        if (prev && process.env.AGENT_STUDIO_AUTOTEST_REDO) return void engine.redo(prev.id, process.env.AGENT_STUDIO_AUTOTEST_REDO as import('../shared/types').StageId)
        if (prev) return void engine.start(prev.id)
        // AGENT_STUDIO_AUTOTEST_QUEUE=1: the same test through the queue (autopilot, no review gates).
        if (process.env.AGENT_STUDIO_AUTOTEST_QUEUE) {
          queue.add([process.env.AGENT_STUDIO_AUTOTEST!], { minutes: Number(process.env.AGENT_STUDIO_AUTOTEST_MIN || 1), language: process.env.AGENT_STUDIO_AUTOTEST_LANG || 'English', makeShort: true, shorts: Number(process.env.AGENT_STUDIO_AUTOTEST_SHORTS || 1), budget: Number(process.env.AGENT_STUDIO_AUTOTEST_BUDGET || 0.25) })
          return void queue.start().catch((e) => fs.writeFileSync(path.join(process.env.AGENT_STUDIO_AUTOTEST_DIR || '.', 'error.txt'), String(e)))
        }
        const p = engine.create({ topic: process.env.AGENT_STUDIO_AUTOTEST!, minutes: Number(process.env.AGENT_STUDIO_AUTOTEST_MIN || 1), language: 'English', audience: 'Curious adults', tone: 'Calm documentary', format: 'documentary', makeShort: true, voice: 'bram' }, Number(process.env.AGENT_STUDIO_AUTOTEST_BUDGET || 0.25))
        void engine.start(p.id)
      }, 2500)
    })
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  for (const p of engine?.list() ?? []) engine.stop(p.id)
  app.quit()
})
