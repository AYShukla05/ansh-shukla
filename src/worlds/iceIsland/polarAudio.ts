import { getAudioOutput } from '../../audio/audioEngine'
import { useGameStore } from '../../store/useGameStore'
import { useIceShowcaseStore } from './iceShowcaseState'
import { ISLAND_HALF_X, ISLAND_HALF_Z, SPAWN_POINT } from './islandConfig'
import { penguinState } from './penguinState'
import { disposePolarMusic, updatePolarMusic } from './polarMusic'

const HEARTH_SOURCES: [number, number][] = [
  [SPAWN_POINT[0] - 8.5, SPAWN_POINT[1] + 12.2], // Basecamp campfire
  [SPAWN_POINT[0] + 12, SPAWN_POINT[1] - 6], // Basecamp geothermal pool
  [-118, -105], // Hearthfire Igloo Village
  [58, 86], // Alpine Timber Chalet
]

const CRYSTAL_SOURCES: [number, number][] = [
  [-128, 12], // Aurora Prism Observatory
  [142, 68], // Boreal Stone Circle
]

interface PolarAudioNodes {
  ctx: AudioContext
  bus: GainNode
  windSrc: AudioBufferSourceNode
  windFilter: BiquadFilterNode
  windGain: GainNode
  foleySrc: AudioBufferSourceNode
  foleyFilter: BiquadFilterNode
  foleyGain: GainNode
  surfSrc: AudioBufferSourceNode
  surfFilter: BiquadFilterNode
  surfGain: GainNode
  hearthSrc: AudioBufferSourceNode
  hearthFilter: BiquadFilterNode
  hearthGain: GainNode
  crystalOsc1: OscillatorNode
  crystalOsc2: OscillatorNode
  crystalGain: GainNode
  telescopeOsc: OscillatorNode
  telescopeFilter: BiquadFilterNode
  telescopeGain: GainNode
  padOsc1: OscillatorNode
  padOsc2: OscillatorNode
  padOsc3: OscillatorNode
  padFilter: BiquadFilterNode
  padGain: GainNode
}

let nodes: PolarAudioNodes | null = null
let stridePhase = 0

function createPolarNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2.5)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)

  // Softened pink-tinted noise so wind and snow friction sound airy rather than harsh
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.997 * b0 + white * 0.029
    b1 = 0.985 * b1 + white * 0.032
    b2 = 0.95 * b2 + white * 0.048
    data[i] = (b0 + b1 + b2 + white * 0.14) * 0.5
  }

  // Crossfade seam so looping has zero click
  const fadeSamples = Math.min(2048, Math.floor(length * 0.05))
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples
    data[i] = data[i] * t + data[length - fadeSamples + i] * (1 - t)
  }

  return buffer
}

function nearestProximity(x: number, z: number, points: [number, number][], maxDist: number): number {
  let best = 0
  for (let i = 0; i < points.length; i++) {
    const d = Math.hypot(x - points[i][0], z - points[i][1])
    if (d < maxDist) {
      const p = Math.pow(1 - d / maxDist, 1.5)
      if (p > best) best = p
    }
  }
  return best
}

function ensurePolarAudio(): PolarAudioNodes | null {
  const audioOut = getAudioOutput()
  if (!audioOut) return null
  if (nodes && nodes.ctx === audioOut.ctx) return nodes

  const { ctx, out: master } = audioOut
  const buffer = createPolarNoiseBuffer(ctx)

  const bus = ctx.createGain()
  bus.gain.value = 1.0
  bus.connect(master)

  // Sub-antarctic polar wind layer
  const windSrc = ctx.createBufferSource()
  windSrc.buffer = buffer
  windSrc.loop = true

  const windFilter = ctx.createBiquadFilter()
  windFilter.type = 'bandpass'
  windFilter.frequency.value = 280
  windFilter.Q.value = 1.45

  const windGain = ctx.createGain()
  windGain.gain.value = 0.0

  windSrc.connect(windFilter)
  windFilter.connect(windGain)
  windGain.connect(bus)
  windSrc.start()

  // Surface movement foley (snow footsteps, icy belly-glide skate hiss, arctic water wash)
  const foleySrc = ctx.createBufferSource()
  foleySrc.buffer = buffer
  foleySrc.loop = true

  const foleyFilter = ctx.createBiquadFilter()
  foleyFilter.type = 'bandpass'
  foleyFilter.frequency.value = 900
  foleyFilter.Q.value = 1.3

  const foleyGain = ctx.createGain()
  foleyGain.gain.value = 0.0

  foleySrc.connect(foleyFilter)
  foleyFilter.connect(foleyGain)
  foleyGain.connect(bus)
  foleySrc.start(0, 0.7)

  // Southern Ocean coastal surf swell
  const surfSrc = ctx.createBufferSource()
  surfSrc.buffer = buffer
  surfSrc.loop = true

  const surfFilter = ctx.createBiquadFilter()
  surfFilter.type = 'lowpass'
  surfFilter.frequency.value = 320
  surfFilter.Q.value = 0.7

  const surfGain = ctx.createGain()
  surfGain.gain.value = 0.0

  surfSrc.connect(surfFilter)
  surfFilter.connect(surfGain)
  surfGain.connect(bus)
  surfSrc.start(0, 1.3)

  // Warm hearthfire crackle & geothermal pool shimmer near camps/chalet
  const hearthSrc = ctx.createBufferSource()
  hearthSrc.buffer = buffer
  hearthSrc.loop = true

  const hearthFilter = ctx.createBiquadFilter()
  hearthFilter.type = 'bandpass'
  hearthFilter.frequency.value = 1650
  hearthFilter.Q.value = 2.4

  const hearthGain = ctx.createGain()
  hearthGain.gain.value = 0.0

  hearthSrc.connect(hearthFilter)
  hearthFilter.connect(hearthGain)
  hearthGain.connect(bus)
  hearthSrc.start(0, 1.9)

  // Subtle crystalline harmonic resonance near Aurora Prism Observatory & Stone Circle
  const crystalOsc1 = ctx.createOscillator()
  crystalOsc1.type = 'sine'
  crystalOsc1.frequency.value = 220

  const crystalOsc2 = ctx.createOscillator()
  crystalOsc2.type = 'triangle'
  crystalOsc2.frequency.value = 329.63

  const crystalGain = ctx.createGain()
  crystalGain.gain.value = 0.0

  crystalOsc1.connect(crystalGain)
  crystalOsc2.connect(crystalGain)
  crystalGain.connect(bus)
  crystalOsc1.start()
  crystalOsc2.start()

  // Precision brass mount servo hum while slewing the Space Telescope
  const telescopeOsc = ctx.createOscillator()
  telescopeOsc.type = 'sawtooth'
  telescopeOsc.frequency.value = 110

  const telescopeFilter = ctx.createBiquadFilter()
  telescopeFilter.type = 'lowpass'
  telescopeFilter.frequency.value = 340
  telescopeFilter.Q.value = 1.4

  const telescopeGain = ctx.createGain()
  telescopeGain.gain.value = 0.0

  telescopeOsc.connect(telescopeFilter)
  telescopeFilter.connect(telescopeGain)
  telescopeGain.connect(bus)
  telescopeOsc.start()

  // Sparse generative Aurora synth pad (D-A-E suspended polar fifths) that swells above snowline & inside telescope
  const padOsc1 = ctx.createOscillator()
  padOsc1.type = 'sine'
  padOsc1.frequency.value = 146.83 // D3

  const padOsc2 = ctx.createOscillator()
  padOsc2.type = 'sine'
  padOsc2.frequency.value = 220.0 // A3

  const padOsc3 = ctx.createOscillator()
  padOsc3.type = 'triangle'
  padOsc3.frequency.value = 329.63 // E4

  const padFilter = ctx.createBiquadFilter()
  padFilter.type = 'lowpass'
  padFilter.frequency.value = 420
  padFilter.Q.value = 0.65

  const padGain = ctx.createGain()
  padGain.gain.value = 0.0

  padOsc1.connect(padFilter)
  padOsc2.connect(padFilter)
  padOsc3.connect(padFilter)
  padFilter.connect(padGain)
  padGain.connect(bus)
  padOsc1.start()
  padOsc2.start()
  padOsc3.start()

  nodes = {
    ctx,
    bus,
    windSrc,
    windFilter,
    windGain,
    foleySrc,
    foleyFilter,
    foleyGain,
    surfSrc,
    surfFilter,
    surfGain,
    hearthSrc,
    hearthFilter,
    hearthGain,
    crystalOsc1,
    crystalOsc2,
    crystalGain,
    telescopeOsc,
    telescopeFilter,
    telescopeGain,
    padOsc1,
    padOsc2,
    padOsc3,
    padFilter,
    padGain,
  }
  return nodes
}

export function updatePolarAudio(elapsedTime: number, delta: number): void {
  updatePolarMusic()
  const graph = ensurePolarAudio()
  if (!graph) return

  const {
    ctx,
    windFilter,
    windGain,
    foleyFilter,
    foleyGain,
    surfFilter,
    surfGain,
    hearthFilter,
    hearthGain,
    crystalGain,
    padOsc3,
    padFilter,
    padGain,
  } = graph
  const now = ctx.currentTime
  const dt = Math.min(delta, 0.05)

  const px = penguinState.position.x
  const pz = penguinState.position.z
  const speed = penguinState.speed
  const speedNorm = Math.min(1, speed / 36)
  const slide = penguinState.slideAmount
  const surface = penguinState.surface
  const altitudeNorm = Math.min(1, Math.max(0, (penguinState.position.y - 1.5) / 48))
  const summitNorm = Math.min(1, Math.max(0, (penguinState.position.y - 36) / 26))
  const snowlinePadNorm = Math.min(1, Math.max(0, (penguinState.position.y - 18) / 28))
  const { telescopeOpen, liveWeather } = useIceShowcaseStore.getState()
  const { openSectionId } = useGameStore.getState()
  const realWindBoost = liveWeather ? Math.min(0.065, Math.max(0, (liveWeather.windKmh - 12) * 0.0014)) : 0

  // Gentle swaying sub-Antarctic wind gust + elevation & velocity boost (softens when inside telescope eyepiece)
  const gust = 0.5 + 0.5 * Math.sin(elapsedTime * 0.31) * Math.cos(elapsedTime * 0.17)
  const telescopeWindScale = telescopeOpen ? 0.32 : 1.0
  const targetWindHz = 225 + gust * 115 + altitudeNorm * 190 + speedNorm * 170 + realWindBoost * 950
  const targetWindGain = (0.11 + gust * 0.08 + altitudeNorm * 0.11 + speedNorm * 0.14 + realWindBoost) * telescopeWindScale

  windFilter.frequency.setTargetAtTime(targetWindHz, now, 0.14)
  windGain.gain.setTargetAtTime(targetWindGain, now, 0.18)

  // Sparse generative Aurora synth pad above the snowline & while gazing through the telescope
  const breath = 0.62 + 0.38 * Math.sin(elapsedTime * 0.19)
  const shimmerLift = 0.5 + 0.5 * Math.sin(elapsedTime * 0.09)
  // Static fifths pad reduced softly so polarMusic's evolving glass harp & celesta lead
  const padPresence = Math.max(snowlinePadNorm * 0.42, telescopeOpen ? 0.52 : 0)
  const modalDuck = openSectionId ? 0.45 : 1.0
  padOsc3.frequency.setTargetAtTime(329.63 + shimmerLift * 40.36, now, 0.6) // Slow E4 <-> F#4 drift
  padFilter.frequency.setTargetAtTime(350 + breath * 220 + (telescopeOpen ? 90 : 0), now, 0.45)
  padGain.gain.setTargetAtTime(padPresence * breath * 0.016 * modalDuck, now, 0.55)

  // Spatial coastal surf near shorelines & Southern Ocean (softer high up on the glacier crest)
  const edgeR = Math.hypot(px / ISLAND_HALF_X, pz / ISLAND_HALF_Z)
  const coastProx = Math.min(1, Math.max(0, (edgeR - 0.68) / 0.38))
  const waveSwell = 0.45 + 0.55 * Math.sin(elapsedTime * 0.44)
  const targetSurfHz = 230 + waveSwell * 220 + (surface === 'ocean' ? 120 : 0)
  const targetSurfGain = coastProx * (0.045 + waveSwell * 0.065) * (1 - summitNorm * 0.55)
  surfFilter.frequency.setTargetAtTime(targetSurfHz, now, 0.18)
  surfGain.gain.setTargetAtTime(targetSurfGain, now, 0.2)

  // Spatial hearthfire crackle & warm camp glow
  const hearthProx = nearestProximity(px, pz, HEARTH_SOURCES, 30)
  const flicker = 0.55 + 0.45 * Math.sin(elapsedTime * 7.3) * Math.cos(elapsedTime * 11.7)
  hearthFilter.frequency.setTargetAtTime(1450 + flicker * 650, now, 0.08)
  hearthGain.gain.setTargetAtTime(hearthProx * (0.028 + flicker * 0.036), now, 0.12)

  // Spatial crystalline harmonic hum near Observatory & Stone Circle
  const crystalProx = nearestProximity(px, pz, CRYSTAL_SOURCES, 30)
  const pulseHarm = 0.72 + 0.28 * Math.sin(elapsedTime * 0.85)
  crystalGain.gain.setTargetAtTime(crystalProx * 0.032 * pulseHarm, now, 0.22)

  // Surface-reactive footsteps / ice carving / ocean splash
  let targetFoleyHz = 900
  let targetFoleyQ = 1.2
  let targetFoleyGain = 0.0

  if (surface === 'ice') {
    if (speed > 1.2) {
      targetFoleyHz = 1450 + speedNorm * 1150 + slide * 350
      targetFoleyQ = 2.3
      targetFoleyGain = Math.min(0.32, (0.07 + slide * 0.22) * Math.min(1, speed / 24))
    }
  } else if (surface === 'ocean') {
    if (speed > 1.0) {
      targetFoleyHz = 440 + speedNorm * 280
      targetFoleyQ = 0.85
      targetFoleyGain = Math.min(0.24, 0.08 + speedNorm * 0.16)
    }
  } else {
    // Snow
    if (slide > 0.35 && speed > 1.6) {
      targetFoleyHz = 620 + speedNorm * 420
      targetFoleyQ = 1.15
      targetFoleyGain = Math.min(0.24, speedNorm * 0.22)
    } else if (speed > 2.0) {
      stridePhase += dt * (4.2 + speedNorm * 5.2)
      const pulse = Math.pow(Math.abs(Math.sin(stridePhase)), 4)
      targetFoleyHz = 840 + Math.sin(stridePhase * 0.5) * 90
      targetFoleyQ = 1.5
      targetFoleyGain = pulse * Math.min(0.22, 0.08 + speedNorm * 0.14)
    }
  }

  foleyFilter.frequency.setTargetAtTime(targetFoleyHz, now, 0.06)
  foleyFilter.Q.setTargetAtTime(targetFoleyQ, now, 0.08)
  foleyGain.gain.setTargetAtTime(targetFoleyGain, now, 0.04)
}

let lastChirpTime = 0
let lastManualChirpTime = 0

/** Soft playful two-tone sub-Antarctic penguin chirp when gliding close to a rookery colony or hopping. */
export function playPenguinChirp(immediate = false): void {
  const audioOut = getAudioOutput()
  if (!audioOut) return
  const nowMs = performance.now()
  if (immediate) {
    if (nowMs - lastManualChirpTime < 280) return
    lastManualChirpTime = nowMs
  } else {
    if (nowMs - lastChirpTime < 4500) return
    lastChirpTime = nowMs
  }

  const { ctx, out: master } = audioOut
  const now = ctx.currentTime
  const notes = [880, 1140]
  notes.forEach((freq, idx) => {
    const t0 = now + idx * 0.09
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, t0)
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + 0.06)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09)
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + 0.1)
  })
}

/** Crisp snow-cuff thump when touching down from belly-slide airtime. */
export function playSnowLandSound(strength: number): void {
  const audioOut = getAudioOutput()
  if (!audioOut) return
  const { ctx, out: master } = audioOut
  const now = ctx.currentTime
  const s = Math.min(1, Math.max(0.2, strength))

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(115, now)
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.14)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.26 * s, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
  osc.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 0.18)
}

/** Translucent ice-crystal chime arpeggio on landmark discovery (or luminous aurora chord on 6/6 completion). */
export function playIceDiscoverySound(allCompleted = false): void {
  const audioOut = getAudioOutput()
  if (!audioOut) return
  const { ctx, out: master } = audioOut
  const now = ctx.currentTime
  const notes = allCompleted ? [523.25, 659.25, 783.99, 987.77, 1174.66] : [587.33, 880.0, 1174.66]

  notes.forEach((freq, idx) => {
    const t0 = now + idx * (allCompleted ? 0.075 : 0.065)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(allCompleted ? 0.2 : 0.16, t0 + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (allCompleted ? 0.85 : 0.55))
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + (allCompleted ? 0.9 : 0.6))
  })
}

/** Uplifting polar summit discovery chord when planting the expedition flag at the ridge crest. */
export function playSummitFanfare(): void {
  const audioOut = getAudioOutput()
  if (!audioOut) return
  const { ctx, out: master } = audioOut
  const now = ctx.currentTime
  const notes = [392.0, 493.88, 587.33, 783.99, 987.77]

  notes.forEach((freq, idx) => {
    const t0 = now + idx * 0.095
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = idx < 2 ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15)
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + 1.2)
  })
}

/** Subtle motorized equatorial-mount servo hum while actively panning/slewing the telescope. */
export function setTelescopeSlewSound(intensity01: number): void {
  const graph = ensurePolarAudio()
  if (!graph) return
  const now = graph.ctx.currentTime
  const clamped = Math.min(1, Math.max(0, intensity01))
  graph.telescopeOsc.frequency.setTargetAtTime(102 + clamped * 44, now, 0.06)
  graph.telescopeFilter.frequency.setTargetAtTime(280 + clamped * 220, now, 0.06)
  graph.telescopeGain.gain.setTargetAtTime(clamped * 0.055, now, 0.06)
}

let lastLockSoundMs = 0

/** Soft crystalline two-note optical ping when the telescope reticle locks onto a deep-sky target. */
export function playTelescopeLockSound(): void {
  const audioOut = getAudioOutput()
  if (!audioOut) return
  const nowMs = performance.now()
  if (nowMs - lastLockSoundMs < 420) return
  lastLockSoundMs = nowMs

  const { ctx, out: master } = audioOut
  const now = ctx.currentTime
  ;[783.99, 1174.66].forEach((freq, idx) => {
    const t0 = now + idx * 0.055
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.08, t0 + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34)
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + 0.36)
  })
}

/** Sparkling aurora crystal chime when picking up one of the 5 Aurora Shards (or full harmonic fanfare at 5/5). */
export function playCrystalCollectSound(isFinal = false): void {
  const audioOut = getAudioOutput()
  if (!audioOut) return
  const { ctx, out: master } = audioOut
  const now = ctx.currentTime
  const notes = isFinal ? [659.25, 880, 1046.5, 1318.51, 1567.98] : [783.99, 1046.5, 1318.51]

  notes.forEach((freq, idx) => {
    const t0 = now + idx * 0.055
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(isFinal ? 0.16 : 0.12, t0 + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (isFinal ? 0.65 : 0.42))
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + (isFinal ? 0.7 : 0.46))
  })
}

export function disposePolarAudio(): void {
  disposePolarMusic()
  if (!nodes) return
  const stopSafe = (src: { stop: () => void }) => {
    try {
      src.stop()
    } catch {
      // ignore already-stopped nodes
    }
  }
  stopSafe(nodes.windSrc)
  stopSafe(nodes.foleySrc)
  stopSafe(nodes.surfSrc)
  stopSafe(nodes.hearthSrc)
  stopSafe(nodes.crystalOsc1)
  stopSafe(nodes.crystalOsc2)
  stopSafe(nodes.telescopeOsc)
  stopSafe(nodes.padOsc1)
  stopSafe(nodes.padOsc2)
  stopSafe(nodes.padOsc3)
  nodes.bus.disconnect()
  nodes = null
  stridePhase = 0
}
