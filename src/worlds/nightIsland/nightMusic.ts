import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'

/** Multi-instrument Lo-Fi Tokyo Night / Synthwave ensemble for Night Island:
 *  analog chord pad, driving pulse bass, stereo crystalline arp, warm electric-keys lead,
 *  filtered nocturnal snare backbeat, kick & speed-reactive hi-hats. */
const PROGRESSION: readonly { bass: number; chord: readonly number[] }[] = [
  { bass: 45, chord: [57, 60, 64, 67] }, // Am7
  { bass: 41, chord: [53, 57, 60, 64] }, // Fmaj7
  { bass: 48, chord: [60, 64, 67, 71] }, // Cmaj7
  { bass: 43, chord: [55, 59, 62, 69] }, // G6
]

const LEAD_MELODY: readonly (readonly (number | null)[])[] = [
  [72, null, 71, 69, null, 67, 64, null],
  [69, null, 72, null, 74, null, 72, 69],
  [76, null, 74, 72, null, 71, 67, null],
  [71, null, 69, null, 67, null, null, null],
]

const ARP_OFFSETS = [0, 2, 1, 3, 2, 1, 3, 2]
const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

interface NightMusicGraph {
  ctx: AudioContext
  bus: GainNode
  filter: BiquadFilterNode
  hatNoise: AudioBuffer
  timer: number | null
  step: number
  nextTime: number
  speedFactor: number
}

let nGraph: NightMusicGraph | null = null

function createHatNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.22)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return buf
}

function makePan(ctx: AudioContext, panVal: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, panVal))
    return p
  }
  return ctx.createGain()
}

function playAnalogPad(g: NightMusicGraph, t: number, midis: readonly number[], dur: number, vol: number) {
  const { ctx } = g
  for (const m of midis) {
    const f = m2f(m)
    const o = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    const gn = ctx.createGain()
    o.type = 'sawtooth'
    o2.type = 'triangle'
    o.frequency.setValueAtTime(f, t)
    o.detune.value = -6
    o2.frequency.setValueAtTime(f, t)
    o2.detune.value = 6
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol, t + 0.18)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(gn)
    o2.connect(gn)
    gn.connect(g.filter)
    o.start(t)
    o2.start(t)
    o.stop(t + dur + 0.05)
    o2.stop(t + dur + 0.05)
  }
}

function playSynthBass(g: NightMusicGraph, t: number, midi: number, dur: number, vol: number) {
  const { ctx } = g
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(m2f(midi), t)
  f.type = 'lowpass'
  f.frequency.setValueAtTime(560, t)
  f.frequency.exponentialRampToValueAtTime(160, t + dur)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(f)
  f.connect(gn)
  gn.connect(g.bus)
  o.start(t)
  o.stop(t + dur + 0.03)
}

function playShimmerArp(g: NightMusicGraph, t: number, midi: number, dur: number, vol: number, panVal: number) {
  const { ctx } = g
  const pan = makePan(ctx, panVal)
  const o = ctx.createOscillator()
  const bell = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  const gBell = ctx.createGain()
  const hz = m2f(midi)
  o.type = 'triangle'
  o.frequency.setValueAtTime(hz, t)
  bell.type = 'sine'
  bell.frequency.setValueAtTime(hz * 2, t)
  gBell.gain.value = 0.24
  f.type = 'lowpass'
  f.frequency.setValueAtTime(2400, t)
  f.frequency.exponentialRampToValueAtTime(820, t + dur)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.linearRampToValueAtTime(vol, t + 0.008)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(f)
  bell.connect(gBell)
  gBell.connect(f)
  f.connect(gn)
  gn.connect(pan)
  pan.connect(g.bus)
  o.start(t)
  bell.start(t)
  o.stop(t + dur + 0.04)
  bell.stop(t + dur + 0.04)
}

function playRhodesLead(g: NightMusicGraph, t: number, midi: number, dur: number, vol: number) {
  const { ctx } = g
  const pan = makePan(ctx, -0.18)
  const o1 = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  const lp = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  const g2 = ctx.createGain()
  const hz = m2f(midi)

  o1.type = 'sine'
  o1.frequency.setValueAtTime(hz, t)
  o2.type = 'triangle'
  o2.frequency.setValueAtTime(hz * 2.0, t)
  g2.gain.value = 0.16

  lfo.frequency.value = 4.6
  lfoGain.gain.value = hz * 0.0038
  lfo.connect(lfoGain)
  lfoGain.connect(o1.frequency)

  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(1900, t)
  lp.frequency.exponentialRampToValueAtTime(760, t + dur)

  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.linearRampToValueAtTime(vol, t + 0.025)
  gn.gain.setValueAtTime(vol * 0.72, t + dur * 0.55)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)

  o1.connect(lp)
  o2.connect(g2)
  g2.connect(lp)
  lp.connect(gn)
  gn.connect(pan)
  pan.connect(g.bus)

  const stopAt = t + dur + 0.12
  o1.start(t)
  o2.start(t)
  lfo.start(t)
  o1.stop(stopAt)
  o2.stop(stopAt)
  lfo.stop(stopAt)
}

function playNocturnalSnare(g: NightMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const src = ctx.createBufferSource()
  src.buffer = g.hatNoise
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1650
  bp.Q.value = 0.85
  const nGain = ctx.createGain()
  nGain.gain.setValueAtTime(0.0001, t)
  nGain.gain.linearRampToValueAtTime(vol, t + 0.006)
  nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
  src.connect(bp)
  bp.connect(nGain)
  nGain.connect(g.bus)
  src.start(t)
}

function playSoftHat(g: NightMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const src = ctx.createBufferSource()
  src.buffer = g.hatNoise
  const f = ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 6800
  const gn = ctx.createGain()
  gn.gain.setValueAtTime(vol, t)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
  src.connect(f)
  f.connect(gn)
  gn.connect(g.bus)
  src.start(t)
}

function playNightKick(g: NightMusicGraph, t: number, vol: number) {
  const { ctx } = g
  const o = ctx.createOscillator()
  const gn = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(132, t)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14)
  gn.gain.setValueAtTime(vol, t)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
  o.connect(gn)
  gn.connect(g.bus)
  o.start(t)
  o.stop(t + 0.26)
}

function ensureNightMusic(): NightMusicGraph | null {
  const out = getAudioOutput()
  if (!out) return null
  if (nGraph && nGraph.ctx === out.ctx) return nGraph

  const { ctx, out: master } = out
  const bus = ctx.createGain()
  bus.gain.value = 0.0001
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 920
  filter.connect(bus)
  bus.connect(master)

  const g: NightMusicGraph = {
    ctx,
    bus,
    filter,
    hatNoise: createHatNoise(ctx),
    timer: null,
    step: 0,
    nextTime: ctx.currentTime + 0.08,
    speedFactor: 0,
  }

  g.timer = window.setInterval(() => {
    if (nGraph !== g) return
    const hidden = typeof document !== 'undefined' && document.hidden
    if (hidden || isMuted() || isMusicMuted() || g.ctx.state !== 'running') {
      g.nextTime = g.ctx.currentTime + 0.1
      return
    }
    const stepSec = 0.275 // ~109 BPM cruising synthwave groove
    if (g.nextTime < g.ctx.currentTime - 0.16) g.nextTime = g.ctx.currentTime + 0.05
    while (g.nextTime < g.ctx.currentTime + 0.18) {
      const t = g.nextTime
      const barIdx = Math.floor(g.step / 8) % PROGRESSION.length
      const inBar = g.step % 8
      const bar = PROGRESSION[barIdx]

      if (inBar === 0) {
        playAnalogPad(g, t, bar.chord, stepSec * 7.8, 0.032)
        playNightKick(g, t, 0.22)
      } else if (inBar === 4) {
        playNightKick(g, t, 0.2)
      }
      if (inBar === 2 || inBar === 6) {
        playNocturnalSnare(g, t, 0.048 + g.speedFactor * 0.025)
      }
      playSynthBass(g, t, bar.bass, stepSec * 0.88, inBar % 2 === 0 ? 0.1 : 0.075)
      if (inBar % 2 === 1) {
        playSoftHat(g, t, 0.038 + g.speedFactor * 0.026)
      }
      // Stereo crystalline shimmer arp (distinct timbre from bass)
      const arpNote = bar.chord[ARP_OFFSETS[inBar]] + 12
      playShimmerArp(g, t, arpNote, stepSec * 0.72, 0.02 + g.speedFactor * 0.022, (inBar % 2 === 0 ? -1 : 1) * 0.42)

      // Singing Rhodes electric-piano melody blended with muted guitar chord stabs & soft airy flute harmonic
      const leadNote = LEAD_MELODY[barIdx][inBar]
      if (leadNote !== null) {
        playRhodesLead(g, t, leadNote, stepSec * 1.65, 0.04 + g.speedFactor * 0.016)
        if (inBar === 0 || inBar === 4) {
          playShimmerArp(g, t, leadNote - 12, stepSec * 1.5, 0.022 + g.speedFactor * 0.01, 0.16)
        }
      }
      // Subtle muted chordal guitar-style strum on upbeat 2 & 6 gluing drums, bass & melody together
      if (inBar === 2 || inBar === 6) {
        bar.chord.slice(0, 3).forEach((cm, ci) => {
          playShimmerArp(g, t + ci * 0.022, cm, stepSec * 0.65, 0.015 + g.speedFactor * 0.01, -0.35 + ci * 0.15)
        })
      }

      g.nextTime += stepSec
      g.step += 1
    }
  }, 40)

  nGraph = g
  return g
}

export function updateNightMusic(speedFactor: number): void {
  const g = ensureNightMusic()
  if (!g) return
  g.speedFactor = Math.min(1, Math.max(0, speedFactor))
  const targetCutoff = 760 + g.speedFactor * 920
  g.filter.frequency.setTargetAtTime(targetCutoff, g.ctx.currentTime, 0.22)
  g.bus.gain.setTargetAtTime(isMuted() || isMusicMuted() ? 0.0001 : 0.68, g.ctx.currentTime, 0.22)
}

export function disposeNightMusic(): void {
  if (!nGraph) return
  if (nGraph.timer !== null) window.clearInterval(nGraph.timer)
  try {
    nGraph.bus.disconnect()
  } catch {
    // ignore
  }
  nGraph = null
}
