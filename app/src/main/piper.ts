import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn, execFile } from 'node:child_process'

// Piper: a free voice that runs on this computer (no internet after the first download, no request limit).
// The engine (MIT licence, rhasspy/piper 2023.11.14-2, Windows build) and one voice per language are downloaded
// on first use into userData/piper and checked against their known size and checksum.
// Only voices whose recordings may be used commercially are offered (CC0, public domain, Apache 2.0); the other
// Piper voices are trained on non-commercial data and are left out on purpose.

export interface PiperVoice { language: string; id: string; path: string; bytes: number; md5: string; jsonMd5: string; licence: string; speaker: string }

const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/'
export const PIPER_VOICES: PiperVoice[] = [
  { language: 'English', id: 'en_US-john-medium', path: 'en/en_US/john/medium/', bytes: 63531379, md5: '70480857f21f2560f3a232722023b36d', jsonMd5: 'f2d04611b498e14d394385d1ec8a2d2d', licence: 'public domain', speaker: 'John (male, US)' },
  { language: 'Spanish', id: 'es_MX-claude-high', path: 'es/es_MX/claude/high/', bytes: 63122309, md5: 'cb1966e0ff20ca3aa010f6c9a0ce296a', jsonMd5: '36882201922fabb409f18d284af3eddd', licence: 'Apache 2.0', speaker: 'Claude (male, Mexico)' },
  { language: 'German', id: 'de_DE-thorsten-high', path: 'de/de_DE/thorsten/high/', bytes: 113895201, md5: '256505fe58fb8b9d6ed78b83f6b8a9d2', jsonMd5: 'e81686e00a9d825e2488ead660bec6fd', licence: 'CC0', speaker: 'Thorsten (male)' },
  { language: 'Russian', id: 'ru_RU-denis-medium', path: 'ru/ru_RU/denis/medium/', bytes: 63221984, md5: '0fdddcfaf23c01e9804bab8004e7d725', jsonMd5: 'f4932d114829349b68007cbf4ee5147e', licence: 'CC0', speaker: 'Denis (male)' },
  { language: 'Portuguese', id: 'pt_BR-faber-medium', path: 'pt/pt_BR/faber/medium/', bytes: 63221984, md5: '9bf6f0670e3651512a786434bd0a6efe', jsonMd5: 'ab7990a354da6eca95f2f259f8f6464a', licence: 'CC0', speaker: 'Faber (male, Brazil)' },
  { language: 'Italian', id: 'it_IT-paola-medium', path: 'it/it_IT/paola/medium/', bytes: 63221984, md5: 'a30ce2075673dad72e1b80847ba47543', jsonMd5: 'f1cd952cef30216fe657e162f3404512', licence: 'CC0', speaker: 'Paola (female)' },
]

const PIPER_LINE_MS = 120_000

const ENGINE = { url: 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip', bytes: 22477236, sha256: 'f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea' }
// The program files of that release. They are checked before first use in every session, not only after the
// download: the engine may live in the shared C:\ProgramData folder (see root()), where another account on the
// computer could put its own piper.exe or DLL. A mismatch means: delete and download again.
const ENGINE_FILES: Record<string, string> = {
  'piper.exe': '96f3da3811151580073e40bb4dd20eb0fb8115f5f5f76e2fb54282b3edfa5c1f',
  'espeak-ng.dll': '9588480f8197df62fd8461a8431f8eaec6e8e7749c5ffcbe7fee656fe40a2189',
  'onnxruntime.dll': 'a630f67f4a82b6689e4178bf81d362d945522dd907b2a92cb43cebf72c83a06f',
  'onnxruntime_providers_shared.dll': '71705b9bd76baced583eb37fe5ec2101946b4de50f1e9bdb156109f7e8082980',
  'piper_phonemize.dll': '4b5f344b2f31204a8a94a0bf485f93e4971671e81188a0d67f326e113bfb0b2e',
}

// espeak (inside the engine) cannot open its data under a path with non-ASCII characters, e.g. a Windows user
// named in Cyrillic. Then everything goes to C:\\ProgramData\\SmartestCatAI\\piper instead, and an earlier
// download under the user folder is moved there once.
const ascii = (x: string): boolean => /^[\x20-\x7e]*$/.test(x)
let rootDir = ''
function root(): string {
  if (rootDir) return rootDir
  const own = path.join(app.getPath('userData'), 'piper')
  rootDir = own
  if (!ascii(own)) {
    const shared = path.join(process.env.ProgramData || 'C:\\ProgramData', 'SmartestCatAI', 'piper')
    try {
      if (!ascii(shared)) throw new Error('non-ASCII')
      fs.mkdirSync(path.dirname(shared), { recursive: true })
      if (fs.existsSync(own) && !fs.existsSync(shared)) fs.renameSync(own, shared)
      fs.mkdirSync(shared, { recursive: true })
      rootDir = shared
    } catch {
      rootDir = own
    }
  }
  return rootDir
}
const exe = (): string => path.join(root(), 'piper', 'piper.exe')
const voiceFile = (v: PiperVoice): string => path.join(root(), 'voices', v.id + '.onnx')
export const piperVoice = (language: string): PiperVoice | undefined => PIPER_VOICES.find((v) => v.language === language)

export function piperState(): { engine: boolean; voices: Record<string, boolean> } {
  return { engine: fs.existsSync(exe()), voices: Object.fromEntries(PIPER_VOICES.map((v) => [v.language, fs.existsSync(voiceFile(v)) && fs.existsSync(voiceFile(v) + '.json')])) }
}

async function download(url: string, out: string, bytes: number, onProgress?: (f: number) => void, signal?: AbortSignal): Promise<void> {
  const r = await fetch(url, { signal, redirect: 'follow' })
  if (!r.ok || !r.body) throw new Error(`Download failed (${r.status}): ${url}`)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const tmp = out + '.part'
  const f = fs.createWriteStream(tmp)
  let got = 0
  try {
    for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
      got += chunk.length
      if (!f.write(chunk)) await new Promise<void>((res) => f.once('drain', () => res()))
      onProgress?.(Math.min(1, got / bytes))
    }
    await new Promise<void>((res, rej) => f.end((e?: Error | null) => (e ? rej(e) : res())))
  } catch (e) {
    f.destroy()
    fs.rmSync(tmp, { force: true })
    throw e
  }
  if (bytes && fs.statSync(tmp).size !== bytes) {
    fs.rmSync(tmp, { force: true })
    throw new Error('The download was incomplete. Try again.')
  }
  fs.renameSync(tmp, out)
}

const run = (file: string, args: string[]): Promise<void> =>
  new Promise((res, rej) => execFile(file, args, { windowsHide: true }, (e) => (e ? rej(e) : res())))

// Windows' own tar by full path: a plain 'tar' can resolve to the GNU tar that ships with Git, which reads 'C:' as a
// remote host and fails. PowerShell's Expand-Archive is the fallback on systems without tar.exe (before Windows 10 1803).
async function unzip(zip: string, dir: string): Promise<void> {
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
  if (fs.existsSync(tar)) {
    try {
      return await run(tar, ['-xf', zip, '-C', dir])
    } catch {
      /* fall through to PowerShell */
    }
  }
  const q = (x: string): string => "'" + x.replace(/'/g, "''") + "'"
  await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath ${q(zip)} -DestinationPath ${q(dir)} -Force`])
}

// Voices trained with Piper 1.5 list a few two-letter vowel clusters (aɪ, aʊ…) that the 2023 engine refuses to load.
// The engine never produces them (it reads one letter at a time) and the training statistics show the Russian,
// Portuguese and Italian recordings practically never used them, so they are dropped from the voice's settings.
// The file is replaced in one step. One that is already damaged (cut off by a crash) is removed with its model,
// so Retry downloads the voice again instead of failing on every line.
export function fitOldEngine(json: string): void {
  let d
  try {
    d = JSON.parse(fs.readFileSync(json, 'utf8'))
  } catch {
    fs.rmSync(json, { force: true })
    fs.rmSync(json.replace(/\.json$/, ''), { force: true })
    throw new Error('The voice files on this computer were damaged and have been removed. Press Retry to download the voice again.')
  }
  const map: Record<string, number[]> = d.phoneme_id_map ?? {}
  const long = Object.keys(map).filter((k) => Array.from(k).length > 1)
  if (!long.length && !d.vowel_clusters) return
  for (const k of long) delete map[k]
  delete d.vowel_clusters
  fs.writeFileSync(json + '.tmp', JSON.stringify(d))
  fs.renameSync(json + '.tmp', json)
}

const hash = (algo: 'md5' | 'sha256', f: string): string => crypto.createHash(algo).update(fs.readFileSync(f)).digest('hex')
let engineChecked = false
function engineIntact(): boolean {
  if (engineChecked) return true
  const dir = path.dirname(exe())
  for (const [name, sum] of Object.entries(ENGINE_FILES)) {
    const f = path.join(dir, name)
    if (!fs.existsSync(f) || hash('sha256', f) !== sum) return false
  }
  engineChecked = true
  return true
}

// Engine plus the voice for one language. Safe to call before every line: it only downloads what is missing.
// One install at a time: the voice stage speaks three lines in parallel, and each line first makes sure the engine
// and the voice are there. Without the lock the three would download, unpack and delete the same files at once.
let installLock: Promise<unknown> = Promise.resolve()
export function installPiper(language: string, onProgress?: (label: string, f: number) => void, signal?: AbortSignal): Promise<PiperVoice> {
  const run = installLock.then(() => installOnce(language, onProgress, signal))
  installLock = run.catch(() => undefined)
  return run
}

async function installOnce(language: string, onProgress?: (label: string, f: number) => void, signal?: AbortSignal): Promise<PiperVoice> {
  const v = piperVoice(language)
  if (!v) throw new Error(`The free voice on this computer does not speak ${language} yet. Pick another narrator in Settings.`)
  if (!engineIntact()) {
    fs.rmSync(path.dirname(exe()), { recursive: true, force: true })
    const zip = path.join(root(), 'piper_windows_amd64.zip')
    await download(ENGINE.url, zip, ENGINE.bytes, (f) => onProgress?.('the voice engine', f), signal)
    if (ENGINE.sha256 && hash('sha256', zip) !== ENGINE.sha256) {
      fs.rmSync(zip, { force: true })
      throw new Error('The voice engine download did not match its checksum. Try again.')
    }
    await unzip(zip, root())
    fs.rmSync(zip, { force: true })
    if (!engineIntact()) throw new Error('The voice engine could not be unpacked.')
  }
  const onnx = voiceFile(v)
  if (!fs.existsSync(onnx) || !fs.existsSync(onnx + '.json')) {
    await download(HF + v.path + v.id + '.onnx.json', onnx + '.json', 0, undefined, signal)
    await download(HF + v.path + v.id + '.onnx', onnx, v.bytes, (f) => onProgress?.(v.speaker, f), signal)
    if (hash('md5', onnx) !== v.md5 || hash('md5', onnx + '.json') !== v.jsonMd5) {
      fs.rmSync(onnx, { force: true })
      fs.rmSync(onnx + '.json', { force: true })
      throw new Error('The voice download did not match its checksum. Try again.')
    }
  }
  fitOldEngine(onnx + '.json')
  return v
}

// One line of narration: raw 16-bit mono PCM at the voice's own sample rate.
export async function piperSpeak(language: string, text: string, signal?: AbortSignal): Promise<{ pcm: Buffer; rate: number }> {
  const v = await installPiper(language, undefined, signal)
  const onnx = voiceFile(v)
  const rate = Number(JSON.parse(fs.readFileSync(onnx + '.json', 'utf8'))?.audio?.sample_rate) || 22050
  return new Promise((res, rej) => {
    const p = spawn(exe(), ['--model', onnx, '--espeak_data', path.join(path.dirname(exe()), 'espeak-ng-data'), '--output_raw', '--sentence_silence', '0.25'], { windowsHide: true, cwd: path.dirname(exe()) })
    const out: Buffer[] = []
    let err = ''
    const stop = (): void => {
      p.kill()
    }
    signal?.addEventListener('abort', stop, { once: true })
    // A stuck engine must not hold the voice stage forever: one line normally takes a few seconds, even the first
    // one (which loads the model); after two minutes it is killed and the line fails like any other error.
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      p.kill()
    }, PIPER_LINE_MS)
    p.stdout.on('data', (d: Buffer) => out.push(d))
    p.stderr.on('data', (d: Buffer) => (err = (err + d.toString()).slice(-2000)))
    p.on('error', (e) => {
      clearTimeout(timer)
      rej(e)
    })
    p.on('close', (code) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
      const pcm = Buffer.concat(out)
      if (signal?.aborted) return rej(new Error('Stopped.'))
      if (timedOut) return rej(new Error('The voice on this computer stopped responding. Press Retry.'))
      if (code !== 0 || pcm.length < 2000) return rej(new Error('The voice on this computer failed: ' + (err.trim().split('\n').pop() || `exit ${code}`)))
      res({ pcm, rate })
    })
    // One line of text in, one paragraph of audio out. Line breaks would split it into separate utterances.
    p.stdin.end(text.replace(/\s+/g, ' ').trim() + '\n', 'utf8')
  })
}
