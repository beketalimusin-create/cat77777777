// Edit timeline for DaVinci Resolve and Adobe Premiere Pro: Final Cut Pro 7 XML ("xmeml" version 5), which both
// import (Resolve: File → Import → Timeline; Premiere: File → Import). Pure function, tested in scripts/test-text.mjs.

export interface XClip {
  file: string          // absolute path on this computer
  start: number         // seconds on the timeline
  dur: number           // seconds
  kind: 'video' | 'audio'
  track: number         // 1-based within its kind
  still?: boolean       // a picture (any length)
  offset?: number       // seconds into the source (audio loops)
  srcDur?: number       // length of the source file in seconds (audio, video)
  level?: number        // audio gain, 1 = unchanged
  enabled?: boolean     // false = on the timeline but switched off (the rendered video for reference)
  name?: string
}

export interface XSequence { name: string; fps: number; width: number; height: number; total: number; clips: XClip[] }

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// file://localhost/C:/Users/%D0%90…/a%20b.png: every part percent-encoded, Windows backslashes turned around.
export function pathUrl(p: string): string {
  const parts = p.replace(/\\/g, '/').split('/')
  return 'file://localhost/' + parts.map((x, i) => (i === 0 && /^[A-Za-z]:$/.test(x) ? x : encodeURIComponent(x))).join('/').replace(/^\//, '')
}

export function buildXmeml(seq: XSequence): string {
  const fr = (s: number): number => Math.max(0, Math.round(s * seq.fps))
  const rate = `<rate><timebase>${seq.fps}</timebase><ntsc>FALSE</ntsc></rate>`
  const ids = new Map<string, string>()
  let clipN = 0
  const clip = (c: XClip): string => {
    const name = esc(c.name ?? c.file.split(/[\\/]/).pop() ?? 'clip')
    const start = fr(c.start)
    const len = Math.max(1, fr(c.dur))
    const inF = fr(c.offset ?? 0)
    const srcLen = c.still ? 108000 : Math.max(inF + len, fr(c.srcDur ?? (c.offset ?? 0) + c.dur))
    let fileXml: string
    const known = ids.get(c.file)
    if (known) fileXml = `<file id="${known}"/>`
    else {
      const id = `file-${ids.size + 1}`
      ids.set(c.file, id)
      const media = c.kind === 'video'
        ? `<media><video><samplecharacteristics><width>${seq.width}</width><height>${seq.height}</height></samplecharacteristics></video></media>`
        : `<media><audio><channelcount>1</channelcount></audio></media>`
      fileXml = `<file id="${id}"><name>${name}</name><pathurl>${esc(pathUrl(c.file))}</pathurl>${rate}<duration>${srcLen}</duration>${media}</file>`
    }
    const level = c.kind === 'audio' && c.level !== undefined && c.level !== 1
      ? `<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype><mediatype>audio</mediatype><parameter><parameterid>level</parameterid><name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax><value>${c.level}</value></parameter></effect></filter>`
      : ''
    const src = c.kind === 'audio' ? `<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>` : ''
    return `<clipitem id="clip-${++clipN}"><name>${name}</name>${c.enabled === false ? '<enabled>FALSE</enabled>' : ''}<duration>${srcLen}</duration>${rate}<start>${start}</start><end>${start + len}</end><in>${inF}</in><out>${inF + len}</out>${fileXml}${src}${level}</clipitem>`
  }
  const tracks = (kind: 'video' | 'audio'): string => {
    const n = Math.max(0, ...seq.clips.filter((c) => c.kind === kind).map((c) => c.track))
    let out = ''
    for (let t = 1; t <= n; t++) {
      const cs = seq.clips.filter((c) => c.kind === kind && c.track === t).sort((a, b) => a.start - b.start)
      out += `<track>${cs.map(clip).join('')}</track>`
    }
    return out
  }
  const video = `<video><format><samplecharacteristics>${rate}<width>${seq.width}</width><height>${seq.height}</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></format>${tracks('video')}</video>`
  const audio = `<audio>${tracks('audio')}</audio>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="sequence-1"><name>${esc(seq.name)}</name><duration>${fr(seq.total)}</duration>${rate}<timecode>${rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode><media>${video}${audio}</media></sequence></xmeml>\n`
}
