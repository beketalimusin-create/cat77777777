import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { redact } from './report'

// Error log for support: userData/logs/app.log, one line per event, rotated at 2 MB (one old file kept).
// API keys never reach this file: messages pass through redact().
const MAX = 2 * 1024 * 1024
let dir = ''

export const logDir = (): string => {
  if (!dir) dir = path.join(app.getPath('userData'), 'logs')
  return dir
}


export function log(level: 'info' | 'warn' | 'error', where: string, msg: unknown): void {
  try {
    const d = logDir()
    fs.mkdirSync(d, { recursive: true })
    const f = path.join(d, 'app.log')
    if (fs.existsSync(f) && fs.statSync(f).size > MAX) fs.renameSync(f, path.join(d, 'app.old.log'))
    const text = msg instanceof Error ? msg.stack || msg.message : typeof msg === 'string' ? msg : JSON.stringify(msg)
    fs.appendFileSync(f, `${new Date().toISOString()} ${level.toUpperCase()} [${where}] ${redact(String(text)).slice(0, 4000)}\n`)
  } catch {
    /* logging must never break the app */
  }
}

// onCrash: an uncaught exception in the main process also goes to the error report (support.ts reportError).
export function installCrashLog(onCrash?: (e: unknown) => void): void {
  log('info', 'app', `start ${app.getVersion()} ${process.platform} ${process.arch} electron ${process.versions.electron}`)
  process.on('uncaughtException', (e) => {
    log('error', 'uncaught', e)
    onCrash?.(e)
  })
  process.on('unhandledRejection', (e) => log('error', 'unhandled', e))
}
