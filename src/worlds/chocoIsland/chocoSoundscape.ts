import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'
import type { LightingMode } from './chocoStore'
import { THEMES, type MoodTheme } from './chocoThemes'

export interface AmbienceContext {
  /** True while a portfolio content panel is open so music gently ducks for reading. */
  focused?: boolean
  /** True while peering through the Cherry Summit telescope. */
  telescope?: boolean
  /** True while soaring on the Express Sugar-Glide cotton-candy cloud. */
  airborne?: boolean
  /** True while riding the Rainbow Frosting Slide. */
  sliding?: boolean
}

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

const SCHEDULER_INTERVAL_MS = 28
const SCHEDULE_AHEAD_SEC = 0.16
const MUSIC_TARGET_GAIN = 1.0

type LaneKey = 'left' | 'midLeft' | 'center' | 'midRight' | 'right'

interface StereoLanes {
  left: AudioNode
  midLeft: AudioNode
  center: AudioNode
  midRight: AudioNode
  right: AudioNode
}

interface AmbienceNodes {
  ctx: AudioContext
  pinkNoise: AudioBuffer
  whiteNoise: AudioBuffer
  sources: AudioBufferSourceNode[]
  lfos: OscillatorNode[]
  trackedNodes: AudioNode[]
  bus: GainNode
  musicGain: GainNode
  musicDuck: GainNode
  musicTone: BiquadFilterNode
  musicReverbSend: GainNode
  dry: StereoLanes
  wet: StereoLanes
  reverbSend: GainNode
  surfGain: GainNode
  breezeFilter: BiquadFilterNode
  breezeGain: GainNode
  riverGain: GainNode
  fallsGain: GainNode
  musicInterval: number | null
  moodSwitchTimer: number | null
  ambientTimer: number | null
  musicStep: number
  loopCount: number
  nextNoteTime: number
  activeMood: LightingMode
  targetMood: LightingMode
  musicEnabled: boolean
  coast: number
  altitude: number
  focused: boolean
}

let ambience: AmbienceNodes | null = null

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const safeTime = (ctx: AudioContext, t: number) => Math.max(ctx.currentTime + 0.002, t)
const jitter = (ctx: AudioContext, t: number, maxSec: number) =>
  safeTime(ctx, t + (Math.random() * 2 - 1) * maxSec)
const humanVel = (vel: number, spread = 0.05) => Math.max(0.01, vel * (1 + (Math.random() * 2 - 1) * spread))

function createPanner(ctx: AudioContext, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    return p
  }
  return ctx.createGain()
}

export function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + white * 0.0555179
    b1 = 0.99332 * b1 + white * 0.0750759
    b2 = 0.969 * b2 + white * 0.153852
    b3 = 0.8665 * b3 + white * 0.3104856
    b4 = 0.55 * b4 + white * 0.5329522
    b5 = -0.7616 * b5 - white * 0.016898
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09
    b6 = white * 0.115926
  }
  return buffer
}

function createWhiteNoiseBuffer(ctx: AudioContext, seconds = 1.5): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  return buffer
}

/** Synthesizes a warm, decorrelated stereo hall impulse response with a short
 *  pre-delay so dry note attacks stay crisp while melodic voices bloom naturally. */
function createWarmHallImpulse(ctx: AudioContext, seconds = 1.65): AudioBuffer {
  const rate = ctx.sampleRate
  const length = Math.floor(rate * seconds)
  const preDelay = Math.floor(rate * 0.016)
  const buffer = ctx.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      if (i < preDelay) {
        out[i] = 0
        continue
      }
      const progress = (i - preDelay) / Math.max(1, length - preDelay)
      const attack = Math.min(1, (i - preDelay) / (rate * 0.018))
      const decay = Math.pow(1 - progress, 2.75) * attack
      const raw = Math.random() * 2 - 1
      lp += 0.28 * (raw - lp)
      out[i] = lp * decay * 0.32
    }
  }
  return buffer
}

// ---------------------------------------------------------------------------
// Percussion voices
// ---------------------------------------------------------------------------

function playKick(ctx: AudioContext, dest: AudioNode, t: number, vel: number) {
  const v = Math.max(0.01, vel)
  const start = safeTime(ctx, t)
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(144, start)
  osc.frequency.exponentialRampToValueAtTime(48, start + 0.1)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.34 * v, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + 0.21)

  const click = ctx.createOscillator()
  const cGain = ctx.createGain()
  click.type = 'triangle'
  click.frequency.setValueAtTime(300, start)
  click.frequency.exponentialRampToValueAtTime(88, start + 0.016)
  cGain.gain.setValueAtTime(0.0001, start)
  cGain.gain.exponentialRampToValueAtTime(0.08 * v, start + 0.002)
  cGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.022)
  click.connect(cGain)
  cGain.connect(dest)
  click.start(start)
  click.stop(start + 0.026)
}

function playFeltPulse(ctx: AudioContext, dest: AudioNode, t: number, vel: number) {
  const v = Math.max(0.01, vel)
  const start = safeTime(ctx, t)
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(98, start)
  osc.frequency.exponentialRampToValueAtTime(52, start + 0.14)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.24 * v, start + 0.016)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + 0.26)
}

function playSnare(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, t: number, vel: number, rim = false) {
  const v = Math.max(0.01, vel)
  const start = jitter(ctx, t, 0.0025)
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = rim ? 'highpass' : 'bandpass'
  filter.frequency.value = rim ? 2600 : 1850
  filter.Q.value = rim ? 0.7 : 0.9
  const nGain = ctx.createGain()
  const dur = rim ? 0.05 : 0.12
  nGain.gain.setValueAtTime(0.0001, start)
  nGain.gain.exponentialRampToValueAtTime((rim ? 0.13 : 0.19) * v, start + 0.003)
  nGain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  src.connect(filter)
  filter.connect(nGain)
  nGain.connect(dest)
  src.start(start, Math.random() * 1.1, dur + 0.02)

  const body = ctx.createOscillator()
  const bGain = ctx.createGain()
  body.type = 'triangle'
  body.frequency.setValueAtTime(rim ? 450 : 200, start)
  body.frequency.exponentialRampToValueAtTime(rim ? 285 : 122, start + (rim ? 0.03 : 0.068))
  bGain.gain.setValueAtTime(0.0001, start)
  bGain.gain.exponentialRampToValueAtTime((rim ? 0.16 : 0.12) * v, start + 0.002)
  bGain.gain.exponentialRampToValueAtTime(0.0001, start + (rim ? 0.044 : 0.08))
  body.connect(bGain)
  bGain.connect(dest)
  body.start(start)
  body.stop(start + (rim ? 0.052 : 0.09))
}

function playBrushSnare(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, t: number, vel: number, accent = true) {
  const v = humanVel(vel, 0.06)
  const start = jitter(ctx, t, 0.003)
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(accent ? 3600 : 2900, start)
  filter.frequency.exponentialRampToValueAtTime(accent ? 2200 : 2100, start + 0.14)
  filter.Q.value = 0.85
  const gain = ctx.createGain()
  const dur = accent ? 0.15 : 0.095
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime((accent ? 0.12 : 0.065) * v, start + 0.018)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start(start, Math.random() * 1.1, dur + 0.02)
}

function playHiHat(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, t: number, vel: number, open = false) {
  const v = humanVel(vel, 0.06)
  const start = jitter(ctx, t, 0.0025)
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = open ? 6400 : 7600
  const gain = ctx.createGain()
  const dur = open ? 0.12 : 0.032
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime((open ? 0.09 : 0.075) * v, start + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start(start, Math.random() * 1.1, dur + 0.02)
}

function playTambourine(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, t: number, vel: number) {
  const v = humanVel(vel, 0.06)
  for (let i = 0; i < 2; i++) {
    const start = safeTime(ctx, t + i * 0.017)
    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = i === 0 ? 7400 : 8800
    filter.Q.value = 2.0
    const gain = ctx.createGain()
    const dur = i === 0 ? 0.06 : 0.088
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime((i === 0 ? 0.1 : 0.068) * v, start + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    src.start(start, Math.random() * 1.1, dur + 0.02)
  }
}

function playBongo(ctx: AudioContext, dest: AudioNode, t: number, vel: number, high = true) {
  const v = humanVel(vel, 0.06)
  const start = jitter(ctx, t, 0.003)
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  const base = high ? 345 : 232
  osc.frequency.setValueAtTime(base * 1.24, start)
  osc.frequency.exponentialRampToValueAtTime(base, start + 0.028)
  osc.frequency.exponentialRampToValueAtTime(base * 0.88, start + 0.1)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.18 * v, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + 0.12)
}

function playFingerSnap(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, t: number, vel: number) {
  const v = humanVel(vel, 0.06)
  for (let i = 0; i < 2; i++) {
    const start = safeTime(ctx, t + i * 0.011)
    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = i === 0 ? 1900 : 2650
    filter.Q.value = 3.0
    const gain = ctx.createGain()
    const dur = i === 0 ? 0.022 : 0.036
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime((i === 0 ? 0.06 : 0.11) * v, start + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    src.start(start, Math.random() * 1.1, dur + 0.015)
  }
}

function playTriangle(ctx: AudioContext, dest: AudioNode, t: number, vel: number) {
  const v = Math.max(0.01, vel)
  const start = safeTime(ctx, t)
  const base = 2480
  const partials: readonly [number, number, number][] = [
    [1, 0.028, 0.65],
    [1.71, 0.016, 0.42],
    [2.43, 0.009, 0.24],
  ]
  for (const [ratio, amp, dur] of partials) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(base * ratio, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(amp * v, start + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + dur + 0.02)
  }
}

// ---------------------------------------------------------------------------
// Bass voices (each mood has its own signature bass instrument)
// ---------------------------------------------------------------------------

function playFunkBass(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.21) {
  const v = humanVel(vel, 0.04)
  const start = safeTime(ctx, t)
  const freq = midiToHz(midi)
  const tri = ctx.createOscillator()
  const saw = ctx.createOscillator()
  const sawMix = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  tri.type = 'triangle'
  tri.frequency.setValueAtTime(freq, start)
  saw.type = 'sawtooth'
  saw.frequency.setValueAtTime(freq, start)
  sawMix.gain.value = 0.28

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1180, start)
  filter.frequency.exponentialRampToValueAtTime(280, start + Math.min(0.16, dur))
  filter.Q.value = 1.25

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.26 * v, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  tri.connect(filter)
  saw.connect(sawMix)
  sawMix.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  tri.start(start)
  saw.start(start)
  tri.stop(start + dur + 0.02)
  saw.stop(start + dur + 0.02)
}

function playUprightBass(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.34) {
  const v = humanVel(vel, 0.05)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const body = ctx.createOscillator()
  const pluck = ctx.createOscillator()
  const pluckGain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  body.type = 'triangle'
  body.frequency.setValueAtTime(freq * 1.006, start)
  body.frequency.exponentialRampToValueAtTime(freq, start + 0.024)
  pluck.type = 'sine'
  pluck.frequency.setValueAtTime(freq * 2, start)
  pluckGain.gain.setValueAtTime(0.0001, start)
  pluckGain.gain.exponentialRampToValueAtTime(0.14 * v, start + 0.005)
  pluckGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.055)

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(640, start)
  filter.frequency.exponentialRampToValueAtTime(210, start + dur)
  filter.Q.value = 0.7

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.32 * v, start + 0.011)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  body.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  pluck.connect(pluckGain)
  pluckGain.connect(dest)
  body.start(start)
  pluck.start(start)
  body.stop(start + dur + 0.02)
  pluck.stop(start + 0.065)
}

function playPizzicato(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.42) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, start)
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(760, start)
  filter.frequency.exponentialRampToValueAtTime(220, start + dur)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.28 * v, start + 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + dur + 0.02)
}

// ---------------------------------------------------------------------------
// Harmonic & rhythm voices
// ---------------------------------------------------------------------------

function playUkuleleStrum(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  midis: readonly number[],
  vel: number,
  upstroke = false,
  dur = 0.19,
) {
  const v = humanVel(vel, 0.05)
  const notes = upstroke ? [...midis].reverse() : midis
  for (let i = 0; i < Math.min(4, notes.length); i++) {
    const start = safeTime(ctx, t + i * 0.011)
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(midiToHz(notes[i]), start)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(3000, start)
    filter.frequency.exponentialRampToValueAtTime(1050, start + dur)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.095 * v, start + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + dur + 0.02)
  }
}

function playNylonGuitar(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  midis: readonly number[],
  vel: number,
  dur = 0.17,
) {
  const v = humanVel(vel, 0.06)
  for (let i = 0; i < Math.min(4, midis.length); i++) {
    const start = jitter(ctx, t + i * 0.009, 0.002)
    const freq = midiToHz(midis[i] - (i === 0 ? 12 : 0))
    const tri = ctx.createOscillator()
    const saw = ctx.createOscillator()
    const sawMix = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    tri.type = 'triangle'
    tri.frequency.setValueAtTime(freq, start)
    saw.type = 'sawtooth'
    saw.frequency.setValueAtTime(freq, start)
    sawMix.gain.value = 0.11
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2100, start)
    filter.frequency.exponentialRampToValueAtTime(720, start + dur)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.072 * v, start + 0.007)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    tri.connect(filter)
    saw.connect(sawMix)
    sawMix.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    tri.start(start)
    saw.start(start)
    tri.stop(start + dur + 0.02)
    saw.stop(start + dur + 0.02)
  }
}

function playElectricPiano(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  midis: readonly number[],
  vel: number,
  dur = 0.46,
) {
  const v = humanVel(vel, 0.04)
  for (let i = 0; i < Math.min(4, midis.length); i++) {
    const start = safeTime(ctx, t + i * 0.008)
    const freq = midiToHz(midis[i] - (i === 0 ? 12 : 0))
    const body = ctx.createOscillator()
    const body2 = ctx.createOscillator()
    const gain = ctx.createGain()
    body.type = 'sine'
    body.frequency.setValueAtTime(freq, start)
    body2.type = 'sine'
    body2.frequency.setValueAtTime(freq * 1.0017, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.068 * v, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    body.connect(gain)
    body2.connect(gain)
    gain.connect(dest)
    body.start(start)
    body2.start(start)
    body.stop(start + dur + 0.02)
    body2.stop(start + dur + 0.02)

    const tine = ctx.createOscillator()
    const tGain = ctx.createGain()
    tine.type = 'sine'
    tine.frequency.setValueAtTime(freq * 3, start)
    tGain.gain.setValueAtTime(0.0001, start)
    tGain.gain.exponentialRampToValueAtTime(0.022 * v, start + 0.004)
    tGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.06)
    tine.connect(tGain)
    tGain.connect(dest)
    tine.start(start)
    tine.stop(start + 0.07)
  }
}

function playHarpPluck(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.85) {
  const v = humanVel(vel, 0.05)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, start)
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(2400, start)
  filter.frequency.exponentialRampToValueAtTime(680, start + dur)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.115 * v, start + 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + dur + 0.03)
}

function playWarmPad(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  midis: readonly number[],
  vel: number,
  dur: number,
) {
  const v = Math.max(0.01, vel)
  const start = safeTime(ctx, t)
  const atk = Math.min(0.42, dur * 0.35)
  for (let i = 0; i < Math.min(3, midis.length); i++) {
    const freq = midiToHz(midis[i] - 12)
    const a = ctx.createOscillator()
    const b = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    a.type = 'sine'
    a.frequency.setValueAtTime(freq, start)
    b.type = 'triangle'
    b.frequency.setValueAtTime(freq * 1.0022, start)
    filter.type = 'lowpass'
    filter.frequency.value = 980
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.036 * v, start + atk)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    a.connect(filter)
    b.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    a.start(start)
    b.start(start)
    a.stop(start + dur + 0.04)
    b.stop(start + dur + 0.04)
  }
}

// ---------------------------------------------------------------------------
// Lead & counter-melody voices
// ---------------------------------------------------------------------------

function playSteelpan(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.3) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const ratios: readonly [number, number, number][] = [
    [1, 0.21, dur],
    [2, 0.088, dur * 0.65],
    [3, 0.024, dur * 0.3],
  ]
  for (const [ratio, amp, d] of ratios) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * ratio * 0.993, start)
    osc.frequency.exponentialRampToValueAtTime(freq * ratio, start + 0.015)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(amp * v, start + 0.007)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + d)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + d + 0.02)
  }
}

function playBrassPop(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  midis: readonly number[],
  vel: number,
  dur = 0.19,
) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.002)
  for (let i = 0; i < Math.min(3, midis.length); i++) {
    const freq = midiToHz(midis[i])
    const a = ctx.createOscillator()
    const b = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    a.type = 'sawtooth'
    a.frequency.setValueAtTime(freq, start)
    a.detune.value = -4
    b.type = 'sawtooth'
    b.frequency.setValueAtTime(freq, start)
    b.detune.value = 4
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(480, start)
    filter.frequency.exponentialRampToValueAtTime(2400, start + 0.032)
    filter.frequency.exponentialRampToValueAtTime(1100, start + dur)
    filter.Q.value = 0.95
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.078 * v, start + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    a.connect(filter)
    b.connect(filter)
    filter.connect(gain)
    gain.connect(dest)
    a.start(start)
    b.start(start)
    a.stop(start + dur + 0.02)
    b.stop(start + dur + 0.02)
  }
}

function playAccordion(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.38) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const reedA = ctx.createOscillator()
  const reedB = ctx.createOscillator()
  const sub = ctx.createOscillator()
  const subGain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  reedA.type = 'sawtooth'
  reedA.frequency.setValueAtTime(freq, start)
  reedA.detune.value = -5.5
  reedB.type = 'sawtooth'
  reedB.frequency.setValueAtTime(freq, start)
  reedB.detune.value = 5.5
  sub.type = 'triangle'
  sub.frequency.setValueAtTime(freq * 0.5, start)
  subGain.gain.value = 0.38

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1820, start)
  filter.Q.value = 0.68

  const peak = 0.095 * v
  const hold = Math.max(start + 0.05, start + dur - 0.065)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.028)
  gain.gain.setValueAtTime(peak * 0.88, hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  reedA.connect(filter)
  reedB.connect(filter)
  sub.connect(subGain)
  subGain.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  reedA.start(start)
  reedB.start(start)
  sub.start(start)
  reedA.stop(start + dur + 0.02)
  reedB.stop(start + dur + 0.02)
  sub.stop(start + dur + 0.02)
}

function playFlute(
  ctx: AudioContext,
  dest: AudioNode,
  pinkNoise: AudioBuffer,
  t: number,
  midi: number,
  vel: number,
  dur = 0.3,
) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const osc = ctx.createOscillator()
  const tri = ctx.createOscillator()
  const triMix = ctx.createGain()
  const vib = ctx.createOscillator()
  const vibDepth = ctx.createGain()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, start)
  tri.type = 'triangle'
  tri.frequency.setValueAtTime(freq, start)
  triMix.gain.value = 0.16

  vib.type = 'sine'
  vib.frequency.value = 5.4
  vibDepth.gain.setValueAtTime(0, start)
  vibDepth.gain.linearRampToValueAtTime(3.2, start + Math.min(0.14, dur * 0.6))
  vib.connect(vibDepth)
  vibDepth.connect(osc.frequency)

  const peak = 0.145 * v
  const hold = Math.max(start + 0.048, start + dur - 0.06)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.03)
  gain.gain.setValueAtTime(peak * 0.85, hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  osc.connect(gain)
  tri.connect(triMix)
  triMix.connect(gain)
  gain.connect(dest)
  osc.start(start)
  tri.start(start)
  vib.start(start)
  osc.stop(start + dur + 0.02)
  tri.stop(start + dur + 0.02)
  vib.stop(start + dur + 0.02)

  const breath = ctx.createBufferSource()
  breath.buffer = pinkNoise
  const bFilter = ctx.createBiquadFilter()
  bFilter.type = 'bandpass'
  bFilter.frequency.value = Math.min(4800, freq * 1.35)
  bFilter.Q.value = 3.0
  const bGain = ctx.createGain()
  bGain.gain.setValueAtTime(0.0001, start)
  bGain.gain.exponentialRampToValueAtTime(0.042 * v, start + 0.022)
  bGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.13, dur))
  breath.connect(bFilter)
  bFilter.connect(bGain)
  bGain.connect(dest)
  breath.start(start, Math.random() * 2.5, Math.min(0.15, dur + 0.02))
}

/** Warm acoustic felt vibraphone with a gentle 5 Hz motor-fan tremolo. */
function playVibraphone(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.72) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.003)
  const freq = midiToHz(midi)
  const osc = ctx.createOscillator()
  const trem = ctx.createOscillator()
  const tremDepth = ctx.createGain()
  const tremGain = ctx.createGain()
  const env = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, start)
  trem.type = 'sine'
  trem.frequency.value = 4.9
  tremGain.gain.value = 1
  tremDepth.gain.value = 0.16
  trem.connect(tremDepth)
  tremDepth.connect(tremGain.gain)

  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(0.2 * v, start + 0.011)
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  osc.connect(tremGain)
  tremGain.connect(env)
  env.connect(dest)
  osc.start(start)
  trem.start(start)
  osc.stop(start + dur + 0.03)
  trem.stop(start + dur + 0.03)

  // Soft yarn/felt mallet harmonic tap
  const ov = ctx.createOscillator()
  const ovGain = ctx.createGain()
  ov.type = 'sine'
  ov.frequency.setValueAtTime(freq * 4, start)
  ovGain.gain.setValueAtTime(0.0001, start)
  ovGain.gain.exponentialRampToValueAtTime(0.018 * v, start + 0.005)
  ovGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.068)
  ov.connect(ovGain)
  ovGain.connect(dest)
  ov.start(start)
  ov.stop(start + 0.08)
}

/** Silky, singing starlight whistle/ocarina voice with soft swell and vibrato. */
function playStarWhistle(ctx: AudioContext, dest: AudioNode, t: number, midi: number, vel: number, dur = 0.56) {
  const v = humanVel(vel, 0.04)
  const start = jitter(ctx, t, 0.004)
  const freq = midiToHz(midi)
  const osc = ctx.createOscillator()
  const sub = ctx.createOscillator()
  const subMix = ctx.createGain()
  const vib = ctx.createOscillator()
  const vibDepth = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq * 0.996, start)
  osc.frequency.exponentialRampToValueAtTime(freq, start + 0.045)
  sub.type = 'triangle'
  sub.frequency.setValueAtTime(freq, start)
  subMix.gain.value = 0.14

  vib.type = 'sine'
  vib.frequency.value = 5.2
  vibDepth.gain.setValueAtTime(0, start)
  vibDepth.gain.linearRampToValueAtTime(3.8, start + Math.min(0.22, dur * 0.55))
  vib.connect(vibDepth)
  vibDepth.connect(osc.frequency)

  filter.type = 'lowpass'
  filter.frequency.value = 2600

  const peak = 0.125 * v
  const hold = Math.max(start + 0.08, start + dur - 0.12)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.055)
  gain.gain.setValueAtTime(peak * 0.86, hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  osc.connect(filter)
  sub.connect(subMix)
  subMix.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(start)
  sub.start(start)
  vib.start(start)
  osc.stop(start + dur + 0.03)
  sub.stop(start + dur + 0.03)
  vib.stop(start + dur + 0.03)
}

// ---------------------------------------------------------------------------
// Living mood-reactive ambient one-shots (routed gently through stereo reverb)
// ---------------------------------------------------------------------------

function makeAmbientVoiceDest(nodes: AmbienceNodes, pan: number, reverbAmt: number): AudioNode {
  const { ctx, bus, reverbSend } = nodes
  const panner = createPanner(ctx, pan)
  const dry = ctx.createGain()
  dry.gain.value = 0.45
  const wet = ctx.createGain()
  wet.gain.value = reverbAmt
  panner.connect(dry)
  dry.connect(bus)
  panner.connect(wet)
  wet.connect(reverbSend)
  return panner
}

function playSongbird(nodes: AmbienceNodes, t: number, scale: number) {
  const { ctx } = nodes
  const pan = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5)
  const dest = makeAmbientVoiceDest(nodes, pan, 0.95)
  const notes = Math.random() < 0.55 ? 2 : 3
  const base = 2200 + Math.random() * 900
  for (let i = 0; i < notes; i++) {
    const start = safeTime(ctx, t + i * (0.11 + Math.random() * 0.05))
    const f0 = base * (i === 1 ? 1.18 : i === 2 ? 1.06 : 1)
    const f1 = f0 * (i === notes - 1 ? 0.86 : 1.22)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f0, start)
    osc.frequency.exponentialRampToValueAtTime(f1, start + 0.075)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.032 * scale, start + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + 0.11)
  }
}

function playSoftGull(nodes: AmbienceNodes, t: number, scale: number) {
  const { ctx } = nodes
  const pan = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.4)
  const dest = makeAmbientVoiceDest(nodes, pan, 1.15)
  const start = safeTime(ctx, t)
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const peakHz = 1520 + Math.random() * 260
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(peakHz * 0.82, start)
  osc.frequency.exponentialRampToValueAtTime(peakHz, start + 0.1)
  osc.frequency.exponentialRampToValueAtTime(peakHz * 0.62, start + 0.42)
  filter.type = 'lowpass'
  filter.frequency.value = 1950
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.024 * scale, start + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.46)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + 0.48)
}

function playWindChime(nodes: AmbienceNodes, t: number, scale: number) {
  const { ctx } = nodes
  const dPent = [86, 88, 90, 93, 95, 98]
  const count = 2 + Math.floor(Math.random() * 3)
  let offset = 0
  for (let i = 0; i < count; i++) {
    const start = safeTime(ctx, t + offset)
    offset += 0.13 + Math.random() * 0.14
    const midi = dPent[Math.floor(Math.random() * dPent.length)]
    const pan = (Math.random() * 2 - 1) * 0.72
    const dest = makeAmbientVoiceDest(nodes, pan, 1.2)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(midiToHz(midi), start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.028 * scale, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + 1.15)
  }
}

function playEveningBird(nodes: AmbienceNodes, t: number, scale: number) {
  const { ctx } = nodes
  const pan = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.45)
  const dest = makeAmbientVoiceDest(nodes, pan, 1.05)
  const freqs = [660, 560, 520]
  freqs.forEach((f, i) => {
    const start = safeTime(ctx, t + i * 0.24)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f * 1.03, start)
    osc.frequency.exponentialRampToValueAtTime(f, start + 0.08)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.028 * scale, start + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + 0.24)
  })
}

function playSoftCricket(nodes: AmbienceNodes, t: number, scale: number) {
  const { ctx } = nodes
  const pan = (Math.random() < 0.5 ? -1 : 1) * (0.52 + Math.random() * 0.35)
  const dest = makeAmbientVoiceDest(nodes, pan, 0.75)
  const chirps = 3 + Math.floor(Math.random() * 2)
  const pitch = 3950 + Math.random() * 320
  for (let i = 0; i < chirps; i++) {
    const start = safeTime(ctx, t + i * 0.072)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(pitch, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.015 * scale, start + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.048)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + 0.056)
  }
}

function playStarSparkle(nodes: AmbienceNodes, t: number, scale: number) {
  const { ctx } = nodes
  const motifs = [
    [91, 95, 102],
    [88, 90, 98],
    [84, 91, 95],
  ]
  const notes = motifs[Math.floor(Math.random() * motifs.length)]
  const startPan = (Math.random() < 0.5 ? -1 : 1) * 0.55
  notes.forEach((midi, i) => {
    const start = safeTime(ctx, t + i * 0.14)
    const pan = startPan * (1 - i * 0.65)
    const dest = makeAmbientVoiceDest(nodes, pan, 1.35)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(midiToHz(midi), start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.022 * scale, start + 0.016)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.92)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(start)
    osc.stop(start + 0.96)
  })
}

function scheduleNextAmbientOneShot(nodes: AmbienceNodes) {
  if (ambience !== nodes) return
  const delayMs = 2800 + Math.random() * 3400
  nodes.ambientTimer = window.setTimeout(() => {
    if (ambience !== nodes) return
    const { ctx } = nodes
    const hidden = typeof document !== 'undefined' && document.hidden
    if (!hidden && !isMuted() && ctx.state === 'running' && getAudioOutput() && !nodes.focused) {
      const now = ctx.currentTime + 0.04
      const lowLand = 1 - nodes.altitude * 0.58
      if (nodes.activeMood === 'morning') {
        if (nodes.coast > 0.34 && Math.random() < 0.38) {
          playSoftGull(nodes, now, 0.7 + nodes.coast * 0.4)
        } else if (lowLand > 0.25) {
          playSongbird(nodes, now, lowLand)
        }
      } else if (nodes.activeMood === 'golden') {
        if (Math.random() < 0.64) {
          playWindChime(nodes, now, 0.8 + nodes.altitude * 0.35)
        } else {
          playEveningBird(nodes, now, lowLand)
        }
      } else {
        const sparkleChance = nodes.altitude > 0.4 ? 0.65 : 0.45
        if (Math.random() < sparkleChance) {
          playStarSparkle(nodes, now, 0.8 + nodes.altitude * 0.38)
        } else if (lowLand > 0.22) {
          playSoftCricket(nodes, now, lowLand)
        }
      }
    }
    scheduleNextAmbientOneShot(nodes)
  }, delayMs)
}

// ---------------------------------------------------------------------------
// Theme sequencer — three genuinely distinct grooves, meters & palettes
// ---------------------------------------------------------------------------

function scheduleThemeStep(nodes: AmbienceNodes, theme: MoodTheme, step: number, baseTime: number) {
  const { ctx, pinkNoise, whiteNoise, dry, wet, loopCount } = nodes
  const barIdx = Math.floor(step / theme.stepsPerBar)
  const inBar = step % theme.stepsPerBar
  const bar = theme.bars[barIdx % theme.bars.length]
  const mel = theme.melody[step % theme.melody.length]
  const ctr = theme.counter[step % theme.counter.length]
  const isB = barIdx >= 8
  const altPass = loopCount % 2 === 1
  const t = baseTime + (theme.swing > 0 && inBar % 2 === 1 ? theme.stepSec * theme.swing : 0)
  const half = theme.stepSec * 0.5

  if (theme.kind === 'morning') {
    // 4/4 straight tropical pop: steelpan, ukulele, funk bass, brass pop, flute, island kit
    if (inBar === 0) playKick(ctx, dry.center, t, 1.0)
    else if (inBar === 3) playKick(ctx, dry.center, t, 0.54)
    else if (inBar === 4) playKick(ctx, dry.center, t, 0.9)
    else if (inBar === 6 && barIdx % 2 === 1) playKick(ctx, dry.center, t, 0.58)

    if (inBar === 2 || inBar === 6) playSnare(ctx, dry.center, whiteNoise, t, inBar === 6 ? 0.9 : 0.8)
    if ((barIdx === 7 || barIdx === 15) && inBar === 7) {
      playSnare(ctx, dry.center, whiteNoise, t, 0.58, true)
      playSnare(ctx, dry.center, whiteNoise, t + half, 0.68)
    }

    playHiHat(ctx, dry.midLeft, whiteNoise, t, inBar % 2 === 0 ? 0.68 : 0.4, inBar === 7 && barIdx % 2 === 0)
    if (inBar === 1 || inBar === 5) playHiHat(ctx, dry.midLeft, whiteNoise, t + half, 0.32)
    if (inBar === 2 || inBar === 6 || (isB && altPass && inBar % 2 === 0)) {
      playTambourine(ctx, dry.midRight, whiteNoise, t, inBar === 2 || inBar === 6 ? 0.6 : 0.36)
    }
    if (inBar === 1) playBongo(ctx, dry.right, t, 0.68, true)
    else if (inBar === 5) playBongo(ctx, dry.left, t, 0.62, false)
    else if (inBar === 7 && (barIdx === 3 || barIdx === 11)) {
      playBongo(ctx, dry.right, t, 0.72, true)
      playBongo(ctx, dry.left, t + half, 0.78, false)
    }

    if (inBar === 0) playFunkBass(ctx, dry.center, t, bar.bass, 1.0, 0.22)
    else if (inBar === 2) playFunkBass(ctx, dry.center, t, bar.bass + 12, 0.66, 0.14)
    else if (inBar === 3) playFunkBass(ctx, dry.center, t, bar.bassAlt, 0.7, 0.16)
    else if (inBar === 4) playFunkBass(ctx, dry.center, t, bar.bassAlt, 0.88, 0.22)
    else if (inBar === 6) playFunkBass(ctx, dry.center, t, bar.bass, 0.78, 0.18)
    else if (inBar === 7 && (barIdx === 3 || barIdx === 7 || barIdx === 15)) {
      playFunkBass(ctx, dry.center, t, bar.bass + 2, 0.74, 0.15)
    }

    if (inBar === 2 || inBar === 6) playUkuleleStrum(ctx, wet.left, t, bar.chord, 0.9, false, 0.19)
    else if (inBar === 4) playUkuleleStrum(ctx, wet.left, t, bar.chord, 0.54, true, 0.14)
    else if (inBar === 7 && barIdx % 2 === 1) playUkuleleStrum(ctx, wet.left, t, bar.chord, 0.58, true, 0.13)

    if ((barIdx === 3 && inBar === 4) || ((barIdx === 7 || barIdx === 15) && (inBar === 4 || inBar === 6))) {
      playBrassPop(ctx, wet.right, t, bar.chord, 0.86, inBar === 6 ? 0.16 : 0.22)
    }

    if (mel !== null) {
      const accent = inBar === 0 || inBar === 4 ? 1.0 : 0.85
      playSteelpan(ctx, wet.midRight, t, mel, accent, 0.31)
      if (isB && altPass && inBar === 0) {
        playFlute(ctx, wet.midLeft, pinkNoise, t, mel + 12, 0.42, 0.36)
      }
    }
    if (ctr !== null) {
      playFlute(ctx, wet.midLeft, pinkNoise, t, ctr, 0.82, 0.28)
    }
    return
  }

  if (theme.kind === 'golden') {
    // 4/4 swung Parisian bistro: accordion, nylon guitar la-pompe, Rhodes, walking upright bass, jazz brushes
    if (inBar === 0) playKick(ctx, dry.center, t, 0.72)
    else if (inBar === 4) playKick(ctx, dry.center, t, 0.64)

    if (inBar === 2 || inBar === 6) {
      playBrushSnare(ctx, dry.midLeft, whiteNoise, t, 0.95, true)
      playTambourine(ctx, dry.midRight, whiteNoise, t, isB ? 0.68 : 0.48)
    } else if (inBar === 0 || inBar === 4) {
      playBrushSnare(ctx, dry.midLeft, whiteNoise, t, 0.52, false)
    } else if ((isB || altPass) && (inBar === 3 || inBar === 7)) {
      playBrushSnare(ctx, dry.midLeft, whiteNoise, t, 0.44, false)
    }

    // Smooth four-beat walking upright double bass
    if (inBar % 2 === 0 && bar.walk) {
      const beat = inBar / 2
      playUprightBass(ctx, dry.center, t, bar.walk[beat], beat === 0 ? 1.0 : 0.86, theme.stepSec * 1.85)
    }

    // Gypsy-jazz nylon guitar "la pompe" (light on 1/3, crisp on 2/4)
    if (inBar === 0 || inBar === 4) {
      playNylonGuitar(ctx, wet.left, t, bar.chord, 0.55, 0.14)
    } else if (inBar === 2 || inBar === 6) {
      playNylonGuitar(ctx, wet.left, t, bar.chord, 0.92, 0.19)
    }

    // Warm Rhodes chord blooms on the right
    if (inBar === 0) {
      playElectricPiano(ctx, wet.right, t, bar.chord, 0.86, theme.stepSec * 3.8)
    } else if (inBar === 4 && (isB || altPass)) {
      playElectricPiano(ctx, wet.right, t, bar.chord, 0.68, theme.stepSec * 3.2)
    } else if (inBar === 6 && !isB) {
      playElectricPiano(ctx, wet.right, t, bar.chord, 0.6, theme.stepSec * 1.9)
    }

    if (mel !== null) {
      const accent = inBar === 0 || inBar === 4 ? 0.98 : 0.84
      playAccordion(ctx, wet.center, t, mel, accent, 0.42)
    }
    if (ctr !== null) {
      playFlute(ctx, wet.midRight, pinkNoise, t, ctr, 0.84, 0.34)
    }
    return
  }

  // Twilight: 3/4 floating C-Lydian waltz (6 steps/bar) — tremolo vibraphone,
  // silky starlight whistle, cascading stereo harp, warm pad, pizzicato bass, felt pulse & triangle
  if (inBar === 0) {
    playFeltPulse(ctx, dry.center, t, isB ? 0.92 : 0.78)
    playPizzicato(ctx, dry.center, t, bar.bass, 0.98, theme.stepSec * 2.6)
    playWarmPad(ctx, wet.center, t, bar.chord, isB ? 0.96 : 0.76, theme.stepSec * 5.95)
    if (barIdx % 2 === 0 || altPass) {
      playTriangle(ctx, wet.right, t, barIdx % 4 === 0 ? 0.88 : 0.56)
    }
  } else if (inBar === 4) {
    playPizzicato(ctx, dry.center, t, bar.bassAlt, 0.62, theme.stepSec * 1.7)
  }

  if (isB && inBar === 2) {
    playFingerSnap(ctx, wet.midLeft, whiteNoise, t, 0.78)
  } else if (isB && inBar === 4 && altPass) {
    playFingerSnap(ctx, wet.midRight, whiteNoise, t, 0.5)
  }

  // Sweeping stereo harp arpeggio flowing gently across every 3/4 bar
  const descending = isB && altPass && barIdx % 2 === 0
  const arpIdx = descending ? 5 - inBar : inBar
  const arpNotes = [
    bar.chord[0],
    bar.chord[1],
    bar.chord[2],
    bar.chord[3] ?? bar.chord[0] + 12,
    bar.chord[2],
    bar.chord[1],
  ]
  const harpLanes: readonly LaneKey[] = ['left', 'midLeft', 'center', 'midRight', 'right', 'midRight']
  const harpVel = inBar === 0 ? 0.8 : inBar === 2 || inBar === 4 ? 0.68 : 0.54
  playHarpPluck(ctx, wet[harpLanes[arpIdx]], t, arpNotes[arpIdx], harpVel, 0.92)

  if (mel !== null) {
    const accent = inBar === 0 ? 1.0 : 0.84
    playVibraphone(ctx, wet.midRight, t, mel, accent, 0.76)
    if (isB && ctr === null && (inBar === 0 || inBar === 2)) {
      playStarWhistle(ctx, wet.midLeft, t, mel, accent * 0.48, 0.62)
    }
  }
  if (ctr !== null) {
    playStarWhistle(ctx, wet.midLeft, t, ctr, isB ? 0.88 : 0.72, 0.62)
  }
}

function tickMusicScheduler(nodes: AmbienceNodes) {
  if (ambience !== nodes || !nodes.musicEnabled || nodes.moodSwitchTimer !== null) return
  const { ctx } = nodes
  const hidden = typeof document !== 'undefined' && document.hidden
  if (hidden || isMuted() || isMusicMuted() || ctx.state !== 'running' || !getAudioOutput()) {
    nodes.nextNoteTime = ctx.currentTime + 0.08
    return
  }
  if (nodes.nextNoteTime < ctx.currentTime - 0.16) {
    nodes.nextNoteTime = ctx.currentTime + 0.05
  }
  const theme = THEMES[nodes.activeMood]
  while (nodes.nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
    scheduleThemeStep(nodes, theme, nodes.musicStep, nodes.nextNoteTime)
    nodes.nextNoteTime += theme.stepSec
    nodes.musicStep += 1
    if (nodes.musicStep >= theme.totalSteps) {
      nodes.musicStep = 0
      nodes.loopCount += 1
    }
  }
}

function moodReverbLevel(mode: LightingMode): number {
  if (mode === 'twilight') return 0.72
  if (mode === 'golden') return 0.5
  return 0.34
}

function ensureAmbience(ctx: AudioContext, out: GainNode, initialMood: LightingMode): AmbienceNodes {
  if (ambience && ambience.ctx === ctx) return ambience
  stopChocoAmbience()

  const tracked: AudioNode[] = []
  const track = <T extends AudioNode>(n: T): T => {
    tracked.push(n)
    return n
  }

  const pinkNoise = createPinkNoiseBuffer(ctx, 4)
  const whiteNoise = createWhiteNoiseBuffer(ctx, 1.5)

  const bus = track(ctx.createGain())
  bus.gain.value = 1
  bus.connect(out)

  // Shared warm stereo hall reverb (single ConvolverNode for music + distant ambience)
  const reverbSend = track(ctx.createGain())
  reverbSend.gain.value = 1
  const reverbHp = track(ctx.createBiquadFilter())
  reverbHp.type = 'highpass'
  reverbHp.frequency.value = 260
  const reverbLp = track(ctx.createBiquadFilter())
  reverbLp.type = 'lowpass'
  reverbLp.frequency.value = 4400
  const reverb = track(ctx.createConvolver())
  reverb.buffer = createWarmHallImpulse(ctx, 1.65)
  const reverbReturn = track(ctx.createGain())
  reverbReturn.gain.value = 0.44
  reverbSend.connect(reverbHp)
  reverbHp.connect(reverbLp)
  reverbLp.connect(reverb)
  reverb.connect(reverbReturn)
  reverbReturn.connect(bus)

  // Master music chain: gentle warmth EQ + dynamic lowpass + smooth compressor
  const musicGain = track(ctx.createGain())
  musicGain.gain.value = 0.0001
  const musicDuck = track(ctx.createGain())
  musicDuck.gain.value = 1
  const musicLowShelf = track(ctx.createBiquadFilter())
  musicLowShelf.type = 'lowshelf'
  musicLowShelf.frequency.value = 165
  musicLowShelf.gain.value = 2.2
  const musicHighShelf = track(ctx.createBiquadFilter())
  musicHighShelf.type = 'highshelf'
  musicHighShelf.frequency.value = 6200
  musicHighShelf.gain.value = -2.8
  const musicTone = track(ctx.createBiquadFilter())
  musicTone.type = 'lowpass'
  musicTone.frequency.value = 9400
  musicTone.Q.value = 0.45
  const compressor = track(ctx.createDynamicsCompressor())
  compressor.threshold.value = -11
  compressor.knee.value = 14
  compressor.ratio.value = 3.5
  compressor.attack.value = 0.008
  compressor.release.value = 0.16

  musicGain.connect(musicDuck)
  musicDuck.connect(musicLowShelf)
  musicLowShelf.connect(musicHighShelf)
  musicHighShelf.connect(musicTone)
  musicTone.connect(compressor)
  compressor.connect(bus)

  // Music reverb send scaled per mood and ducked when reading panels
  const musicReverbSend = track(ctx.createGain())
  musicReverbSend.gain.value = 0.0001
  musicReverbSend.connect(reverbSend)

  // Pre-allocated stereo lanes (dry for drums/bass, wet-tapped for melodic voices)
  const makeLane = (pan: number): { dryNode: AudioNode; wetNode: AudioNode } => {
    const panner = track(createPanner(ctx, pan))
    panner.connect(musicGain)
    const wetTap = track(ctx.createGain())
    wetTap.gain.value = 1
    wetTap.connect(panner)
    const send = track(ctx.createGain())
    send.gain.value = 0.56
    wetTap.connect(send)
    send.connect(musicReverbSend)
    return { dryNode: panner, wetNode: wetTap }
  }
  const lLeft = makeLane(-0.38)
  const lMidLeft = makeLane(-0.18)
  const lCenter = makeLane(0)
  const lMidRight = makeLane(0.2)
  const lRight = makeLane(0.38)
  const dry: StereoLanes = {
    left: lLeft.dryNode,
    midLeft: lMidLeft.dryNode,
    center: lCenter.dryNode,
    midRight: lMidRight.dryNode,
    right: lRight.dryNode,
  }
  const wet: StereoLanes = {
    left: lLeft.wetNode,
    midLeft: lMidLeft.wetNode,
    center: lCenter.wetNode,
    midRight: lMidRight.wetNode,
    right: lRight.wetNode,
  }

  // Stereo rolling ocean surf (two slow out-of-phase wave filters)
  const surfGain = track(ctx.createGain())
  surfGain.gain.value = 0.0001
  surfGain.connect(bus)
  const makeSurf = (pan: number, lfoHz: number) => {
    const src = ctx.createBufferSource()
    src.buffer = pinkNoise
    src.loop = true
    const filter = track(ctx.createBiquadFilter())
    filter.type = 'lowpass'
    filter.frequency.value = 270
    filter.Q.value = 0.55
    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = lfoHz
    const depth = track(ctx.createGain())
    depth.gain.value = 120
    lfo.connect(depth)
    depth.connect(filter.frequency)
    const panner = track(createPanner(ctx, pan))
    src.connect(filter)
    filter.connect(panner)
    panner.connect(surfGain)
    return { src, lfo }
  }
  const surfL = makeSurf(-0.72, 0.09)
  const surfR = makeSurf(0.72, 0.071)

  // Airy mountain breeze (brightens smoothly at altitude, during glide, or on the slide)
  const breezeSrc = ctx.createBufferSource()
  breezeSrc.buffer = pinkNoise
  breezeSrc.loop = true
  const breezeFilter = track(ctx.createBiquadFilter())
  breezeFilter.type = 'bandpass'
  breezeFilter.frequency.value = 420
  breezeFilter.Q.value = 0.45
  const breezeLfo = ctx.createOscillator()
  breezeLfo.type = 'sine'
  breezeLfo.frequency.value = 0.13
  const breezeDepth = track(ctx.createGain())
  breezeDepth.gain.value = 110
  breezeLfo.connect(breezeDepth)
  breezeDepth.connect(breezeFilter.frequency)
  const breezeGain = track(ctx.createGain())
  breezeGain.gain.value = 0.0001
  breezeSrc.connect(breezeFilter)
  breezeFilter.connect(breezeGain)
  breezeGain.connect(bus)

  // Stereo sparkling chocolate river babble
  const riverGain = track(ctx.createGain())
  riverGain.gain.value = 0.0001
  riverGain.connect(bus)
  const riverLfo = ctx.createOscillator()
  riverLfo.type = 'sine'
  riverLfo.frequency.value = 0.21
  const riverDepth = track(ctx.createGain())
  riverDepth.gain.value = 85
  riverLfo.connect(riverDepth)
  const makeRiver = (pan: number, baseHz: number) => {
    const src = ctx.createBufferSource()
    src.buffer = pinkNoise
    src.loop = true
    const filter = track(ctx.createBiquadFilter())
    filter.type = 'bandpass'
    filter.frequency.value = baseHz
    filter.Q.value = 0.72
    riverDepth.connect(filter.frequency)
    const panner = track(createPanner(ctx, pan))
    src.connect(filter)
    filter.connect(panner)
    panner.connect(riverGain)
    return src
  }
  const riverL = makeRiver(-0.54, 510)
  const riverR = makeRiver(0.54, 780)

  // Broader waterfall cascade rush near the mountain plunge pool & crest
  const fallsSrc = ctx.createBufferSource()
  fallsSrc.buffer = pinkNoise
  fallsSrc.loop = true
  const fallsFilter = track(ctx.createBiquadFilter())
  fallsFilter.type = 'lowpass'
  fallsFilter.frequency.value = 920
  fallsFilter.Q.value = 0.42
  const fallsGain = track(ctx.createGain())
  fallsGain.gain.value = 0.0001
  fallsSrc.connect(fallsFilter)
  fallsFilter.connect(fallsGain)
  fallsGain.connect(bus)

  const now = ctx.currentTime
  surfL.src.start(now, 0)
  surfR.src.start(now, 1.9)
  breezeSrc.start(now, 0.7)
  riverL.start(now, 1.3)
  riverR.start(now, 3.1)
  fallsSrc.start(now, 2.5)
  surfL.lfo.start(now)
  surfR.lfo.start(now)
  breezeLfo.start(now)
  riverLfo.start(now)

  ambience = {
    ctx,
    pinkNoise,
    whiteNoise,
    sources: [surfL.src, surfR.src, breezeSrc, riverL, riverR, fallsSrc],
    lfos: [surfL.lfo, surfR.lfo, breezeLfo, riverLfo],
    trackedNodes: tracked,
    bus,
    musicGain,
    musicDuck,
    musicTone,
    musicReverbSend,
    dry,
    wet,
    reverbSend,
    surfGain,
    breezeFilter,
    breezeGain,
    riverGain,
    fallsGain,
    musicInterval: null,
    moodSwitchTimer: null,
    ambientTimer: null,
    musicStep: 0,
    loopCount: 0,
    nextNoteTime: now + 0.2,
    activeMood: initialMood,
    targetMood: initialMood,
    musicEnabled: false,
    coast: 0,
    altitude: 0,
    focused: false,
  }
  scheduleNextAmbientOneShot(ambience)
  return ambience
}

/** Smoothly updates the stereo Bonbon Isle ambient soundscape (rolling surf,
 *  mountain breeze, stereo river, waterfall, and distant mood-reactive birds,
 *  wind chimes, crickets, and sparkles) plus three distinct 16-bar mood themes
 *  with soft stereo reverb and gentle ducking when reading portfolio panels. */
export function updateChocoAmbience(
  coastFactor: number,
  riverFactor: number,
  waterfallFactor: number,
  altitudeFactor = 0,
  musicEnabled = true,
  lightingMode: LightingMode = 'morning',
  context: AmbienceContext = {},
): void {
  const audio = getAudioOutput()
  if (!audio) return
  const nodes = ensureAmbience(audio.ctx, audio.out, lightingMode)
  const now = audio.ctx.currentTime
  const c = clamp01(coastFactor)
  const r = clamp01(riverFactor)
  const w = clamp01(waterfallFactor)
  const alt = clamp01(altitudeFactor)
  const focused = Boolean(context.focused)
  const telescope = Boolean(context.telescope)
  const airborne = Boolean(context.airborne)
  const sliding = Boolean(context.sliding)
  const rushing = (airborne ? 1 : 0) + (sliding ? 1.35 : 0)

  nodes.coast = c
  nodes.altitude = alt
  nodes.focused = focused

  nodes.surfGain.gain.setTargetAtTime(0.028 + c * 0.125 * (1 - alt * 0.45), now, 0.55)
  nodes.breezeFilter.frequency.setTargetAtTime(420 + alt * 560 + rushing * 280, now, 0.5)
  nodes.breezeGain.gain.setTargetAtTime(0.022 + c * 0.03 + alt * 0.068 + rushing * 0.085, now, 0.42)
  nodes.riverGain.gain.setTargetAtTime(r * 0.105 * (1 - alt * 0.72), now, 0.4)
  nodes.fallsGain.gain.setTargetAtTime(w * 0.17, now, 0.4)

  // Gentle focus ducking & warm lowpass when reading panels or looking through the telescope
  const targetDuck = focused ? 0.58 : telescope ? 0.78 : airborne || sliding ? 1.06 : 1.0
  const targetTone = focused ? 3200 : telescope ? 5400 : airborne || sliding ? 11200 : 9400
  const targetRev = moodReverbLevel(nodes.activeMood) * (focused ? 0.48 : telescope ? 1.18 : 1.0)
  nodes.musicDuck.gain.setTargetAtTime(targetDuck, now, 0.28)
  nodes.musicTone.frequency.setTargetAtTime(targetTone, now, 0.28)
  nodes.musicReverbSend.gain.setTargetAtTime(nodes.musicEnabled ? targetRev : 0.0001, now, 0.35)

  if (lightingMode !== nodes.targetMood) {
    nodes.targetMood = lightingMode
    if (nodes.moodSwitchTimer !== null) {
      window.clearTimeout(nodes.moodSwitchTimer)
      nodes.moodSwitchTimer = null
    }
    if (nodes.musicEnabled) {
      nodes.musicGain.gain.cancelScheduledValues(now)
      nodes.musicGain.gain.setValueAtTime(Math.max(0.0001, nodes.musicGain.gain.value), now)
      nodes.musicGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26)
      nodes.moodSwitchTimer = window.setTimeout(() => {
        if (ambience !== nodes) return
        nodes.moodSwitchTimer = null
        nodes.activeMood = lightingMode
        nodes.musicStep = 0
        nodes.loopCount = 0
        nodes.nextNoteTime = nodes.ctx.currentTime + 0.05
        if (nodes.musicEnabled) {
          const t = nodes.ctx.currentTime
          nodes.musicGain.gain.cancelScheduledValues(t)
          nodes.musicGain.gain.setValueAtTime(0.0001, t)
          nodes.musicGain.gain.exponentialRampToValueAtTime(MUSIC_TARGET_GAIN, t + 0.42)
        }
      }, 275)
    } else {
      nodes.activeMood = lightingMode
      nodes.musicStep = 0
      nodes.loopCount = 0
    }
  }

  if (musicEnabled && !nodes.musicEnabled) {
    nodes.musicEnabled = true
    nodes.nextNoteTime = now + 0.14
    nodes.musicGain.gain.cancelScheduledValues(now)
    nodes.musicGain.gain.setValueAtTime(Math.max(0.0001, nodes.musicGain.gain.value), now)
    nodes.musicGain.gain.exponentialRampToValueAtTime(MUSIC_TARGET_GAIN, now + 0.34)
    if (nodes.musicInterval === null) {
      nodes.musicInterval = window.setInterval(() => tickMusicScheduler(nodes), SCHEDULER_INTERVAL_MS)
    }
  } else if (!musicEnabled && nodes.musicEnabled) {
    nodes.musicEnabled = false
    nodes.musicGain.gain.cancelScheduledValues(now)
    nodes.musicGain.gain.setValueAtTime(Math.max(0.0001, nodes.musicGain.gain.value), now)
    nodes.musicGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
    if (nodes.musicInterval !== null) {
      window.clearInterval(nodes.musicInterval)
      nodes.musicInterval = null
    }
    if (nodes.moodSwitchTimer !== null) {
      window.clearTimeout(nodes.moodSwitchTimer)
      nodes.moodSwitchTimer = null
    }
  }
}

/** Tears down all Bonbon Isle ambient & soundtrack audio nodes when leaving the world. */
export function stopChocoAmbience(): void {
  if (!ambience) return
  const { sources, lfos, trackedNodes, musicInterval, moodSwitchTimer, ambientTimer } = ambience
  ambience.musicEnabled = false
  if (musicInterval !== null) window.clearInterval(musicInterval)
  if (moodSwitchTimer !== null) window.clearTimeout(moodSwitchTimer)
  if (ambientTimer !== null) window.clearTimeout(ambientTimer)
  ambience = null
  for (const src of sources) {
    try {
      src.stop()
      src.disconnect()
    } catch {
      // Ignore already-stopped source
    }
  }
  for (const lfo of lfos) {
    try {
      lfo.stop()
      lfo.disconnect()
    } catch {
      // Ignore already-stopped oscillator
    }
  }
  for (const node of trackedNodes) {
    try {
      node.disconnect()
    } catch {
      // Ignore already-disconnected node
    }
  }
}
