import type { EngineEvent } from '../shared/types'

declare global {
  interface Window {
    api: {
      call: <T = unknown>(ch: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: T; error?: string }>
      on: (fn: (e: EngineEvent) => void) => () => void
    }
  }
}
export {}
