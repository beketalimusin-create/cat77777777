// Types shared by the main process (engine) and the renderer (UI).

export type AgentId =
  | 'producer' | 'researcher' | 'writer' | 'factchecker' | 'storyboarder' | 'archivist'
  | 'artist' | 'narrator' | 'sound' | 'editor' | 'inspector' | 'packager'

export type AgentState = 'idle' | 'thinking' | 'waiting' | 'done' | 'error'

export interface AgentInfo {
  id: AgentId
  name: string          // character name shown on the desk
  role: string          // job title
  description: string
  usesModel: boolean    // false = local code (sound, editor)
  defaultModel: string
  fallbacks: string[]
  kind: 'text' | 'search' | 'vision' | 'image' | 'speech' | 'local'
  look: { skin: string; hair: string; shirt: string; accent: string; hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'curly'; glasses?: boolean }
}

export type StageId =
  | 'angles' | 'research' | 'script' | 'factcheck' | 'shotlist' | 'assets'
  | 'voice' | 'render' | 'inspect' | 'package'

export type StageStatus = 'pending' | 'running' | 'review' | 'done' | 'error' | 'stale'

export interface StageState {
  id: StageId
  status: StageStatus
  agent: AgentId
  attempt: number
  error?: string
  startedAt?: number
  finishedAt?: number
}

export interface Brief {
  topic: string
  minutes: number          // target length of the long video
  language: string         // narration language, e.g. "English"
  audience: string
  tone: string
  format: 'documentary'
  makeShort: boolean
  shorts?: number          // how many Shorts to cut (1-5), when makeShort
  voice: string
  auto?: boolean           // autopilot (queue): the team approves its own reviews
  sourceUrl?: string       // paid: a page the video is built on (video from a link)
  captions?: boolean       // paid: word-by-word captions burned into the long video too (off by default)
}

export interface MainSource { title: string; url: string; publisher: string; text: string }

export interface Angle { title: string; angle: string; why: string }

export interface Source { id: string; title: string; url: string; publisher: string; quotes: string[]; notes: string }

export interface Research { summary: string; sources: Source[]; facts: { fact: string; sourceId: string }[] }

export interface ScriptBlock { id: string; text: string }
export interface Chapter { title: string; blocks: ScriptBlock[] }
export interface Script { title: string; hook: ScriptBlock[]; chapters: Chapter[]; outro: ScriptBlock[] }

export interface FactIssue { blockId: string; claim: string; problem: string; fix: string }

export type SceneType = 'photo' | 'document' | 'quote' | 'map' | 'stat' | 'chapter' | 'title' | 'illustration'

export interface Shot {
  blockId: string
  type: SceneType
  query: string           // what to search for (photo/document/map) or prompt (illustration)
  caption: string         // small text on screen
  overlay: string         // big words on screen (quote text, stat number, chapter title)
  sub?: string            // secondary line (who said it, unit, date)
}

export interface Asset {
  blockId: string
  file: string            // relative to project dir, e.g. assets/b03.jpg
  source: 'wikimedia' | 'openverse' | 'nasa' | 'pexels' | 'pixabay' | 'ai' | 'none'
  pageUrl: string
  license: string
  author: string
  credit: string          // ready-to-print credit line
  ai: boolean
  video?: string          // stock video clip (assets/b03.mp4); `file` is then its still frame, used for thumbnails and checks
  seconds?: number        // length of the clip
}

export interface VoiceClip { blockId: string; file: string; duration: number }

export interface Packaging {
  titles: string[]
  description: string
  tags: string[]
  thumbText: string[]
  chapters: string        // YouTube chapters text
  aiUse: boolean
  xPost?: string          // paid licence only: a post for X
  linkedin?: string       // paid licence only: a post for LinkedIn
}

export interface CostEntry { agent: AgentId; model: string; usd: number; tokensIn: number; tokensOut: number; at: number; stage: StageId }

export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  mainSource?: MainSource   // the page from brief.sourceUrl, read once
  locked?: string[]         // paid licence only: block ids the user locked; no redo or review changes them
  brief: Brief
  stages: StageState[]
  budgetUsd: number
  spentUsd: number
  costs: CostEntry[]
  angles?: Angle[]
  chosenAngle?: Angle
  research?: Research
  script?: Script
  factIssues?: FactIssue[]
  shots?: Shot[]
  assets?: Asset[]
  voice?: VoiceClip[]
  music?: { file: string; credit: string }
  video?: { file: string; duration: number }
  short?: { file: string; duration: number }
  shorts?: { file: string; duration: number; title: string }[]   // every Short; shorts[0] is the same as short
  versions?: Record<string, LangVersion>   // the same video in other narration languages, key = language name
  resumeAt?: number        // free daily limit used up: the team continues by itself at this time
  thumbs?: string[]
  packaging?: Packaging
  inspectNotes?: string[]
  status: 'running' | 'paused' | 'review' | 'done' | 'error' | 'idle'
  trial?: boolean          // made in the free trial: short, with a watermark
  youtube?: Record<string, string>   // watch URLs after upload: video, short, short2…, video:Spanish…
  social?: Record<string, string>    // TikTok / Instagram posts: 'short:tiktok', 'short2:instagram:Spanish' -> URL or 'posted'
  log: { at: number; agent: AgentId | 'system'; text: string }[]
}

export interface LangVersion {
  language: string
  status: 'running' | 'done' | 'error'
  error?: string
  script?: Script
  shots?: Shot[]
  packaging?: Packaging
  voice?: VoiceClip[]
  video?: { file: string; duration: number }
  shorts?: { file: string; duration: number; title: string }[]
}

export interface QueueItem { id: string; topic: string; projectId?: string; status: 'waiting' | 'working' | 'done' | 'error'; error?: string }
export interface QueueDefaults { minutes: number; language: string; makeShort: boolean; shorts: number; budget: number; audience: string; tone: string }
export interface QueueState { items: QueueItem[]; running: boolean; defaults: QueueDefaults; resumeAt?: number }

export interface Estimate {
  usd: number              // paid models, rough
  requests: number         // model requests in total
  freeRequests: number     // requests to free models (they count against the free daily limit)
  lines: { agent: AgentId; requests: number; usd: number }[]
}

export interface Brand {
  channel: string          // channel name for the end card
  logo: string             // file name in userData/brand ('' = none)
  accent: string           // colour of captions, chapter numbers, the thumbnail word
  font: 'Anton' | 'Playfair'
  intro: boolean           // 2-second logo sting at the start
  outro: boolean           // 5-second end card
  corner: boolean          // small logo in the corner of every frame
  words: boolean           // word-by-word captions burned into the Shorts
}

export interface ModelInfo { id: string; name: string; promptUsd: number; completionUsd: number; context: number; vision: boolean; outputs: string[]; voices?: string[] }
// An agent switched off on purpose (the free team's artist while OpenRouter has no free image model).
export const NO_MODEL = 'none'
export type Cap = 'text' | 'vision' | 'search' | 'image' | 'speech'
export interface ProviderInfo { id: string; name: string; keyUrl: string; noKey?: boolean; builtIn?: boolean; caps: Cap[] }
export interface VoiceInfo { id: string; name: string }

export interface Settings {
  hasKey: boolean                 // at least one AI provider is usable
  keyHint: string                 // last 4 chars only (OpenRouter)
  providers: Record<string, { hasKey: boolean; hint: string }>
  customBase: string
  models: Partial<Record<AgentId, string>>
  budgetDefault: number
  voice: string
  language: string
  pexelsKeySet: boolean
  pixabayKeySet: boolean
  stockVideo: boolean             // stock video clips from Pexels / Pixabay for timeless shots
  projectsDir: string
  onboarded: boolean
  license: { status: 'dev' | 'valid' | 'invalid' | 'none'; keyHint: string; checkedAt: number }
  trial: { available: boolean; projectId?: string }   // free trial: one short video with a watermark
  uiLang: string                  // 'en', 'ru', 'es', ... (default 'en')
  youtube: { connected: boolean; channel?: string; ownClient: boolean; builtInClient: boolean; verified: boolean; analytics: boolean }
  brand: Brand
  social: { keySet: boolean; user: string }   // Upload-Post (TikTok, Instagram)
  errorReports: 'ask' | 'on' | 'off'          // automatic error reports to the developer
  radar: { keySet: boolean; channels: RadarChannel[] }   // paid: topic radar (YouTube Data API key, competitor channels)
  lessons?: ChannelLessons   // paid: what worked on the buyer's own channel
}

export interface ChannelVideoStat { id: string; title: string; views: number; published: number; seconds: number; avgSec?: number; avgPct?: number }
type LessonVideo = { title: string; perDay: number; avgPct?: number }
export interface ChannelLessons { at: number; videos: number; analytics: boolean; buckets: { label: string; videos: number; perDay: number; avgPct?: number }[]; best: LessonVideo[]; worst: LessonVideo[]; avgPct?: number; text: string; use: boolean }

export interface RadarChannel { id: string; title: string; thumb: string; uploads: string }
export interface RadarVideo { id: string; channelId: string; channel: string; title: string; views: number; published: number; seconds: number; thumb: string; ratio: number; median: number }

export type EngineEvent =
  | { type: 'agent'; agent: AgentId; state: AgentState; label?: string; projectId?: string }
  | { type: 'stream'; agent: AgentId; delta: string; reset?: boolean }
  | { type: 'handoff'; from: AgentId; to: AgentId; label: string }
  | { type: 'project'; project: Project }
  | { type: 'render'; progress: number; label: string; projectId?: string }
  | { type: 'toast'; level: 'info' | 'error' | 'success'; text: string }
  | { type: 'update'; status: 'off' | 'idle' | 'checking' | 'latest' | 'downloading' | 'ready' | 'error'; version?: string; progress?: number }
  | { type: 'youtube'; projectId: string; stage: 'upload' | 'thumbnail' | 'done' | 'error'; progress?: number; url?: string; message?: string; which?: string }
  | { type: 'social'; projectId: string; which: string; state: string; message?: string; results?: { platform: string; ok: boolean; url?: string; message?: string }[] }
  | { type: 'queue'; queue: QueueState }
  | { type: 'stage-error'; projectId: string; stage: string; message: string; model?: string }
  | { type: 'settings'; settings: Settings }
