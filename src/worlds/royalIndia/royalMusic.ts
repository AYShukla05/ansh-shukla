import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'
import { elephantState } from './elephantState'
import { useRoyalStore, type WeatherMood } from './royalStore'
import { getRegionLabelForPosition } from './terrainHeight'

/** Authentic mood-matched Indian raga titles. */
export const ROYAL_RAGA_LABELS: Record<WeatherMood, string> = {
  morning: 'Raga Ahir Bhairav · Morning',
  sunset: 'Raga Yaman · Sunset',
  monsoon: 'Raga Mian ki Malhar · Monsoon',
  holi: 'Raga Desh · Phagwa Holi',
  diwali: 'Raga Bhoopali · Diwali Night',
}

export type MusicRegionId = 'himachal' | 'arunachal' | 'goa' | 'rajasthan' | 'south' | 'east' | 'heartland'

const REGION_MUSIC_LABEL: Record<MusicRegionId, string> = {
  himachal: 'Santoor & Bansuri',
  arunachal: 'Mountain Flute & Bowls',
  goa: 'Coastal Guitar & Ghungroo',
  rajasthan: 'Ravanahatha & Manjira',
  south: 'Veena & Mridangam',
  east: 'Dotara & Folk Pulse',
  heartland: 'Sitar & Tabla',
}

/** Detect musical state/region from character position so music smoothly transforms across India. */
export function getMusicRegion(x: number, z: number): MusicRegionId {
  if (x > 102 && z < -46) return 'arunachal'
  if (z < -46 && x > -56 && x < 72) return 'himachal'
  if (x <= -22 && z > -104 && z < 12) return 'rajasthan'
  if (z > 62 && x > -16) return 'south'
  if (x > 36 && z >= -26 && z <= 56) return 'east'
  if (z > 88 || Math.abs(x) > 78 || (x < -30 && z > 20)) return 'goa'
  return 'heartland'
}

/** Dynamic Now Playing pill combining current Indian state/region ensemble + active mood raga. */
export function getRoyalNowPlayingLabel(mood: WeatherMood, regionLabel: string): string {
  const { x, z } = elephantState.position
  const reg = getMusicRegion(x, z)
  const shortState = regionLabel.split('·')[0].trim()
  if (reg === 'heartland') return ROYAL_RAGA_LABELS[mood]
  return `${shortState} · ${REGION_MUSIC_LABEL[reg]}`
}

interface MoodScore {
  saHz: number
  raga: readonly number[]
  phraseA: readonly (number | null)[]
  phraseB: readonly (number | null)[]
  stepSec: number
  talaBeats: number
  wetGain: number
}

const SCORES: Record<WeatherMood, MoodScore> = {
  morning: {
    saHz: 130.81,
    raga: [0, 1, 4, 5, 7, 9, 10, 12, 13, 16],
    phraseA: [0, null, 2, 3, null, 4, null, 3, 2, null, 1, 0, null, null],
    phraseB: [4, null, 5, 6, 7, null, 8, 7, null, 5, 4, null, 2, null],
    stepSec: 0.44,
    talaBeats: 7,
    wetGain: 0.56,
  },
  sunset: {
    saHz: 146.83,
    raga: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16],
    phraseA: [2, 3, 4, null, 5, 6, 7, null, 6, 4, 3, null, 2, 1, 0, null],
    phraseB: [4, null, 6, 7, 8, 7, null, 6, 5, 4, 3, 4, 2, null, 0, null],
    stepSec: 0.36,
    talaBeats: 16,
    wetGain: 0.62,
  },
  monsoon: {
    saHz: 123.47,
    raga: [0, 2, 3, 5, 7, 9, 10, 12, 14],
    phraseA: [0, null, null, 2, 1, null, 3, 4, null, null, 6, 5, 4, null],
    phraseB: [7, null, 6, 4, null, 3, 2, null, 4, 5, 6, 7, null, null],
    stepSec: 0.5,
    talaBeats: 8,
    wetGain: 0.72,
  },
  // Raga Desh — jubilant Phagwa / Holi festival melody with upbeat Dholak groove!
  holi: {
    saHz: 146.83,
    raga: [0, 2, 5, 7, 11, 12, 14, 17],
    phraseA: [0, 1, 2, 3, 4, null, 5, 4, 3, 2, 3, 2, 1, 0, null, null],
    phraseB: [5, 6, 5, 4, 3, 2, 3, 4, 5, null, 4, 3, 2, 1, 0, null],
    stepSec: 0.25,
    talaBeats: 8,
    wetGain: 0.46,
  },
  diwali: {
    saHz: 146.83,
    raga: [0, 2, 4, 7, 9, 12, 14, 16],
    phraseA: [0, 1, 2, null, 3, 4, 5, null, 4, 3, 2, 3, 4, null, 5, null],
    phraseB: [5, 6, 5, 4, 3, null, 4, 5, 7, null, 6, 5, 4, 2, 1, 0],
    stepSec: 0.28,
    talaBeats: 8,
    wetGain: 0.5,
  },
}

const semiToHz = (base: number, semi: number) => base * Math.pow(2, semi / 12)

interface RoyalMusicGraph {
  ctx: AudioContext
  bus: GainNode
  dry: GainNode
  wet: GainNode
  convolver: ConvolverNode
  pinkNoise: AudioBuffer
  timer: number | null
  step: number
  tanpuraStep: number
  nextTime: number
  activeMood: WeatherMood
  activeRegion: MusicRegionId
}

let graph: RoyalMusicGraph | null = null

function createTempleReverbIR(ctx: AudioContext, seconds = 2.1): AudioBuffer {
  const rate = ctx.sampleRate
  const len = Math.floor(rate * seconds)
  const preDelay = Math.floor(rate * 0.022)
  const buf = ctx.createBuffer(2, len, rate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      if (i < preDelay) {
        out[i] = 0
        continue
      }
      const p = (i - preDelay) / Math.max(1, len - preDelay)
      const atk = Math.min(1, (i - preDelay) / (rate * 0.02))
      const env = Math.pow(1 - p, 2.35) * atk
      const raw = Math.random() * 2 - 1
      lp += 0.22 * (raw - lp)
      out[i] = lp * env * 0.36
    }
  }
  return buf
}

function createPinkBuffer(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 2)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.997 * b0 + w * 0.03
    b1 = 0.985 * b1 + w * 0.032
    b2 = 0.95 * b2 + w * 0.045
    d[i] = (b0 + b1 + b2 + w * 0.12) * 0.38
  }
  return buf
}

function makePanDest(g: RoyalMusicGraph, pan: number, sendWet = 0.55): AudioNode {
  const p = typeof g.ctx.createStereoPanner === 'function' ? g.ctx.createStereoPanner() : g.ctx.createGain()
  if ('pan' in p) p.pan.value = pan
  const dGain = g.ctx.createGain()
  dGain.gain.value = 0.85
  const wGain = g.ctx.createGain()
  wGain.gain.value = sendWet
  p.connect(dGain)
  dGain.connect(g.dry)
  p.connect(wGain)
  wGain.connect(g.wet)
  return p
}

function playTanpuraPluck(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.18, 0.72)
  const osc = ctx.createOscillator()
  const harm = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const hGain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(freq, t)
  harm.type = 'triangle'
  harm.frequency.setValueAtTime(freq * 2.003, t)
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(freq * 3.2, t)
  filter.frequency.exponentialRampToValueAtTime(freq * 1.4, t + 2.4)
  filter.Q.value = 1.4
  hGain.gain.value = 0.36
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.9)
  osc.connect(filter)
  harm.connect(hGain)
  hGain.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(t)
  harm.start(t)
  osc.stop(t + 3.0)
  harm.stop(t + 3.0)
}

function playBansuri(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.22, 0.68)
  const osc = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vibDepth = ctx.createGain()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq * 0.965, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.11, dur * 0.25))
  vib.frequency.value = 5.1
  vibDepth.gain.setValueAtTime(0, t)
  vibDepth.gain.linearRampToValueAtTime(freq * 0.0085, t + Math.min(0.22, dur * 0.45))
  vib.connect(vibDepth)
  vibDepth.connect(osc.frequency)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.08)
  gain.gain.setValueAtTime(vol * 0.85, Math.max(t + 0.1, t + dur - 0.14))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(t)
  vib.start(t)
  osc.stop(t + dur + 0.12)
  vib.stop(t + dur + 0.12)

  const breath = ctx.createBufferSource()
  breath.buffer = g.pinkNoise
  const bf = ctx.createBiquadFilter()
  bf.type = 'bandpass'
  bf.frequency.value = Math.min(3400, freq * 1.45)
  bf.Q.value = 2.6
  const bg = ctx.createGain()
  bg.gain.setValueAtTime(0.0001, t)
  bg.gain.exponentialRampToValueAtTime(vol * 0.24, t + 0.04)
  bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.28, dur))
  breath.connect(bf)
  bf.connect(bg)
  bg.connect(dest)
  breath.start(t, Math.random() * 1.1, Math.min(0.32, dur + 0.02))
}

function playSitar(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, bendUp = false) {
  const { ctx } = g
  const dest = makePanDest(g, 0.22, 0.64)
  const osc = ctx.createOscillator()
  const symp = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const sGain = ctx.createGain()
  osc.type = 'sawtooth'
  if (bendUp) {
    osc.frequency.setValueAtTime(freq * 0.89, t)
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.18)
  } else {
    osc.frequency.setValueAtTime(freq * 1.012, t)
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.09)
  }
  symp.type = 'triangle'
  symp.frequency.setValueAtTime(freq * 2.005, t)
  sGain.gain.value = 0.28
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(Math.min(4200, freq * 4.2), t)
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.5), t + dur)
  filter.Q.value = 1.6
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35)
  osc.connect(filter)
  symp.connect(sGain)
  sGain.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(t)
  symp.start(t)
  osc.stop(t + dur + 0.4)
  symp.stop(t + dur + 0.4)
}

/** Warm coastal nylon-string acoustic guitar pluck for Goa / Konkan / Malabar shores */
function playCoastalGuitar(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.26, 0.46)
  const osc = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, t)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(Math.min(2800, freq * 3.8), t)
  f.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.1), t + 0.65)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85)
  osc.connect(f)
  f.connect(gain)
  gain.connect(dest)
  osc.start(t)
  osc.stop(t + 0.9)
}

/** Crisp Bengali Dotara / Ektara folk pluck */
function playDotara(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.14, 0.4)
  const osc = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(freq * 1.03, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03)
  f.type = 'bandpass'
  f.frequency.value = freq * 2.1
  f.Q.value = 2.4
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
  osc.connect(f)
  f.connect(gain)
  gain.connect(dest)
  osc.start(t)
  osc.stop(t + 0.38)
}

function playSarangi(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.05, 0.78)
  const osc = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vd = ctx.createGain()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(freq * 0.94, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.24, dur * 0.4))
  vib.frequency.value = 4.6
  vd.gain.value = freq * 0.011
  vib.connect(vd)
  vd.connect(osc.frequency)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(920, t)
  f.frequency.exponentialRampToValueAtTime(1650, t + dur * 0.4)
  f.frequency.exponentialRampToValueAtTime(680, t + dur + 0.25)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.22)
  gain.gain.setValueAtTime(vol * 0.78, Math.max(t + 0.24, t + dur - 0.16))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.28)
  osc.connect(f)
  f.connect(gain)
  gain.connect(dest)
  osc.start(t)
  vib.start(t)
  osc.stop(t + dur + 0.34)
  vib.stop(t + dur + 0.34)
}

function playShehnai(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.08, 0.56)
  const a = ctx.createOscillator()
  const b = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  a.type = 'sawtooth'
  b.type = 'square'
  a.frequency.setValueAtTime(freq * 0.985, t)
  a.frequency.exponentialRampToValueAtTime(freq, t + 0.05)
  b.frequency.setValueAtTime(freq * 1.003, t)
  f.type = 'bandpass'
  f.frequency.value = Math.min(2600, freq * 2.15)
  f.Q.value = 1.85
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.032)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)
  a.connect(f)
  b.connect(f)
  f.connect(gain)
  gain.connect(dest)
  a.start(t)
  b.start(t)
  a.stop(t + dur + 0.12)
  b.stop(t + dur + 0.12)
}

function playSantoorSparkle(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.32, 0.62)
  ;[1, 2].forEach((mult, idx) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq * mult, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(idx === 0 ? vol : vol * 0.38, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.95 : 0.45))
    osc.connect(gain)
    gain.connect(dest)
    osc.start(t)
    osc.stop(t + 1.0)
  })
}

function playTablaStroke(
  g: RoyalMusicGraph,
  t: number,
  kind: 'dha' | 'dhi' | 'tin' | 'na' | 'ge' | 'dhol' | 'manjira' | 'ghungroo',
  vol: number,
) {
  const { ctx } = g
  const pan = kind === 'ge' || kind === 'dhol' ? -0.16 : kind === 'manjira' || kind === 'ghungroo' ? 0.34 : 0.14
  const dest = makePanDest(g, pan, kind === 'manjira' || kind === 'ghungroo' ? 0.46 : 0.34)

  if (kind === 'manjira' || kind === 'ghungroo') {
    const freqs = kind === 'ghungroo' ? [4400, 6220, 7600] : [3420, 5130]
    freqs.forEach((hf, idx) => {
      const o = ctx.createOscillator()
      const gn = ctx.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(hf, t)
      gn.gain.setValueAtTime(0.0001, t)
      gn.gain.exponentialRampToValueAtTime(idx === 0 ? vol * 0.3 : vol * 0.13, t + 0.004)
      gn.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'ghungroo' ? 0.16 : 0.38))
      o.connect(gn)
      gn.connect(dest)
      o.start(t)
      o.stop(t + 0.42)
    })
    return
  }

  if (kind === 'dha' || kind === 'dhi' || kind === 'ge' || kind === 'dhol') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    const f0 = kind === 'dhol' ? 128 : kind === 'ge' ? 98 : 112
    const fEnd = kind === 'dhol' ? 62 : 76
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(f0 * 1.16, t + 0.03)
    o.frequency.exponentialRampToValueAtTime(fEnd, t + 0.24)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * (kind === 'dhol' ? 0.92 : 0.68), t + 0.008)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.34)
  }

  if (kind !== 'ge') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'triangle'
    const hi = kind === 'na' ? 420 : kind === 'tin' ? 355 : kind === 'dhol' ? 245 : 310
    o.frequency.setValueAtTime(hi * 1.04, t)
    o.frequency.exponentialRampToValueAtTime(hi, t + 0.025)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * (kind === 'na' ? 0.42 : 0.34), t + 0.005)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'tin' ? 0.28 : 0.16))
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.3)
  }
}

function playDungchenHorn(g: RoyalMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.35, 0.85)
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(65.41, t)
  f.type = 'lowpass'
  f.frequency.value = 260
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.7)
  gn.gain.setValueAtTime(vol * 0.85, t + 1.8)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 3.2)
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 3.3)
}

function scheduleBeat(g: RoyalMusicGraph, mood: WeatherMood, region: MusicRegionId, t: number) {
  const score = SCORES[mood]
  const beat = g.step % score.talaBeats
  const phrase = Math.floor(g.step / 14) % 2 === 0 ? score.phraseA : score.phraseB
  const noteIdx = phrase[g.step % phrase.length]

  // 1. Slow breathing Tanpura cycle (softer on coastal Goa where acoustic guitar leads)
  if (g.step % 4 === 0) {
    const tPattern = [7, 12, 0, 0]
    const semi = tPattern[g.tanpuraStep % 4]
    const droneVol = region === 'goa' ? 0.022 : mood === 'monsoon' ? 0.052 : 0.044
    playTanpuraPluck(g, t, semiToHz(score.saHz, semi), droneVol)
    g.tanpuraStep += 1
  }

  // 2. Mood & Region-specific Tala percussion groove
  if (region === 'goa') {
    if (beat === 0 || beat === 3 || beat === 6) playTablaStroke(g, t, 'ghungroo', 0.14)
    if (beat === 0 || beat === 4) playTablaStroke(g, t, 'ge', 0.09)
  } else if (mood === 'holi') {
    if (beat === 0) {
      playTablaStroke(g, t, 'dhol', 0.21)
      playTablaStroke(g, t, 'manjira', 0.14)
    } else if (beat === 2 || beat === 5) playTablaStroke(g, t, 'na', 0.13)
    else if (beat === 3 || beat === 6) playTablaStroke(g, t, 'dhol', 0.15)
    else if (beat === 4) playTablaStroke(g, t, 'ghungroo', 0.18)
  } else if (mood === 'diwali') {
    if (beat === 0) {
      playTablaStroke(g, t, 'dhol', 0.19)
      playTablaStroke(g, t, 'manjira', 0.16)
    } else if (beat === 2) playTablaStroke(g, t, 'na', 0.13)
    else if (beat === 3) playTablaStroke(g, t, 'dhol', 0.14)
    else if (beat === 4) {
      playTablaStroke(g, t, 'dha', 0.16)
      playTablaStroke(g, t, 'manjira', 0.14)
    } else if (beat === 6) playTablaStroke(g, t, 'dhol', 0.15)
    else if (beat === 7) playTablaStroke(g, t, 'manjira', 0.1)
  } else if (mood === 'monsoon') {
    if (beat === 0) playTablaStroke(g, t, 'dhol', 0.16)
    else if (beat === 3) playTablaStroke(g, t, 'ge', 0.11)
    else if (beat === 4) playTablaStroke(g, t, 'dha', 0.13)
    else if (beat === 6) playTablaStroke(g, t, 'tin', 0.09)
  } else if (mood === 'sunset') {
    if (beat === 0) playTablaStroke(g, t, 'dha', 0.16)
    else if (beat === 2 || beat === 6 || beat === 14) playTablaStroke(g, t, 'dhi', 0.11)
    else if (beat === 4) playTablaStroke(g, t, 'dha', 0.14)
    else if (beat === 8) playTablaStroke(g, t, 'tin', 0.12)
    else if (beat === 10) playTablaStroke(g, t, 'na', 0.095)
    else if (beat === 12) playTablaStroke(g, t, 'dha', 0.15)
  } else {
    // Morning Rupak Taal
    if (beat === 0 || beat === 2) playTablaStroke(g, t, 'tin', 0.095)
    else if (beat === 3) playTablaStroke(g, t, 'dhi', 0.12)
    else if (beat === 5) playTablaStroke(g, t, 'dha', 0.11)
  }

  // 3. Lead melody voice crossfades dynamically by Indian state/region AND mood!
  if (noteIdx !== null) {
    const semi = score.raga[Math.min(noteIdx, score.raga.length - 1)]
    const leadHz = semiToHz(score.saHz * 2, semi)
    const dur = score.stepSec * (mood === 'monsoon' ? 2.4 : mood === 'holi' || mood === 'diwali' ? 1.15 : 1.75)

    if (region === 'himachal') {
      // Himachal/Kashmir/Ladakh: hammered Santoor + soaring Bansuri
      playSantoorSparkle(g, t, leadHz, 0.068)
      if (beat % 2 === 0) playBansuri(g, t, leadHz, dur, 0.068)
    } else if (region === 'arunachal') {
      // Arunachal/North-East: airy bamboo flute
      playBansuri(g, t, leadHz * 1.122, dur * 1.1, 0.088)
    } else if (region === 'goa') {
      // Goa / Konkan / Islands: breezy coastal acoustic guitar pluck
      playCoastalGuitar(g, t, leadHz, 0.095)
      if (beat % 4 === 2) playCoastalGuitar(g, t + score.stepSec * 0.5, leadHz * 1.25, 0.062)
    } else if (region === 'rajasthan') {
      // Rajasthan / Kutch: bowed Ravanahatha/Sarangi + desert manjira sparkle
      playSarangi(g, t, leadHz, dur, 0.072)
      if (beat % 2 === 1) playTablaStroke(g, t, 'manjira', 0.095)
    } else if (region === 'south') {
      // Tamil Nadu / Kerala South: classical resonant Veena/Sitar + bright pluck
      playSitar(g, t, leadHz, dur, 0.078, beat === 0 || beat === 4)
    } else if (region === 'east') {
      // Bengal / Odisha East: soulful plucked Dotara folk twang
      playDotara(g, t, leadHz, 0.052)
    } else if (mood === 'morning') {
      playBansuri(g, t, leadHz, dur, 0.085)
    } else if (mood === 'sunset') {
      playSitar(g, t, leadHz, dur, 0.072, beat === 0 || beat === 8)
      if (beat % 4 === 2) {
        playSantoorSparkle(g, t + score.stepSec * 0.5, semiToHz(score.saHz * 4, semi), 0.036)
      }
    } else if (mood === 'monsoon') {
      playSarangi(g, t, leadHz, dur, 0.068)
    } else if (mood === 'holi') {
      playBansuri(g, t, leadHz, dur, 0.078)
      if (beat % 2 === 0) playSantoorSparkle(g, t, semiToHz(score.saHz * 4, semi), 0.044)
    } else {
      playShehnai(g, t, leadHz, dur, 0.056)
      if (beat % 2 === 0) {
        playSantoorSparkle(g, t, semiToHz(score.saHz * 4, semi), 0.038)
      }
    }
  }

  // 4. Deep Himalayan dungchen horn cadence in Ladakh / Himachal / Arunachal
  if ((region === 'himachal' || region === 'arunachal') && g.step % 28 === 0) {
    playDungchenHorn(g, t, 0.078)
  }

  g.step += 1
}

function ensureRoyalMusic(): RoyalMusicGraph | null {
  const out = getAudioOutput()
  if (!out) return null
  if (graph && graph.ctx === out.ctx) return graph

  const { ctx, out: master } = out
  const bus = ctx.createGain()
  bus.gain.value = 0.0001
  const dry = ctx.createGain()
  const wet = ctx.createGain()
  wet.gain.value = 0.58
  const convolver = ctx.createConvolver()
  convolver.buffer = createTempleReverbIR(ctx)

  dry.connect(bus)
  wet.connect(convolver)
  convolver.connect(bus)
  bus.connect(master)

  const g: RoyalMusicGraph = {
    ctx,
    bus,
    dry,
    wet,
    convolver,
    pinkNoise: createPinkBuffer(ctx),
    timer: null,
    step: 0,
    tanpuraStep: 0,
    nextTime: ctx.currentTime + 0.06,
    activeMood: useRoyalStore.getState().weatherMood,
    activeRegion: getMusicRegion(elephantState.position.x, elephantState.position.z),
  }

  g.timer = window.setInterval(() => {
    if (graph !== g) return
    const hidden = typeof document !== 'undefined' && document.hidden
    if (hidden || isMuted() || isMusicMuted() || g.ctx.state !== 'running') {
      g.nextTime = g.ctx.currentTime + 0.08
      return
    }
    const mood = useRoyalStore.getState().weatherMood
    const region = getMusicRegion(elephantState.position.x, elephantState.position.z)
    if (mood !== g.activeMood) {
      g.activeMood = mood
      g.step = 0
      g.nextTime = g.ctx.currentTime + 0.08
      g.wet.gain.setTargetAtTime(SCORES[mood].wetGain, g.ctx.currentTime, 0.25)
    }
    if (region !== g.activeRegion) {
      g.activeRegion = region
      // Subtle smooth acoustic shift when crossing into a new Indian state/region
      const regionWet = region === 'himachal' || region === 'arunachal' ? 0.72 : region === 'goa' ? 0.42 : SCORES[mood].wetGain
      g.wet.gain.setTargetAtTime(regionWet, g.ctx.currentTime, 0.45)
    }
    const score = SCORES[mood]
    if (g.nextTime < g.ctx.currentTime - 0.16) g.nextTime = g.ctx.currentTime + 0.05
    while (g.nextTime < g.ctx.currentTime + 0.18) {
      scheduleBeat(g, mood, region, g.nextTime)
      g.nextTime += score.stepSec
    }
  }, 35)

  graph = g
  return g
}

export function updateRoyalMusic(): void {
  const g = ensureRoyalMusic()
  if (!g) return
  const target = isMuted() || isMusicMuted() ? 0.0001 : 0.72
  g.bus.gain.setTargetAtTime(target, g.ctx.currentTime, 0.18)
}

export function disposeRoyalMusic(): void {
  if (!graph) return
  if (graph.timer !== null) window.clearInterval(graph.timer)
  try {
    graph.bus.disconnect()
  } catch {
    // ignore
  }
  graph = null
}

/** Helper used by UI/verification to verify live region label matches music profile. */
export function getActiveMusicSummary(): string {
  const mood = useRoyalStore.getState().weatherMood
  const reg = getRegionLabelForPosition(elephantState.position.x, elephantState.position.z)
  return getRoyalNowPlayingLabel(mood, reg)
}
