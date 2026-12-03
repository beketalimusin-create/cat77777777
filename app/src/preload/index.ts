import { contextBridge, ipcRenderer } from 'electron'
import type { EngineEvent } from '../shared/types'

// The renderer talks to the engine only through this small API. Calls return { ok, data } or { ok:false, error }.
type Reply<T> = { ok: boolean; data?: T; error?: string }
const call = <T = unknown>(ch: string, ...args: unknown[]): Promise<Reply<T>> => ipcRenderer.invoke(ch, ...args)

const api = {
  call,
  on: (fn: (e: EngineEvent) => void): (() => void) => {
    const l = (_: unknown, e: EngineEvent): void => fn(e)
    ipcRenderer.on('engine', l)
    return () => ipcRenderer.removeListener('engine', l)
  },
}

contextBridge.exposeInMainWorld('api', api)
export type Api = typeof api
