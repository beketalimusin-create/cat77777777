declare global {
  interface Window {
    api: {
      call: (ch: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: any; error?: string }>
      on: (fn: (e: any) => void) => () => void
    }
  }
}
export {}
