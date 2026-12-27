import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'
import type { SkyForgeMood } from './palette'

let ambientTimer: number | null = null
let scoreStep = 0
let scoreBar = 0

// Shared lush cathedral-shimmer bus created lazily per AudioContext
let reverbCtxRef: AudioContext | null = null
let reverbNode: ConvolverNode | null = null
let reverbSendGain: GainNode | null = null
let musicMasterGain: GainNode | null = null
let dryMusicGain: GainNode | null = null

function createCathedralImpulse(ctx: AudioContext, seconds = 2.8, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate
  const length = Math.floor(rate * seconds)
  const buffer = ctx.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      // Smooth warm shimmer tail (gently low-passed noise, zero harsh hiss)
      const white = Math.random() * 2 - 1
      lp = lp * 0.72 + white * 0.28
      const env = Math.pow(1 - t, decay) * (0.65 + 0.35 * Math.sin(t * 28 + ch * 1.4))
      data[i] = lp * env * 0.55
    }
  }
  return buffer
}

function ensureMusicBus(ctx: AudioContext, out: AudioNode): { dry: GainNode; wet: GainNode } | null {
  try {
    if (reverbCtxRef !== ctx || !musicMasterGain || !reverbNode || !dryMusicGain || !reverbSendGain) {
      musicMasterGain = ctx.createGain()
      musicMasterGain.gain.value = 0.92
      musicMasterGain.connect(out)

      dryMusicGain = ctx.createGain()
      dryMusicGain.gain.value = 0.78
      dryMusicGain.connect(musicMasterGain)

      reverbNode = ctx.createConvolver()
      reverbNode.buffer = createCathedralImpulse(ctx, 3.0, 2.5)

      reverbSendGain = ctx.createGain()
      reverbSendGain.gain.value = 0.62

      const wetLp = ctx.createBiquadFilter()
      wetLp.type = 'lowpass'
      wetLp.frequency.value = 3400

      reverbSendGain.connect(reverbNode)
      reverbNode.connect(wetLp)
      wetLp.connect(musicMasterGain)
      reverbCtxRef = ctx
    }
    return { dry: dryMusicGain, wet: reverbSendGain }
  } catch {
    return null
  }
}

function connectToBus(
  node: AudioNode,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
): void {
  if (bus) {
    node.connect(bus.dry)
    node.connect(bus.wet)
  } else {
    node.connect(out)
  }
}

/** Plays a shimmering celesta / music-box note (fundamental + bell harmonics + gentle stereo drift) */
function playCelestaNote(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  freq: number,
  startTime: number,
  dur: number,
  vol: number,
): void {
  const carrier = ctx.createOscillator()
  const overtone = ctx.createOscillator()
  const shimmer = ctx.createOscillator()
  const gMain = ctx.createGain()
  const gOver = ctx.createGain()
  const gShim = ctx.createGain()
  const filter = ctx.createBiquadFilter()

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(5800, freq * 6.5), startTime)
  filter.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 2.2), startTime + dur)

  carrier.type = 'sine'
  carrier.frequency.setValueAtTime(freq, startTime)

  overtone.type = 'triangle'
  overtone.frequency.setValueAtTime(freq * 2.0, startTime)

  shimmer.type = 'sine'
  shimmer.frequency.setValueAtTime(freq * 3.003, startTime)

  gMain.gain.setValueAtTime(0.0001, startTime)
  gMain.gain.linearRampToValueAtTime(vol, startTime + 0.012)
  gMain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur)

  gOver.gain.setValueAtTime(0.0001, startTime)
  gOver.gain.linearRampToValueAtTime(vol * 0.24, startTime + 0.008)
  gOver.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.42)

  gShim.gain.setValueAtTime(0.0001, startTime)
  gShim.gain.linearRampToValueAtTime(vol * 0.09, startTime + 0.006)
  gShim.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.26)

  carrier.connect(gMain)
  overtone.connect(gOver)
  shimmer.connect(gShim)
  gMain.connect(filter)
  gOver.connect(filter)
  gShim.connect(filter)
  connectToBus(filter, out, bus)

  carrier.start(startTime)
  overtone.start(startTime)
  shimmer.start(startTime)
  const stopAt = startTime + dur + 0.05
  carrier.stop(stopAt)
  overtone.stop(stopAt)
  shimmer.stop(stopAt)
}

/** Plays a warm orchestral string / ethereal choir pad chord swell */
function playPadChord(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  freqs: number[],
  startTime: number,
  dur: number,
  vol: number,
): void {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 0.9
  filter.frequency.setValueAtTime(420, startTime)
  filter.frequency.linearRampToValueAtTime(1450, startTime + dur * 0.45)
  filter.frequency.linearRampToValueAtTime(520, startTime + dur)

  const chordGain = ctx.createGain()
  chordGain.gain.setValueAtTime(0.0001, startTime)
  chordGain.gain.linearRampToValueAtTime(vol, startTime + Math.min(1.15, dur * 0.34))
  chordGain.gain.setValueAtTime(vol * 0.88, startTime + dur * 0.62)
  chordGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.3)

  filter.connect(chordGain)
  connectToBus(chordGain, out, bus)

  const stopAt = startTime + dur + 0.35
  freqs.forEach((f, idx) => {
    const detune = idx % 2 === 0 ? -5.5 : 5.5
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    const g = ctx.createGain()
    o1.type = 'sawtooth'
    o2.type = 'triangle'
    o1.frequency.setValueAtTime(f, startTime)
    o1.detune.setValueAtTime(detune, startTime)
    o2.frequency.setValueAtTime(f * 0.5, startTime)
    o2.detune.setValueAtTime(-detune * 0.6, startTime)
    g.gain.value = (idx === 0 ? 0.34 : 0.24) / Math.max(1, freqs.length * 0.65)
    o1.connect(g)
    o2.connect(g)
    g.connect(filter)
    o1.start(startTime)
    o2.start(startTime)
    o1.stop(stopAt)
    o2.stop(stopAt)
  })
}

/** Soft lyrical flute / chime lead voice with gentle vibrato */
function playMagicLeadNote(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  freq: number,
  startTime: number,
  dur: number,
  vol: number,
): void {
  const osc = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const g = ctx.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, startTime)
  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(freq * 2, startTime)

  lfo.frequency.value = 5.2
  lfoGain.gain.value = freq * 0.0045
  lfo.connect(lfoGain)
  lfoGain.connect(osc.frequency)

  filter.type = 'lowpass'
  filter.frequency.value = freq * 3.8

  const g2 = ctx.createGain()
  g2.gain.value = 0.22

  g.gain.setValueAtTime(0.0001, startTime)
  g.gain.linearRampToValueAtTime(vol, startTime + 0.14)
  g.gain.setValueAtTime(vol * 0.78, startTime + dur * 0.65)
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.15)

  osc.connect(filter)
  osc2.connect(g2)
  g2.connect(filter)
  filter.connect(g)
  connectToBus(g, out, bus)

  const stopAt = startTime + dur + 0.22
  osc.start(startTime)
  osc2.start(startTime)
  lfo.start(startTime)
  osc.stop(stopAt)
  osc2.stop(stopAt)
  lfo.stop(stopAt)
}

interface BarSpec {
  bass: number
  pad: number[]
  arp: number[]
  melody: Array<[number, number, number]> // [beatOffset, freq, durBeats]
}

// Enchanting fairytale harmonic progressions — distinct emotional color for each mood
const DAY_SCORE: BarSpec[] = [
  // Bright Lydian wonder (Fmaj7#11 -> Gadd9 -> Em7 -> Am9)
  {
    bass: 174.61,
    pad: [174.61, 220.0, 261.63, 329.63, 369.99],
    arp: [349.23, 440.0, 523.25, 659.25, 739.99, 659.25],
    melody: [
      [0, 659.25, 2.2],
      [2.5, 739.99, 1.5],
      [4, 880.0, 2.0],
    ],
  },
  {
    bass: 196.0,
    pad: [196.0, 246.94, 293.66, 392.0, 440.0],
    arp: [392.0, 493.88, 587.33, 783.99, 880.0, 587.33],
    melody: [
      [0, 783.99, 2.4],
      [3, 659.25, 2.8],
    ],
  },
  {
    bass: 164.81,
    pad: [164.81, 196.0, 246.94, 293.66, 392.0],
    arp: [329.63, 392.0, 493.88, 587.33, 783.99, 493.88],
    melody: [
      [0, 739.99, 1.8],
      [2, 587.33, 1.8],
      [4, 659.25, 2.0],
    ],
  },
  {
    bass: 146.83,
    pad: [146.83, 220.0, 261.63, 329.63, 392.0],
    arp: [293.66, 440.0, 523.25, 659.25, 587.33, 440.0],
    melody: [
      [0, 523.25, 2.2],
      [2.5, 587.33, 1.5],
      [4, 659.25, 2.2],
    ],
  },
]

const SUNSET_SCORE: BarSpec[] = [
  // Golden nostalgic reverence (Cmaj9 -> Am9 -> Fmaj7#11 -> G13sus)
  {
    bass: 130.81,
    pad: [130.81, 196.0, 246.94, 293.66, 329.63],
    arp: [261.63, 329.63, 392.0, 493.88, 587.33, 493.88],
    melody: [
      [0, 587.33, 2.4],
      [3, 493.88, 2.6],
    ],
  },
  {
    bass: 110.0,
    pad: [110.0, 164.81, 196.0, 246.94, 261.63],
    arp: [220.0, 261.63, 329.63, 392.0, 493.88, 329.63],
    melody: [
      [0, 523.25, 2.2],
      [2.5, 440.0, 3.0],
    ],
  },
  {
    bass: 174.61,
    pad: [174.61, 220.0, 261.63, 329.63, 369.99],
    arp: [349.23, 440.0, 523.25, 659.25, 739.99, 523.25],
    melody: [
      [0, 659.25, 2.0],
      [2.5, 739.99, 1.5],
      [4, 587.33, 2.2],
    ],
  },
  {
    bass: 196.0,
    pad: [196.0, 246.94, 293.66, 329.63, 440.0],
    arp: [392.0, 493.88, 587.33, 659.25, 493.88, 392.0],
    melody: [
      [0, 587.33, 2.5],
      [3, 659.25, 2.6],
    ],
  },
]

const NIGHT_SCORE: BarSpec[] = [
  // Starlit academy celesta waltz (Em9 -> Cmaj7#11 -> Dadd9 -> Bm7b6/Em)
  {
    bass: 164.81,
    pad: [164.81, 196.0, 246.94, 329.63, 369.99],
    arp: [329.63, 493.88, 659.25, 739.99, 987.77, 739.99],
    melody: [
      [0, 987.77, 1.8],
      [2, 783.99, 1.8],
      [4, 739.99, 2.0],
    ],
  },
  {
    bass: 130.81,
    pad: [130.81, 196.0, 246.94, 293.66, 369.99],
    arp: [261.63, 392.0, 493.88, 587.33, 739.99, 587.33],
    melody: [
      [0, 783.99, 2.2],
      [2.5, 987.77, 1.5],
      [4, 880.0, 2.0],
    ],
  },
  {
    bass: 146.83,
    pad: [146.83, 220.0, 293.66, 369.99, 440.0],
    arp: [293.66, 440.0, 587.33, 739.99, 880.0, 739.99],
    melody: [
      [0, 739.99, 2.4],
      [3, 659.25, 2.6],
    ],
  },
  {
    bass: 123.47,
    pad: [123.47, 185.0, 246.94, 293.66, 392.0],
    arp: [246.94, 369.99, 493.88, 587.33, 783.99, 493.88],
    melody: [
      [0, 659.25, 2.0],
      [2.5, 739.99, 1.4],
      [4, 587.33, 2.2],
    ],
  },
]

const SCORE_BY_MOOD: Record<SkyForgeMood, BarSpec[]> = {
  day: DAY_SCORE,
  sunset: SUNSET_SCORE,
  night: NIGHT_SCORE,
}

export function getSkyForgeNowPlaying(mood: SkyForgeMood): string {
  if (mood === 'day') return 'Waltz of the Sky-Spire'
  if (mood === 'sunset') return 'Amber Dusk Reverie'
  return 'Celesta Nocturne'
}

export function playAirshipHorn(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime

  ;[196, 246.94, 293.66].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = i === 0 ? 'sawtooth' : 'triangle'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 0.95)
    g.gain.setValueAtTime(0.001, now)
    g.gain.linearRampToValueAtTime(i === 0 ? 0.12 : 0.09, now + 0.1)
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05)
    osc.connect(g)
    connectToBus(g, out, bus)
    osc.start(now)
    osc.stop(now + 1.12)
  })
}

export function playCrystalChime(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime
  ;[659.25, 880, 1174.66, 1567.98].forEach((freq, i) => {
    playCelestaNote(ctx, out, bus, freq, now + i * 0.065, 1.4, 0.13)
  })
}

export function playSkyDiscoverySound(complete = false): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime
  const chord = complete
    ? [392, 493.88, 587.33, 739.99, 880, 1174.66]
    : [392, 493.88, 587.33, 783.99]
  chord.forEach((f, i) => {
    playCelestaNote(ctx, out, bus, f, now + i * 0.075, 1.65, 0.11)
  })
  playPadChord(ctx, out, bus, [196, 293.66, 392], now, 2.2, 0.07)
}

/** Plucked concert harp / lute voice with warm woody body resonance */
function playHarpPluck(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  freq: number,
  startTime: number,
  dur: number,
  vol: number,
): void {
  const osc = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const g = ctx.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, startTime)
  osc2.type = 'sawtooth'
  osc2.frequency.setValueAtTime(freq, startTime)
  osc2.detune.setValueAtTime(3.2, startTime)

  const g2 = ctx.createGain()
  g2.gain.value = 0.22

  filter.type = 'lowpass'
  filter.Q.value = 1.6
  filter.frequency.setValueAtTime(Math.min(4800, freq * 7.5), startTime)
  filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.6), startTime + dur * 0.65)

  g.gain.setValueAtTime(0.0001, startTime)
  g.gain.linearRampToValueAtTime(vol, startTime + 0.009)
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur)

  osc.connect(filter)
  osc2.connect(g2)
  g2.connect(filter)
  filter.connect(g)
  connectToBus(g, out, bus)

  osc.start(startTime)
  osc2.start(startTime)
  osc.stop(startTime + dur + 0.06)
  osc2.stop(startTime + dur + 0.06)
}

/** Heroic warm French horn / brass choir counter-voice */
function playFrenchHorn(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  freq: number,
  startTime: number,
  dur: number,
  vol: number,
): void {
  const o1 = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const g = ctx.createGain()

  o1.type = 'sawtooth'
  o2.type = 'triangle'
  o1.frequency.setValueAtTime(freq, startTime)
  o2.frequency.setValueAtTime(freq, startTime)
  o2.detune.setValueAtTime(-4.5, startTime)

  filter.type = 'lowpass'
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(340, startTime)
  filter.frequency.linearRampToValueAtTime(1180, startTime + dur * 0.32)
  filter.frequency.linearRampToValueAtTime(480, startTime + dur)

  g.gain.setValueAtTime(0.0001, startTime)
  g.gain.linearRampToValueAtTime(vol, startTime + 0.24)
  g.gain.setValueAtTime(vol * 0.82, startTime + dur * 0.62)
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.18)

  o1.connect(filter)
  o2.connect(filter)
  filter.connect(g)
  connectToBus(g, out, bus)

  o1.start(startTime)
  o2.start(startTime)
  o1.stop(startTime + dur + 0.25)
  o2.stop(startTime + dur + 0.25)
}

/** Soft orchestral timpani boom & airy tambourine brush shimmer */
function playTimpaniPulse(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  freq: number,
  startTime: number,
  vol: number,
): void {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq * 1.18, startTime)
  osc.frequency.exponentialRampToValueAtTime(freq * 0.5, startTime + 0.45)

  g.gain.setValueAtTime(0.0001, startTime)
  g.gain.linearRampToValueAtTime(vol, startTime + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.72)

  osc.connect(g)
  connectToBus(g, out, bus)
  osc.start(startTime)
  osc.stop(startTime + 0.78)
}

function playBrushShimmer(
  ctx: AudioContext,
  out: AudioNode,
  bus: { dry: GainNode; wet: GainNode } | null,
  startTime: number,
  vol: number,
): void {
  const len = Math.floor(ctx.sampleRate * 0.09)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2)
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  const hp = ctx.createBiquadFilter()
  hp.type = 'bandpass'
  hp.frequency.value = 6200
  hp.Q.value = 1.4
  const g = ctx.createGain()
  g.gain.value = vol
  src.connect(hp)
  hp.connect(g)
  connectToBus(g, out, bus)
  src.start(startTime)
}

/** Vibrant multi-instrument fairytale orchestral score (Strings + Concert Harp + Celesta + French Horn + Wooden Flute + Timpani/Brush 6/8 pulse) */
export function startSkyForgeAmbience(getMood: () => SkyForgeMood): void {
  if (ambientTimer !== null) return
  scoreStep = 0
  scoreBar = 0
  const BEAT_MS = 440

  ambientTimer = window.setInterval(() => {
    if (isMuted() || isMusicMuted()) return
    const audio = getAudioOutput()
    if (!audio || audio.ctx.state !== 'running') return
    const { ctx, out } = audio
    const bus = ensureMusicBus(ctx, out)
    const now = ctx.currentTime
    const mood = getMood()
    const score = SCORE_BY_MOOD[mood]
    const bar = score[scoreBar % score.length]
    const beatInBar = scoreStep % 6
    const beatSec = BEAT_MS / 1000

    // Downbeat: Lush strings + deep cello pedal + warm timpani + soaring French horn counter-voice
    if (beatInBar === 0) {
      playPadChord(ctx, out, bus, bar.pad, now, beatSec * 6.1, mood === 'night' ? 0.068 : 0.062)
      playTimpaniPulse(ctx, out, bus, bar.bass * 0.5, now, mood === 'night' ? 0.065 : 0.088)
      // Heroic French horn fifth swell on alternating bars
      if (scoreBar % 2 === 0) {
        playFrenchHorn(ctx, out, bus, bar.bass * 1.498, now + beatSec * 0.2, beatSec * 4.4, 0.056)
      } else {
        playFrenchHorn(ctx, out, bus, bar.pad[2], now + beatSec * 0.4, beatSec * 3.8, 0.048)
      }

      // Expressive wooden flute + concert harp doubling the main melody for a rich cinematic blend
      bar.melody.forEach(([offset, freq, durBeats]) => {
        playMagicLeadNote(
          ctx,
          out,
          bus,
          freq,
          now + offset * beatSec,
          durBeats * beatSec,
          mood === 'night' ? 0.072 : 0.068,
        )
        playHarpPluck(
          ctx,
          out,
          bus,
          freq * 0.5,
          now + offset * beatSec,
          Math.max(1.1, durBeats * beatSec),
          0.046,
        )
      })
    }

    // Lively waltz pulse: warm rolling concert harp pluck on every beat
    const arpFreq = bar.arp[beatInBar % bar.arp.length]
    const harpVol = beatInBar === 0 ? 0.095 : beatInBar === 3 ? 0.078 : 0.064
    playHarpPluck(ctx, out, bus, arpFreq, now, beatSec * 3.2, harpVol)

    // Sparkling celesta counter-arpeggio woven across upbeat half-beats for enchanting shimmer
    const celFreq = bar.arp[(beatInBar + 2) % bar.arp.length] * (mood === 'night' ? 2.0 : 1.0)
    playCelestaNote(ctx, out, bus, celFreq, now + beatSec * 0.5, 1.55, beatInBar === 0 || beatInBar === 3 ? 0.056 : 0.042)

    // Delicate glockenspiel crown sparkle on upbeat 5
    if (beatInBar === 5) {
      playCelestaNote(ctx, out, bus, bar.arp[4] * 2.0, now + beatSec * 0.25, 1.6, 0.044)
    }

    // Light magical tambourine/brush shimmer driving buoyant energy
    if (beatInBar === 2 || beatInBar === 4 || beatInBar === 5) {
      playBrushShimmer(ctx, out, bus, now, mood === 'day' ? 0.032 : 0.022)
    }
    if (beatInBar === 3) {
      playTimpaniPulse(ctx, out, bus, bar.bass * 0.75, now, mood === 'night' ? 0.036 : 0.048)
    }

    scoreStep++
    if (scoreStep % 6 === 0) scoreBar++
  }, BEAT_MS)
}

export function playHoopScoreSound(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime
  ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
    playCelestaNote(ctx, out, bus, freq, now + i * 0.055, 1.15, 0.12)
  })
}

export function playSnitchCatchSound(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime
  ;[587.33, 739.99, 880, 1174.66, 1479.98, 1760].forEach((freq, i) => {
    playCelestaNote(ctx, out, bus, freq, now + i * 0.055, 1.5, 0.14)
  })
}

export function playSpellCastSound(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime

  // Ascending luminous wand shimmer + sparkling chime sweep
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(320, now)
  osc.frequency.exponentialRampToValueAtTime(1280, now + 0.34)
  osc.frequency.exponentialRampToValueAtTime(740, now + 0.95)
  g.gain.setValueAtTime(0.001, now)
  g.gain.linearRampToValueAtTime(0.11, now + 0.06)
  g.gain.exponentialRampToValueAtTime(0.001, now + 1.0)
  osc.connect(g)
  connectToBus(g, out, bus)
  osc.start(now)
  osc.stop(now + 1.05)

  ;[659.25, 880, 1174.66, 1567.98].forEach((f, i) => {
    playCelestaNote(ctx, out, bus, f, now + 0.04 + i * 0.055, 1.55, 0.085)
  })
}

export function playBellTollSound(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime
  ;[220, 440, 659.25, 880].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    g.gain.setValueAtTime(0.001, now)
    g.gain.linearRampToValueAtTime(0.14 / (i + 1), now + 0.025)
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.4 / (i * 0.35 + 1))
    osc.connect(g)
    connectToBus(g, out, bus)
    osc.start(now)
    osc.stop(now + 2.6)
  })
}

let windGain: GainNode | null = null
let windFilter: BiquadFilterNode | null = null
let windSource: AudioBufferSourceNode | null = null

export function updateFlightWindSound(speedRatio: number, boosting: boolean): void {
  if (isMuted()) {
    if (windGain) windGain.gain.value = 0
    return
  }
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio

  if (!windSource) {
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.65
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.6
    filter.frequency.value = 320
    const g = ctx.createGain()
    g.gain.value = 0
    src.connect(filter)
    filter.connect(g)
    g.connect(out)
    src.start()
    windSource = src
    windFilter = filter
    windGain = g
  }

  const now = ctx.currentTime
  const clamped = Math.max(0, Math.min(1.4, speedRatio + (boosting ? 0.35 : 0)))
  const targetGain = Math.min(0.11, clamped * 0.068)
  const targetFreq = 260 + clamped * 680
  if (windGain && windFilter) {
    windGain.gain.setTargetAtTime(targetGain, now, 0.12)
    windFilter.frequency.setTargetAtTime(targetFreq, now, 0.12)
  }
}

let lastLandmarkToneAt = 0

export function playCelebrationFanfare(): void {
  if (isMuted()) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime
  ;[523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
    playCelestaNote(ctx, out, bus, freq, now + i * 0.075, 1.8, 0.11)
  })
  playPadChord(ctx, out, bus, [261.63, 329.63, 392, 493.88], now, 2.8, 0.075)
}

export function updateLandmarkAmbience(zoneLabel: string): void {
  if (isMuted() || isMusicMuted()) return
  const nowMs = performance.now()
  if (nowMs - lastLandmarkToneAt < 2200) return
  const audio = getAudioOutput()
  if (!audio || audio.ctx.state !== 'running') return
  const { ctx, out } = audio
  const bus = ensureMusicBus(ctx, out)
  const now = ctx.currentTime

  if (zoneLabel === 'Central Citadel') {
    lastLandmarkToneAt = nowMs
    playCelestaNote(ctx, out, bus, 880, now, 0.9, 0.032)
  } else if (zoneLabel === 'West Conservatory') {
    lastLandmarkToneAt = nowMs
    playCelestaNote(ctx, out, bus, 1174.66 + (nowMs % 3) * 140, now, 1.4, 0.036)
  } else if (zoneLabel === 'West Forge Crag') {
    lastLandmarkToneAt = nowMs
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(98, now)
    g.gain.setValueAtTime(0.001, now)
    g.gain.linearRampToValueAtTime(0.045, now + 0.25)
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2)
    osc.connect(g)
    connectToBus(g, out, bus)
    osc.start(now)
    osc.stop(now + 1.25)
  }
}

export function disposeSkyForgeAudio(): void {
  if (ambientTimer !== null) {
    window.clearInterval(ambientTimer)
    ambientTimer = null
  }
  try {
    windSource?.stop()
    windSource?.disconnect()
    windFilter?.disconnect()
    windGain?.disconnect()
    reverbNode?.disconnect()
    reverbSendGain?.disconnect()
    dryMusicGain?.disconnect()
    musicMasterGain?.disconnect()
  } catch {
    // ignore already stopped audio nodes
  }
  windSource = null
  windFilter = null
  windGain = null
  reverbCtxRef = null
  reverbNode = null
  reverbSendGain = null
  dryMusicGain = null
  musicMasterGain = null
  lastLandmarkToneAt = 0
}
