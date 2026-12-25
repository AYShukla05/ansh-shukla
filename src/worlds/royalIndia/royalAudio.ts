import { getAudioOutput, isMuted } from '../../audio/audioEngine'
import { elephantState } from './elephantState'
import { POOL_CENTER } from './islandConfig'
import { useRoyalStore } from './royalStore'
import { disposeRoyalMusic, getRoyalNowPlayingLabel, ROYAL_RAGA_LABELS, updateRoyalMusic } from './royalMusic'
import { getRiverBankFactor, SUMMIT_PEAK } from './terrainHeight'

export { getRoyalNowPlayingLabel, ROYAL_RAGA_LABELS }

let droneGain: GainNode | null = null
let fountainGain: GainNode | null = null
let fountainSrc: AudioBufferSourceNode | null = null
let rainGain: GainNode | null = null
let rainSrc: AudioBufferSourceNode | null = null
let waveGain: GainNode | null = null
let waveSrc: AudioBufferSourceNode | null = null
let windGain: GainNode | null = null
let windSrc: AudioBufferSourceNode | null = null
let weirGain: GainNode | null = null
let weirSrc: AudioBufferSourceNode | null = null
let chugGain: GainNode | null = null
let chugSrc: AudioBufferSourceNode | null = null
let bazaarGain: GainNode | null = null
let bazaarSrc: AudioBufferSourceNode | null = null
let rideOsc: OscillatorNode | null = null
let rideGain: GainNode | null = null
let lastBellTime = 0
let lastBowlTime = 0
let lastWhistleTime = 0
let lastBrihadBellTime = 0
let lastBirdTime = 0
let lastCricketTime = 0
let lastConchTime = 0
let lastSummitChimeTime = 0
let lastUrnChimeTime = 0
let wasOnSummit = false
let started = false

function ensureRoyalAmbient() {
  if (started) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out

  // Silence legacy static drone so the mood-specific Tanpura + Raga sequencer shines clearly
  droneGain = ctx.createGain()
  droneGain.gain.value = 0.0001
  droneGain.connect(master)

  const bufferSize = ctx.sampleRate * 2
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.45

  const mkNoise = (type: BiquadFilterType, freq: number, q: number) => {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.value = 0.0001
    src.connect(f)
    f.connect(g)
    g.connect(master)
    src.start()
    return { src, g }
  }

  ;({ src: fountainSrc, g: fountainGain } = mkNoise('bandpass', 1650, 0.85))
  ;({ src: rainSrc, g: rainGain } = mkNoise('lowpass', 1400, 0.7))
  ;({ src: waveSrc, g: waveGain } = mkNoise('lowpass', 460, 0.7))
  ;({ src: windSrc, g: windGain } = mkNoise('bandpass', 620, 2.4))
  ;({ src: weirSrc, g: weirGain } = mkNoise('bandpass', 540, 0.7))
  ;({ src: chugSrc, g: chugGain } = mkNoise('lowpass', 380, 0.8))
  ;({ src: bazaarSrc, g: bazaarGain } = mkNoise('bandpass', 720, 1.3))

  // Subtle Tuk-Tuk engine purr oscillator modulated by speed
  rideOsc = ctx.createOscillator()
  rideOsc.type = 'sawtooth'
  rideOsc.frequency.value = 46
  const rideFilter = ctx.createBiquadFilter()
  rideFilter.type = 'lowpass'
  rideFilter.frequency.value = 180
  rideGain = ctx.createGain()
  rideGain.gain.value = 0.0001
  rideOsc.connect(rideFilter)
  rideFilter.connect(rideGain)
  rideGain.connect(master)
  rideOsc.start()

  started = true
}

export function updateRoyalAudio(elapsedTime: number): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  ensureRoyalAmbient()
  if (
    !droneGain ||
    !fountainGain ||
    !rainGain ||
    !waveGain ||
    !windGain ||
    !weirGain ||
    !chugGain ||
    !bazaarGain ||
    !rideGain ||
    !rideOsc
  ) {
    return
  }

  const now = out.ctx.currentTime
  const state = useRoyalStore.getState()
  const mood = state.weatherMood
  const px = elephantState.position.x
  const pz = elephantState.position.z

  updateRoyalMusic()
  droneGain.gain.setTargetAtTime(0.0001, now, 0.25)

  const plazaProx = Math.max(0, 1 - Math.hypot(px - POOL_CENTER[0], pz - POOL_CENTER[1]) / 36)
  const riverFlow = getRiverBankFactor(px, pz).inChannel
  fountainGain.gain.setTargetAtTime(0.012 + Math.max(riverFlow * 0.16, plazaProx * 0.04), now, 0.35)
  bazaarGain.gain.setTargetAtTime(mood === 'diwali' ? 0.02 + plazaProx * 0.025 : plazaProx * 0.02, now, 0.6)

  rainGain.gain.setTargetAtTime(mood === 'monsoon' ? 0.14 : 0.0001, now, 0.55)

  // Dynamic surf across ALL 3 seas: Arabian Sea (west), Indian Ocean (south), Bay of Bengal (east)
  const southProx = Math.max(0, Math.min(1, (pz - 22) / 52))
  const westSeaProx = Math.max(0, Math.min(1, (-px - 38) / 48)) * (pz > -55 ? 0.85 : 0.25)
  const eastSeaProx = Math.max(0, Math.min(1, (px - 38) / 48)) * (pz > -45 ? 0.85 : 0.25)
  const coastProx = Math.min(1, Math.max(southProx, westSeaProx, eastSeaProx))
  const waveLfo = 0.62 + Math.sin(elapsedTime * 0.65) * 0.38
  waveGain.gain.setTargetAtTime(coastProx * 0.135 * waveLfo + 0.0001, now, 0.45)

  const northProx = Math.max(0, Math.min(1, (-pz - 28) / 68))
  const westProx = Math.max(0, Math.min(1, (-px - 24) / 48))
  const summitDist = Math.hypot(px - SUMMIT_PEAK.x, pz - SUMMIT_PEAK.z)
  const onSummit = summitDist < 12
  if (onSummit && !wasOnSummit && elapsedTime - lastSummitChimeTime > 12) {
    lastSummitChimeTime = elapsedTime
    playSingingBowl()
  }
  wasOnSummit = onSummit
  const summitWindBoost = onSummit ? 0.52 : Math.max(0, 1 - summitDist / 34) * 0.25
  const peacockWind = state.rideMode === 'peacock' ? 0.38 : 0
  const windLevel = Math.min(1.2, northProx * 0.9 + westProx * 0.6 + peacockWind + summitWindBoost)
  windGain.gain.setTargetAtTime(windLevel * 0.095 + 0.0001, now, 0.5)

  // Tuk-Tuk subtle purr rises smoothly with vehicle speed
  const spdRatio = Math.min(1, Math.abs(elephantState.speed) / 28)
  if (state.rideMode === 'tuktuk') {
    rideOsc.frequency.setTargetAtTime(42 + spdRatio * 56, now, 0.08)
    rideGain.gain.setTargetAtTime(0.016 + spdRatio * 0.032, now, 0.12)
  } else {
    rideGain.gain.setTargetAtTime(0.0001, now, 0.15)
  }

  const weirDist = Math.hypot(px - 42, pz + 118)
  const weirProx = Math.max(0, 1 - weirDist / 68)
  weirGain.gain.setTargetAtTime(weirProx * weirProx * 0.12 + 0.0001, now, 0.4)

  const trainProx = pz < -72 || state.followTrain ? Math.max(state.followTrain ? 0.85 : 0, Math.min(1, (-pz - 72) / 72)) : 0
  const chugPulse = Math.max(0, Math.sin(elapsedTime * 11.5))
  chugGain.gain.setTargetAtTime(trainProx * (0.012 + chugPulse * 0.028) + 0.0001, now, 0.09)
  if (trainProx > 0.3 && elapsedTime - lastWhistleTime > 19 + Math.random() * 14) {
    lastWhistleTime = elapsedTime
    playTrainWhistle(trainProx)
  }

  // Morning / Sunset / Holi birdsong (koel call), coastal gulls, and Sunset/Diwali crickets
  if ((mood === 'morning' || mood === 'sunset' || mood === 'holi') && elapsedTime - lastBirdTime > 9 + Math.random() * 8) {
    lastBirdTime = elapsedTime
    if (coastProx > 0.55) playCoastalGull()
    else playKoelBirdsong()
  }
  if ((mood === 'diwali' || mood === 'sunset') && elapsedTime - lastCricketTime > 2.4 + Math.random() * 2.4) {
    lastCricketTime = elapsedTime
    playNightCricket()
  }
  // Gentle extra desert breeze rustle near Thar & Kutch
  if (westProx > 0.45 && pz > -88 && pz < 8) {
    windGain.gain.setTargetAtTime(Math.max(windLevel, 0.58) * 0.088 + 0.0001, now, 0.5)
  }

  // Music melodies & flute/santoor are now orchestrated musically inside royalMusic.ts by raga & mood.
  // Keep subtle Himalayan singing bowls when near high mountain shrines.
  if (northProx > 0.45 && elapsedTime - lastBowlTime > 16 + Math.random() * 8) {
    lastBowlTime = elapsedTime
    playSingingBowl()
  }

  const brihadDist = Math.hypot(px - 22, pz - 76)
  const kedarDist = Math.hypot(px, pz + 68)
  if ((brihadDist < 28 || kedarDist < 24) && elapsedTime - lastBrihadBellTime > 11) {
    lastBrihadBellTime = elapsedTime
    playTempleBell(0.082)
  }

  // Gentle brass chime when passing beside either lit arrival incense urn
  const urnDist = Math.min(Math.hypot(px + 10.8, pz - 59), Math.hypot(px - 10.8, pz - 59))
  if (urnDist < 5.2 && elapsedTime - lastUrnChimeTime > 14) {
    lastUrnChimeTime = elapsedTime
    playTempleBell(0.046)
  }

  // Distant sacred conch (shankh) near Brihadeeswarar, Arrival Plaza, or Kanyakumari
  const nearShrineAxis = Math.abs(px) < 42 && (pz > 38 || pz < -38)
  if (nearShrineAxis && elapsedTime - lastConchTime > 36 + Math.random() * 18) {
    lastConchTime = elapsedTime
    playConchCall(0.036)
  }

  // Central India Sal forest extra birdsong warmth
  const inCentralForest = px > 12 && px < 92 && pz > -78 && pz < -18
  if (inCentralForest && elapsedTime - lastBirdTime > 6.5 + Math.random() * 5) {
    lastBirdTime = elapsedTime
    playKoelBirdsong()
  }

  if (elapsedTime - lastBellTime > 18 - coastProx * 4 + Math.random() * 12) {
    lastBellTime = elapsedTime
    playTempleBell(0.055)
  }
}

export function playFootstepSound(surface: 'marble' | 'sand' | 'wood' | 'grass'): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const freq = surface === 'wood' ? 145 : surface === 'marble' ? 102 : surface === 'sand' ? 76 : 84
  osc.type = surface === 'wood' ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(freq, now)
  osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + 0.11)
  const peak = surface === 'marble' ? 0.075 : surface === 'wood' ? 0.09 : 0.055
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13)
  osc.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 0.14)
}

export function playTukTukHorn(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  ;[0, 0.22].forEach((delay) => {
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc2.type = 'square'
    osc.frequency.setValueAtTime(415, t)
    osc2.frequency.setValueAtTime(523, t)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1150
    filter.Q.value = 2.0
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.09, t + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
    osc.connect(filter)
    osc2.connect(filter)
    filter.connect(gain)
    gain.connect(master)
    osc.start(t)
    osc2.start(t)
    osc.stop(t + 0.18)
    osc2.stop(t + 0.18)
  })
}

export function playPeacockCall(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(740, now)
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.22)
  osc.frequency.exponentialRampToValueAtTime(860, now + 0.65)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.085, now + 0.05)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72)
  osc.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 0.75)
}

export function playBrassBellRing(): void {
  playTempleBell(0.16)
  window.setTimeout(() => playTempleBell(0.11), 240)
}

export function playWaterSplash(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.35), ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.setValueAtTime(980, ctx.currentTime)
  f.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + 0.28)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.12, ctx.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.34)
  src.connect(f)
  f.connect(g)
  g.connect(master)
  src.start()
}

function playKoelBirdsong(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  ;[0, 0.36].forEach((offset, idx) => {
    const t = ctx.currentTime + offset
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    const base = idx === 0 ? 1046 : 1174
    osc.frequency.setValueAtTime(base * 0.88, t)
    osc.frequency.exponentialRampToValueAtTime(base, t + 0.14)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.025, t + 0.04)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
    osc.connect(g)
    g.connect(master)
    osc.start(t)
    osc.stop(t + 0.3)
  })
}

function playCoastalGull(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(1480 + Math.random() * 160, t)
  osc.frequency.exponentialRampToValueAtTime(1920, t + 0.14)
  osc.frequency.exponentialRampToValueAtTime(1240, t + 0.42)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.018, t + 0.06)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
  osc.connect(g)
  g.connect(master)
  osc.start(t)
  osc.stop(t + 0.48)
}

function playNightCricket(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(3420 + Math.random() * 180, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.008, t + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
  osc.connect(g)
  g.connect(master)
  osc.start(t)
  osc.stop(t + 0.14)
}

function playSingingBowl(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  ;[216, 434.2].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.05 : 0.018, now + 0.35)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8)
    osc.connect(gain)
    gain.connect(master)
    osc.start(now)
    osc.stop(now + 4.9)
  })
}

export function playHoliBurstSound(): void {
  if (isMuted()) return
  ;[293.66, 369.99, 440, 587.33].forEach((n, i) => {
    window.setTimeout(() => playSantoorNote(n, 0.14, 0.9), i * 55)
  })
}

export function playFireworkSound(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime

  // Brief celebratory rocket whistle before pop
  const whistle = ctx.createOscillator()
  const wGain = ctx.createGain()
  whistle.type = 'sine'
  whistle.frequency.setValueAtTime(1180 + Math.random() * 280, now)
  whistle.frequency.exponentialRampToValueAtTime(2150 + Math.random() * 300, now + 0.14)
  wGain.gain.setValueAtTime(0.0001, now)
  wGain.gain.exponentialRampToValueAtTime(0.012, now + 0.04)
  wGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
  whistle.connect(wGain)
  wGain.connect(master)
  whistle.start(now)
  whistle.stop(now + 0.18)

  // Resonant sky boom
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(145 + Math.random() * 22, now + 0.08)
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.46)
  gain.gain.setValueAtTime(0.0001, now + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.098)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52)
  osc.connect(gain)
  gain.connect(master)
  osc.start(now + 0.08)
  osc.stop(now + 0.55)

  // Crisp multi-pop sparkler crackle burst tail
  const crackBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.52), ctx.sampleRate)
  const data = crackBuf.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const fade = Math.pow(1 - i / data.length, 1.15)
    const spike = Math.random() > 0.945 ? (Math.random() * 2 - 1) : 0
    data[i] = spike * fade
  }
  const src = ctx.createBufferSource()
  src.buffer = crackBuf
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 1650
  const cg = ctx.createGain()
  cg.gain.value = 0.085
  src.connect(hp)
  hp.connect(cg)
  cg.connect(master)
  src.start(now + 0.11)
}

function playSantoorNote(freq: number, peak: number, duration: number): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.018)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + duration + 0.05)
}

function playTrainWhistle(prox: number): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const vol = 0.018 + prox * 0.032
  ;[587.33, 739.99].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq * 0.985, now)
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.14)
    osc.frequency.setValueAtTime(freq, now + 0.65)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 1.05)
    filter.type = 'bandpass'
    filter.frequency.value = freq * 1.15
    filter.Q.value = 3.2
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(i === 0 ? vol : vol * 0.65, now + 0.16)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.18)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(master)
    osc.start(now)
    osc.stop(now + 1.24)
  })
}

function playTempleBell(peak = 0.055): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  ;[293.66, 587.33 * 1.008].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(i === 0 ? peak : peak * 0.5, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2)
    osc.connect(gain)
    gain.connect(master)
    osc.start(now)
    osc.stop(now + 3.3)
  })
}

function playConchCall(peak = 0.036): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(192, now)
  osc.frequency.linearRampToValueAtTime(220, now + 0.55)
  osc.frequency.setValueAtTime(220, now + 2.2)
  osc.frequency.linearRampToValueAtTime(212, now + 3.1)
  filter.type = 'bandpass'
  filter.frequency.value = 540
  filter.Q.value = 3.6
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.45)
  gain.gain.setValueAtTime(peak * 0.9, now + 2.1)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.25)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 3.3)
}

export function playRoyalDiscoverySound(completed = false): void {
  if (isMuted()) return
  const notes = completed ? [293.66, 392.0, 440, 587.33] : [329.63, 440, 523.25]
  notes.forEach((n, i) => {
    window.setTimeout(() => playSantoorNote(n, 0.16, 1.1), i * 85)
  })
}

export function playLotusPickupSound(): void {
  playSantoorNote(523.25, 0.16, 0.7)
  window.setTimeout(() => playSantoorNote(659.25, 0.14, 0.9), 75)
}

export function playElephantTrumpet(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime

  const osc = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  osc.type = 'sawtooth'
  osc2.type = 'triangle'
  osc.frequency.setValueAtTime(240, now)
  osc.frequency.exponentialRampToValueAtTime(490, now + 0.18)
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.48)
  osc.frequency.exponentialRampToValueAtTime(290, now + 0.78)
  osc2.frequency.setValueAtTime(242, now)
  osc2.frequency.exponentialRampToValueAtTime(495, now + 0.18)
  osc2.frequency.exponentialRampToValueAtTime(292, now + 0.78)

  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(750, now)
  filter.frequency.linearRampToValueAtTime(1450, now + 0.22)
  filter.frequency.linearRampToValueAtTime(880, now + 0.78)
  filter.Q.value = 2.1

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.45)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85)

  osc.connect(filter)
  osc2.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc2.start(now)
  osc.stop(now + 0.88)
  osc2.stop(now + 0.88)
}

/** Deep resonant Royal Bengal Tiger roar + breathy growl on KeyF */
export function playTigerRoar(): void {
  if (isMuted()) return
  const out = getAudioOutput()
  if (!out) return
  const { ctx, out: master } = out
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const mod = ctx.createOscillator()
  const modGain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(118, now)
  osc.frequency.exponentialRampToValueAtTime(76, now + 0.55)
  mod.frequency.value = 26
  modGain.gain.value = 18
  mod.connect(modGain)
  modGain.connect(osc.frequency)
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(520, now)
  filter.frequency.exponentialRampToValueAtTime(210, now + 0.65)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.08)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  osc.start(now)
  mod.start(now)
  osc.stop(now + 0.76)
  mod.stop(now + 0.76)
}

/** Festive Rajasthani camel harness brass bells jingling on KeyF */
export function playCamelBells(): void {
  if (isMuted()) return
  ;[1480, 1760, 2217].forEach((freq, i) => {
    window.setTimeout(() => playSantoorNote(freq, 0.085, 0.42), i * 85)
  })
}

/** Deep alpine brass mountain yak bell chime on KeyF */
export function playYakBell(): void {
  if (isMuted()) return
  playTempleBell(0.11)
  window.setTimeout(() => playTempleBell(0.065), 340)
}

export function disposeRoyalAudio(): void {
  disposeRoyalMusic()
  try {
    fountainSrc?.stop()
    rainSrc?.stop()
    waveSrc?.stop()
    windSrc?.stop()
    weirSrc?.stop()
    chugSrc?.stop()
    bazaarSrc?.stop()
    rideOsc?.stop()
  } catch {
    // Already stopped
  }
  droneGain = null
  fountainSrc = null
  fountainGain = null
  rainSrc = null
  rainGain = null
  waveSrc = null
  waveGain = null
  windSrc = null
  windGain = null
  weirSrc = null
  weirGain = null
  chugSrc = null
  chugGain = null
  bazaarSrc = null
  bazaarGain = null
  rideOsc = null
  rideGain = null
  started = false
}
