import { resolve } from 'path'
import { readFileSync } from 'fs'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

// resources/release.json (licence server, store link, update folder, Google client) is baked into the main
// process at build time. A plain file next to the installed program could be edited or deleted by anyone,
// which would turn the licence check off or point updates at another server.
function release(): string {
  try {
    return JSON.stringify(JSON.parse(readFileSync(resolve('resources/release.json'), 'utf8')))
  } catch {
    return '{}'
  }
}

export default defineConfig({
  main: { define: { __RELEASE__: JSON.stringify(release()) } },
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react()]
  }
})
