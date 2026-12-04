import { app } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { renderMedia, renderStill, selectComposition, ensureBrowser } from '@remotion/renderer'
import { FriendlyError } from './ai'

// Local rendering with the prebuilt Remotion bundle (resources/video, built by `npm run video:bundle`).
const res = (...p: string[]): string => (app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(app.getAppPath(), 'resources', ...p))
export const bundleDir = (): string => res('video')

export function browserExecutable(): string | undefined {
  const p = res('chrome-headless-shell', 'chrome-headless-shell.exe')
  return fs.existsSync(p) ? p : undefined
}

let browserReady = false
export async function prepareBrowser(onLabel: (s: string) => void): Promise<void> {
  if (browserReady || browserExecutable()) return
  onLabel('Preparing the renderer (first run only)…')
  await ensureBrowser()
  browserReady = true
}

// Packaged app: the compositor (ffmpeg + remotion.exe) cannot run from inside app.asar, so point Remotion at the unpacked copy.
const binariesDirectory = (): string | null =>
  app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@remotion', 'compositor-win32-x64-msvc') : null

// ffmpeg and ffprobe ship with Remotion's compositor; the app uses them for small jobs (picture conversion, lengths).
export const ffTool = (name: 'ffmpeg' | 'ffprobe'): string =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@remotion', 'compositor-win32-x64-msvc', name + '.exe')
    : path.join(app.getAppPath(), 'node_modules', '@remotion', 'compositor-win32-x64-msvc', name + '.exe')

// Each render thread is a browser tab (~0.5-1 GB): limit threads by memory as well as by CPU cores.
const concurrency = (): number => Math.max(1, Math.min(8, Math.floor(os.cpus().length / 2), Math.floor(os.totalmem() / 2 ** 30 / 2.5)))

export async function renderVideo(comp: 'doc' | 'short', props: object, out: string, onProgress: (p: number) => void, signal?: { cancel?: () => void; cancelled?: boolean }): Promise<void> {
  const serveUrl = bundleDir()
  const browser = browserExecutable()
  const composition = await selectComposition({ serveUrl, id: comp, inputProps: props as Record<string, unknown>, browserExecutable: browser, binariesDirectory: binariesDirectory(), logLevel: 'error' })
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const tmp = out + '.part.mp4'
  let cancelFn: (() => void) | null = null
  const { makeCancelSignal } = await import('@remotion/renderer')
  const cs = makeCancelSignal()
  cancelFn = cs.cancel
  let cancelled = false
  if (signal)
    signal.cancel = (): void => {
      cancelled = true
      cancelFn?.()
    }
  try {
    await renderMedia({
      serveUrl, composition, codec: 'h264', outputLocation: tmp, inputProps: props as Record<string, unknown>,
      browserExecutable: browser, binariesDirectory: binariesDirectory(), concurrency: concurrency(), crf: 20, audioCodec: 'aac', audioBitrate: '192k',
      cancelSignal: cs.cancelSignal, logLevel: 'error', timeoutInMilliseconds: 120000,
      onProgress: ({ progress }) => onProgress(progress),
    })
  } catch (e) {
    // A stopped or failed render leaves no half-written video behind.
    fs.promises.unlink(tmp).catch(() => {})
    if (cancelled) throw e
    // Remotion's own message is technical English (ffmpeg, browser tabs): say what to do, keep the reason for support.
    const why = String((e as Error)?.message ?? e).replace(/\s+/g, ' ').slice(0, 200)
    throw new FriendlyError(`The video could not be rendered. Press Retry. If it fails again, close other programs: rendering needs a lot of memory. (${why})`)
  }
  fs.renameSync(tmp, out)
}

export async function renderStillImage(comp: 'doc' | 'short' | 'thumb', props: object, frame: number, out: string, scale = 1): Promise<void> {
  const serveUrl = bundleDir()
  const browser = browserExecutable()
  const composition = await selectComposition({ serveUrl, id: comp, inputProps: props as Record<string, unknown>, browserExecutable: browser, binariesDirectory: binariesDirectory(), logLevel: 'error' })
  fs.mkdirSync(path.dirname(out), { recursive: true })
  await renderStill({ serveUrl, composition, frame, output: out, inputProps: props as Record<string, unknown>, browserExecutable: browser, binariesDirectory: binariesDirectory(), imageFormat: out.endsWith('.png') ? 'png' : 'jpeg', scale, logLevel: 'error' })
}
