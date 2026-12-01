import { app } from 'electron'

// Release configuration comes from resources/release.json, read at BUILD time and baked into this bundle
// (electron.vite.config.ts -> __RELEASE__), so editing or deleting a file next to the installed app changes nothing.
//   { "licenseEndpoint": "https://smartest-cat-license.<you>.workers.dev", "purchaseUrl": "https://whop.com/<your-store>",
//     "updateUrl": "https://<your-update-folder>", "youtubeClientId": "...apps.googleusercontent.com", "youtubeClientSecret": "..." }
// licenseEndpoint empty = developer build without the licence screen. updateUrl empty = no auto-update.
// youtubeClientId empty = the "Upload to YouTube" button asks the buyer for their own Google OAuth client.
// Change release.json, then rebuild.
interface Release { licenseEndpoint?: string; purchaseUrl?: string; updateUrl?: string; youtubeClientId?: string; youtubeClientSecret?: string; youtubeVerified?: boolean }
declare const __RELEASE__: string
function read(): Release {
  try {
    return JSON.parse(__RELEASE__) as Release
  } catch {
    return {}
  }
}
const cfg = read()
// Environment overrides are for developer builds only: in the shipped app they would let anyone point the licence
// check at a fake server.
const dev = !app.isPackaged
export const LICENSE_ENDPOINT = (dev && process.env.AGENT_STUDIO_LICENSE_ENDPOINT) || cfg.licenseEndpoint || ''
export const PURCHASE_URL = cfg.purchaseUrl || 'https://whop.com'
export const UPDATE_URL = (dev && process.env.AGENT_STUDIO_UPDATE_URL) || cfg.updateUrl || ''
export const YT_CLIENT_ID = cfg.youtubeClientId || ''
export const YT_CLIENT_SECRET = cfg.youtubeClientSecret || ''
// false until the Google Cloud project passes the YouTube API audit: until then YouTube locks uploads to private
export const YT_VERIFIED = !!cfg.youtubeVerified
export const APP_NAME = 'The Smartest Cat AI'
