import { getAudioOutput } from '../../audio/audioEngine'
import type { CharacterSurface } from './characterState'
import { createPinkNoiseBuffer } from './chocoSoundscape'

let lastStepTime = 0

/** Plays a subtle surface-matched footstep or gentle water splash while moving. */
export function playChocoStepSound(surface: CharacterSurface, speedRatio: number) {
  const audio = getAudioOutput()
  if (!audio || speedRatio < 0.08) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const interval = surface === 'river' || surface === 'ocean' ? 0.36 : 0.32 - speedRatio * 0.1
  if (now - lastStepTime < interval) return
  lastStepTime = now

  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  if (surface === 'river' || surface === 'ocean') {
    osc.type = 'sine'
    osc.frequency.setValueAtTime(320 + Math.random() * 90, now)
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.12)
    filter.type = 'bandpass'
    filter.frequency.value = 500
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.08 * speedRatio, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    osc.start(now)
    osc.stop(now + 0.15)
    return
  }

  if (surface === 'bridge') {
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(240 + Math.random() * 45, now)
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.06)
    filter.type = 'lowpass'
    filter.frequency.value = 800
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.11 * speedRatio, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    osc.start(now)
    osc.stop(now + 0.08)
    return
  }

  // Cookie/sugar ground step
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(185 + Math.random() * 40, now)
  osc.frequency.exponentialRampToValueAtTime(85, now + 0.05)
  filter.type = 'lowpass'
  filter.frequency.value = 620
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.075 * speedRatio, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  osc.start(now)
  osc.stop(now + 0.06)
}

/** Playful rubbery marshmallow bounce chime. */
export function playBounceSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(220, now)
  osc.frequency.exponentialRampToValueAtTime(590, now + 0.22)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
  osc.connect(gain)
  gain.connect(out)
  osc.start(now)
  osc.stop(now + 0.3)
}

/** Bright candy chime on collecting a Sugar Star or fast-hopping. */
export function playStarCollectSound(comboIndex = 0) {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const base = 523.25 * Math.pow(1.06, comboIndex % 6)
  const notes = [base, base * 1.25, base * 1.5]

  notes.forEach((freq, i) => {
    const start = now + i * 0.055
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24)
    osc.connect(gain)
    gain.connect(out)
    osc.start(start)
    osc.stop(start + 0.26)
  })
}

/** Gentle water-drop chime when boarding or hopping off the wafer boat. */
export function playRaftBoardSound(boarding: boolean) {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(boarding ? 310 : 440, now)
  osc.frequency.exponentialRampToValueAtTime(boarding ? 520 : 280, now + 0.16)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
  osc.connect(gain)
  gain.connect(out)
  osc.start(now)
  osc.stop(now + 0.22)
}

/** Cheerful candy arpeggio fanfare when collecting all 5 Sugar Stars. */
export function playAllStarsFanfare() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]

  notes.forEach((freq, i) => {
    const start = now + i * 0.08
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.24, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42)
    osc.connect(gain)
    gain.connect(out)
    osc.start(start)
    osc.stop(start + 0.44)
  })
}

/** Soft bouncy hop sound for Space jump and tailwind gust. */
export function playHopSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(260, now)
  osc.frequency.exponentialRampToValueAtTime(480, now + 0.14)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
  osc.connect(gain)
  gain.connect(out)
  osc.start(now)
  osc.stop(now + 0.2)
}

/** Cheerful two-tone brass bell + gentle steam whistle for Ansh Express. */
export function playTrainBellSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const bellNotes = [
    { f: 880, t: 0 },
    { f: 1320, t: 0.01 },
    { f: 880, t: 0.22 },
    { f: 1320, t: 0.23 },
  ]
  for (const n of bellNotes) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(n.f, now + n.t)
    gain.gain.setValueAtTime(0.0001, now + n.t)
    gain.gain.exponentialRampToValueAtTime(n.f > 1000 ? 0.08 : 0.16, now + n.t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + 0.36)
    osc.connect(gain)
    gain.connect(out)
    osc.start(now + n.t)
    osc.stop(now + n.t + 0.38)
  }
  // Soft warm steam whistle chord
  for (const f of [587.33, 739.99]) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f * 0.96, now + 0.34)
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.42)
    gain.gain.setValueAtTime(0.0001, now + 0.34)
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.4)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72)
    osc.connect(gain)
    gain.connect(out)
    osc.start(now + 0.34)
    osc.stop(now + 0.75)
  }
}

/** Bright winding clockwork chime when speeding up the workshop gears. */
export function playGearBoostSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const ticks = [440, 523.25, 622.25, 739.99, 880, 1046.5]
  ticks.forEach((f, i) => {
    const t = now + i * 0.045
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    osc.connect(gain)
    gain.connect(out)
    osc.start(t)
    osc.stop(t + 0.14)
  })
}

/** Shimmering descending/ascending sparkle for the Cherry Summit click. */
export function playSparkleBurstSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const notes = [659.25, 987.77, 1318.5, 1567.98, 2093]
  notes.forEach((f, i) => {
    const t = now + i * 0.048
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
    osc.connect(gain)
    gain.connect(out)
    osc.start(t)
    osc.stop(t + 0.36)
  })
}

/** Playful bubbly splash chime for Candy Castle's chocolate fountain. */
export function playFountainSplashSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  ;[290, 420, 560, 490].forEach((f, i) => {
    const t = now + i * 0.06
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f, t)
    osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.1)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.13, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
    osc.connect(gain)
    gain.connect(out)
    osc.start(t)
    osc.stop(t + 0.16)
  })
}

/** Crisp double-click camera shutter sound for Postcard snapshots. */
export function playShutterSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const buf = createPinkNoiseBuffer(ctx, 0.12)
  ;[0, 0.055].forEach((off, i) => {
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = i === 0 ? 1800 : 1200
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now + off)
    gain.gain.exponentialRampToValueAtTime(0.28, now + off + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.045)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    src.start(now + off)
    src.stop(now + off + 0.05)
  })
}

/** Playful sweeping whoosh + sparkling glissando for launching down the Rainbow Slide. */
export function playSlideSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const buf = createPinkNoiseBuffer(ctx, 1.8)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(420, now)
  filter.frequency.exponentialRampToValueAtTime(1450, now + 0.7)
  filter.frequency.exponentialRampToValueAtTime(640, now + 1.6)
  filter.Q.value = 1.2
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.14)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  src.start(now)
  src.stop(now + 1.7)

  const notes = [1046.5, 987.77, 880, 783.99, 659.25, 587.33, 523.25]
  notes.forEach((f, i) => {
    const t = now + 0.06 + i * 0.085
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f, t)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
    osc.connect(g)
    g.connect(out)
    osc.start(t)
    osc.stop(t + 0.3)
  })
}

/** Warm resonant brass wish bell ring at Cherry Summit. */
export function playSummitBellSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const partials = [
    { f: 587.33, a: 0.22, d: 1.5 },
    { f: 1174.66, a: 0.11, d: 1.1 },
    { f: 1760, a: 0.06, d: 0.8 },
    { f: 2349.32, a: 0.035, d: 0.55 },
  ]
  for (const p of partials) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(p.f, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(p.a, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + p.d)
    osc.connect(gain)
    gain.connect(out)
    osc.start(now)
    osc.stop(now + p.d + 0.05)
  }
}

/** Bright double school-bell chime for Cupcake Academy. */
export function playSchoolBellSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  ;[0, 0.22].forEach((off, idx) => {
    const base = idx === 0 ? 783.99 : 659.25
    ;[base, base * 2].forEach((f, h) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f, now + off)
      gain.gain.setValueAtTime(0.0001, now + off)
      gain.gain.exponentialRampToValueAtTime(h === 0 ? 0.16 : 0.06, now + off + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.55)
      osc.connect(gain)
      gain.connect(out)
      osc.start(now + off)
      osc.stop(now + off + 0.58)
    })
  })
}

/** Friendly warm brass ship horn when boarding a harbour galleon. */
export function playShipHornSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  for (const f of [196, 246.94, 293.66]) {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f * 0.97, now)
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.09)
    filter.type = 'lowpass'
    filter.frequency.value = 680
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.08)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    osc.start(now)
    osc.stop(now + 0.65)
  }
}

/** Soft cozy poof + warm chime for the Gingerbread Bakery chimney. */
export function playChimneyPuffSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const buf = createPinkNoiseBuffer(ctx, 0.35)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(700, now)
  filter.frequency.exponentialRampToValueAtTime(220, now + 0.3)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.03)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  src.start(now)
  src.stop(now + 0.34)
}

/** Subtle brass detent click when panning the summit lookout telescope. */
export function playTelescopeClickSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(620, now)
  osc.frequency.exponentialRampToValueAtTime(280, now + 0.045)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)
  osc.connect(gain)
  gain.connect(out)
  osc.start(now)
  osc.stop(now + 0.055)
}

/** Gentle crystalline chime when entering the summit lookout telescope. */
export function playTelescopeChimeSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime
  ;[587.33, 880, 1174.66].forEach((f, i) => {
    const t = now + i * 0.05
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.09, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    osc.connect(gain)
    gain.connect(out)
    osc.start(t)
    osc.stop(t + 0.35)
  })
}

/** Airy rising sparkle + soft lift whoosh when launching an Express Sugar-Glide. */
export function playGlideLaunchSound() {
  const audio = getAudioOutput()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime

  const buf = createPinkNoiseBuffer(ctx, 0.95)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(360, now)
  filter.frequency.exponentialRampToValueAtTime(1580, now + 0.34)
  filter.frequency.exponentialRampToValueAtTime(820, now + 0.85)
  filter.Q.value = 1.0
  const windGain = ctx.createGain()
  windGain.gain.setValueAtTime(0.0001, now)
  windGain.gain.exponentialRampToValueAtTime(0.18, now + 0.1)
  windGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.88)
  src.connect(filter)
  filter.connect(windGain)
  windGain.connect(out)
  src.start(now)
  src.stop(now + 0.92)

  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
  notes.forEach((f, i) => {
    const t = now + i * 0.045
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36)
    osc.connect(gain)
    gain.connect(out)
    osc.start(t)
    osc.stop(t + 0.38)
  })
}

export { updateChocoAmbience, stopChocoAmbience, type AmbienceContext } from './chocoSoundscape'
