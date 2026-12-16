import { getAudioOutput } from '../../audio/audioEngine'
import type { CharacterSurface } from './characterState'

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
