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
  himachal: 'Pahadi Suite · Santoor & Bansuri',
  arunachal: 'Cloud Mist · Flute & Bowls',
  goa: 'Shoreline Acoustic · Guitar & Pad',
  rajasthan: 'Maand Desert · Ravanahatha & Dhol',
  south: 'Carnatic Adi · Veena & Mridangam',
  east: 'Baul Folk · Dotara & Sway',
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

interface ScoreProfile {
  saHz: number
  scale: readonly number[]
  /** 4 distinct evolving phrases: Alap (calm), Gat A (theme), Call-Response, Return/Rest */
  phrases: readonly (readonly (number | null)[])[]
  /** Ambient harmonic chord roots (semitones above Sa) for lush tourism-film warmth */
  padChords: readonly (readonly number[])[]
  stepSec: number
  talaBeats: number
  wetGain: number
  useTanpura: boolean
  padVol: number
}

const MOOD_SCORES: Record<WeatherMood, ScoreProfile> = {
  morning: {
    saHz: 130.81, // C3
    scale: [0, 1, 4, 5, 7, 9, 10, 12, 13, 16], // Ahir Bhairav
    phrases: [
      [0, null, null, 2, null, 3, null, 4, null, null, 3, 2, null, null],
      [0, null, 2, 3, null, 4, 5, null, 4, 3, 2, null, 1, 0],
      [4, null, 5, 6, 7, null, 8, 7, null, 5, 4, 3, 2, null],
      [7, null, null, 4, null, 2, null, 1, null, 0, null, null, null, null],
    ],
    padChords: [
      [0, 7, 12],
      [0, 4, 7],
      [5, 9, 12],
      [0, 7, 16],
    ],
    stepSec: 0.42,
    talaBeats: 7, // Rupak Taal
    wetGain: 0.58,
    useTanpura: true,
    padVol: 0.024,
  },
  sunset: {
    saHz: 146.83, // D3
    scale: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16], // Yaman (Lydian glow!)
    phrases: [
      [null, 2, null, 3, 4, null, null, 6, null, 4, 3, 2, null, null, 0, null],
      [2, 3, 4, null, 5, 6, 7, null, 6, 4, 3, null, 2, 1, 0, null],
      [4, 5, 6, 7, 8, null, 7, 6, 5, 4, 6, 4, 3, 2, null, null],
      [7, null, 6, null, 4, null, 3, 2, 1, null, 0, null, null, null, null, null],
    ],
    padChords: [
      [0, 4, 7, 11],
      [2, 6, 9, 14],
      [4, 7, 11, 16],
      [0, 7, 12, 18],
    ],
    stepSec: 0.36,
    talaBeats: 16, // Teentaal
    wetGain: 0.64,
    useTanpura: true,
    padVol: 0.028,
  },
  monsoon: {
    saHz: 123.47, // B2
    scale: [0, 2, 3, 5, 7, 9, 10, 12, 14], // Mian ki Malhar
    phrases: [
      [0, null, null, null, 2, 1, null, null, 3, 4, null, null, 3, null],
      [0, null, 2, 3, null, 4, 5, 6, null, 5, 4, 3, 2, 0],
      [7, null, 6, 4, null, 3, 2, null, 4, 5, 6, 7, null, null],
      [4, null, null, 2, null, 1, null, 0, null, null, null, null, null, null],
    ],
    padChords: [
      [0, 3, 7, 10],
      [5, 7, 12],
      [0, 7, 15],
      [0, 5, 10],
    ],
    stepSec: 0.48,
    talaBeats: 8,
    wetGain: 0.74,
    useTanpura: true,
    padVol: 0.032,
  },
  holi: {
    saHz: 155.56, // Eb3 (bright celebratory shift!)
    scale: [0, 2, 5, 7, 9, 11, 12, 14, 17], // Desh
    phrases: [
      [0, 2, 3, 4, 5, null, 4, 3, 2, 3, 4, null, 5, null, null, null],
      [0, 1, 2, 3, 4, null, 5, 4, 3, 2, 3, 2, 1, 0, null, null],
      [5, 6, 5, 4, 3, 2, 3, 4, 5, 6, 7, null, 6, 5, 4, null],
      [4, null, 3, 2, 1, 0, 2, 3, 4, null, 5, 4, 2, 0, null, null],
    ],
    padChords: [
      [0, 7, 12],
      [5, 9, 12],
      [7, 11, 14],
      [0, 5, 12],
    ],
    stepSec: 0.24,
    talaBeats: 8, // Keherwa folk bounce
    wetGain: 0.48,
    useTanpura: true,
    padVol: 0.02,
  },
  diwali: {
    saHz: 174.61, // F3 (radiant night festival lift!)
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19], // Bhoopali pentatonic sparkle
    phrases: [
      [0, null, 2, 4, null, 5, 4, null, 2, 1, 0, null, null, null, null, null],
      [0, 1, 2, null, 3, 4, 5, null, 4, 3, 2, 3, 4, null, 5, null],
      [5, 6, 7, null, 6, 5, 4, 3, 4, 5, 7, null, 6, 5, 4, 2],
      [4, null, 2, null, 3, 2, 1, 0, null, 2, 4, null, 5, null, null, null],
    ],
    padChords: [
      [0, 4, 7, 12],
      [2, 7, 9, 14],
      [4, 9, 12, 16],
      [0, 7, 14],
    ],
    stepSec: 0.28,
    talaBeats: 8,
    wetGain: 0.56,
    useTanpura: true,
    padVol: 0.028,
  },
}

/** Distinct regional musical DNA so crossing states feels like a new chapter in an India travel film! */
const REGION_SCORES: Partial<Record<MusicRegionId, ScoreProfile>> = {
  himachal: {
    saHz: 174.61, // F3 crisp mountain air
    scale: [0, 2, 4, 7, 9, 12, 14, 16], // Pahadi
    phrases: [
      [0, null, null, null, 2, null, null, 4, null, null, null, null],
      [0, null, 2, 3, null, 4, 5, null, 4, null, 2, 0],
      [4, null, 5, 6, 7, null, 6, 4, null, 3, 2, null],
      [5, null, null, 4, null, null, 2, null, 0, null, null, null],
    ],
    padChords: [
      [0, 7, 12],
      [0, 4, 7],
      [5, 7, 12],
      [0, 7, 16],
    ],
    stepSec: 0.49,
    talaBeats: 6, // Slow sweeping alpine waltz
    wetGain: 0.78,
    useTanpura: false,
    padVol: 0.036,
  },
  arunachal: {
    saHz: 196.0, // G3 airy eastern mist
    scale: [0, 2, 5, 7, 9, 12, 14, 17],
    phrases: [
      [0, null, null, 2, null, null, 3, null, null, 4, null, null],
      [4, null, 3, 2, null, 0, null, 2, 3, 5, null, null],
      [5, null, 4, 3, 2, null, 3, 4, 5, null, 6, null],
      [4, null, null, 2, null, null, 0, null, null, null, null, null],
    ],
    padChords: [
      [0, 7, 14],
      [0, 5, 12],
      [7, 12, 14],
      [0, 7, 12],
    ],
    stepSec: 0.52,
    talaBeats: 6,
    wetGain: 0.8,
    useTanpura: false,
    padVol: 0.034,
  },
  goa: {
    saHz: 220.0, // A3 breezy coastal sun
    scale: [0, 2, 4, 7, 9, 11, 12, 14], // Warm major-7 beach breeze
    phrases: [
      [0, 2, 4, null, 6, 4, 2, null, 3, 4, 2, 0],
      [4, null, 6, 7, 6, 4, 2, 4, 3, null, 2, null],
      [0, 2, 3, 4, 6, null, 7, 6, 4, 3, 2, 0],
      [2, null, 4, null, 3, 2, 0, null, null, null, null, null],
    ],
    padChords: [
      [0, 4, 7, 11],
      [9, 12, 16, 19],
      [5, 9, 12, 16],
      [7, 11, 14, 19],
    ],
    stepSec: 0.34,
    talaBeats: 8,
    wetGain: 0.44,
    useTanpura: false,
    padVol: 0.03,
  },
  rajasthan: {
    saHz: 130.81, // C3 earthy Thar sands
    scale: [0, 2, 4, 5, 7, 9, 10, 12, 14], // Maand / Khamaj desert hue
    phrases: [
      [0, 2, 4, 5, null, 4, 3, 2, 0, null, 2, null],
      [4, 5, 6, 7, null, 6, 5, 4, 2, 4, 5, null],
      [6, null, 5, 4, 3, 2, 4, 3, 2, 1, 0, null],
      [0, null, 2, 4, 5, 4, 2, null, 0, null, null, null],
    ],
    padChords: [
      [0, 7, 12],
      [5, 9, 12],
      [7, 10, 14],
      [0, 7, 10],
    ],
    stepSec: 0.27,
    talaBeats: 6, // Driving 6/8 desert gallop!
    wetGain: 0.56,
    useTanpura: true,
    padVol: 0.022,
  },
  south: {
    saHz: 164.81, // E3 classical Chola resonance
    scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], // Shankarabharanam
    phrases: [
      [0, 1, 2, 3, 4, null, 5, 4, 3, 2, 1, 0, 2, 4, null, null],
      [4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 4, 5, 6, 4, 2, null],
      [7, null, 6, 5, 4, 5, 6, 7, 8, null, 7, 6, 4, 2, 1, 0],
      [2, 3, 4, null, 5, 4, 2, 1, 0, null, null, null, 4, 2, 0, null],
    ],
    padChords: [
      [0, 7, 12],
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
    ],
    stepSec: 0.29,
    talaBeats: 8, // Adi Taal
    wetGain: 0.54,
    useTanpura: true,
    padVol: 0.022,
  },
  east: {
    saHz: 155.56, // Eb3 warm river delta
    scale: [0, 2, 4, 7, 9, 12, 14, 16], // Soulful Baul pentatonic
    phrases: [
      [0, null, 2, 4, 5, 4, 2, 0, 2, null, 4, null],
      [4, 5, 6, 5, 4, 2, 3, 4, 5, null, 4, 2],
      [0, 2, 4, null, 6, 5, 4, 2, 4, 2, 0, null],
      [5, null, 4, 2, 0, null, 2, null, 0, null, null, null],
    ],
    padChords: [
      [0, 7, 12],
      [5, 9, 12],
      [2, 7, 14],
      [0, 4, 7],
    ],
    stepSec: 0.31,
    talaBeats: 6, // Lilting 6/8 river-boat folk sway
    wetGain: 0.52,
    useTanpura: false,
    padVol: 0.026,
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
  phraseIdx: number
  tanpuraStep: number
  nextTime: number
  activeMood: WeatherMood
  activeRegion: MusicRegionId
}

let graph: RoyalMusicGraph | null = null

function createTempleReverbIR(ctx: AudioContext, seconds = 2.25): AudioBuffer {
  const rate = ctx.sampleRate
  const len = Math.floor(rate * seconds)
  const preDelay = Math.floor(rate * 0.024)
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
      const atk = Math.min(1, (i - preDelay) / (rate * 0.022))
      const env = Math.pow(1 - p, 2.3) * atk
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
  dGain.gain.value = 0.84
  const wGain = g.ctx.createGain()
  wGain.gain.value = sendWet
  p.connect(dGain)
  dGain.connect(g.dry)
  p.connect(wGain)
  wGain.connect(g.wet)
  return p
}

/** Lush cinematic pad chord swelling gently underneath each section (instant travel-film depth!) */
function playWarmPadChord(g: RoyalMusicGraph, t: number, freqs: number[], dur: number, vol: number) {
  const { ctx } = g
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(620, t)
  filter.frequency.linearRampToValueAtTime(1180, t + dur * 0.45)
  filter.frequency.linearRampToValueAtTime(520, t + dur)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(1.1, dur * 0.32))
  gain.gain.setValueAtTime(vol * 0.82, Math.max(t + 1.2, t + dur - 0.9))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35)
  filter.connect(gain)
  gain.connect(makePanDest(g, 0, 0.72))

  freqs.forEach((f, idx) => {
    const o = ctx.createOscillator()
    o.type = idx === 0 ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(f * (idx % 2 === 0 ? 0.9985 : 1.0015), t)
    o.connect(filter)
    o.start(t)
    o.stop(t + dur + 0.4)
  })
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
  filter.frequency.setValueAtTime(freq * 3.1, t)
  filter.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 2.4)
  filter.Q.value = 1.4
  hGain.gain.value = 0.34
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.95)
  osc.connect(filter)
  harm.connect(hGain)
  hGain.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(t)
  harm.start(t)
  osc.stop(t + 3.05)
  harm.stop(t + 3.05)
}

function playBansuri(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, slideFrom?: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.22, 0.72)
  const osc = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vibDepth = ctx.createGain()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(slideFrom ?? freq * 0.96, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.16, dur * 0.3))
  vib.frequency.value = 5.0
  vibDepth.gain.setValueAtTime(0, t)
  vibDepth.gain.linearRampToValueAtTime(freq * 0.009, t + Math.min(0.24, dur * 0.45))
  vib.connect(vibDepth)
  vibDepth.connect(osc.frequency)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.09)
  gain.gain.setValueAtTime(vol * 0.85, Math.max(t + 0.12, t + dur - 0.16))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(t)
  vib.start(t)
  osc.stop(t + dur + 0.16)
  vib.stop(t + dur + 0.16)

  const breath = ctx.createBufferSource()
  breath.buffer = g.pinkNoise
  const bf = ctx.createBiquadFilter()
  bf.type = 'bandpass'
  bf.frequency.value = Math.min(3400, freq * 1.45)
  bf.Q.value = 2.6
  const bg = ctx.createGain()
  bg.gain.setValueAtTime(0.0001, t)
  bg.gain.exponentialRampToValueAtTime(vol * 0.24, t + 0.05)
  bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.32, dur))
  breath.connect(bf)
  bf.connect(bg)
  bg.connect(dest)
  breath.start(t, Math.random() * 1.1, Math.min(0.36, dur + 0.02))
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
    osc.frequency.setValueAtTime(freq * 0.885, t)
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.18)
  } else {
    osc.frequency.setValueAtTime(freq * 1.014, t)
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
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.36)
  osc.connect(filter)
  symp.connect(sGain)
  sGain.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(t)
  symp.start(t)
  osc.stop(t + dur + 0.42)
  symp.stop(t + dur + 0.42)
}

function playCoastalGuitar(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.24, 0.48)
  const osc = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, t)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(Math.min(2800, freq * 3.8), t)
  f.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.1), t + 0.72)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.92)
  osc.connect(f)
  f.connect(gain)
  gain.connect(dest)
  osc.start(t)
  osc.stop(t + 0.98)
}

function playDotara(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.14, 0.42)
  const osc = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(freq * 1.035, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.032)
  f.type = 'bandpass'
  f.frequency.value = freq * 2.1
  f.Q.value = 2.4
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36)
  osc.connect(f)
  f.connect(gain)
  gain.connect(dest)
  osc.start(t)
  osc.stop(t + 0.4)
}

function playSarangi(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, slideFrom?: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.05, 0.76)
  const osc = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vd = ctx.createGain()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(slideFrom ?? freq * 0.935, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.24, dur * 0.42))
  vib.frequency.value = 4.7
  vd.gain.value = freq * 0.012
  vib.connect(vd)
  vd.connect(osc.frequency)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(920, t)
  f.frequency.exponentialRampToValueAtTime(1650, t + dur * 0.42)
  f.frequency.exponentialRampToValueAtTime(680, t + dur + 0.25)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.2)
  gain.gain.setValueAtTime(vol * 0.78, Math.max(t + 0.22, t + dur - 0.16))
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
  const dest = makePanDest(g, 0.32, 0.65)
  ;[1, 2].forEach((mult, idx) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq * mult, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(idx === 0 ? vol : vol * 0.38, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 1.05 : 0.48))
    osc.connect(gain)
    gain.connect(dest)
    osc.start(t)
    osc.stop(t + 1.1)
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

/** Gentle 2-second regional arrival sting when entering a new Indian musical landscape. */
function playRegionTransitionSting(g: RoyalMusicGraph, region: MusicRegionId) {
  const t = g.ctx.currentTime + 0.05
  if (region === 'goa') {
    ;[220, 277.18, 329.63, 415.3].forEach((f, i) => playCoastalGuitar(g, t + i * 0.09, f, 0.068))
  } else if (region === 'himachal' || region === 'arunachal') {
    playSantoorSparkle(g, t, 349.23, 0.062)
    playSantoorSparkle(g, t + 0.14, 523.25, 0.052)
  } else if (region === 'rajasthan') {
    playSarangi(g, t, 261.63, 1.3, 0.052, 233.08)
    playTablaStroke(g, t, 'manjira', 0.11)
  } else if (region === 'south') {
    playSitar(g, t, 329.63, 1.15, 0.062, true)
    playTablaStroke(g, t + 0.18, 'tin', 0.08)
  } else if (region === 'east') {
    playDotara(g, t, 311.13, 0.045)
    playDotara(g, t + 0.14, 392.0, 0.04)
  }
}

function getActiveScore(mood: WeatherMood, region: MusicRegionId): ScoreProfile {
  return REGION_SCORES[region] ?? MOOD_SCORES[mood]
}

function scheduleBeat(g: RoyalMusicGraph, mood: WeatherMood, region: MusicRegionId, t: number) {
  const score = getActiveScore(mood, region)
  const beat = g.step % score.talaBeats
  const cycleLen = score.phrases[0].length
  const sectionIdx = Math.floor(g.step / cycleLen) % score.phrases.length
  const phrase = score.phrases[sectionIdx]
  const noteIdx = phrase[g.step % phrase.length]
  const isAlap = sectionIdx === 0
  const isRest = sectionIdx === 3

  // 1. Lush warm stereo chord pad changing every phrase cycle (tourism-film depth!)
  if (g.step % cycleLen === 0) {
    const chord = score.padChords[sectionIdx % score.padChords.length]
    playWarmPadChord(
      g,
      t,
      chord.map((s) => semiToHz(score.saHz, s)),
      cycleLen * score.stepSec,
      score.padVol,
    )
  }

  // 2. Slow breathing Tanpura cycle (only in classical/folk inland regions!)
  if (score.useTanpura && g.step % 4 === 0) {
    const tPattern = [7, 12, 0, 0]
    const semi = tPattern[g.tanpuraStep % 4]
    const droneVol = mood === 'monsoon' ? 0.048 : 0.036
    playTanpuraPluck(g, t, semiToHz(score.saHz, semi), droneVol)
    g.tanpuraStep += 1
  }

  // 3. Region-authentic percussion groove (drops softer during Alap/Rest for dynamic breathing!)
  const grooveScale = isAlap ? 0.45 : isRest ? 0.65 : 1.0
  if (region === 'goa') {
    if (beat === 0 || beat === 3 || beat === 6) playTablaStroke(g, t, 'ghungroo', 0.13 * grooveScale)
    if (beat === 0 || beat === 4) playTablaStroke(g, t, 'ge', 0.08 * grooveScale)
  } else if (region === 'rajasthan') {
    // Driving 6/8 Maand folk desert gallop
    if (beat === 0) {
      playTablaStroke(g, t, 'dhol', 0.2 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.14 * grooveScale)
    } else if (beat === 2) playTablaStroke(g, t, 'na', 0.12 * grooveScale)
    else if (beat === 3) playTablaStroke(g, t, 'dhol', 0.15 * grooveScale)
    else if (beat === 5) playTablaStroke(g, t, 'manjira', 0.12 * grooveScale)
  } else if (region === 'south') {
    // Crisp Carnatic Adi Taal
    if (beat === 0) playTablaStroke(g, t, 'dha', 0.17 * grooveScale)
    else if (beat === 2 || beat === 6) playTablaStroke(g, t, 'tin', 0.12 * grooveScale)
    else if (beat === 4) playTablaStroke(g, t, 'dhi', 0.15 * grooveScale)
    else if (beat === 5 || beat === 7) playTablaStroke(g, t, 'na', 0.11 * grooveScale)
  } else if (region === 'east') {
    // Lilting 6/8 Baul river sway
    if (beat === 0) playTablaStroke(g, t, 'dha', 0.14 * grooveScale)
    else if (beat === 2) playTablaStroke(g, t, 'ghungroo', 0.12 * grooveScale)
    else if (beat === 3) playTablaStroke(g, t, 'ge', 0.11 * grooveScale)
    else if (beat === 5) playTablaStroke(g, t, 'tin', 0.1 * grooveScale)
  } else if (region === 'himachal' || region === 'arunachal') {
    // Very sparse meditative mountain pulse
    if (beat === 0 && !isAlap) playTablaStroke(g, t, 'ge', 0.08 * grooveScale)
    if (beat === 3 && sectionIdx === 2) playTablaStroke(g, t, 'manjira', 0.08)
  } else if (mood === 'holi') {
    if (beat === 0) {
      playTablaStroke(g, t, 'dhol', 0.21 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.14 * grooveScale)
    } else if (beat === 2 || beat === 5) playTablaStroke(g, t, 'na', 0.13 * grooveScale)
    else if (beat === 3 || beat === 6) playTablaStroke(g, t, 'dhol', 0.15 * grooveScale)
    else if (beat === 4) playTablaStroke(g, t, 'ghungroo', 0.17 * grooveScale)
  } else if (mood === 'diwali') {
    if (beat === 0) {
      playTablaStroke(g, t, 'dhol', 0.19 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.16 * grooveScale)
    } else if (beat === 2) playTablaStroke(g, t, 'na', 0.13 * grooveScale)
    else if (beat === 3) playTablaStroke(g, t, 'dhol', 0.14 * grooveScale)
    else if (beat === 4) {
      playTablaStroke(g, t, 'dha', 0.16 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.14 * grooveScale)
    } else if (beat === 6) playTablaStroke(g, t, 'dhol', 0.15 * grooveScale)
    else if (beat === 7) playTablaStroke(g, t, 'manjira', 0.1 * grooveScale)
  } else if (mood === 'monsoon') {
    if (beat === 0) playTablaStroke(g, t, 'dhol', 0.15 * grooveScale)
    else if (beat === 3) playTablaStroke(g, t, 'ge', 0.1 * grooveScale)
    else if (beat === 4) playTablaStroke(g, t, 'dha', 0.12 * grooveScale)
    else if (beat === 6) playTablaStroke(g, t, 'tin', 0.08 * grooveScale)
  } else if (mood === 'sunset') {
    if (beat === 0) playTablaStroke(g, t, 'dha', 0.15 * grooveScale)
    else if (beat === 2 || beat === 6 || beat === 14) playTablaStroke(g, t, 'dhi', 0.11 * grooveScale)
    else if (beat === 4 || beat === 12) playTablaStroke(g, t, 'dha', 0.14 * grooveScale)
    else if (beat === 8) playTablaStroke(g, t, 'tin', 0.12 * grooveScale)
    else if (beat === 10) playTablaStroke(g, t, 'na', 0.095 * grooveScale)
  } else {
    if (beat === 0 || beat === 2) playTablaStroke(g, t, 'tin', 0.095 * grooveScale)
    else if (beat === 3) playTablaStroke(g, t, 'dhi', 0.12 * grooveScale)
    else if (beat === 5) playTablaStroke(g, t, 'dha', 0.11 * grooveScale)
  }

  // 4. Expressive Lead Voice with call-and-response secondary answers & subtle meend slides!
  if (noteIdx !== null) {
    const semi = score.scale[Math.min(noteIdx, score.scale.length - 1)]
    const leadHz = semiToHz(score.saHz * 2, semi)
    const prevSemi = noteIdx > 0 ? score.scale[noteIdx - 1] : Math.max(0, semi - 2)
    const slideFrom = sectionIdx === 2 ? semiToHz(score.saHz * 2, prevSemi) : undefined
    const dur = score.stepSec * (mood === 'monsoon' || isAlap ? 2.5 : mood === 'holi' || mood === 'diwali' ? 1.2 : 1.8)

    if (region === 'himachal') {
      playSantoorSparkle(g, t, leadHz, 0.068)
      if (!isRest && beat % 2 === 0) playBansuri(g, t, leadHz, dur * 1.15, 0.072, slideFrom)
    } else if (region === 'arunachal') {
      playBansuri(g, t, leadHz, dur * 1.25, 0.088, slideFrom)
      if (sectionIdx === 2 && beat % 3 === 0) playSantoorSparkle(g, t, leadHz * 2, 0.036)
    } else if (region === 'goa') {
      // Breezy coastal fingerpicking guitar arpeggios
      playCoastalGuitar(g, t, leadHz, 0.092)
      if (beat % 2 === 0) playCoastalGuitar(g, t + score.stepSec * 0.5, leadHz * 1.25, 0.056)
      if (sectionIdx === 2 && beat % 4 === 2) playCoastalGuitar(g, t + score.stepSec * 0.75, leadHz * 1.5, 0.048)
    } else if (region === 'rajasthan') {
      playSarangi(g, t, leadHz, dur, 0.074, slideFrom)
      if (beat % 2 === 1 && !isAlap) playTablaStroke(g, t, 'manjira', 0.09)
    } else if (region === 'south') {
      playSitar(g, t, leadHz, dur, 0.08, beat === 0 || beat === 4 || sectionIdx === 2)
    } else if (region === 'east') {
      playDotara(g, t, leadHz, 0.056)
      if (sectionIdx === 2 && beat % 3 === 0) playBansuri(g, t, leadHz, dur * 1.1, 0.052)
    } else if (mood === 'morning') {
      if (sectionIdx === 2) playSantoorSparkle(g, t, leadHz * 2, 0.042)
      playBansuri(g, t, leadHz, dur, 0.084, slideFrom)
    } else if (mood === 'sunset') {
      playSitar(g, t, leadHz, dur, 0.074, beat === 0 || beat === 8)
      if (beat % 4 === 2) {
        playSantoorSparkle(g, t + score.stepSec * 0.5, semiToHz(score.saHz * 4, semi), 0.038)
      }
    } else if (mood === 'monsoon') {
      playSarangi(g, t, leadHz, dur, 0.07, slideFrom)
    } else if (mood === 'holi') {
      playBansuri(g, t, leadHz, dur, 0.078)
      if (beat % 2 === 0) playSantoorSparkle(g, t, semiToHz(score.saHz * 4, semi), 0.044)
    } else {
      playShehnai(g, t, leadHz, dur, 0.054)
      if (beat % 2 === 0) {
        playSantoorSparkle(g, t, semiToHz(score.saHz * 4, semi), 0.04)
      }
    }
  }

  // 5. Deep Himalayan dungchen horn cadence in Ladakh / Himachal / Arunachal
  if ((region === 'himachal' || region === 'arunachal') && g.step % 24 === 0) {
    playDungchenHorn(g, t, 0.076)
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
    phraseIdx: 0,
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
      g.wet.gain.setTargetAtTime(getActiveScore(mood, region).wetGain, g.ctx.currentTime, 0.35)
    }
    if (region !== g.activeRegion) {
      g.activeRegion = region
      g.step = 0
      g.wet.gain.setTargetAtTime(getActiveScore(mood, region).wetGain, g.ctx.currentTime, 0.55)
      playRegionTransitionSting(g, region)
    }
    const score = getActiveScore(mood, region)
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
