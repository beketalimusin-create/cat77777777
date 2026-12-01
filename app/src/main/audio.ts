import fs from 'node:fs'

// PCM s16le mono helpers: trim leading/trailing silence, write a WAV file, report duration.
export const SR = 44100

export function trimSilence(pcm: Buffer, threshold = 0.012, padMs = 60): Buffer {
  const n = Math.floor(pcm.length / 2)
  const thr = threshold * 32768
  const win = Math.floor(SR * 0.01)
  const loud = (i: number): boolean => {
    let peak = 0
    for (let k = i; k < Math.min(n, i + win); k++) peak = Math.max(peak, Math.abs(pcm.readInt16LE(k * 2)))
    return peak > thr
  }
  let s = 0
  while (s < n && !loud(s)) s += win
  let e = n - win
  while (e > s && !loud(e)) e -= win
  const pad = Math.floor((SR * padMs) / 1000)
  s = Math.max(0, s - pad)
  e = Math.min(n, e + win + pad)
  return pcm.subarray(s * 2, e * 2)
}

export function writeWav(file: string, pcm: Buffer, sampleRate = SR): void {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20) // PCM
  h.writeUInt16LE(1, 22) // mono
  h.writeUInt32LE(sampleRate, 24)
  h.writeUInt32LE(sampleRate * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(pcm.length, 40)
  fs.writeFileSync(file, Buffer.concat([h, pcm]))
}

export const pcmSeconds = (pcm: Buffer, sampleRate = SR): number => pcm.length / 2 / sampleRate

// Loudness normalisation for speech: bring the RMS of the voiced part to a target level, then a soft limiter
// keeps peaks under full scale. Voice at about -16 dBFS RMS gives a final mix near -14 LUFS.
export function normalise(pcm: Buffer, targetRms = 0.24): Buffer {
  const n = Math.floor(pcm.length / 2)
  if (!n) return pcm
  let sum = 0, cnt = 0
  for (let i = 0; i < n; i++) {
    const v = pcm.readInt16LE(i * 2) / 32768
    if (Math.abs(v) > 0.01) {
      sum += v * v
      cnt++
    }
  }
  const rms = Math.sqrt(sum / Math.max(1, cnt))
  const g = Math.min(8, targetRms / Math.max(1e-4, rms))
  const out = Buffer.alloc(n * 2)
  const knee = 0.7
  for (let i = 0; i < n; i++) {
    let v = (pcm.readInt16LE(i * 2) / 32768) * g
    const a = Math.abs(v)
    if (a > knee) v = Math.sign(v) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)))
    out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 32767 * 0.97))), i * 2)
  }
  return out
}

export function writeWavBuffer(pcm: Buffer, sampleRate = SR): Buffer {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(sampleRate, 24)
  h.writeUInt32LE(sampleRate * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}
