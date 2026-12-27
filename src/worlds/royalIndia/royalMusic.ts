import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'
import { getCoastDistance, getIslandAt } from './peninsulaShape'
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

export type MusicRegionId =
  | 'himachal'
  | 'northeast'
  | 'gujarat'
  | 'punjab'
  | 'rajasthan'
  | 'east'
  | 'south'
  | 'party'
  | 'heartland'

const REGION_MUSIC_LABEL: Record<MusicRegionId, string> = {
  himachal: 'Pahadi Folk · Rabab, Santoor & Bansuri',
  northeast: 'Bihu & Hills · Pepa, Duitara & Bowls',
  gujarat: '3-Taali Garba Fusion · Dholak, Shehnai & Dandiya',
  punjab: 'Bhangra · Dhol, Tumbi, Algoza & Chimta',
  rajasthan: 'Maand → Fast Climax · Ravanahatha, Khartal & Morchang',
  east: 'Rabindra & Baul · Esraj, Ektara & Srikhol',
  south: 'Carnatic Hamsadhwani · Veena, Nadaswaram & Mridangam',
  party: 'Tropical Beach Party · Ghumot, Steel Drum & House Bass',
  heartland: 'Hindustani · Sitar, Sarangi, Harmonium & Tabla',
}

/** Detect broad regional folk music style from position (including offshore islands). */
export function getMusicRegion(x: number, z: number): MusicRegionId {
  const island = getIslandAt(x, z, 3.0)
  if (island?.id === 'lakshadweep' || island?.id === 'andaman' || island?.id === 'nicobar') {
    return 'party'
  }
  // Punjab — high-beat Bhangra heartland
  if (x >= -56 && x <= -16 && z <= -104 && z > -142) return 'punjab'
  // North-East Himalayas & hills — Arunachal, Sikkim, Meghalaya, Assam
  if (
    (x > 102 && z < -46) ||
    Math.hypot(x - 74, z + 56) < 18 ||
    Math.hypot(x - 92, z + 36) < 18 ||
    (x > 125 && z < -18)
  ) {
    return 'northeast'
  }
  // North Himalayas — Kashmir, Ladakh, Himachal, Uttarakhand
  if (z < -136 || (z < -46 && x > -56 && x < 72)) return 'himachal'
  // Western India — Gujarat, Rann of Kutch, Modhera (Garba / Dandiya)
  if (
    (x < -46 && z > -22 && z < 16) ||
    (x < -80 && z >= -44 && z <= -22) ||
    Math.hypot(x + 68, z + 28) < 18
  ) {
    return 'gujarat'
  }
  // Rajasthan — Thar Desert, Jaipur, Kumbhalgarh (Maand intro -> fiery fast-track desert folk)
  if ((x <= -22 && z > -138 && z <= -22) || Math.hypot(x + 114, z + 82) < 22) {
    return 'rajasthan'
  }
  // East India — West Bengal, Sundarbans, Odisha (poetic Rabindra Sangeet & Baul)
  if (x > 36 && z >= -38 && z <= 56) return 'east'
  // Goa & Konkan coastal party belt (keeps inland Ellora/Deccan out of party groove)
  const { dist } = getCoastDistance(x, z)
  if (dist <= 16 && x < -24 && z >= 18 && z <= 98) return 'party'
  // South India — Tamil Nadu, Kerala, Karnataka, Andhra (Carnatic classical; keeps central spawn [0, 68] in heartland)
  if ((z > 76 && x > -28) || z > 92) return 'south'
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
  /** 4 distinct evolving phrases: Intro/Call, Theme, Fast/Peak Climax, Cadence/Return */
  phrases: readonly (readonly (number | null)[])[]
  /** Ambient harmonic chord roots (semitones above Sa) */
  padChords: readonly (readonly number[])[]
  stepSec: number
  talaBeats: number
  wetGain: number
  useTanpura: boolean
  padVol: number
  /** Per-section tempo multiplier (< 1 speeds up dramatically, e.g. Rajasthan Maand -> fast climax!) */
  sectionTempoMult?: readonly number[]
  /** Gentle folk swing ratio on odd steps (0 = straight, 0.2 = Bhangra/Garba lilt) */
  swingRatio?: number
  /** Layer warm ambient chord pad (disabled on punchy folk/Carnatic/party tracks so instruments stay distinct) */
  usePad?: boolean
  /** Punchy modern-folk sub-bass kick groove for Garba fusion, Bhangra & Goa beach party */
  bassPulse?: boolean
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

/** Distinct regional folk song DNA with unmistakable leaping hooks, swing, and tempo acceleration! */
const REGION_SCORES: Partial<Record<MusicRegionId, ScoreProfile>> = {
  himachal: {
    saHz: 174.61, // F3 crisp Himalayan mountain air
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19], // Soaring Pahadi pentatonic
    phrases: [
      [4, null, null, 5, 6, null, 5, 4, 2, null, null, null], // Echoing valley call
      [0, 2, 4, null, 5, 4, 2, 0, 2, 4, 5, 4], // Joyful Nati bounce
      [5, 6, 7, null, 8, 7, 6, 5, 4, null, 2, 0], // High ridge soar
      [7, null, null, 5, null, null, 4, null, 2, null, 0, null], // Mountain stillness
    ],
    padChords: [
      [0, 7, 12],
      [0, 4, 7],
      [5, 7, 12],
      [0, 7, 16],
    ],
    stepSec: 0.38,
    talaBeats: 6, // Sweeping alpine sway
    wetGain: 0.78,
    useTanpura: false,
    padVol: 0.032,
    sectionTempoMult: [1.14, 0.86, 0.92, 1.18],
    swingRatio: 0.1,
    usePad: true,
  },
  northeast: {
    saHz: 196.0, // G3 airy eastern hills (Bihu & Khasi)
    scale: [0, 2, 5, 7, 9, 12, 14, 17, 19],
    phrases: [
      [0, null, 2, 4, null, 3, 2, null, 0, 2, 3, null], // Pepa horn greeting
      [4, 5, 4, 2, 3, 4, 5, null, 4, 2, 0, null], // Swinging Bihu dance
      [5, null, 7, 6, 5, 4, 5, 6, 7, null, 5, 4], // High hill jubilation
      [4, null, null, 2, null, 0, null, null, 3, 2, 0, null], // Mist return
    ],
    padChords: [
      [0, 7, 14],
      [0, 5, 12],
      [7, 12, 14],
      [0, 7, 12],
    ],
    stepSec: 0.34,
    talaBeats: 6,
    wetGain: 0.72,
    useTanpura: false,
    padVol: 0.02,
    sectionTempoMult: [1.06, 0.86, 0.82, 1.08],
    swingRatio: 0.18,
    usePad: false,
  },
  gujarat: {
    saHz: 146.83, // D3 joyful modern-traditional 3-taali Garba & Dandiya fusion!
    scale: [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 19], // Bright Khamaj / Bilawal Garba mode
    phrases: [
      [0, null, 2, 4, 4, 5, 4, 2, 4, 7, 5, 4], // Signature 3-taali leap hook
      [4, 7, 7, 8, 7, 5, 4, 2, 0, 4, 2, null], // Call & clap answer
      [7, 9, 7, 5, 4, 5, 7, 8, 9, 7, 5, 4], // Dandiya whirl climax
      [5, 4, 2, 4, 7, 5, 4, 2, 0, null, 4, 2], // Fast circular return
    ],
    padChords: [
      [0, 4, 7, 12],
      [5, 9, 12, 16],
      [7, 10, 14, 16],
      [0, 7, 12, 16],
    ],
    stepSec: 0.225,
    talaBeats: 6, // Driving circular 3-taali Garba / Dandiya pulse
    wetGain: 0.42,
    useTanpura: false,
    padVol: 0.018,
    sectionTempoMult: [1.08, 0.96, 0.84, 0.78], // Gradual Garba speed-up!
    swingRatio: 0.2,
    usePad: false,
    bassPulse: true,
  },
  punjab: {
    saHz: 164.81, // E3 powerhouse syncopated Bhangra!
    scale: [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 19], // Punchy Mixolydian hook
    phrases: [
      [0, 7, 7, null, 6, 5, 4, null, 0, 7, 6, 5, 4, 2, 0, null], // Iconic tumbi octave drop
      [4, 4, null, 7, 6, 7, 8, null, 7, 6, 5, 4, 6, 5, 4, 2], // Syncopated Bhangra jump
      [7, 9, 7, 6, 7, 9, 7, 4, 5, 7, 6, 4, 0, 4, 7, null], // Peak dhol break shout
      [0, null, 6, null, 5, null, 4, null, 0, 2, 4, 6, 7, 6, 4, 0], // Dhol roll back in
    ],
    padChords: [
      [0, 7, 12],
      [10, 14, 17],
      [5, 9, 12],
      [0, 4, 7],
    ],
    stepSec: 0.195,
    talaBeats: 8, // Intense Bhangra dhol groove
    wetGain: 0.36,
    useTanpura: false,
    padVol: 0.016,
    sectionTempoMult: [1.0, 0.96, 0.88, 0.94],
    swingRatio: 0.22,
    usePad: false,
    bassPulse: true,
  },
  rajasthan: {
    saHz: 130.81, // C3 soulful Maand intro accelerating into a blazing fast-track desert climax!
    scale: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 19], // Dramatic desert Maand / Bhairav hue
    phrases: [
      [0, null, null, null, 4, null, null, 5, 4, null, 2, null, 1, null, 0, null], // Long-breath Maand intro
      [2, null, 4, 5, 7, null, 6, 5, 4, null, 5, 4, 2, 1, 0, null], // Rising desert call
      [0, 4, 5, 7, 8, 7, 5, 4, 5, 7, 8, 9, 8, 7, 5, 4], // Accelerating Kalbelia gallop!
      [7, 8, 9, 7, 5, 7, 4, 5, 2, 4, 1, 2, 0, 4, 7, 0], // Blazing fast-track finale!
    ],
    padChords: [
      [0, 7, 12],
      [5, 9, 12],
      [7, 10, 14],
      [0, 7, 10],
    ],
    stepSec: 0.25,
    talaBeats: 8,
    wetGain: 0.44,
    useTanpura: true,
    padVol: 0.016,
    sectionTempoMult: [1.46, 1.08, 0.62, 0.50], // Nearly 3x faster climax like classic Rajasthani fast-tracks!
    swingRatio: 0.14,
    usePad: false,
    bassPulse: true,
  },
  east: {
    saHz: 155.56, // Eb3 poetic river delta (Rabindra Sangeet & Baul)
    scale: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 19], // Expressive Yaman / Bhatiyali soul
    phrases: [
      [0, null, 4, null, 6, 5, 4, null, 2, null, 0, null], // Tender river sigh
      [2, null, 4, 6, 7, null, 9, 7, 6, null, 4, 2], // Soaring poetic arch
      [7, null, null, 9, 7, 6, 4, null, 6, 4, 2, 0], // Baul octave leap
      [4, null, 2, null, 1, null, 0, null, null, null, null, null], // Quiet lingering cadence
    ],
    padChords: [
      [0, 4, 7, 11],
      [5, 9, 12, 16],
      [2, 7, 11, 14],
      [0, 4, 7, 12],
    ],
    stepSec: 0.37,
    talaBeats: 6, // Unhurried poetic Dadra lilt
    wetGain: 0.62,
    useTanpura: false,
    padVol: 0.024,
    swingRatio: 0.12,
    usePad: false,
  },
  south: {
    saHz: 164.81, // E3 classical Carnatic Hamsadhwani sparkle + fast korvai!
    scale: [0, 2, 4, 7, 11, 12, 14, 16, 19, 23], // Bright crisp Hamsadhwani (S R2 G3 P N3)
    phrases: [
      [0, null, 2, 3, 4, null, 3, 2, 1, null, 0, 2, 3, 4, 5, null], // Opening Pallavi leaps
      [5, 6, 7, null, 6, 5, 4, 3, 2, 3, 4, 5, 7, 6, 5, null], // Charanam brilliance
      [0, 2, 4, 5, 2, 3, 5, 6, 3, 4, 6, 7, 8, 7, 5, 4], // Crisp swara kalpana
      [5, 4, 2, 0, null, 5, 4, 2, 0, null, 5, 4, 2, 0, 5, 0], // Triple Korvai finale!
    ],
    padChords: [
      [0, 7, 12],
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
    ],
    stepSec: 0.25,
    talaBeats: 8, // Classical Adi Taal
    wetGain: 0.5,
    useTanpura: true,
    padVol: 0.015,
    sectionTempoMult: [1.06, 0.96, 0.76, 0.68], // Double-time Carnatic korvai finish
    swingRatio: 0,
    usePad: false,
  },
  party: {
    saHz: 220.0, // A3 sunny Goa / Andaman / Lakshadweep beach-house party!
    scale: [0, 2, 4, 7, 9, 11, 12, 14, 16, 19], // Euphoric sunlit tropical pop hook
    phrases: [
      [0, null, 4, 5, null, 4, 2, null, 0, null, 3, 4, null, 2, null, null], // Steel drum verse pluck
      [5, null, 6, 7, null, 6, 5, 4, 3, null, 4, 5, null, 4, 2, null], // Pre-drop lift
      [7, 7, null, 9, null, 7, 5, 4, 6, 6, null, 8, null, 7, 5, 4], // Sunlit beach drop!
      [4, null, 2, null, 5, 4, 2, 0, 3, null, 4, 5, 4, null, 2, null], // Bouncy sunset hook
    ],
    padChords: [
      [0, 4, 7, 11],
      [9, 12, 16, 19],
      [5, 9, 12, 16],
      [7, 11, 14, 19],
    ],
    stepSec: 0.235,
    talaBeats: 8, // 124 BPM 4-on-the-floor island groove
    wetGain: 0.38,
    useTanpura: false,
    padVol: 0.018,
    sectionTempoMult: [1.0, 0.96, 0.92, 0.98],
    swingRatio: 0.08,
    usePad: false,
    bassPulse: true,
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

/** Twangy high-pitched single-string Punjabi Tumbi riff voice. */
function playTumbi(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.28, 0.36)
  const osc = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(freq * 1.03, t)
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.026)
  f.type = 'bandpass'
  f.frequency.setValueAtTime(Math.min(4200, freq * 2.8), t)
  f.Q.value = 3.2
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
  osc.connect(f)
  f.connect(gain)
  gain.connect(dest)
  osc.start(t)
  osc.stop(t + 0.28)
}

/** Crisp hardwood Dandiya stick click for Gujarat Garba/Dandiya dances. */
function playDandiyaStick(g: RoyalMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.26, 0.32)
  const src = ctx.createBufferSource()
  src.buffer = g.pinkNoise
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = 2150
  f.Q.value = 5.5
  const gn = ctx.createGain()
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.003)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
  src.connect(f)
  f.connect(gn)
  gn.connect(dest)
  src.start(t, Math.random() * 0.8, 0.08)
}

/** Snappy hand clap (Garba taali, Bhangra & beach party groove). */
function playHandClap(g: RoyalMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.08, 0.38)
  ;[0, 0.011, 0.023].forEach((offset, idx) => {
    const src = ctx.createBufferSource()
    src.buffer = g.pinkNoise
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1480
    f.Q.value = 1.6
    const gn = ctx.createGain()
    const peak = idx === 2 ? vol : vol * 0.58
    gn.gain.setValueAtTime(0.0001, t + offset)
    gn.gain.exponentialRampToValueAtTime(peak, t + offset + 0.004)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + offset + (idx === 2 ? 0.13 : 0.045))
    src.connect(f)
    f.connect(gn)
    gn.connect(dest)
    src.start(t + offset, Math.random() * 0.9, 0.16)
  })
}

/** Shimmering overtone-rich singing bowl for Himalayan & North-East hills. */
function playSingingBowl(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.18, 0.88)
  ;[1, 2.71, 4.95].forEach((mult, idx) => {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq * mult, t)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(idx === 0 ? vol : vol * (0.28 / idx), t + 0.08)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 3.2 : 1.6))
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 3.35)
  })
}

/** Punchy 4-on-the-floor kick drum for Goa, Andaman & Lakshadweep beach party vibes. */
function playPartyKick(g: RoyalMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0, 0.18)
  const o = ctx.createOscillator()
  const gn = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(145, t)
  o.frequency.exponentialRampToValueAtTime(48, t + 0.11)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
  o.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.3)
}

/** Warm bouncing sub-bass groove for coastal & island party zones. */
function playPartyBass(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0, 0.22)
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'triangle'
  o.frequency.setValueAtTime(freq, t)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(420, t)
  f.frequency.exponentialRampToValueAtTime(180, t + dur)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.015)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + dur + 0.04)
}

/** Sunny tropical Rhodes/electric-piano chord stabs for Goa, Andaman & Lakshadweep. */
function playBeachSynthChord(g: RoyalMusicGraph, t: number, freqs: number[], dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.14, 0.56)
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(2200, t)
  f.frequency.exponentialRampToValueAtTime(860, t + dur)
  const gn = ctx.createGain()
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.018)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12)
  f.connect(gn)
  gn.connect(dest)
  freqs.forEach((hz, i) => {
    const o = ctx.createOscillator()
    o.type = i % 2 === 0 ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(hz, t)
    o.connect(f)
    o.start(t)
    o.stop(t + dur + 0.16)
  })
}

/** Warm free-reed Harmonium bellows chord (essential in Hindustani, Rabindra Sangeet, Garba & Bhangra). */
function playHarmonium(g: RoyalMusicGraph, t: number, freqs: number[], dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.08, 0.48)
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(1180, t)
  f.frequency.linearRampToValueAtTime(1420, t + dur * 0.4)
  f.frequency.linearRampToValueAtTime(920, t + dur)
  const gn = ctx.createGain()
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.08)
  gn.gain.setValueAtTime(vol * 0.85, Math.max(t + 0.1, t + dur - 0.12))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.16)
  f.connect(gn)
  gn.connect(dest)
  freqs.forEach((hz, i) => {
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    o1.type = 'sawtooth'
    o2.type = 'triangle'
    o1.frequency.setValueAtTime(hz * (i % 2 === 0 ? 0.998 : 1.002), t)
    o2.frequency.setValueAtTime(hz * 2, t)
    const subG = ctx.createGain()
    subG.gain.value = 0.24
    o1.connect(f)
    o2.connect(subG)
    subG.connect(f)
    o1.start(t)
    o2.start(t)
    o1.stop(t + dur + 0.2)
    o2.stop(t + dur + 0.2)
  })
}

/** Authentic double-headed Dholak (Gujarat Garba, Rajasthan, UP/MP folk). */
function playDholak(g: RoyalMusicGraph, t: number, kind: 'ge' | 'ta' | 'dhin', vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, kind === 'ge' ? -0.18 : 0.16, 0.32)
  if (kind === 'ge' || kind === 'dhin') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(148, t)
    o.frequency.exponentialRampToValueAtTime(192, t + 0.032)
    o.frequency.exponentialRampToValueAtTime(92, t + 0.22)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.85, t + 0.007)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.3)
  }
  if (kind === 'ta' || kind === 'dhin') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(kind === 'ta' ? 540 : 410, t)
    o.frequency.exponentialRampToValueAtTime(kind === 'ta' ? 460 : 340, t + 0.06)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.56, t + 0.004)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.16)
  }
}

/** Booming Punjabi Bhangra Dhol: heavy bass dagga + sharp wooden stick tilli. */
function playPunjabiDhol(g: RoyalMusicGraph, t: number, kind: 'dagga' | 'tilli' | 'both', vol: number) {
  const { ctx } = g
  if (kind === 'dagga' || kind === 'both') {
    const dest = makePanDest(g, -0.22, 0.28)
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(118, t)
    o.frequency.exponentialRampToValueAtTime(138, t + 0.022)
    o.frequency.exponentialRampToValueAtTime(58, t + 0.26)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 1.05, t + 0.006)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.36)
  }
  if (kind === 'tilli' || kind === 'both') {
    const dest = makePanDest(g, 0.22, 0.26)
    const src = ctx.createBufferSource()
    src.buffer = g.pinkNoise
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1850
    f.Q.value = 2.4
    const gn = ctx.createGain()
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.62, t + 0.002)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.075)
    src.connect(f)
    f.connect(gn)
    gn.connect(dest)
    src.start(t, Math.random() * 0.7, 0.09)
  }
}

/** Paired Punjabi/Rajasthani Algoza double bamboo flutes playing warm detuned chorus. */
function playAlgoza(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.2, 0.56)
  ;[0.996, 1.004].forEach((det) => {
    const o = ctx.createOscillator()
    const vib = ctx.createOscillator()
    const vd = ctx.createGain()
    const gn = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(freq * det * 0.98, t)
    o.frequency.exponentialRampToValueAtTime(freq * det, t + 0.04)
    vib.frequency.value = 6.2
    vd.gain.value = freq * 0.008
    vib.connect(vd)
    vd.connect(o.frequency)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.56, t + 0.03)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    vib.start(t)
    o.stop(t + dur + 0.1)
    vib.stop(t + dur + 0.1)
  })
}

/** Sparkling Punjabi metallic Chimta tong jingle. */
function playChimta(g: RoyalMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.34, 0.4)
  ;[3900, 5600, 7400, 9100].forEach((hf, idx) => {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(hf, t + idx * 0.008)
    gn.gain.setValueAtTime(0.0001, t + idx * 0.008)
    gn.gain.exponentialRampToValueAtTime(vol * (0.28 / (idx + 1)), t + idx * 0.008 + 0.003)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.008 + 0.14)
    o.connect(gn)
    gn.connect(dest)
    o.start(t + idx * 0.008)
    o.stop(t + idx * 0.008 + 0.16)
  })
}

/** Authentic Rajasthani Ravanahatha: nasal coconut-shell bowed fiddle with metallic sympathetic buzz. */
function playRavanahatha(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, slideFrom?: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.06, 0.62)
  const o = ctx.createOscillator()
  const sym = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vd = ctx.createGain()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  const sg = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(slideFrom ?? freq * 0.92, t)
  o.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.14, dur * 0.35))
  sym.type = 'square'
  sym.frequency.setValueAtTime(freq * 2.002, t)
  sg.gain.value = 0.14
  vib.frequency.value = 5.6
  vd.gain.value = freq * 0.014
  vib.connect(vd)
  vd.connect(o.frequency)
  f.type = 'bandpass'
  f.frequency.setValueAtTime(Math.min(2800, freq * 2.9), t)
  f.Q.value = 2.6
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.07)
  gn.gain.setValueAtTime(vol * 0.82, Math.max(t + 0.1, t + dur - 0.1))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.18)
  o.connect(f)
  sym.connect(sg)
  sg.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  sym.start(t)
  vib.start(t)
  o.stop(t + dur + 0.22)
  sym.stop(t + dur + 0.22)
  vib.stop(t + dur + 0.22)
}

/** Crisp wooden Rajasthani Khartal clapper pair. */
function playKhartal(g: RoyalMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.3, 0.3)
  ;[0, 0.022].forEach((off, i) => {
    const src = ctx.createBufferSource()
    src.buffer = g.pinkNoise
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = i === 0 ? 1680 : 2320
    f.Q.value = 4.8
    const gn = ctx.createGain()
    gn.gain.setValueAtTime(0.0001, t + off)
    gn.gain.exponentialRampToValueAtTime(vol * (i === 0 ? 0.9 : 0.65), t + off + 0.002)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.055)
    src.connect(f)
    f.connect(gn)
    gn.connect(dest)
    src.start(t + off, Math.random() * 0.7, 0.065)
  })
}

/** Twangy metallic Rajasthani Morchang (Jew's harp) harmonic bounce. */
function playMorchang(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.28, 0.32)
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(freq, t)
  f.type = 'bandpass'
  f.frequency.setValueAtTime(freq * 4, t)
  f.frequency.exponentialRampToValueAtTime(freq * 9, t + 0.08)
  f.frequency.exponentialRampToValueAtTime(freq * 5, t + 0.22)
  f.Q.value = 7.5
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.28)
}

/** Deep woody jackfruit-body South Indian Saraswati Veena with smooth gamaka waves. */
function playVeena(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, gamaka = false) {
  const { ctx } = g
  const dest = makePanDest(g, 0.16, 0.62)
  const o = ctx.createOscillator()
  const body = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vd = ctx.createGain()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  const bg = ctx.createGain()
  o.type = 'triangle'
  body.type = 'sine'
  o.frequency.setValueAtTime(gamaka ? freq * 0.94 : freq, t)
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.08)
  body.frequency.setValueAtTime(freq * 0.5, t)
  bg.gain.value = 0.42
  vib.frequency.value = gamaka ? 5.8 : 4.2
  vd.gain.setValueAtTime(0, t)
  vd.gain.linearRampToValueAtTime(freq * (gamaka ? 0.022 : 0.007), t + 0.1)
  vib.connect(vd)
  vd.connect(o.frequency)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(Math.min(2600, freq * 3.4), t)
  f.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.3), t + dur + 0.25)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.42)
  o.connect(f)
  body.connect(bg)
  bg.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  body.start(t)
  vib.start(t)
  o.stop(t + dur + 0.46)
  body.stop(t + dur + 0.46)
  vib.stop(t + dur + 0.46)
}

/** Majestic South Indian temple Nadaswaram double-reed horn. */
function playNadaswaram(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.1, 0.7)
  const a = ctx.createOscillator()
  const b = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  a.type = 'sawtooth'
  b.type = 'sawtooth'
  a.frequency.setValueAtTime(freq * 0.992, t)
  a.frequency.exponentialRampToValueAtTime(freq, t + 0.05)
  b.frequency.setValueAtTime(freq * 1.005, t)
  f.type = 'bandpass'
  f.frequency.setValueAtTime(Math.min(2200, freq * 1.9), t)
  f.Q.value = 1.4
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.06)
  gn.gain.setValueAtTime(vol * 0.85, Math.max(t + 0.08, t + dur - 0.1))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.14)
  a.connect(f)
  b.connect(f)
  f.connect(gn)
  gn.connect(dest)
  a.start(t)
  b.start(t)
  a.stop(t + dur + 0.18)
  b.stop(t + dur + 0.18)
}

/** Expressive Carnatic Violin with crisp singing gamaka slide. */
function playCarnaticViolin(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, slideFrom?: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.24, 0.64)
  const o = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vd = ctx.createGain()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(slideFrom ?? freq * 0.96, t)
  o.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.14, dur * 0.3))
  vib.frequency.value = 5.4
  vd.gain.value = freq * 0.011
  vib.connect(vd)
  vd.connect(o.frequency)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(1650, t)
  f.frequency.exponentialRampToValueAtTime(2400, t + dur * 0.45)
  f.frequency.exponentialRampToValueAtTime(1100, t + dur + 0.15)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.09)
  gn.gain.setValueAtTime(vol * 0.82, Math.max(t + 0.12, t + dur - 0.12))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.2)
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  vib.start(t)
  o.stop(t + dur + 0.24)
  vib.stop(t + dur + 0.24)
}

/** Warm hollow South Indian Carnatic Venu bamboo flute. */
function playVenu(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, slideFrom?: number) {
  playBansuri(g, t, freq * 0.999, dur * 1.05, vol, slideFrom)
}

/** Authentic South Indian Mridangam: pitched thom bass + snappy nam/dheem/chapu right head. */
function playMridangam(g: RoyalMusicGraph, t: number, kind: 'thom' | 'nam' | 'dheem' | 'chapu', vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, kind === 'thom' ? -0.18 : 0.18, 0.34)
  if (kind === 'thom' || kind === 'dheem') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(kind === 'thom' ? 124 : 164, t)
    o.frequency.exponentialRampToValueAtTime(kind === 'thom' ? 78 : 132, t + 0.24)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.82, t + 0.006)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.32)
  }
  if (kind !== 'thom') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'triangle'
    const hi = kind === 'chapu' ? 520 : kind === 'nam' ? 430 : 340
    o.frequency.setValueAtTime(hi * 1.05, t)
    o.frequency.exponentialRampToValueAtTime(hi, t + 0.018)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.48, t + 0.003)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'chapu' ? 0.11 : 0.24))
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.26)
  }
}

/** Resonant hollow terracotta Carnatic Ghatam clay pot. */
function playGhatam(g: RoyalMusicGraph, t: number, kind: 'thum' | 'tak', vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.28, 0.38)
  const o = ctx.createOscillator()
  const gn = ctx.createGain()
  o.type = 'sine'
  const f0 = kind === 'thum' ? 235 : 490
  o.frequency.setValueAtTime(f0 * 1.12, t)
  o.frequency.exponentialRampToValueAtTime(f0, t + 0.035)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol * 0.56, t + 0.004)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'thum' ? 0.22 : 0.09))
  o.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.24)
}

/** Silky poetic Bengali Esraj bowed fretted lute (signature of Rabindra Sangeet). */
function playEsraj(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number, slideFrom?: number) {
  const { ctx } = g
  const dest = makePanDest(g, -0.08, 0.78)
  const o = ctx.createOscillator()
  const harm = ctx.createOscillator()
  const vib = ctx.createOscillator()
  const vd = ctx.createGain()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  const hg = ctx.createGain()
  o.type = 'triangle'
  harm.type = 'sawtooth'
  o.frequency.setValueAtTime(slideFrom ?? freq * 0.96, t)
  o.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.22, dur * 0.38))
  harm.frequency.setValueAtTime(freq * 1.002, t)
  hg.gain.value = 0.26
  vib.frequency.value = 4.6
  vd.gain.value = freq * 0.009
  vib.connect(vd)
  vd.connect(o.frequency)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(1020, t)
  f.frequency.exponentialRampToValueAtTime(1480, t + dur * 0.45)
  f.frequency.exponentialRampToValueAtTime(760, t + dur + 0.24)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.16)
  gn.gain.setValueAtTime(vol * 0.8, Math.max(t + 0.18, t + dur - 0.16))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.32)
  o.connect(f)
  harm.connect(hg)
  hg.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  harm.start(t)
  vib.start(t)
  o.stop(t + dur + 0.36)
  harm.stop(t + dur + 0.36)
  vib.stop(t + dur + 0.36)
}

/** Iconic Bengali Baul single-string Ektara gourd drone pluck with subtle pitch droop. */
function playEktara(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.22, 0.52)
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(freq * 1.04, t)
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.09)
  o.frequency.exponentialRampToValueAtTime(freq * 0.985, t + 0.65)
  f.type = 'bandpass'
  f.frequency.value = freq * 2.2
  f.Q.value = 2.0
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.72)
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.76)
}

/** Authentic Bengali terracotta Srikhol (Khol): warm dhina bass + crisp metallic ta/jhink treble face. */
function playKhol(g: RoyalMusicGraph, t: number, kind: 'dhina' | 'ta' | 'jhink', vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, kind === 'dhina' ? -0.14 : 0.16, 0.44)
  if (kind === 'dhina') {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(162, t)
    o.frequency.exponentialRampToValueAtTime(98, t + 0.26)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.78, t + 0.008)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.36)
  } else {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'triangle'
    const hi = kind === 'jhink' ? 880 : 620
    o.frequency.setValueAtTime(hi * 1.06, t)
    o.frequency.exponentialRampToValueAtTime(hi, t + 0.014)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol * 0.44, t + 0.003)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.16)
  }
}

/** Deep earthy Kashmiri/Himalayan Rabab plucked mountain lute. */
function playRabab(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.22, 0.64)
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(freq, t)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(Math.min(1800, freq * 2.7), t)
  f.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 0.9), t + dur * 0.65)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.009)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.85, dur * 0.85))
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.9)
}

/** Resonant Himalayan / NE mountain frame drum (Daf). */
function playDaf(g: RoyalMusicGraph, t: number, kind: 'dum' | 'tek', vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, kind === 'dum' ? -0.18 : 0.2, 0.62)
  const o = ctx.createOscillator()
  const gn = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(kind === 'dum' ? 92 : 270, t)
  o.frequency.exponentialRampToValueAtTime(kind === 'dum' ? 58 : 200, t + 0.16)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol * (kind === 'dum' ? 0.85 : 0.42), t + 0.006)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'dum' ? 0.42 : 0.12))
  o.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.46)
}

/** Warm reedy Assamese/North-East buffalo-horn folk Pepa. */
function playPepa(g: RoyalMusicGraph, t: number, freq: number, dur: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.1, 0.72)
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'square'
  o.frequency.setValueAtTime(freq * 0.97, t)
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.06)
  f.type = 'bandpass'
  f.frequency.value = Math.min(1800, freq * 2.1)
  f.Q.value = 1.9
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.05)
  gn.gain.setValueAtTime(vol * 0.8, Math.max(t + 0.08, t + dur - 0.1))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.14)
  o.connect(f)
  f.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + dur + 0.18)
}

/** Authentic Goan clay-pot Ghumot drum bounce. */
function playGhumot(g: RoyalMusicGraph, t: number, kind: 'bass' | 'slap', vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, kind === 'bass' ? -0.16 : 0.22, 0.34)
  const o = ctx.createOscillator()
  const gn = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(kind === 'bass' ? 136 : 310, t)
  o.frequency.exponentialRampToValueAtTime(kind === 'bass' ? 74 : 210, t + 0.12)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol * (kind === 'bass' ? 0.78 : 0.44), t + 0.005)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'bass' ? 0.24 : 0.1))
  o.connect(gn)
  gn.connect(dest)
  o.start(t)
  o.stop(t + 0.26)
}

/** Sunny tropical Steel Drum / Island Marimba shimmer for Andaman & Lakshadweep coral beaches. */
function playSteelDrum(g: RoyalMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const dest = makePanDest(g, 0.28, 0.56)
  ;[1, 2.01].forEach((mult, idx) => {
    const o = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = idx === 0 ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(freq * mult, t)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(idx === 0 ? vol : vol * 0.32, t + 0.006)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.46 : 0.22))
    o.connect(gn)
    gn.connect(dest)
    o.start(t)
    o.stop(t + 0.5)
  })
}

/** Gentle 2-second regional arrival sting featuring each state's authentic signature instrument. */
function playRegionTransitionSting(g: RoyalMusicGraph, region: MusicRegionId) {
  const t = g.ctx.currentTime + 0.05
  if (region === 'party') {
    ;[220, 277.18, 329.63, 415.3].forEach((f, i) => playSteelDrum(g, t + i * 0.07, f * 2, 0.062))
    playGhumot(g, t, 'bass', 0.18)
    playPartyKick(g, t, 0.16)
  } else if (region === 'gujarat') {
    playDholak(g, t, 'dhin', 0.2)
    playDandiyaStick(g, t + 0.06, 0.11)
    playHandClap(g, t + 0.18, 0.12)
    playShehnai(g, t, 392, 0.55, 0.048)
  } else if (region === 'punjab') {
    playPunjabiDhol(g, t, 'both', 0.24)
    playTumbi(g, t, 440, 0.095)
    playTumbi(g, t + 0.13, 523.25, 0.088)
    playChimta(g, t + 0.2, 0.14)
  } else if (region === 'himachal') {
    playRabab(g, t, 261.63, 0.8, 0.07)
    playSantoorSparkle(g, t + 0.08, 349.23, 0.062)
    playSingingBowl(g, t + 0.14, 261.63, 0.048)
  } else if (region === 'northeast') {
    playPepa(g, t, 392, 0.72, 0.042)
    playSingingBowl(g, t + 0.1, 293.66, 0.052)
  } else if (region === 'rajasthan') {
    playRavanahatha(g, t, 261.63, 1.0, 0.062, 233.08)
    playKhartal(g, t, 0.13)
    playMorchang(g, t + 0.14, 130.81, 0.052)
  } else if (region === 'south') {
    playVeena(g, t, 329.63, 1.15, 0.072, true)
    playMridangam(g, t + 0.14, 'nam', 0.14)
  } else if (region === 'east') {
    playEsraj(g, t, 311.13, 1.25, 0.056)
    playEktara(g, t + 0.16, 155.56, 0.05)
    playKhol(g, t, 'dhina', 0.14)
  }
}

function getActiveScore(mood: WeatherMood, region: MusicRegionId): ScoreProfile {
  return REGION_SCORES[region] ?? MOOD_SCORES[mood]
}

function getCurrentStepSec(score: ScoreProfile, step: number): number {
  const cycleLen = score.phrases[0].length
  const sectionIdx = Math.floor(step / cycleLen) % score.phrases.length
  const mult = score.sectionTempoMult?.[sectionIdx] ?? 1
  return score.stepSec * mult
}

function scheduleBeat(g: RoyalMusicGraph, mood: WeatherMood, region: MusicRegionId, baseTime: number) {
  const score = getActiveScore(mood, region)
  const beat = g.step % score.talaBeats
  const cycleLen = score.phrases[0].length
  const sectionIdx = Math.floor(g.step / cycleLen) % score.phrases.length
  const phrase = score.phrases[sectionIdx]
  const noteIdx = phrase[g.step % phrase.length]
  const stepSec = getCurrentStepSec(score, g.step)
  const swingOff = score.swingRatio && g.step % 2 === 1 ? stepSec * score.swingRatio : 0
  const t = baseTime + swingOff
  const isAlap = sectionIdx === 0 && (region === 'rajasthan' || region === 'himachal' || region === 'heartland')
  const isClimax = region === 'rajasthan' && sectionIdx >= 2
  const isRest = sectionIdx === 3 && region !== 'rajasthan' && region !== 'south' && region !== 'gujarat'
  const chord = score.padChords[sectionIdx % score.padChords.length]

  // 1. Regional harmonic bed — only use warm ambient pad where explicitly enabled (never homogenizing folk/Carnatic/party!)
  if (g.step % cycleLen === 0) {
    const chordHz = chord.map((s) => semiToHz(score.saHz, s))
    const sectionDur = cycleLen * stepSec
    if (region === 'east' || region === 'heartland') {
      playHarmonium(g, t, chordHz, sectionDur, score.padVol * 1.15)
    } else if (region === 'gujarat' || region === 'punjab') {
      // Short rhythmic harmonium stabs keep Garba & Bhangra punchy instead of blurry
      playHarmonium(g, t, chordHz, stepSec * 2.2, score.padVol * 1.1)
    }
    if (score.usePad) {
      playWarmPadChord(g, t, chordHz, sectionDur, score.padVol * 0.78)
    }
  }

  // 2. Slow breathing Tanpura/Tambura cycle (classical South, Rajasthan & Hindustani ragas)
  if (score.useTanpura && g.step % 4 === 0) {
    const tPattern = [7, 12, 0, 0]
    const semi = tPattern[g.tanpuraStep % 4]
    const droneVol = mood === 'monsoon' ? 0.048 : region === 'south' ? 0.042 : 0.034
    playTanpuraPluck(g, t, semiToHz(score.saHz, semi), droneVol)
    g.tanpuraStep += 1
  }

  // 3. State-authentic percussion groove + modern folk fusion kick/bass
  const grooveScale = isClimax ? 1.24 : isAlap ? 0.48 : isRest ? 0.72 : 1.0
  if (region === 'party') {
    // Goa / Andaman / Lakshadweep: punchy 124 BPM 4-on-the-floor kick + Goan Ghumot + bouncy off-beat house bass
    if (beat === 0 || beat === 2 || beat === 4 || beat === 6) {
      playPartyKick(g, t, 0.25 * grooveScale)
      playGhumot(g, t, beat === 0 || beat === 4 ? 'bass' : 'slap', 0.16 * grooveScale)
    }
    if (beat === 1 || beat === 3 || beat === 5 || beat === 7) {
      playPartyBass(g, t, semiToHz(score.saHz * 0.5, chord[0]), stepSec * 1.1, 0.135 * grooveScale)
      playTablaStroke(g, t, 'ghungroo', 0.14 * grooveScale)
      playBeachSynthChord(
        g,
        t,
        chord.slice(0, 3).map((cs) => semiToHz(score.saHz * 2, cs)),
        stepSec * 0.85,
        0.048 * grooveScale,
      )
    }
    if (beat === 2 || beat === 6) playHandClap(g, t, 0.14 * grooveScale)
  } else if (region === 'gujarat') {
    // Modern-traditional 3-taali Garba / Dandiya: booming sub-bass pulse + Dholak + triple claps + Dandiya sticks
    if (beat === 0) {
      playDholak(g, t, 'dhin', 0.25 * grooveScale)
      playHandClap(g, t, 0.15 * grooveScale)
      if (score.bassPulse) playPartyKick(g, t, 0.19 * grooveScale)
      if (score.bassPulse) playPartyBass(g, t, semiToHz(score.saHz * 0.5, chord[0]), stepSec * 1.5, 0.1 * grooveScale)
    } else if (beat === 1) {
      playDandiyaStick(g, t, 0.14 * grooveScale)
      playHandClap(g, t, 0.12 * grooveScale)
    } else if (beat === 2) {
      playDholak(g, t, 'ta', 0.2 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.14 * grooveScale)
    } else if (beat === 3) {
      playDholak(g, t, 'ge', 0.22 * grooveScale)
      playHandClap(g, t, 0.15 * grooveScale)
      if (score.bassPulse) playPartyKick(g, t, 0.16 * grooveScale)
    } else if (beat === 4) {
      playDandiyaStick(g, t, 0.14 * grooveScale)
    } else if (beat === 5) {
      playTablaStroke(g, t, 'ghungroo', 0.15 * grooveScale)
      playDandiyaStick(g, t, 0.13 * grooveScale)
    }
  } else if (region === 'punjab') {
    // Punjab Bhangra: booming double-headed Dhol + sub-bass drop + metallic Chimta + claps
    if (beat === 0 || beat === 3) {
      playPunjabiDhol(g, t, 'both', 0.27 * grooveScale)
      if (score.bassPulse) playPartyBass(g, t, semiToHz(score.saHz * 0.5, beat === 0 ? chord[0] : chord[0] + 7), stepSec * 1.35, 0.12 * grooveScale)
    } else if (beat === 4 || beat === 6) {
      playPunjabiDhol(g, t, 'dagga', 0.24 * grooveScale)
      if (score.bassPulse) playPartyKick(g, t, 0.18 * grooveScale)
    } else if (beat === 2 || beat === 7) {
      playPunjabiDhol(g, t, 'tilli', 0.18 * grooveScale)
    }
    if (beat === 2 || beat === 6) playHandClap(g, t, 0.14 * grooveScale)
    if (beat === 1 || beat === 5) playChimta(g, t, 0.15 * grooveScale)
  } else if (region === 'rajasthan') {
    // Rajasthan Maand -> Fast-track desert climax: calm dholak/morchang intro -> blazing Kalbelia/ghoomar gallop!
    if (sectionIdx === 0) {
      if (beat === 0) playDholak(g, t, 'dhin', 0.12)
      if (beat === 4) playTablaStroke(g, t, 'manjira', 0.08)
    } else if (beat === 0 || beat === 4) {
      playDholak(g, t, 'dhin', 0.24 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.15 * grooveScale)
      playMorchang(g, t, score.saHz, 0.055 * grooveScale)
      if (isClimax && score.bassPulse) {
        playPartyKick(g, t, 0.2)
        playPartyBass(g, t, semiToHz(score.saHz * 0.5, chord[0]), stepSec * 1.25, 0.11)
      }
    } else if (beat === 2 || beat === 6) {
      playDholak(g, t, 'ta', 0.2 * grooveScale)
      playKhartal(g, t, 0.15 * grooveScale)
      if (isClimax) playDholak(g, t + stepSec * 0.5, 'ge', 0.14)
    } else if (beat === 3 || beat === 7) {
      playDholak(g, t, 'ge', 0.2 * grooveScale)
      playTablaStroke(g, t, 'ghungroo', 0.15 * grooveScale)
    } else {
      playMorchang(g, t, semiToHz(score.saHz, 7), 0.04 * grooveScale)
      if (isClimax) playKhartal(g, t, 0.11)
    }
  } else if (region === 'south') {
    // Classical Carnatic Adi Taal: Mridangam + hollow clay Ghatam + steady Talam bells
    if (beat === 0) {
      playMridangam(g, t, 'thom', 0.24 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.095 * grooveScale)
    } else if (beat === 2 || beat === 6) {
      playMridangam(g, t, 'chapu', 0.18 * grooveScale)
      playGhatam(g, t, 'tak', 0.12 * grooveScale)
    } else if (beat === 4) {
      playMridangam(g, t, 'dheem', 0.22 * grooveScale)
      playGhatam(g, t, 'thum', 0.14 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.085 * grooveScale)
    } else if (beat === 5 || beat === 7) {
      playMridangam(g, t, 'nam', 0.16 * grooveScale)
      if (sectionIdx === 3) playGhatam(g, t + stepSec * 0.5, 'tak', 0.11)
    }
  } else if (region === 'east') {
    // West Bengal / Odisha (Rabindra Sangeet & Baul): authentic terracotta Srikhol (Khol) Dadra sway
    if (beat === 0) playKhol(g, t, 'dhina', 0.18 * grooveScale)
    else if (beat === 2) playKhol(g, t, 'ta', 0.11 * grooveScale)
    else if (beat === 3) playKhol(g, t, 'dhina', 0.15 * grooveScale)
    else if (beat === 5) playKhol(g, t, 'jhink', 0.11 * grooveScale)
  } else if (region === 'himachal' || region === 'northeast') {
    // Spacious Himalayan / lively Bihu frame drum (Daf)
    if (beat === 0 && !isAlap) playDaf(g, t, 'dum', 0.15 * grooveScale)
    if (beat === 3 && (sectionIdx === 1 || sectionIdx === 2)) playDaf(g, t, 'tek', 0.12 * grooveScale)
    if (region === 'northeast' && (beat === 2 || beat === 5) && !isAlap) {
      playDaf(g, t, 'tek', 0.1 * grooveScale)
    }
  } else if (mood === 'holi') {
    if (beat === 0) {
      playDholak(g, t, 'dhin', 0.21 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.14 * grooveScale)
    } else if (beat === 2 || beat === 5) playDholak(g, t, 'ta', 0.16 * grooveScale)
    else if (beat === 3 || beat === 6) playDholak(g, t, 'ge', 0.18 * grooveScale)
    else if (beat === 4) playTablaStroke(g, t, 'ghungroo', 0.15 * grooveScale)
  } else if (mood === 'diwali') {
    if (beat === 0) {
      playDholak(g, t, 'dhin', 0.2 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.15 * grooveScale)
    } else if (beat === 2) playDholak(g, t, 'ta', 0.16 * grooveScale)
    else if (beat === 3) playDholak(g, t, 'ge', 0.17 * grooveScale)
    else if (beat === 4) {
      playTablaStroke(g, t, 'dha', 0.16 * grooveScale)
      playTablaStroke(g, t, 'manjira', 0.14 * grooveScale)
    } else if (beat === 6) playDholak(g, t, 'dhin', 0.17 * grooveScale)
    else if (beat === 7) playTablaStroke(g, t, 'manjira', 0.1 * grooveScale)
  } else if (mood === 'monsoon') {
    if (beat === 0) playDholak(g, t, 'dhin', 0.15 * grooveScale)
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

  // 4. Dedicated State-Specific Melodic Lead Ensembles (NO generic bansuri wash across states!)
  if (noteIdx !== null) {
    const semi = score.scale[Math.min(noteIdx, score.scale.length - 1)]
    const leadHz = semiToHz(score.saHz * 2, semi)
    const harmIdx = Math.min(noteIdx + 2, score.scale.length - 1)
    const harmHz = semiToHz(score.saHz * 2, score.scale[harmIdx])
    const prevSemi = noteIdx > 0 ? score.scale[noteIdx - 1] : Math.max(0, semi - 2)
    const slideFrom =
      (sectionIdx === 2 && region !== 'punjab') ||
      region === 'east' ||
      region === 'south' ||
      (region === 'rajasthan' && sectionIdx <= 1)
        ? semiToHz(score.saHz * 2, prevSemi)
        : undefined
    const dur =
      stepSec *
      (region === 'himachal' || region === 'east'
        ? 2.35
        : region === 'northeast'
          ? 1.75
          : mood === 'monsoon' || isAlap
            ? 2.6
            : region === 'gujarat' || region === 'punjab' || region === 'party' || isClimax
              ? 1.05
              : mood === 'holi' || mood === 'diwali'
                ? 1.25
                : 1.65)
    const fullBand = !isAlap

    if (region === 'party') {
      // Goa / Andaman / Lakshadweep: catchy Steel Drum tropical hook + syncopated acoustic guitar (NO bansuri!)
      playSteelDrum(g, t, leadHz * 2, 0.072)
      playCoastalGuitar(g, t, leadHz, 0.076)
      if (fullBand && beat % 2 === 1) playCoastalGuitar(g, t + stepSec * 0.5, harmHz, 0.05)
    } else if (region === 'gujarat') {
      // Gujarat Modern-Trad Garba: bright Shehnai lead + snappy Santoor off-beat sparkle (NO bansuri wash!)
      playShehnai(g, t, leadHz, dur * 0.92, 0.068)
      if (fullBand && beat % 2 === 0) playSantoorSparkle(g, t + stepSec * 0.5, harmHz * 2, 0.056)
      if (sectionIdx >= 2 && beat % 3 === 0) playShehnai(g, t, leadHz * 2, dur * 0.65, 0.032)
    } else if (region === 'punjab') {
      // Punjab Bhangra: sharp leaping Tumbi riff + paired Algoza double flutes (NO bansuri/sitar!)
      playTumbi(g, t, leadHz * (beat % 2 === 0 ? 1 : 2), 0.095)
      playAlgoza(g, t, leadHz, dur * 0.9, 0.074)
      if (fullBand && beat % 4 === 0) playTumbi(g, t + stepSec * 0.5, harmHz, 0.065)
    } else if (region === 'rajasthan') {
      // Rajasthan Maand -> Fast-track climax: expressive Ravanahatha fiddle + paired Algoza (NO bansuri/sitar!)
      playRavanahatha(g, t, leadHz, dur, isClimax ? 0.082 : 0.074, slideFrom)
      if ((fullBand || isClimax) && beat % 2 === 0) playAlgoza(g, t + stepSec * 0.04, harmHz, dur * 0.85, isClimax ? 0.062 : 0.048)
      if (isClimax && beat % 2 === 1) playSantoorSparkle(g, t, leadHz * 2, 0.046)
    } else if (region === 'east') {
      // West Bengal / Odisha (Rabindra Sangeet & Baul): silky Esraj + Baul Ektara + Dotara (only faint bansuri on peak)
      playEsraj(g, t, leadHz, dur * 1.25, 0.078, slideFrom)
      if (beat % 2 === 0) playDotara(g, t, leadHz * 0.5, 0.052)
      if (beat % 3 === 0) playEktara(g, t, semiToHz(score.saHz, 0), 0.062)
      if (sectionIdx === 2 && beat === 0) playBansuri(g, t, leadHz * 2, dur * 0.9, 0.036, slideFrom)
    } else if (region === 'himachal') {
      // Kashmir / Ladakh / Himachal / Uttarakhand: Kashmiri Rabab + crystalline Santoor + wide echoing Bansuri
      playRabab(g, t, leadHz * 0.5, dur * 1.05, 0.08)
      playBansuri(g, t, leadHz, dur * 1.26, 0.072, slideFrom)
      playSantoorSparkle(g, t, leadHz, 0.062)
    } else if (region === 'northeast') {
      // Assam / Sikkim / Meghalaya / Arunachal: Buffalo-horn Pepa lead + Duitara/Dotara + Bahi bamboo flute
      playPepa(g, t, leadHz * 0.5, dur * 1.0, 0.058)
      if (beat % 2 === 0) playDotara(g, t, leadHz * 0.5, 0.05)
      if (sectionIdx === 0 || sectionIdx === 3) playBansuri(g, t, leadHz, dur * 1.15, 0.058, slideFrom)
    } else if (region === 'south') {
      // Classical Carnatic Hamsadhwani: Saraswati Veena + Carnatic Violin + Nadaswaram (NO Hindustani sitar!)
      playVeena(g, t, leadHz, dur, 0.088, beat === 0 || beat === 4 || sectionIdx === 2)
      if (fullBand && beat % 2 === 0) playCarnaticViolin(g, t, harmHz * 0.5, dur * 1.0, 0.052, slideFrom)
      if (fullBand && (beat === 0 || (sectionIdx >= 2 && beat % 4 === 0))) {
        playNadaswaram(g, t, leadHz * 0.5, dur * 1.05, 0.044)
      }
      if (sectionIdx === 0 && beat % 4 === 0) playVenu(g, t, leadHz, dur * 1.1, 0.048, slideFrom)
    } else if (mood === 'diwali') {
      playShehnai(g, t, leadHz, dur, 0.054)
      playSitar(g, t, leadHz, dur, 0.062, beat === 0 || beat === 4)
      if (fullBand && beat % 2 === 0) playSantoorSparkle(g, t + stepSec * 0.5, semiToHz(score.saHz * 4, semi), 0.04)
    } else if (mood === 'monsoon') {
      playSarangi(g, t, leadHz, dur * 1.15, 0.072, slideFrom)
      playBansuri(g, t, leadHz, dur * 1.18, 0.054, slideFrom)
      if (beat % 2 === 0) playSitar(g, t + stepSec * 0.2, leadHz * 0.5, dur, 0.046, true)
    } else {
      // Hindustani Heartland: Sitar + Sarangi + Harmonium + Tabla (distinct from Bansuri hills!)
      playSitar(g, t, leadHz, dur, 0.072, beat === 0 || beat === 4 || sectionIdx === 2)
      if (fullBand && (beat % 2 === 0 || sectionIdx === 2)) {
        playSarangi(g, t, harmHz * 0.5, dur * 1.12, 0.044, slideFrom)
      }
      if (beat % 2 === 0) playSantoorSparkle(g, t + stepSec * 0.5, semiToHz(score.saHz * 4, semi), 0.032)
    }
  }

  // 5. Mountain singing bowl & deep Himalayan dungchen horn cadence in North & North-East hills
  if (region === 'himachal' || region === 'northeast') {
    if (g.step % 24 === 0) playDungchenHorn(g, t, 0.072)
    if (g.step % 12 === 0) playSingingBowl(g, t, semiToHz(score.saHz * 2, 0), 0.036)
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
      const stepSec = getCurrentStepSec(score, g.step)
      scheduleBeat(g, mood, region, g.nextTime)
      g.nextTime += stepSec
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
