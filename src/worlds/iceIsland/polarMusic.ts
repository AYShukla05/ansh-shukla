import { getAudioOutput, isMusicMuted, isMuted } from '../../audio/audioEngine'
import { useIceShowcaseStore } from './iceShowcaseState'
import { penguinState } from './penguinState'

/** Evolving 5-instrument Nordic ambient soundtrack:
 *  bowed-ice pads, glass harp arpeggios, felt celesta melody, muted arctic pluck bass & high ice chimes. */
const DORIAN_MIDI = [62, 64, 65, 69, 71, 74, 76, 77, 81, 86] // D Dorian crystalline spectrum
const MELODY_PHRASES: readonly (readonly (number | null)[])[] = [
  [74, null, 76, 77, null, 81, null, 76, null, 74, null, null],
  [69, null, 74, null, 76, 74, 72, null, 69, null, null, null],
  [77, null, 81, null, 84, 81, 76, null, 74, 72, 69, null],
  [76, null, 74, null, 71, null, 69, null, 62, null, null, null],
]
const CHORDS: readonly (readonly number[])[] = [
  [50, 57, 64], // Dm(add9)
  [48, 55, 62], // Csus2
  [45, 52, 59], // Am9
  [43, 50, 57], // Gsus2
]
const BASS_ROOTS = [38, 36, 33, 31] // D2, C2, A1, G1

const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

interface PolarMusicGraph {
  ctx: AudioContext
  bus: GainNode
  dry: GainNode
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

function makePan(ctx: AudioContext, panVal: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, panVal))
    return p
  }
  return ctx.createGain()
}

function playGlassHarp(g: PolarMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const pan = makePan(ctx, (Math.random() * 2 - 1) * 0.7)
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

function playFeltCelesta(g: PolarMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const pan = makePan(ctx, -0.22)
  const main = ctx.createOscillator()
  const bell = ctx.createOscillator()
  const lp = ctx.createBiquadFilter()
  const gMain = ctx.createGain()
  const gBell = ctx.createGain()

  main.type = 'triangle'
  main.frequency.setValueAtTime(freq, t)
  bell.type = 'sine'
  bell.frequency.setValueAtTime(freq * 3.004, t)

  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(Math.min(4200, freq * 5), t)
  lp.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 1.8), t + 1.4)

  gMain.gain.setValueAtTime(0.0001, t)
  gMain.gain.linearRampToValueAtTime(vol, t + 0.015)
  gMain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9)

  gBell.gain.setValueAtTime(0.0001, t)
  gBell.gain.linearRampToValueAtTime(vol * 0.2, t + 0.008)
  gBell.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)

  main.connect(gMain)
  bell.connect(gBell)
  gMain.connect(lp)
  gBell.connect(lp)
  lp.connect(pan)
  pan.connect(g.dry)
  pan.connect(g.wet)

  main.start(t)
  bell.start(t)
  main.stop(t + 2.0)
  bell.stop(t + 0.65)
}

function playArcticPluck(g: PolarMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const o = ctx.createOscillator()
  const sub = ctx.createOscillator()
  const lp = ctx.createBiquadFilter()
  const gn = ctx.createGain()
  o.type = 'triangle'
  sub.type = 'sine'
  o.frequency.setValueAtTime(freq * 2, t)
  sub.frequency.setValueAtTime(freq, t)

  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(480, t)
  lp.frequency.exponentialRampToValueAtTime(160, t + 0.9)

  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.linearRampToValueAtTime(vol, t + 0.018)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.35)

  o.connect(lp)
  sub.connect(lp)
  lp.connect(gn)
  gn.connect(g.dry)
  gn.connect(g.wet)
  o.start(t)
  sub.start(t)
  o.stop(t + 1.45)
  sub.stop(t + 1.45)
}

function playIceChime(g: PolarMusicGraph, t: number, freq: number, vol: number) {
  const { ctx } = g
  const pan = makePan(ctx, 0.52)
  const o1 = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const gn = ctx.createGain()
  o1.type = 'sine'
  o2.type = 'sine'
  o1.frequency.setValueAtTime(freq, t)
  o2.frequency.setValueAtTime(freq * 2.756, t)
  const g2 = ctx.createGain()
  g2.gain.value = 0.14
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.linearRampToValueAtTime(vol, t + 0.01)
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 2.4)
  o1.connect(gn)
  o2.connect(g2)
  g2.connect(gn)
  gn.connect(pan)
  pan.connect(g.wet)
  o1.start(t)
  o2.start(t)
  o1.stop(t + 2.5)
  o2.stop(t + 2.5)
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
  const dry = ctx.createGain()
  dry.gain.value = 0.52
  const wet = ctx.createGain()
  wet.gain.value = 0.85
  const conv = ctx.createConvolver()
  conv.buffer = makeGlacierIR(ctx)
  dry.connect(bus)
  wet.connect(conv)
  conv.connect(bus)
  bus.connect(master)

  const g: PolarMusicGraph = {
    ctx,
    bus,
    dry,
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
      const phraseIdx = Math.floor(g.step / 12) % MELODY_PHRASES.length
      const inPhrase = g.step % 12
      const barIdx = Math.floor(g.step / 6) % CHORDS.length

      // 1) Bowed-ice pad swelling every 6 beats
      if (g.step % 6 === 0) {
        const ch = CHORDS[barIdx]
        playBowedIce(g, t, ch, 5.4, telescopeOpen ? 0.04 : 0.03 + altBoost * 0.014)
        // 2) Muted arctic pizzicato bass pulse grounding each chord
        playArcticPluck(g, t, m2f(BASS_ROOTS[barIdx]), 0.08 + altBoost * 0.02)
      } else if (g.step % 6 === 3) {
        playArcticPluck(g, t, m2f(BASS_ROOTS[barIdx] + 7), 0.048)
      }

      // 3) Lyrical melodic blend: felt celesta + warm breathy Nordic flute doubling in unison/harmony
      const melNote = MELODY_PHRASES[phraseIdx][inPhrase]
      if (melNote !== null) {
        playFeltCelesta(g, t, m2f(melNote), 0.044 + altBoost * 0.014)
        playBowedIce(g, t, [melNote], 1.65, 0.02 + altBoost * 0.008)
        // Soft third/fifth glass-harp shimmer hugging the actual melody note
        if (inPhrase % 2 === 0) {
          playGlassHarp(g, t + 0.06, m2f(melNote + (inPhrase % 4 === 0 ? 7 : -12)), 0.024 + altBoost * 0.012)
        }
      }

      // 4) Chord-locked rolling harp arpeggio weaving cleanly between melody hits
      const activeChord = CHORDS[barIdx]
      const chordTone = activeChord[g.step % activeChord.length] + 12
      playGlassHarp(g, t, m2f(chordTone), 0.026 + altBoost * 0.014)

      // 5) Rare high ice chime bloom on telescope / summit elevation
      if (g.step % 12 === 6 && (telescopeOpen || altBoost > 0.25)) {
        const chimeMidi = DORIAN_MIDI[(g.step + 5) % DORIAN_MIDI.length] + 12
        playIceChime(g, t, m2f(chimeMidi), 0.02 + altBoost * 0.016)
      }

      g.nextTime += 0.78
      g.step += 1
    }
  }, 60)

  pGraph = g
  return g
}

export function updatePolarMusic(): void {
  const g = ensurePolarMusic()
  if (!g) return
  g.bus.gain.setTargetAtTime(isMuted() || isMusicMuted() ? 0.0001 : 0.88, g.ctx.currentTime, 0.3)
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
