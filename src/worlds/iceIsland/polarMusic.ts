import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'
import { useIceShowcaseStore } from './iceShowcaseState'
import { penguinState } from './penguinState'

/** Evolving Nordic ambient soundtrack: glass harp, muted felt celesta & bowed-ice harmonics.
 *  Completely distinct from Royal India's ragas and Choco Island's upbeat grooves. */
const DORIAN_MIDI = [62, 64, 65, 69, 71, 74, 76, 77, 81, 86] // D Dorian crystalline spectrum
const CHORDS: readonly (readonly number[])[] = [
  [50, 57, 64], // Dm(add9)
  [48, 55, 62], // Csus2
  [45, 52, 59], // Am9
  [43, 50, 57], // Gsus2
]

const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

interface PolarMusicGraph {
  ctx: AudioContext
  bus: GainNode
  wet: GainNode
  timer: number | null
  step: number
  nextTime: number
}

let pGraph: PolarMusicGraph | null = null

function makeGlacierIR(ctx: AudioContext): AudioBuffer {
  const rate = ctx.sampleRate
  const len = Math.floor(rate * 2.8)
  const buf = ctx.createBuffer(2, len, rate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const p = i / len
      const env = Math.pow(1 - p, 1.95) * Math.min(1, i / (rate * 0.04))
      lp += 0.16 * ((Math.random() * 2 - 1) - lp)
      out[i] = lp * env * 0.34
    }
  }
  return buf
}

function playGlassHarp(g: PolarMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain()
  if ('pan' in pan) pan.pan.value = (Math.random() * 2 - 1) * 0.7
  const o = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const gn = ctx.createGain()
  const g2 = ctx.createGain()
  o.type = 'sine'
  o2.type = 'sine'
  o.frequency.setValueAtTime(freq, t)
  o2.frequency.setValueAtTime(freq * 2.0, t)
  g2.gain.value = 0.22
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.08)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 2.8)
  o.connect(gn)
  o2.connect(g2)
  g2.connect(gn)
  gn.connect(pan)
  pan.connect(g.wet)
  o.start(t)
  o2.start(t)
  o.stop(t + 2.9)
  o2.stop(t + 2.9)
}

function playBowedIce(g: PolarMusicGraph, t: number, midis: readonly number[], dur: number, vol: number) {
  const { ctx } = g
  for (const m of midis) {
    const f = m2f(m)
    const o = ctx.createOscillator()
    const ftr = ctx.createBiquadFilter()
    const gn = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(f, t)
    ftr.type = 'lowpass'
    ftr.frequency.setValueAtTime(340, t)
    ftr.frequency.linearRampToValueAtTime(760, t + dur * 0.5)
    ftr.frequency.linearRampToValueAtTime(320, t + dur)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35)
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(ftr)
    ftr.connect(gn)
    gn.connect(g.wet)
    o.start(t)
    o.stop(t + dur + 0.1)
  }
}

function ensurePolarMusic(): PolarMusicGraph | null {
  const out = getAudioOutput()
  if (!out) return null
  if (pGraph && pGraph.ctx === out.ctx) return pGraph

  const { ctx, out: master } = out
  const bus = ctx.createGain()
  bus.gain.value = 0.0001
  const wet = ctx.createGain()
  wet.gain.value = 0.85
  const conv = ctx.createConvolver()
  conv.buffer = makeGlacierIR(ctx)
  wet.connect(conv)
  conv.connect(bus)
  bus.connect(master)

  const g: PolarMusicGraph = {
    ctx,
    bus,
    wet,
    timer: null,
    step: 0,
    nextTime: ctx.currentTime + 0.1,
  }

  g.timer = window.setInterval(() => {
    if (pGraph !== g) return
    const hidden = typeof document !== 'undefined' && document.hidden
    if (hidden || isMuted() || isMusicMuted() || g.ctx.state !== 'running') {
      g.nextTime = g.ctx.currentTime + 0.12
      return
    }
    const { telescopeOpen } = useIceShowcaseStore.getState()
    const altBoost = Math.min(1, Math.max(0, penguinState.position.y / 48))
    if (g.nextTime < g.ctx.currentTime - 0.2) g.nextTime = g.ctx.currentTime + 0.06
    while (g.nextTime < g.ctx.currentTime + 0.2) {
      const t = g.nextTime
      if (g.step % 6 === 0) {
        const ch = CHORDS[Math.floor(g.step / 6) % CHORDS.length]
        playBowedIce(g, t, ch, 5.4, telescopeOpen ? 0.044 : 0.032 + altBoost * 0.015)
      }
      if (g.step % 2 === 0 || telescopeOpen) {
        const m = DORIAN_MIDI[(g.step * 3 + Math.floor(Math.random() * 2)) % DORIAN_MIDI.length]
        playGlassHarp(g, t, m2f(m), 0.042 + altBoost * 0.024)
      }
      g.nextTime += 0.92
      g.step += 1
    }
  }, 60)

  pGraph = g
  return g
}

export function updatePolarMusic(): void {
  const g = ensurePolarMusic()
  if (!g) return
  g.bus.gain.setTargetAtTime(isMuted() || isMusicMuted() ? 0.0001 : 0.85, g.ctx.currentTime, 0.3)
}

export function disposePolarMusic(): void {
  if (!pGraph) return
  if (pGraph.timer !== null) window.clearInterval(pGraph.timer)
  try {
    pGraph.bus.disconnect()
  } catch {
    // ignore
  }
  pGraph = null
}
