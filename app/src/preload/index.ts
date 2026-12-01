import { contextBridge, ipcRenderer } from 'electron'

// The renderer talks to the engine only through this small API. Calls return { ok, data } or { ok:false, error }.
const call = (ch: string, ...args: unknown[]): Promise<{ ok: boolean; data?: any; error?: string }> => ipcRenderer.invoke(ch, ...args)

const api = {
  call,
  on: (fn: (e: any) => void): (() => void) => {
    const l = (_: unknown, e: any): void => fn(e)
    ipcRenderer.on('engine', l)
    return () => ipcRenderer.removeListener('engine', l)
  },
}

contextBridge.exposeInMainWorld('api', api)
export type Api = typeof api
