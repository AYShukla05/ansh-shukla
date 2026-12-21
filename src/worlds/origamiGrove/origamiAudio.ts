import { getAudioOutput } from '../../audio/audioEngine'

// Pentatonic Hirajoshi-inspired chime notes (D5, E5, F5, A5, Bb5, D6, E6, F6)
const KOTO_SCALE = [587.33, 659.25, 698.46, 880.0, 932.33, 1174.66, 1318.51, 1396.91]

let ambientNodes: {
  source: AudioBufferSourceNode
  filter: BiquadFilterNode
  gain: GainNode
} | null = null

let lastFoldSoundAt = 0
let lastStepSoundAt = 0
let noiseBuffer: AudioBuffer | null = null

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer
  const len = ctx.sampleRate * 2
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1
  }
  noiseBuffer = buf
  return buf
}

/** Gently starts subtle bamboo-breeze / river hush ambience (no harsh hiss). */
export function startOrigamiAmbience(): void {
  const out = getAudioOutput()
  if (!out || ambientNodes) return
  const { ctx, out: master } = out
  const source = ctx.createBufferSource()
  source.buffer = getNoiseBuffer(ctx)
  source.loop = true

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 420
  filter.Q.value = 0.7

  const gain = ctx.createGain()
  gain.gain.value = 0.001
  gain.gain.setTargetAtTime(0.055, ctx.currentTime, 0.8)

  source.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  source.start()
  ambientNodes = { source, filter, gain }
}

/** Modulates the ambient hush gently based on water/boat mode and gliding speed. */
export function updateOrigamiAmbience(inWater: boolean, speed: number): void {
  if (!ambientNodes) {
    startOrigamiAmbience()
    return
  }
  const out = getAudioOutput()
  if (!out) return
  const now = out.ctx.currentTime
  const targetFreq = inWater ? 640 + speed * 14 : 380 + speed * 10
  const targetGain = inWater ? 0.085 : 0.042 + Math.min(0.035, speed * 0.002)
  ambientNodes.filter.frequency.setTargetAtTime(targetFreq, now, 0.25)
  ambientNodes.gain.gain.setTargetAtTime(targetGain, now, 0.25)
}

/** Crisp, organic paper-crease rustle played when an origami landmark unfolds nearby. */
export function playPaperFoldSound(pitch = 1): void {
  const nowMs = performance.now()
  if (nowMs - lastFoldSoundAt < 260) return
  const out = getAudioOutput()
  if (!out) return
  lastFoldSoundAt = nowMs

  const { ctx, out: master } = out
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = getNoiseBuffer(ctx)

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(1400 * pitch, t)
  filter.frequency.exponentialRampToValueAtTime(2900 * pitch, t + 0.09)
  filter.frequency.exponentialRampToValueAtTime(950 * pitch, t + 0.22)
  filter.Q.value = 1.9

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.14, t + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  src.start(t)
  src.stop(t + 0.26)
}

/** Subtle paper tap footstep while walking or gentle water ripple while boating. */
export function playPaperStepSound(inWater: boolean): void {
  const nowMs = performance.now()
  if (nowMs - lastStepSoundAt < (inWater ? 340 : 280)) return
  const out = getAudioOutput()
  if (!out) return
  lastStepSoundAt = nowMs

  const { ctx, out: master } = out
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = getNoiseBuffer(ctx)

  const filter = ctx.createBiquadFilter()
  filter.type = inWater ? 'lowpass' : 'bandpass'
  filter.frequency.value = inWater ? 480 : 1100 + Math.random() * 450
  filter.Q.value = inWater ? 0.9 : 2.1

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(inWater ? 0.05 : 0.032, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + (inWater ? 0.14 : 0.065))

  src.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  src.start(t)
  src.stop(t + 0.16)
}

/** Plucked pentatonic koto/chime note for discovery panels, cranes, and mood changes. */
export function playKotoChime(noteIdx = 0, chord = false): void {
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const notes = chord
    ? [KOTO_SCALE[0], KOTO_SCALE[3], KOTO_SCALE[5], KOTO_SCALE[7]]
    : [KOTO_SCALE[((noteIdx % KOTO_SCALE.length) + KOTO_SCALE.length) % KOTO_SCALE.length]]

  notes.forEach((freq, i) => {
    const start = now + i * 0.075
    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    osc.type = 'triangle'
    osc2.type = 'sine'
    osc.frequency.setValueAtTime(freq, start)
    osc2.frequency.setValueAtTime(freq * 2, start)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(chord ? 0.22 : 0.28, start + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (chord ? 1.1 : 0.65))

    const harmonicGain = ctx.createGain()
    harmonicGain.gain.value = 0.22

    osc.connect(gain)
    osc2.connect(harmonicGain)
    harmonicGain.connect(gain)
    gain.connect(master)
    osc.start(start)
    osc2.start(start)
    osc.stop(start + 1.2)
    osc2.stop(start + 1.2)
  })
}

export function playOrigamiDiscoverySound(allVisited: boolean): void {
  if (allVisited) {
    playKotoChime(0, true)
  } else {
    playPaperFoldSound(1.1)
    playKotoChime(Math.floor(Math.random() * 5), false)
  }
}

export function playCraneCollectSound(count: number, total: number): void {
  playPaperFoldSound(1.35)
  if (count >= total) {
    playKotoChime(0, true)
  } else {
    playKotoChime(count + 1, false)
  }
}

export function disposeOrigamiAudio(): void {
  if (ambientNodes) {
    try {
      ambientNodes.source.stop()
      ambientNodes.source.disconnect()
      ambientNodes.filter.disconnect()
      ambientNodes.gain.disconnect()
    } catch {
      // Ignore already stopped source
    }
    ambientNodes = null
  }
}
