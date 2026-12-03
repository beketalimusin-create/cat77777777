// The Smartest Cat AI video templates: "doc" (16:9 documentary), "short" (9:16) and "thumb" (1280x720 still).
// Everything comes from props built by the engine (src/main/render.ts). Audio is mixed here: voice clips + music ducked under the voice.
import React from 'react'
import { AbsoluteFill, Audio, Img, Loop, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, CalculateMetadataFunction, staticFile } from 'remotion'

export type Scene = { at: number; dur: number; type: string; img?: string; video?: string; seconds?: number; caption?: string; overlay?: string; sub?: string; credit?: string; ai?: boolean; num?: number; label?: string; aiLabel?: string }
export type Brand = { accent: string; font: string; channel: string; logo?: string; corner: boolean }
export type WordChunk = { at: number; end: number; words: { w: string; at: number }[] }
export type VideoProps = { title: string; total: number; scenes: Scene[]; voice: { src: string; at: number; dur: number }[]; words?: WordChunk[]; music?: { src: string; vol: number }; channel?: string; cta?: string; watermark?: string; brand?: Brand }
export type ThumbProps = { img?: string; text: string; accent?: string; font?: string; logo?: string }

const FPS = 30
const f = (s: number): number => Math.round(s * FPS)
const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const }
const C = { bg: '#0C0E10', paper: '#ECE6D6', ink: '#121820', acc: '#E8913A', red: '#D2452A', mute: '#A9ADB3' }
const D = 'Anton, Impact, sans-serif', B = '"Segoe UI", Arial, sans-serif', M = 'Mono, Consolas, monospace', S = '"Playfair", Georgia, serif'

// Channel look: accent colour and headline font for every scene (default: the orange accent and Anton).
const Look = React.createContext({ acc: C.acc, head: D })
const useLook = (): { acc: string; head: string } => React.useContext(Look)
const AccBar: React.FC = () => <div style={{ width: 8, height: 44, background: useLook().acc }} />
const headFont = (f?: string): string => (f === 'Playfair' ? S : D)

export const calcVideo: CalculateMetadataFunction<VideoProps> = ({ props }) => ({ durationInFrames: Math.max(30, Math.ceil(props.total * FPS)) })

const Fonts: React.FC = () => (
  <style>{`@font-face{font-family:Anton;src:url(${staticFile('fonts/anton.woff2')}) format('woff2');}
@font-face{font-family:Mono;src:url(${staticFile('fonts/mono.woff2')}) format('woff2');}
@font-face{font-family:Playfair;src:url(${staticFile('fonts/playfair.woff2')}) format('woff2');font-weight:700;}`}</style>
)

const Grain: React.FC = () => {
  const fr = useCurrentFrame()
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55) 100%)' }} />
      <AbsoluteFill style={{ opacity: 0.06, backgroundImage: 'repeating-radial-gradient(circle at 17% 32%, #fff 0, #000 1px, transparent 2px)', backgroundSize: '3px 3px', transform: `translate(${(fr * 7) % 5}px, ${(fr * 3) % 4}px)` }} />
    </AbsoluteFill>
  )
}

const useLocal = (s: Scene): { fr: number; p: number; inP: number; outP: number } => {
  const fr = useCurrentFrame() - f(s.at)
  const len = f(s.dur)
  return { fr, p: Math.min(1, Math.max(0, fr / Math.max(1, len))), inP: interpolate(fr, [0, 10], [0, 1], clamp), outP: interpolate(fr, [len - 8, len], [0, 1], clamp) }
}
const Rise: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const fr = useCurrentFrame(), { fps } = useVideoConfig()
  const p = spring({ frame: fr - at, fps, config: { damping: 16, mass: 0.7 } })
  return <div style={{ opacity: Math.min(1, p * 1.3), transform: `translateY(${(1 - p) * 30}px)`, ...style }}>{children}</div>
}

const Caption: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => (
  <>
    {s.caption ? (
      <div style={{ position: 'absolute', left: vertical ? 60 : 80, bottom: vertical ? 520 : 90, display: 'flex', alignItems: 'center', gap: 14 }}>
        <AccBar />
        <div style={{ background: 'rgba(12,14,16,.78)', color: '#fff', fontFamily: B, fontWeight: 700, fontSize: vertical ? 40 : 34, letterSpacing: 1.5, padding: '8px 18px', textTransform: 'uppercase', maxWidth: vertical ? 900 : 1300 }}>{s.caption}</div>
      </div>
    ) : null}
    {s.credit ? <div style={{ position: 'absolute', right: vertical ? 40 : 60, top: vertical ? 60 : 40, fontFamily: M, fontSize: vertical ? 20 : 17, color: 'rgba(255,255,255,.72)', textTransform: 'uppercase', letterSpacing: 1, maxWidth: vertical ? 700 : 900, textAlign: 'right' }}>{s.credit}</div> : null}
    {s.ai ? <div style={{ position: 'absolute', left: vertical ? 40 : 60, top: vertical ? 60 : 40, background: C.red, color: '#fff', fontFamily: M, fontSize: vertical ? 24 : 20, padding: '6px 12px', letterSpacing: 2 }}>{s.aiLabel || 'AI ILLUSTRATION'}</div> : null}
  </>
)

const PhotoScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { p } = useLocal(s)
  // A stock clip already moves: only a slight push-in, no sideways drift.
  const z = s.video ? interpolate(p, [0, 1], [1.0, 1.05]) : interpolate(p, [0, 1], [1.04, 1.12])
  const dir = (s.num ?? 0) % 2 === 0 ? 1 : -1
  const doc = s.type === 'document' || s.type === 'map'
  if (!s.img) return <CardScene s={{ ...s, overlay: s.overlay || s.caption || '' }} vertical={vertical} />
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ filter: 'blur(28px) brightness(.45)', transform: 'scale(1.15)' }}>
        <Img src={s.img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: doc ? (vertical ? '86%' : '70%') : '100%', height: doc ? (vertical ? '62%' : '84%') : '100%', transform: `scale(${z}) translateX(${s.video ? 0 : dir * interpolate(p, [0, 1], [-14, 14])}px)`, boxShadow: doc ? '0 30px 80px rgba(0,0,0,.6)' : undefined, background: doc ? C.paper : undefined, padding: doc ? 18 : 0 }}>
          {s.video && !doc ? (
            // Clips shorter than the line loop; the sound of stock footage is never used.
            <Loop durationInFrames={Math.max(15, f((s.seconds ?? 10) - 0.15))}>
              <OffthreadVideo src={s.video} muted style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(.85) contrast(1.05)' }} />
            </Loop>
          ) : (
            <Img src={s.img} style={{ width: '100%', height: '100%', objectFit: doc ? 'contain' : 'cover', filter: s.ai ? undefined : 'saturate(.85) contrast(1.05)' }} />
          )}
        </div>
      </AbsoluteFill>
      <Grain />
      <Caption s={s} vertical={vertical} />
    </AbsoluteFill>
  )
}

const CardScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { acc, head } = useLook()
  const st = f(s.at)
  const quote = s.type === 'quote'
  const stat = s.type === 'stat'
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 30% 20%, #23303b, ${C.bg} 70%)`, alignItems: 'center', justifyContent: 'center', padding: vertical ? 70 : 160 }}>
      {quote ? <Rise at={st + 4}><div style={{ fontFamily: S, fontSize: vertical ? 160 : 140, color: acc, lineHeight: 0.6, textAlign: 'center' }}>“</div></Rise> : null}
      <Rise at={st + 8}>
        <div style={{ fontFamily: quote ? S : head, fontWeight: quote || head === S ? 700 : 400, fontSize: stat ? (vertical ? 210 : 230) : quote ? (vertical ? 66 : 64) : vertical ? 92 : 96, color: stat ? acc : '#fff', textAlign: 'center', lineHeight: quote ? 1.25 : 1.05, textTransform: quote ? 'none' : 'uppercase', letterSpacing: quote ? 0 : 2 }}>{s.overlay}</div>
      </Rise>
      {s.sub ? <Rise at={st + 18}><div style={{ fontFamily: M, fontSize: vertical ? 30 : 28, color: C.mute, marginTop: 34, letterSpacing: 3, textTransform: 'uppercase', textAlign: 'center' }}>{s.sub}</div></Rise> : null}
      <Grain />
    </AbsoluteFill>
  )
}

const ChapterScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { acc, head } = useLook()
  const st = f(s.at)
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {s.img ? <AbsoluteFill style={{ opacity: 0.35 }}><Img src={s.img} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1)' }} /></AbsoluteFill> : null}
      <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? 80 : 160 }}>
        <Rise at={st + 4}><div style={{ fontFamily: M, fontSize: vertical ? 34 : 30, letterSpacing: 6, color: acc }}>{s.label || 'CHAPTER'} {s.num}</div></Rise>
        <Rise at={st + 10}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 120 : 150, color: '#fff', textTransform: 'uppercase', lineHeight: 1, marginTop: 18 }}>{s.overlay}</div></Rise>
      </AbsoluteFill>
      <Grain />
    </AbsoluteFill>
  )
}

const TitleScene: React.FC<{ s: Scene; vertical: boolean }> = ({ s, vertical }) => {
  const { head } = useLook()
  const st = f(s.at)
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {s.img ? <PhotoScene s={{ ...s, caption: '', credit: s.credit }} vertical={vertical} /> : null}
      <AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(0,0,0,.75), transparent 60%)' }} />
      <AbsoluteFill style={{ justifyContent: 'flex-end', padding: vertical ? '0 70px 560px' : '0 120px 130px' }}>
        <Rise at={st + 6}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 104 : 110, color: '#fff', textTransform: 'uppercase', lineHeight: 1.02, maxWidth: vertical ? 950 : 1500 }}>{s.overlay}</div></Rise>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// Logo sting before the video: the logo grows in, the channel name rises under it.
const IntroScene: React.FC<{ s: Scene; vertical: boolean; logo?: string }> = ({ s, vertical, logo }) => {
  const { acc, head } = useLook()
  const fr = useCurrentFrame(), { fps } = useVideoConfig()
  const sc = spring({ frame: fr, fps, config: { damping: 13, mass: 0.8 } })
  const out = interpolate(fr, [f(s.dur) - 10, f(s.dur)], [1, 0], clamp)
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, #1d2630, ${C.bg} 70%)`, alignItems: 'center', justifyContent: 'center', opacity: out }}>
      {logo ? <Img src={logo} style={{ width: vertical ? 360 : 300, height: vertical ? 360 : 300, objectFit: 'contain', transform: `scale(${0.6 + sc * 0.4})`, opacity: Math.min(1, sc * 1.4) }} /> : <div style={{ width: 220 * sc, height: 10, background: acc }} />}
      {s.overlay ? <Rise at={12}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 80 : 72, color: '#fff', textTransform: 'uppercase', letterSpacing: 3, marginTop: 34, textAlign: 'center' }}>{s.overlay}</div></Rise> : null}
      <Grain />
    </AbsoluteFill>
  )
}

// End card: channel name, logo and a subscribe plate (YouTube end-screen elements can be placed on top in Studio).
const EndCard: React.FC<{ s: Scene; vertical: boolean; logo?: string }> = ({ s, vertical, logo }) => {
  const { acc, head } = useLook()
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #1d2630, ${C.bg} 75%)`, alignItems: 'center', justifyContent: 'center' }}>
      {logo ? <Rise at={2}><Img src={logo} style={{ width: vertical ? 280 : 220, height: vertical ? 280 : 220, objectFit: 'contain' }} /></Rise> : null}
      {s.overlay ? <Rise at={8}><div style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 96 : 88, color: '#fff', textTransform: 'uppercase', letterSpacing: 2, marginTop: 26, textAlign: 'center' }}>{s.overlay}</div></Rise> : null}
      <Rise at={16}><div style={{ background: acc, color: C.ink, fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: vertical ? 56 : 46, padding: '14px 34px', marginTop: 30, textTransform: 'uppercase', letterSpacing: 2 }}>{s.sub || 'SUBSCRIBE'}</div></Rise>
      <Grain />
    </AbsoluteFill>
  )
}

const pick = (s: Scene, vertical: boolean, logo?: string): React.ReactNode => {
  if (s.type === 'intro') return <IntroScene s={s} vertical={vertical} logo={logo} />
  if (s.type === 'endcard') return <EndCard s={s} vertical={vertical} logo={logo} />
  if (s.type === 'chapter') return <ChapterScene s={s} vertical={vertical} />
  if (s.type === 'title') return <TitleScene s={s} vertical={vertical} />
  if (s.type === 'quote' || s.type === 'stat' || s.type === 'card') return <CardScene s={s} vertical={vertical} />
  return <PhotoScene s={s} vertical={vertical} />
}

const SceneShell: React.FC<{ s: Scene; vertical: boolean; first: boolean; last: boolean; logo?: string }> = ({ s, vertical, first, last, logo }) => {
  const { inP, outP } = useLocal(s)
  void outP; void last
  return <AbsoluteFill style={{ opacity: first ? 1 : inP }}>{pick(s, vertical, logo)}</AbsoluteFill>
}

// Music fade in and out; a very short video (under 4.5 s) gets a shorter fade instead of a broken curve.
const fade = (fr: number, end: number): number => {
  const ramp = Math.max(1, Math.min(45, Math.floor(end / 3)))
  return interpolate(fr, [0, ramp, Math.max(ramp + 1, end - ramp * 2), Math.max(ramp + 2, end)], [0, 1, 1, 0], clamp)
}

// Music volume: quiet bed, ducked further while someone speaks, smooth ramps.
const musicVolume = (fr: number, voice: VideoProps['voice'], base: number): number => {
  const t = fr / FPS
  let m = 1
  for (const v of voice) {
    const a = v.at, b = v.at + v.dur
    const dist = t < a ? a - t : t > b ? t - b : 0
    m = Math.min(m, 0.35 + 0.65 * Math.min(1, dist / 0.4))
  }
  return base * m
}

// Word-by-word captions (Shorts): 1-3 words at a time in the lower middle, the spoken word in the accent colour and a
// little bigger; each chunk pops in. Heavy outline so it reads over any picture.
const WordCaptions: React.FC<{ chunks: WordChunk[]; scenes: Scene[]; vertical: boolean }> = ({ chunks, scenes, vertical }) => {
  const fr = useCurrentFrame(), { fps } = useVideoConfig()
  const { acc, head } = useLook()
  const t = fr / FPS
  const c = chunks.find((x) => t >= x.at && t < x.end + 0.12)
  if (!c) return null
  const pop = spring({ frame: fr - f(c.at), fps, config: { damping: 14, mass: 0.5 } })
  const serif = head === S
  // Out of the way of the big text: high on the title (its headline sits low), low on quote and number cards (centred).
  const sc = scenes.find((x) => t >= x.at && t < x.at + x.dur)
  // 16:9: above the caption box on pictures, under the centred text on cards, high on the title and chapter screens.
  const top = sc?.type === 'title' || sc?.type === 'chapter'
  const card = !!sc && ['quote', 'stat', 'card'].includes(sc.type)
  const bottom = vertical ? (top ? 1240 : card ? 300 : 640) : top ? 800 : card ? 60 : 170
  // A long single word (German, Russian) shrinks so it stays inside the caption width.
  const longest = Math.max(...c.words.map((w) => [...w.w].length))
  const k = Math.min(1, 15 / Math.max(1, longest)) * (vertical ? 1 : 0.68)
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-end', paddingBottom: bottom, pointerEvents: 'none' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: vertical ? '0 22px' : '0 16px', maxWidth: vertical ? 960 : 1400, transform: `scale(${0.82 + 0.18 * pop})`, opacity: Math.min(1, pop * 1.6) }}>
        {c.words.map((w, i) => {
          const on = t >= w.at && (i === c.words.length - 1 || t < c.words[i + 1].at)
          return (
            <span key={i} style={{ fontFamily: head, fontWeight: serif ? 700 : 400, fontSize: (on ? 104 : 92) * k, lineHeight: 1.08, textTransform: 'uppercase', color: on ? acc : '#fff', WebkitTextStroke: vertical ? '10px #000' : '8px #000', paintOrder: 'stroke fill', textShadow: '0 6px 18px rgba(0,0,0,.55)', letterSpacing: 1 }}>{w.w}</span>
          )
        })}
      </div>
    </AbsoluteFill>
  )
}

export const VideoComp: React.FC<VideoProps & { vertical: boolean }> = (props) => {
  const { scenes, voice, music, vertical, total, cta, watermark, brand, words } = props
  const look = { acc: brand?.accent || C.acc, head: headFont(brand?.font) }
  const fr = useCurrentFrame()
  // The corner logo stays off the intro and the end card, which show the logo big.
  const t = fr / FPS
  const onCard = scenes.some((s) => (s.type === 'intro' || s.type === 'endcard') && t >= s.at && t < s.at + s.dur)
  return (
    <Look.Provider value={look}>
    <AbsoluteFill style={{ background: C.bg }}>
      <Fonts />
      {scenes.map((s, i) => (
        <Sequence key={i} from={f(s.at)} durationInFrames={Math.max(1, f(s.dur) + 1)} layout="none">
          <SceneShell s={{ ...s, at: 0 }} vertical={vertical} first={i === 0} last={i === scenes.length - 1} logo={brand?.logo} />
        </Sequence>
      ))}
      {brand?.corner && brand.logo && !onCard ? (
        <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: 'flex-end', padding: watermark ? (vertical ? '0 40px 220px 0' : '0 36px 110px 0') : vertical ? '0 40px 120px 0' : '0 36px 34px 0', pointerEvents: 'none' }}>
          <Img src={brand.logo} style={{ width: vertical ? 120 : 96, height: vertical ? 120 : 96, objectFit: 'contain', opacity: 0.82 }} />
        </AbsoluteFill>
      ) : null}
      {words?.length ? <WordCaptions chunks={words} scenes={scenes} vertical={vertical} /> : null}
      {cta ? (
        <Sequence from={Math.max(0, f(total - 3.2))} layout="none">
          <AbsoluteFill style={{ alignItems: 'center', justifyContent: vertical ? 'flex-end' : 'center', paddingBottom: vertical ? 520 : 0 }}>
            <Rise at={0}><div style={{ background: look.acc, color: C.ink, fontFamily: look.head, fontWeight: look.head === S ? 700 : 400, fontSize: vertical ? 64 : 56, padding: '18px 36px', textTransform: 'uppercase' }}>{cta}</div></Rise>
          </AbsoluteFill>
        </Sequence>
      ) : null}
      {watermark ? (
        <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: vertical ? 'flex-start' : 'flex-end', padding: vertical ? '120px 40px' : '0 36px 30px 0' }}>
          <div style={{ background: 'rgba(12,14,16,.62)', color: '#fff', fontFamily: B, fontWeight: 700, fontSize: vertical ? 34 : 26, padding: '10px 18px', borderRadius: 14, border: '2px solid rgba(232,145,58,.8)', letterSpacing: 0.5 }}>{watermark}</div>
        </AbsoluteFill>
      ) : null}
      {voice.map((v, i) => (
        <Sequence key={'v' + i} from={f(v.at)} layout="none">
          <Audio src={v.src} />
        </Sequence>
      ))}
      {music ? <Audio src={music.src} loop volume={(fr) => musicVolume(fr, voice, music.vol) * fade(fr, f(total))} /> : null}
    </AbsoluteFill>
    </Look.Provider>
  )
}

export const Thumb: React.FC<ThumbProps> = ({ img, text, accent, font, logo }) => {
  const head = headFont(font)
  const words = text.split(' ').filter(Boolean)
  // Font size from the longest word, so a long word (BINOCULARS) still fits the 560 px text column.
  const longest = Math.max(1, ...words.map((w) => [...w].length))
  // Width of one capital letter in em: Playfair Bold is much wider than Anton, Cyrillic capitals a little wider again.
  const em = (head === S ? 0.74 : 0.52) * (/[Ѐ-ӿ]/.test(text) ? 1.08 : 1)
  const size = Math.round(Math.min(words.length > 1 ? 150 : 190, 560 / (longest * em)))
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Fonts />
      {img ? <Img src={img} style={{ position: 'absolute', left: 0, top: 0, width: '62%', height: '100%', objectFit: 'cover', filter: 'contrast(1.1) saturate(.9)' }} /> : null}
      <AbsoluteFill style={{ background: 'linear-gradient(90deg, transparent 35%, rgba(12,14,16,.95) 62%)' }} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'flex-end', paddingRight: 60 }}>
        {words.map((w, i) => (
          <div key={i} style={{ fontFamily: head, fontWeight: head === S ? 700 : 400, fontSize: size, lineHeight: 0.95, color: i === words.length - 1 ? accent || C.acc : '#fff', textTransform: 'uppercase', textShadow: '0 6px 30px rgba(0,0,0,.6)', maxWidth: 560, textAlign: 'right' }}>{w}</div>
        ))}
      </AbsoluteFill>
      {logo ? <Img src={logo} style={{ position: 'absolute', right: 28, bottom: 24, width: 84, height: 84, objectFit: 'contain', opacity: 0.9 }} /> : null}
    </AbsoluteFill>
  )
}
