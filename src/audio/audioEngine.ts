// A small procedural audio layer — synthesized via the Web Audio API
// rather than shipping audio asset files, since there's no existing
// audio infrastructure (or source assets) in this project to build on.
// Everything here is deliberately quiet and optional: a soft engine hum
// tied to speed, and a short whoosh when a content panel opens.

const DEFAULT_VOLUME = 0.16

let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null
let engineOsc: OscillatorNode | null = null
let engineFilter: BiquadFilterNode | null = null
let engineGain: GainNode | null = null

let muted = false
let musicMuted = false
let volume = DEFAULT_VOLUME
const listeners = new Set<() => void>()

function notifyAudioListeners() {
  for (const listener of listeners) listener()
}

export function subscribeAudioState(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isAudioInitialized(): boolean {
  return audioCtx !== null
}

const ENGINE_IDLE_HZ = 55
const ENGINE_MAX_HZ = 140
const ENGINE_IDLE_GAIN = 0.25
const ENGINE_MAX_GAIN = 0.9

/**
 * Browsers block audio until a real user gesture — this is called from
 * inside the same keydown/touchstart handler that already gates the
 * driving controls, so it rides along on a gesture that's already
 * required rather than asking for a separate one.
 */
export function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended' && !muted) {
      void audioCtx.resume().catch(() => {})
    }
    return
  }
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  audioCtx = new Ctx()

  masterGain = audioCtx.createGain()
  masterGain.gain.value = muted ? 0 : volume
  masterGain.connect(audioCtx.destination)

  // Soft low hum: a triangle wave (gentler than a saw/square) through a
  // lowpass filter to round off the harmonics further, so it reads as an
  // ambient rumble rather than a musical tone.
  engineOsc = audioCtx.createOscillator()
  engineOsc.type = 'triangle'
  engineOsc.frequency.value = ENGINE_IDLE_HZ

  engineFilter = audioCtx.createBiquadFilter()
  engineFilter.type = 'lowpass'
  engineFilter.frequency.value = 300

  engineGain = audioCtx.createGain()
  engineGain.gain.value = 0

  engineOsc.connect(engineFilter)
  engineFilter.connect(engineGain)
  engineGain.connect(masterGain)
  engineOsc.start()
  notifyAudioListeners()
}

/** Called every frame with 0-1 (fraction of max speed) — safe to call before initAudio(). */
export function updateEngineSound(speedFactor: number) {
  if (!audioCtx || !engineOsc || !engineGain) return
  const now = audioCtx.currentTime
  const targetHz = ENGINE_IDLE_HZ + speedFactor * (ENGINE_MAX_HZ - ENGINE_IDLE_HZ)
  const targetGain = ENGINE_IDLE_GAIN + speedFactor * (ENGINE_MAX_GAIN - ENGINE_IDLE_GAIN)
  // Short time-constant smoothing avoids audible zipper-noise from
  // stepping the frequency/gain directly every frame.
  engineOsc.frequency.setTargetAtTime(targetHz, now, 0.15)
  engineGain.gain.setTargetAtTime(targetGain, now, 0.15)
}

// A distinct descending blip per building rather than one generic "enter"
// tone — same cheap synthesis, just a different start/end pitch (and
// waveform for a couple of them) per section, so each place has its own
// small sonic signature instead of five identical dings.
const PANEL_SOUND_BY_SECTION: Record<
  string,
  { from: number; to: number; type: OscillatorType }
> = {
  about: { from: 720, to: 240, type: 'sine' },
  skills: { from: 900, to: 420, type: 'triangle' },
  project: { from: 640, to: 180, type: 'sine' },
  experience: { from: 980, to: 320, type: 'sawtooth' },
  contact: { from: 560, to: 150, type: 'triangle' },
}
const DEFAULT_PANEL_SOUND = { from: 720, to: 240, type: 'sine' as OscillatorType }

/** A quick descending blip — cheap and readable as "entering" without needing a sample. */
export function playPanelOpenSound(sectionId?: string) {
  if (!audioCtx || !masterGain) return
  const { from, to, type } = (sectionId && PANEL_SOUND_BY_SECTION[sectionId]) || DEFAULT_PANEL_SOUND
  const now = audioCtx.currentTime
  const osc = audioCtx.createOscillator()
  const gain = audioCtx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, now)
  osc.frequency.exponentialRampToValueAtTime(to, now + 0.16)
  gain.gain.setValueAtTime(0.0001, now)
  // Sawtooth/triangle waves are louder-reading than sine at the same gain
  // (richer harmonics), so the peak is trimmed a bit for those to keep
  // all five blips feeling like the same family of sound.
  const peak = type === 'sine' ? 0.5 : 0.35
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
  osc.connect(gain)
  gain.connect(masterGain)
  osc.start(now)
  osc.stop(now + 0.22)
}

// The Garage's shutter door lift (see scene/buildings/garageShutter.ts) —
// a sustained "motor whir" rather than a quick blip, since it has to span
// the whole ~1.3s lift instead of marking an instant like the panel sound
// above. A sawtooth (richer harmonics than the panel blips' sine/triangle)
// through a lowpass filter reads as a mechanical motor rather than a tone;
// the frequency ramp (spin-up, then a slight settle) and the gain's
// attack/sustain/release shape it into one continuous mechanical gesture
// instead of a held drone.
const SHUTTER_SOUND_DURATION = 1.3

export function playGarageShutterSound() {
  if (!audioCtx || !masterGain) return
  const now = audioCtx.currentTime
  const osc = audioCtx.createOscillator()
  const filter = audioCtx.createBiquadFilter()
  const gain = audioCtx.createGain()

  osc.type = 'sawtooth'
  filter.type = 'lowpass'
  filter.frequency.value = 450
  filter.Q.value = 1.2

  osc.frequency.setValueAtTime(65, now)
  osc.frequency.linearRampToValueAtTime(135, now + 0.35)
  osc.frequency.linearRampToValueAtTime(115, now + SHUTTER_SOUND_DURATION - 0.25)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.18)
  gain.gain.setValueAtTime(0.22, now + SHUTTER_SOUND_DURATION - 0.3)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + SHUTTER_SOUND_DURATION)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(masterGain)
  osc.start(now)
  osc.stop(now + SHUTTER_SOUND_DURATION + 0.05)
}

export function setMuted(next: boolean) {
  muted = next
  if (!muted && audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(muted ? 0 : volume, audioCtx.currentTime, 0.05)
  }
  notifyAudioListeners()
}

export function isMuted() {
  return muted
}

export function setMusicMuted(next: boolean) {
  musicMuted = next
  if (!musicMuted && audioCtx && audioCtx.state === 'suspended' && !muted) {
    void audioCtx.resume().catch(() => {})
  }
  notifyAudioListeners()
}

export function isMusicMuted() {
  return musicMuted
}

export function setVolume(next: number) {
  volume = Math.min(1, Math.max(0, next))
  if (masterGain && audioCtx && !muted) {
    masterGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.05)
  }
}

export function getVolume() {
  return volume
}

/** Exposes the shared AudioContext and master GainNode so individual worlds
 *  can synthesize world-specific ambient/SFX tones under the same mute and
 *  volume control. Returns null until the first user gesture calls initAudio(). */
export function getAudioOutput(): { ctx: AudioContext; out: GainNode } | null {
  if (!audioCtx || !masterGain) return null
  return { ctx: audioCtx, out: masterGain }
}

