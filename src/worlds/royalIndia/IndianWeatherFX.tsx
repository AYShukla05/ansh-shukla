import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  type InstancedMesh,
  Object3D,
  type Points,
  Quaternion,
  Vector3,
} from 'three'
import { elephantState } from './elephantState'
import { POOL_CENTER, POOL_WATER_Y } from './islandConfig'
import { playFireworkSound } from './royalAudio'
import { useRoyalStore } from './royalStore'

const dummy = new Object3D()
const dirVec = new Vector3()
const upVec = new Vector3(0, 1, 0)
const zAxisVec = new Vector3(0, 0, 1)
const spinQuat = new Quaternion()

function seededRand(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Organic wispy dry gulal powder cloud texture (pure white RGB, feathered stippled alpha). */
function createGulalPuffTexture(): CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const rand = seededRand(4207)
  ctx.clearRect(0, 0, size, size)

  // Irregular multi-lobe soft cloud core (no circular rim!)
  const lobes = 14
  for (let i = 0; i < lobes; i++) {
    const ang = (i / lobes) * Math.PI * 2 + (rand() - 0.5) * 0.45
    const dist = 6 + rand() * 20
    const lx = size / 2 + Math.cos(ang) * dist
    const ly = size / 2 + Math.sin(ang) * dist
    const lr = 16 + rand() * 22
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr)
    g.addColorStop(0.0, 'rgba(255,255,255,0.22)')
    g.addColorStop(0.45, 'rgba(255,255,255,0.12)')
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(lx, ly, lr, 0, Math.PI * 2)
    ctx.fill()
  }

  // Central dense dusty billow
  const core = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.34)
  core.addColorStop(0.0, 'rgba(255,255,255,0.52)')
  core.addColorStop(0.55, 'rgba(255,255,255,0.22)')
  core.addColorStop(1.0, 'rgba(255,255,255,0.0)')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2)
  ctx.fill()

  // Fine chalky powder grain & dispersing specks around the plume
  for (let i = 0; i < 620; i++) {
    const ang = rand() * Math.PI * 2
    const r = Math.pow(rand(), 0.72) * (size * 0.46)
    const px = size / 2 + Math.cos(ang) * r
    const py = size / 2 + Math.sin(ang) * r
    const falloff = Math.max(0, 1 - r / (size * 0.48))
    const pr = 0.7 + rand() * 2.1
    ctx.fillStyle = `rgba(255,255,255,${(0.14 + rand() * 0.42) * falloff})`
    ctx.beginPath()
    ctx.arc(px, py, pr, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

/** Organic scattered gulal ground-splatter texture with feathered dusty rim & micro-grains. */
function createGulalSplatterTexture(): CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const rand = seededRand(8819)
  ctx.clearRect(0, 0, size, size)

  // Overlapping soft asymmetric powder drifts
  for (let i = 0; i < 18; i++) {
    const ang = rand() * Math.PI * 2
    const dist = rand() * 24
    const x = size / 2 + Math.cos(ang) * dist
    const y = size / 2 + Math.sin(ang) * dist
    const rad = 10 + rand() * 22
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0.0, 'rgba(255,255,255,0.48)')
    g.addColorStop(0.55, 'rgba(255,255,255,0.18)')
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }

  // Dense dry-sand pigment speckles across the smear & trailing dust outward
  for (let i = 0; i < 1200; i++) {
    const ang = rand() * Math.PI * 2
    const r = Math.pow(rand(), 0.78) * (size * 0.47)
    const x = size / 2 + Math.cos(ang) * r
    const y = size / 2 + Math.sin(ang) * r
    const edge = Math.max(0, 1 - r / (size * 0.48))
    const pr = 0.55 + rand() * (r < 22 ? 2.2 : 1.45)
    ctx.fillStyle = `rgba(255,255,255,${(0.18 + rand() * 0.65) * edge})`
    ctx.beginPath()
    ctx.arc(x, y, pr, 0, Math.PI * 2)
    ctx.fill()
  }

  // Scattered radial powder streaks from tossed handfuls
  for (let s = 0; s < 9; s++) {
    const ang = (s / 9) * Math.PI * 2 + (rand() - 0.5) * 0.5
    const len = 24 + rand() * 28
    for (let k = 0; k < 24; k++) {
      const u = k / 24
      const jitter = (rand() - 0.5) * (5 + u * 12)
      const px = size / 2 + Math.cos(ang) * (u * len) - Math.sin(ang) * jitter
      const py = size / 2 + Math.sin(ang) * (u * len) + Math.cos(ang) * jitter
      ctx.fillStyle = `rgba(255,255,255,${(1 - u) * (0.28 + rand() * 0.35)})`
      ctx.beginPath()
      ctx.arc(px, py, 0.7 + rand() * 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

/** Tiny soft pigment speck texture for fine airborne gulal dust points. */
function createGulalGrainTexture(): CanvasTexture {
  const size = 32
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 15)
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)')
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

interface RocketSpec {
  x: number
  z: number
  peakY: number
  color: string
  innerColor: string
  phase: number
  period: number
}

const DIWALI_ROCKETS: readonly RocketSpec[] = [
  { x: -32, z: -48, peakY: 42, color: '#fde047', innerColor: '#fffbeb', phase: 0.0, period: 3.8 },
  { x: 32, z: -46, peakY: 44, color: '#fb7185', innerColor: '#fef08a', phase: 0.22, period: 4.1 },
  { x: 0, z: -112, peakY: 58, color: '#22d3ee', innerColor: '#f8fafc', phase: 0.44, period: 3.7 },
  { x: -52, z: -16, peakY: 46, color: '#fb923c', innerColor: '#fef9c3', phase: 0.64, period: 4.3 },
  { x: 50, z: 18, peakY: 48, color: '#e879f9', innerColor: '#fdf4ff', phase: 0.82, period: 4.0 },
  { x: -40, z: 12, peakY: 38, color: '#34d399', innerColor: '#fef08a', phase: 0.14, period: 3.9 },
  { x: 38, z: 10, peakY: 40, color: '#facc15', innerColor: '#ffffff', phase: 0.36, period: 4.2 },
  { x: -24, z: -78, peakY: 52, color: '#f472b6', innerColor: '#fef08a', phase: 0.54, period: 4.0 },
  { x: 24, z: -80, peakY: 54, color: '#22d3ee', innerColor: '#fef3c7', phase: 0.72, period: 3.8 },
  { x: 18, z: 86, peakY: 50, color: '#fb923c', innerColor: '#fff7ed', phase: 0.91, period: 4.4 },
]

const HOLI_HEX = ['#ec4899', '#f59e0b', '#06b6d4', '#facc15', '#a855f7', '#f43f5e', '#84cc16'] as const

interface CelebrantPair {
  cx: number
  cz: number
  yaw: number
  pA: [number, number]
  pB: [number, number]
  colorA: string
  colorB: string
  waterColor: string
}

const HOLI_CLUSTERS: readonly CelebrantPair[] = [
  {
    cx: -6.2,
    cz: 52,
    yaw: 0.25,
    pA: [-1.5, 0.2],
    pB: [1.5, -0.2],
    colorA: '#ec4899',
    colorB: '#f59e0b',
    waterColor: '#06b6d4',
  },
  {
    cx: 6.2,
    cz: 51,
    yaw: -0.3,
    pA: [-1.5, -0.2],
    pB: [1.5, 0.2],
    colorA: '#06b6d4',
    colorB: '#a855f7',
    waterColor: '#ec4899',
  },
  {
    cx: -12.6,
    cz: 16.5,
    yaw: 0.8,
    pA: [-1.45, 0.15],
    pB: [1.45, -0.15],
    colorA: '#f43f5e',
    colorB: '#facc15',
    waterColor: '#22d3ee',
  },
  {
    cx: 12.6,
    cz: -13.5,
    yaw: -0.6,
    pA: [-1.45, -0.1],
    pB: [1.45, 0.1],
    colorA: '#84cc16',
    colorB: '#ec4899',
    waterColor: '#f59e0b',
  },
]

interface DiyaPos {
  x: number
  y: number
  z: number
  phase: number
}

function buildDiyaLayout(): DiyaPos[] {
  const pts: DiyaPos[] = []
  let k = 0
  const add = (x: number, y: number, z: number) => {
    pts.push({ x, y, z, phase: k * 1.37 })
    k++
  }

  // 1. Central arrival promenade double rows leading up toward the Lotus Pool
  for (let z = 24; z <= 70; z += 2.6) {
    add(-7.8, 0.08, z)
    add(7.8, 0.08, z)
  }

  // 2. Soft circular ring of diyas framing the central Golden Sun-Chariot courtyard
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    add(POOL_CENTER[0] + Math.cos(a) * 11.2, 0.14, POOL_CENTER[1] + Math.sin(a) * 11.2)
  }

  // 3. Circular rings framing both Grand Rangoli Festival Plazas
  for (const cz of [56, -34]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      add(Math.cos(a) * 5.8, 0.09, cz + Math.sin(a) * 5.8)
    }
  }

  // 4. Northern arrival terrace flanking steps toward Kedarnath
  for (let x = -13; x <= 13; x += 2.6) {
    if (Math.abs(x) < 2.2) continue
    add(x, 0.09, -40)
  }

  return pts
}

/**
 * Mood-reactive authentic Indian atmospheric weather & festival celebration layer:
 * - morning/sunset: gently drifting marigold petals across the courtyard
 * - monsoon: slanting silver rain streaks sweeping past India
 * - holi: vibrant street gulal powder carpets & spilled colored sand heaps, joyful animated
 *         celebrant pairs tossing color clouds & pichkari water-jet arcs beside copper water tubs,
 *         swirling ambient color haze & festive sky kites
 * - diwali: dense rows of flickering earthen terracotta clay diyas lining promenades, pool rim &
 *           plazas + 10 continuous multi-layered sky firecrackers (chrysanthemum streak bursts),
 *           6 golden anar fountains & 6 spinning ground chakris
 */
export function IndianWeatherFX({ isEco = false }: { isEco?: boolean }) {
  const petalCount = isEco ? 45 : 110
  const rainCount = isEco ? 140 : 320
  const holiCount = isEco ? 110 : 240
  const anarSparksCount = isEco ? 54 : 108
  const chakriSparksCount = isEco ? 42 : 84
  const trailCount = isEco ? 14 : 24

  const petalsRef = useRef<InstancedMesh>(null)
  const rainRef = useRef<InstancedMesh>(null)
  const holiRef = useRef<InstancedMesh>(null)
  const ambientHoliRef = useRef<InstancedMesh>(null)
  const anarRef = useRef<InstancedMesh>(null)
  const chakriRef = useRef<InstancedMesh>(null)
  const diyaBowlRef = useRef<InstancedMesh>(null)
  const diyaFlameRef = useRef<InstancedMesh>(null)
  const diyaHaloRef = useRef<InstancedMesh>(null)
  const anarGlowRef = useRef<Group>(null)
  const chakriGlowRef = useRef<Group>(null)
  const poolGlowRef = useRef<Group>(null)
  const holiTrailRef = useRef<InstancedMesh>(null)
  const kitesRef = useRef<Group>(null)
  const rocketGroupRef = useRef<Group>(null)
  const celebrantGroupRef = useRef<Group>(null)
  const holiCarpetsRef = useRef<Group>(null)
  const anarPotsRef = useRef<Group>(null)
  const holiDustRef = useRef<Points>(null)
  const lastPopCycleRef = useRef<number[]>(DIWALI_ROCKETS.map(() => -1))

  const glowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const ctx = c.getContext('2d')!
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0.0, 'rgba(255, 244, 190, 1.0)')
    grad.addColorStop(0.28, 'rgba(255, 192, 74, 0.72)')
    grad.addColorStop(0.62, 'rgba(249, 115, 22, 0.24)')
    grad.addColorStop(1.0, 'rgba(249, 115, 22, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    const tex = new CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  const shadowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const ctx = c.getContext('2d')!
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.78)')
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.34)')
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    const tex = new CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  const gulalPuffTex = useMemo(() => createGulalPuffTexture(), [])
  const gulalSplatterTex = useMemo(() => createGulalSplatterTexture(), [])
  const gulalGrainTex = useMemo(() => createGulalGrainTexture(), [])

  const holiDustCount = isEco ? 220 : 560
  const { holiDustGeom, holiDustBase } = useMemo(() => {
    const positions = new Float32Array(holiDustCount * 3)
    const colors = new Float32Array(holiDustCount * 3)
    const base = new Float32Array(holiDustCount * 4) // x, y, z, phase
    const rand = seededRand(1337)
    const palette = [
      new Color('#ec4899'),
      new Color('#f59e0b'),
      new Color('#06b6d4'),
      new Color('#facc15'),
      new Color('#a855f7'),
      new Color('#f43f5e'),
      new Color('#84cc16'),
    ]
    for (let i = 0; i < holiDustCount; i++) {
      // Bias pigment dust thickly around the arrival plaza, pool courtyard & north rangoli
      const zone = rand()
      let bx = 0
      let bz = 0
      if (zone < 0.45) {
        bx = (rand() - 0.5) * 34
        bz = 26 + rand() * 42
      } else if (zone < 0.78) {
        bx = (rand() - 0.5) * 44
        bz = -24 + rand() * 52
      } else {
        bx = (rand() - 0.5) * 38
        bz = -50 + rand() * 28
      }
      const by = 0.8 + rand() * 14.5
      positions[i * 3] = bx
      positions[i * 3 + 1] = by
      positions[i * 3 + 2] = bz
      base[i * 4] = bx
      base[i * 4 + 1] = by
      base[i * 4 + 2] = bz
      base[i * 4 + 3] = rand() * Math.PI * 2
      const col = palette[i % palette.length]
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
    }
    const geom = new BufferGeometry()
    geom.setAttribute('position', new BufferAttribute(positions, 3))
    geom.setAttribute('color', new BufferAttribute(colors, 3))
    return { holiDustGeom: geom, holiDustBase: base }
  }, [holiDustCount])

  useEffect(() => {
    return () => {
      glowTex.dispose()
      shadowTex.dispose()
      gulalPuffTex.dispose()
      gulalSplatterTex.dispose()
      gulalGrainTex.dispose()
      holiDustGeom.dispose()
    }
  }, [glowTex, shadowTex, gulalPuffTex, gulalSplatterTex, gulalGrainTex, holiDustGeom])

  const diyaLayout = useMemo(() => buildDiyaLayout(), [])

  const anarPositions: readonly [number, number][] = useMemo(
    () => [
      [-9.8, 52],
      [9.8, 52],
      [-9.8, 40],
      [9.8, 40],
      [-9.8, 64],
      [9.8, 64],
    ],
    [],
  )

  const chakriPositions: readonly [number, number][] = useMemo(
    () => [
      [-6.2, 46],
      [6.2, 46],
      [-6.8, 58],
      [6.8, 58],
      [-6.2, 34],
      [6.2, 34],
    ],
    [],
  )

  const trailDataRef = useRef(
    Array.from({ length: trailCount }, () => ({ x: 0, y: -20, z: 0, life: 0, colorIdx: 0 })),
  )
  const trailCursorRef = useRef(0)
  const trailTimerRef = useRef(0)

  const holiAgeRef = useRef(-1)
  const lastHoliTriggerRef = useRef(0)
  const fwAgeRef = useRef(-1)
  const lastFwTriggerRef = useRef(0)

  const petalSeeds = useMemo(
    () =>
      Array.from({ length: petalCount }, (_, i) => {
        const s = (i * 9301 + 49297) % 233280
        const r = s / 233280
        return {
          x: ((i * 37.3) % 140) - 70,
          y: 2 + ((i * 19.7) % 26),
          z: ((i * 53.1) % 140) - 70,
          speed: 0.9 + r * 1.1,
          phase: i * 0.7,
        }
      }),
    [petalCount],
  )

  const rainSeeds = useMemo(
    () =>
      Array.from({ length: rainCount }, (_, i) => ({
        x: ((i * 41.7) % 170) - 85,
        y: (i * 7.3) % 52,
        z: ((i * 29.3) % 170) - 85,
        speed: 34 + (i % 7) * 3.5,
      })),
    [rainCount],
  )

  const holiSeeds = useMemo(
    () =>
      Array.from({ length: holiCount }, (_, i) => {
        const ang = (i * 2.39996) % (Math.PI * 2)
        const rad = 0.6 + (i % 13) * 0.6
        const speed = 4.2 + (i % 9) * 0.88
        const centerZ = i % 2 === 0 ? 56 : -34
        return {
          ox: Math.cos(ang) * rad,
          oz: centerZ + Math.sin(ang) * rad,
          vx: Math.cos(ang) * speed,
          vy: 9.0 + (i % 7) * 1.4,
          vz: Math.sin(ang) * speed,
          spin: (i % 5) * 0.55 + 0.6,
          colorIdx: (Math.floor(i / 2) + (i % 2) * 3) % 6,
          sizeMul: 0.72 + ((i * 7) % 5) * 0.14,
        }
      }),
    [holiCount],
  )

  const ambientHoliSeeds = useMemo(
    () =>
      Array.from({ length: isEco ? 70 : 145 }, (_, i) => ({
        x: ((i * 31.7) % 110) - 55,
        y: 1.5 + ((i * 11.3) % 20),
        z: ((i * 43.1) % 120) - 42,
        speed: 1.05 + (i % 5) * 0.28,
        phase: i * 0.9,
        colorIdx: i % 6,
      })),
    [isEco],
  )

  // Street & plaza gulal carpets + spilled colored sand heaps tucked naturally around celebrants & edges
  const holiCarpets = useMemo(
    () => [
      // Arrival promenade splashes flanking the grand rangolis
      { x: -6.4, z: 54, r: 3.1, c: '#ec4899' },
      { x: 6.2, z: 52, r: 2.9, c: '#facc15' },
      { x: -5.2, z: 48, r: 2.7, c: '#06b6d4' },
      { x: 5.5, z: 46, r: 2.8, c: '#a855f7' },
      { x: -6.8, z: 60, r: 2.5, c: '#f59e0b' },
      { x: 6.6, z: 59, r: 2.6, c: '#f43f5e' },
      { x: -5.6, z: 35, r: 2.7, c: '#84cc16' },
      { x: 4.8, z: 32, r: 2.9, c: '#ec4899' },
      { x: -2.4, z: 27.5, r: 2.4, c: '#facc15' },
      { x: 2.6, z: 28, r: 2.3, c: '#06b6d4' },
      // Poolside terrace smears
      { x: -12.6, z: 16.5, r: 3.3, c: '#f43f5e' },
      { x: -11.4, z: 11.5, r: 2.4, c: '#06b6d4' },
      { x: 12.2, z: 14.0, r: 2.8, c: '#f59e0b' },
      { x: 12.6, z: -13.5, r: 3.4, c: '#84cc16' },
      { x: 10.8, z: -8.5, r: 2.5, c: '#ec4899' },
      // Northern Kedarnath approach court
      { x: -5.2, z: -32, r: 2.9, c: '#a855f7' },
      { x: 5.0, z: -35, r: 2.8, c: '#f59e0b' },
      { x: -2.0, z: -38.5, r: 2.4, c: '#06b6d4' },
      { x: -6.2, z: -28, r: 2.2, c: '#ec4899' },
    ],
    [],
  )

  const petalColors = useMemo(
    () => [new Color('#f59e0b'), new Color('#ea580c'), new Color('#fbbf24'), new Color('#f472b6')],
    [],
  )
  const holiColors = useMemo(
    () => [
      new Color('#ec4899'),
      new Color('#f59e0b'),
      new Color('#06b6d4'),
      new Color('#facc15'),
      new Color('#a855f7'),
      new Color('#f43f5e'),
    ],
    [],
  )

  // Precomputed spherical chrysanthemum burst directions + needle orientations
  const sparkStreaks = useMemo(() => {
    const items: { dir: [number, number, number]; quat: Quaternion }[] = []
    const n = 28
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    for (let k = 0; k < n; k++) {
      const y = 1 - (k / (n - 1)) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = goldenAngle * k
      const dx = Math.cos(theta) * r
      const dz = Math.sin(theta) * r
      dirVec.set(dx, y, dz).normalize()
      const q = new Quaternion().setFromUnitVectors(upVec, dirVec)
      items.push({ dir: [dx, y, dz], quat: q })
    }
    return items
  }, [])

  useEffect(() => {
    const pMesh = petalsRef.current
    if (pMesh) {
      for (let i = 0; i < petalCount; i++) {
        pMesh.setColorAt(i, petalColors[i % petalColors.length])
      }
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true
    }
    const mesh = holiRef.current
    if (mesh) {
      for (let i = 0; i < holiCount; i++) {
        dummy.position.set(0, -100, 0)
        dummy.scale.set(0.001, 0.001, 0.001)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.setColorAt(i, holiColors[holiSeeds[i].colorIdx])
      }
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.visible = false
    }
    const ambMesh = ambientHoliRef.current
    if (ambMesh) {
      for (let i = 0; i < ambientHoliSeeds.length; i++) {
        ambMesh.setColorAt(i, holiColors[ambientHoliSeeds[i].colorIdx])
      }
      if (ambMesh.instanceColor) ambMesh.instanceColor.needsUpdate = true
    }
    const trailMesh = holiTrailRef.current
    if (trailMesh) {
      for (let i = 0; i < trailCount; i++) {
        trailMesh.setColorAt(i, holiColors[i % holiColors.length])
      }
      if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true
    }
    // Initialize static terracotta clay diya saucer positions once
    const bowls = diyaBowlRef.current
    if (bowls) {
      for (let i = 0; i < diyaLayout.length; i++) {
        const d = diyaLayout[i]
        dummy.position.set(d.x, d.y, d.z)
        dummy.rotation.set(0, d.phase, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        bowls.setMatrixAt(i, dummy.matrix)
      }
      bowls.instanceMatrix.needsUpdate = true
      bowls.computeBoundingSphere()
    }
    diyaFlameRef.current?.computeBoundingSphere()
    diyaHaloRef.current?.computeBoundingSphere()
  }, [petalCount, petalColors, holiCount, holiColors, holiSeeds, ambientHoliSeeds, trailCount, diyaLayout])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const store = useRoyalStore.getState()
    const mood = store.weatherMood

    if (store.holiTrigger !== lastHoliTriggerRef.current) {
      lastHoliTriggerRef.current = store.holiTrigger
      if (store.holiTrigger > 0) holiAgeRef.current = 0
    }
    if (store.fireworksTrigger !== lastFwTriggerRef.current) {
      lastFwTriggerRef.current = store.fireworksTrigger
      if (store.fireworksTrigger > 0) fwAgeRef.current = 0
    }

    // 1. Marigold & lotus petals (morning / sunset)
    if (petalsRef.current) {
      const showPetals = mood === 'morning' || mood === 'sunset'
      petalsRef.current.visible = showPetals
      if (showPetals) {
        for (let i = 0; i < petalCount; i++) {
          const p = petalSeeds[i]
          const y = (((p.y - t * p.speed) % 28) + 28) % 28 + 1.5
          const x = p.x + Math.sin(t * 0.8 + p.phase) * 3.2
          const z = p.z + Math.cos(t * 0.65 + p.phase) * 2.4
          dummy.position.set(x, y, z)
          dummy.rotation.set(t * 1.4 + p.phase, t * 0.9, p.phase)
          dummy.scale.set(0.32, 0.08, 0.22)
          dummy.updateMatrix()
          petalsRef.current.setMatrixAt(i, dummy.matrix)
        }
        petalsRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 2. Slanting Monsoon Rain
    if (rainRef.current) {
      const showRain = mood === 'monsoon'
      rainRef.current.visible = showRain
      if (showRain) {
        for (let i = 0; i < rainCount; i++) {
          const r = rainSeeds[i]
          const y = (((r.y - t * r.speed) % 52) + 52) % 52
          const x = r.x - (52 - y) * 0.14
          dummy.position.set(x, y, r.z)
          dummy.rotation.set(0, 0, -0.14)
          dummy.scale.set(0.06, 2.3, 0.06)
          dummy.updateMatrix()
          rainRef.current.setMatrixAt(i, dummy.matrix)
        }
        rainRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 3. Diwali Flickering Earthen Terracotta Clay Diyas (dominant ground illumination!)
    const showDiyas = mood === 'diwali'
    if (diyaBowlRef.current) diyaBowlRef.current.visible = showDiyas
    if (diyaHaloRef.current) diyaHaloRef.current.visible = showDiyas
    if (diyaFlameRef.current) {
      diyaFlameRef.current.visible = showDiyas
      if (showDiyas) {
        for (let i = 0; i < diyaLayout.length; i++) {
          const d = diyaLayout[i]
          const flicker = 0.85 + Math.sin(t * 9.5 + d.phase) * 0.16 + Math.cos(t * 14.3 + d.phase * 1.7) * 0.1
          dummy.position.set(d.x, d.y + 0.2 + (flicker - 0.85) * 0.08, d.z)
          dummy.rotation.set(Math.sin(t * 6.5 + d.phase) * 0.12, 0, Math.cos(t * 5.8 + d.phase) * 0.12)
          dummy.scale.set(0.14 * flicker, 0.3 * flicker, 0.14 * flicker)
          dummy.updateMatrix()
          diyaFlameRef.current.setMatrixAt(i, dummy.matrix)

          if (diyaHaloRef.current) {
            dummy.position.set(d.x, d.y + 0.035, d.z)
            dummy.rotation.set(-Math.PI / 2, 0, 0)
            const hScale = 1.15 * (0.86 + flicker * 0.24)
            dummy.scale.set(hScale, hScale, 1)
            dummy.updateMatrix()
            diyaHaloRef.current.setMatrixAt(i, dummy.matrix)
          }
        }
        diyaFlameRef.current.instanceMatrix.needsUpdate = true
        if (diyaHaloRef.current) diyaHaloRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 4. Holi Gulal Ground Carpets, Celebrant Pairs throwing color & Pichkari water arcs
    const isHoli = mood === 'holi'
    if (holiCarpetsRef.current) holiCarpetsRef.current.visible = isHoli
    if (celebrantGroupRef.current) {
      celebrantGroupRef.current.visible = isHoli
      if (isHoli) {
        celebrantGroupRef.current.children.forEach((grp, idx) => {
          // Each cluster children: [personA, personB, tossCloudA, tossCloudB, waterJetArc, tub]
          const personA = grp.children[0]
          const personB = grp.children[1]
          const cloudA = grp.children[2]
          const cloudB = grp.children[3]
          const jet = grp.children[4]
          const cyc = (t * 0.9 + idx * 0.41) % 1

          if (personA) {
            personA.position.y = Math.abs(Math.sin(t * 4.2 + idx)) * 0.16
            // Swing throwing arm child (index 3)
            const armA = personA.children[3]
            if (armA) armA.rotation.z = -0.6 - Math.sin(t * 5.2 + idx) * 0.75
          }
          if (personB) {
            personB.position.y = Math.abs(Math.cos(t * 4.5 + idx)) * 0.16
            const armB = personB.children[3]
            if (armB) armB.rotation.z = 0.6 + Math.cos(t * 5.0 + idx) * 0.75
          }
          // Arcing gulal powder puff tossed from A -> B
          if (cloudA) {
            const p = (cyc + 0.0) % 1
            cloudA.position.set(-1.1 + p * 2.3, 1.55 + Math.sin(p * Math.PI) * 1.18, 0.12)
            const sc = 0.65 + p * 1.65
            cloudA.scale.set(sc, sc * 0.88, sc)
          }
          // Arcing gulal powder puff tossed from B -> A
          if (cloudB) {
            const p = (cyc + 0.5) % 1
            cloudB.position.set(1.1 - p * 2.3, 1.55 + Math.sin(p * Math.PI) * 1.12, -0.12)
            const sc = 0.65 + p * 1.65
            cloudB.scale.set(sc, sc * 0.88, sc)
          }
          // Pulsing shimmering pichkari colored water jet arc
          if (jet) {
            const pulse = 0.65 + 0.45 * Math.sin(t * 7.0 + idx * 2.1)
            jet.scale.set(1, pulse, pulse)
            jet.visible = Math.sin(t * 2.4 + idx * 1.5) > -0.45
          }
        })
      }
    }

    // 4b. Interactive Holi Gulal Powder Burst around the Rangoli Plazas (billboarded soft puffs)
    if (holiRef.current) {
      if (!isHoli) {
        holiAgeRef.current = -1
        holiRef.current.visible = false
      } else {
        const age = holiAgeRef.current
        const active = age >= 0 && age < 6.5
        holiRef.current.visible = active
        if (active) {
          holiAgeRef.current += dt
          const drag = 1 - Math.exp(-(age + 0.12) * 1.25)
          const fade = age < 4.0 ? 1 : Math.max(0, 1 - (age - 4.0) / 2.5)
          for (let i = 0; i < holiCount; i++) {
            const p = holiSeeds[i]
            const y = Math.max(0.8, 1.8 + p.vy * drag - age * age * 0.28)
            dummy.position.set(p.ox + p.vx * drag, y, p.oz + p.vz * drag)
            spinQuat.setFromAxisAngle(zAxisVec, t * p.spin * 0.35 + i)
            dummy.quaternion.copy(state.camera.quaternion).multiply(spinQuat)
            const s = (1.1 + drag * 2.15) * p.sizeMul * fade
            dummy.scale.set(s * 1.15, s * 0.92, 1)
            dummy.updateMatrix()
            holiRef.current.setMatrixAt(i, dummy.matrix)
          }
          holiRef.current.instanceMatrix.needsUpdate = true
        } else if (age >= 6.5) {
          holiAgeRef.current = -1
        }
      }
    }

    // 4c. Ambient swirling Holi gulal powder clouds (billboarded soft puffs, no round balls!)
    if (ambientHoliRef.current) {
      ambientHoliRef.current.visible = isHoli
      if (isHoli) {
        for (let i = 0; i < ambientHoliSeeds.length; i++) {
          const s = ambientHoliSeeds[i]
          const y = (((s.y + Math.sin(t * 0.65 + s.phase) * 2.2) % 21) + 21) % 21 + 1.1
          const x = s.x + Math.sin(t * 0.42 * s.speed + s.phase) * 6.5
          const z = s.z + Math.cos(t * 0.36 * s.speed + s.phase) * 5.2
          const puff = 1.65 + Math.sin(t * 1.4 + s.phase) * 0.42
          dummy.position.set(x, y, z)
          spinQuat.setFromAxisAngle(zAxisVec, t * 0.16 + s.phase)
          dummy.quaternion.copy(state.camera.quaternion).multiply(spinQuat)
          dummy.scale.set(puff * 1.35, puff * 0.95, 1)
          dummy.updateMatrix()
          ambientHoliRef.current.setMatrixAt(i, dummy.matrix)
        }
        ambientHoliRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 4d. Fine drifting airborne gulal pigment dust specks
    if (holiDustRef.current) {
      holiDustRef.current.visible = isHoli
      if (isHoli) {
        const posAttr = holiDustGeom.getAttribute('position') as BufferAttribute
        const arr = posAttr.array as Float32Array
        for (let i = 0; i < holiDustCount; i++) {
          const bx = holiDustBase[i * 4]
          const by = holiDustBase[i * 4 + 1]
          const bz = holiDustBase[i * 4 + 2]
          const ph = holiDustBase[i * 4 + 3]
          arr[i * 3] = bx + Math.sin(t * 0.55 + ph) * 2.6
          arr[i * 3 + 1] = ((by + t * 0.42 + Math.sin(t * 0.9 + ph) * 0.9) % 15) + 0.5
          arr[i * 3 + 2] = bz + Math.cos(t * 0.48 + ph) * 2.2
        }
        posAttr.needsUpdate = true
      }
    }
    if (kitesRef.current) {
      kitesRef.current.visible = isHoli
      if (isHoli) {
        kitesRef.current.children.forEach((kite, idx) => {
          const a = t * 0.22 + idx * 1.2
          kite.position.x = Math.sin(a) * (28 + idx * 8)
          kite.position.y = 32 + idx * 4.5 + Math.sin(t * 1.4 + idx) * 2.8
          kite.position.z = -18 - idx * 12 + Math.cos(a * 0.7) * 14
          kite.rotation.z = Math.sin(t * 2.2 + idx) * 0.24
          kite.rotation.y = Math.cos(a) * 0.45
        })
      }
    }

    // 5. Diwali Multi-Stage Rising Rockets & Crisp Chrysanthemum Streak Bursts
    const fwAge = fwAgeRef.current
    const manualActive = fwAge >= 0 && fwAge < 10.0
    if (manualActive) fwAgeRef.current += dt
    else if (fwAge >= 10.0) fwAgeRef.current = -1
    const showBursts = mood === 'diwali' || manualActive

    if (rocketGroupRef.current) {
      rocketGroupRef.current.visible = showBursts
      if (showBursts) {
        DIWALI_ROCKETS.forEach((rk, idx) => {
          const grp = rocketGroupRef.current!.children[idx]
          if (!grp) return
          const total = t / rk.period + rk.phase
          const cycleNum = Math.floor(total)
          const cyc = total - cycleNum
          const rocketHead = grp.children[0]
          const bloom = grp.children[1]

          if (cyc < 0.28) {
            // Fast ascending fiery rocket trail
            const u = cyc / 0.28
            const y = 3 + (1 - Math.pow(1 - u, 2)) * (rk.peakY - 3)
            const wobbleX = Math.sin(u * 14 + idx) * 0.65
            rocketHead.visible = true
            rocketHead.position.set(wobbleX, y, 0)
            bloom.visible = false
          } else {
            // Trigger layered crackle sound on alternating bursts in Diwali mood
            if (mood === 'diwali' && cycleNum !== lastPopCycleRef.current[idx]) {
              lastPopCycleRef.current[idx] = cycleNum
              if (idx < 4) playFireworkSound()
            }
            const u = (cyc - 0.28) / 0.72
            const expand = Math.pow(u, 0.46) * 23.5
            const droop = u * u * 7.8
            const fade = Math.max(0, 1 - u * 1.05)
            rocketHead.visible = false
            bloom.visible = fade > 0.04
            bloom.position.set(0, rk.peakY - droop, 0)
            const sc = Math.max(0.01, expand * (0.45 + 0.55 * fade))
            bloom.scale.set(sc, sc, sc)
            bloom.rotation.y += dt * 0.24
          }
        })
      }
    }

    // 6. Golden Diwali Anar Fountain Pots + towering showering spark cones
    if (anarPotsRef.current) anarPotsRef.current.visible = mood === 'diwali'
    if (anarGlowRef.current) {
      anarGlowRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        anarGlowRef.current.children.forEach((child, idx) => {
          const pulse = 0.88 + 0.22 * Math.sin(t * 14.5 + idx * 1.7)
          child.scale.set(pulse, pulse, 1)
        })
      }
    }
    if (chakriGlowRef.current) {
      chakriGlowRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        chakriGlowRef.current.children.forEach((child, idx) => {
          const pulse = 0.9 + 0.2 * Math.cos(t * 17.0 + idx * 2.1)
          child.scale.set(pulse, pulse, 1)
        })
      }
    }
    if (anarRef.current) {
      anarRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        for (let i = 0; i < anarSparksCount; i++) {
          const baseIdx = i % anarPositions.length
          const [ax, az] = anarPositions[baseIdx]
          const localLife = (t * 2.1 + i * 0.14) % 1
          const ang = (i * 2.3999) % (Math.PI * 2)
          const spread = localLife * (1.45 + (i % 4) * 0.36)
          const y = 0.65 + localLife * 6.4 - localLife * localLife * 3.4
          const sc = (1 - localLife) * 0.24 + 0.03
          dummy.position.set(ax + Math.cos(ang) * spread, y, az + Math.sin(ang) * spread)
          dummy.scale.set(sc * 0.6, sc * 2.6, sc * 0.6)
          dummy.rotation.set(0, 0, Math.cos(ang) * 0.32)
          dummy.updateMatrix()
          anarRef.current.setMatrixAt(i, dummy.matrix)
        }
        anarRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 7. Spinning Diwali Ground Chakris (fast crackling sparkler wheels)
    if (chakriRef.current) {
      chakriRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        for (let i = 0; i < chakriSparksCount; i++) {
          const [cx, cz] = chakriPositions[i % chakriPositions.length]
          const spin = t * 12.5 + ((i * 2.399) % (Math.PI * 2))
          const cycle = (t * 2.8 + i * 0.11) % 1
          const r = 0.35 + cycle * 2.95
          const sc = (1 - cycle) * 0.25 + 0.05
          dummy.position.set(cx + Math.cos(spin) * r, 0.2 + cycle * 0.32, cz + Math.sin(spin) * r)
          dummy.scale.set(sc * 2.2, sc * 0.6, sc * 0.6)
          dummy.rotation.set(0, -spin + Math.PI / 2, 0)
          dummy.updateMatrix()
          chakriRef.current.setMatrixAt(i, dummy.matrix)
        }
        chakriRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 8. Shimmering Diwali Firework Reflections rippling across Charbagh Lotus Pool
    if (poolGlowRef.current) {
      poolGlowRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        poolGlowRef.current.children.forEach((child, idx) => {
          const pulse = 0.5 + 0.5 * Math.sin(t * 3.1 + idx * 1.9)
          const s = 0.8 + pulse * 0.95
          child.scale.set(s, s, 1)
          const mesh = child as { material?: { opacity?: number } }
          if (mesh.material && typeof mesh.material.opacity === 'number') {
            mesh.material.opacity = 0.18 + pulse * 0.28
          }
        })
      }
    }

    // 9. Reactive multi-color Holi gulal dust puffs rising behind moving rider
    if (holiTrailRef.current) {
      holiTrailRef.current.visible = isHoli
      if (isHoli) {
        const speed = Math.abs(elephantState.speed)
        trailTimerRef.current += dt
        if (speed > 1.2 && trailTimerRef.current > 0.08) {
          trailTimerRef.current = 0
          const slot = trailDataRef.current[trailCursorRef.current % trailCount]
          trailCursorRef.current++
          slot.x = elephantState.position.x + (Math.random() - 0.5) * 1.9
          slot.y = elephantState.position.y + 0.45
          slot.z = elephantState.position.z + (Math.random() - 0.5) * 1.9
          slot.life = 1.0
        }
        const tArr = trailDataRef.current
        for (let i = 0; i < trailCount; i++) {
          const p = tArr[i]
          if (p.life > 0) {
            p.life = Math.max(0, p.life - dt * 0.85)
            p.y += dt * 1.45
            const s = (1.35 - p.life * 0.45) * 1.85 * p.life
            dummy.position.set(p.x, p.y, p.z)
            spinQuat.setFromAxisAngle(zAxisVec, i * 1.7 + p.life * 1.4)
            dummy.quaternion.copy(state.camera.quaternion).multiply(spinQuat)
            dummy.scale.set(s * 1.2, s * 0.95, 1)
          } else {
            dummy.position.set(0, -40, 0)
            dummy.scale.set(0.001, 0.001, 0.001)
          }
          dummy.updateMatrix()
          holiTrailRef.current.setMatrixAt(i, dummy.matrix)
        }
        holiTrailRef.current.instanceMatrix.needsUpdate = true
      }
    }
  })

  return (
    <group>
      {/* Drifting marigold/lotus petals */}
      <instancedMesh ref={petalsRef} args={[undefined, undefined, petalCount]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>

      {/* Slanting silver monsoon rain */}
      <instancedMesh ref={rainRef} args={[undefined, undefined, rainCount]} visible={false} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#cde7f5" transparent opacity={0.48} depthWrite={false} />
      </instancedMesh>

      {/* Dense rows of authentic earthen terracotta clay diyas lining promenades, pool rim & plazas */}
      <instancedMesh ref={diyaBowlRef} args={[undefined, undefined, diyaLayout.length]} visible={false} frustumCulled={false}>
        <cylinderGeometry args={[0.26, 0.14, 0.18, 9]} />
        <meshStandardMaterial color="#b45309" roughness={0.84} />
      </instancedMesh>
      <instancedMesh ref={diyaFlameRef} args={[undefined, undefined, diyaLayout.length]} visible={false} frustumCulled={false}>
        <coneGeometry args={[0.9, 2.0, 6]} />
        <meshBasicMaterial color="#fde047" blending={AdditiveBlending} transparent opacity={0.96} depthWrite={false} />
      </instancedMesh>
      {/* Soft warm additive light pools directly beneath each clay diya */}
      <instancedMesh ref={diyaHaloRef} args={[undefined, undefined, diyaLayout.length]} visible={false} frustumCulled={false}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial
          map={glowTex}
          color="#ffae42"
          blending={AdditiveBlending}
          transparent
          opacity={0.56}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Organic scattered Holi gulal ground smears & soft matte powder mounds (no hard circles!) */}
      <group ref={holiCarpetsRef} visible={false} name="holi-gulal-carpets">
        {holiCarpets.map((hc, i) => (
          <group key={i} position={[hc.x, 0.055, hc.z]}>
            <mesh rotation={[-Math.PI / 2, 0, i * 1.15]}>
              <planeGeometry args={[hc.r * 2.55, hc.r * 2.45]} />
              <meshBasicMaterial
                map={gulalSplatterTex}
                color={hc.c}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>
            {/* Overlapping second pigment drift for authentic blended street gulal */}
            <mesh rotation={[-Math.PI / 2, 0, i * 2.05 + 0.9]} position={[0.45, 0.008, -0.35]}>
              <planeGeometry args={[hc.r * 1.65, hc.r * 1.55]} />
              <meshBasicMaterial
                map={gulalSplatterTex}
                color={HOLI_HEX[(i + 2) % HOLI_HEX.length]}
                transparent
                opacity={0.82}
                depthWrite={false}
              />
            </mesh>
            {/* Subtle soft dusty powder mound with matte grain */}
            {i % 2 === 0 && (
              <mesh position={[hc.r * 0.35, 0.08, -hc.r * 0.2]} scale={[1.42, 0.22, 1.34]}>
                <sphereGeometry args={[0.56, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
                <meshStandardMaterial
                  map={gulalSplatterTex}
                  color={hc.c}
                  roughness={1}
                  metalness={0}
                  transparent
                  opacity={0.92}
                />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Animated joyful Holi Celebrant Pairs tossing color clouds, water jets & copper water tubs */}
      <group ref={celebrantGroupRef} visible={false} name="holi-street-celebrants">
        {HOLI_CLUSTERS.map((cl, idx) => (
          <group key={idx} position={[cl.cx, 0.05, cl.cz]} rotation={[0, cl.yaw, 0]}>
            {/* Person A (male kurta-pyjama) & Person B (female salwar-kameez) in festive stained attire */}
            {[
              { pos: cl.pA, kurta: '#f8fafc', stain: cl.colorA, facing: Math.PI / 2, armSide: 1, isMale: true },
              { pos: cl.pB, kurta: '#fef3c7', stain: cl.colorB, facing: -Math.PI / 2, armSide: -1, isMale: false },
            ].map((p, pi) => (
              <group key={pi} position={[p.pos[0], 0, p.pos[1]]} rotation={[0, p.facing, 0]} scale={p.isMale ? 1 : 0.94}>
                {/* Child 0: Torso & shoulders group */}
                <group>
                  <mesh position={[0, 1.24, 0]} scale={[p.isMale ? 1.15 : 1.04, 1, 0.78]}>
                    <cylinderGeometry args={[p.isMale ? 0.22 : 0.185, p.isMale ? 0.19 : 0.15, 0.5, 10]} />
                    <meshStandardMaterial color={p.kurta} roughness={0.86} />
                  </mesh>
                  <mesh position={[0, 0.92, 0]}>
                    <cylinderGeometry args={[p.isMale ? 0.195 : 0.16, p.isMale ? 0.24 : 0.245, 0.42, 10]} />
                    <meshStandardMaterial color={p.kurta} roughness={0.86} />
                  </mesh>
                  <mesh position={[0, 1.48, 0]} scale={[p.isMale ? 1.18 : 1.08, 0.5, 0.76]}>
                    <sphereGeometry args={[p.isMale ? 0.21 : 0.18, 10, 7]} />
                    <meshStandardMaterial color={p.kurta} roughness={0.85} />
                  </mesh>
                  {/* Festive gulal splash patch smeared joyfully on kurta */}
                  <mesh position={[0.04, 1.18, 0.17]} scale={[1.1, 0.9, 0.35]}>
                    <sphereGeometry args={[0.16, 8, 7]} />
                    <meshStandardMaterial color={p.stain} roughness={0.92} />
                  </mesh>
                  {/* Off-hand arm resting naturally */}
                  <group position={[-p.armSide * (p.isMale ? 0.28 : 0.23), 1.44, 0]} rotation={[0.28, 0, p.armSide * 0.22]}>
                    <mesh position={[0, -0.22, 0]}>
                      <cylinderGeometry args={[0.055, 0.046, 0.46, 7]} />
                      <meshStandardMaterial color={p.kurta} roughness={0.84} />
                    </mesh>
                    <mesh position={[0, -0.47, 0]}>
                      <sphereGeometry args={[0.045, 7, 6]} />
                      <meshStandardMaterial color="#8d5524" roughness={0.76} />
                    </mesh>
                  </group>
                </group>
                {/* Child 1: Two distinct legs & sandals */}
                <group>
                  {[-0.105, 0.105].map((lx) => (
                    <group key={lx} position={[lx, 0, 0]}>
                      <mesh position={[0, 0.42, 0]}>
                        <cylinderGeometry args={[0.095, 0.078, 0.74, 8]} />
                        <meshStandardMaterial color={p.isMale ? '#e7dfd0' : p.stain} roughness={0.86} />
                      </mesh>
                      <mesh position={[0, 0.05, 0.04]}>
                        <boxGeometry args={[0.1, 0.07, 0.19]} />
                        <meshStandardMaterial color="#522c18" roughness={0.84} />
                      </mesh>
                    </group>
                  ))}
                </group>
                {/* Child 2: Neck, sculpted head, eyes & hair/turban/bun */}
                <group>
                  <mesh position={[0, 1.6, 0]}>
                    <cylinderGeometry args={[0.068, 0.078, 0.14, 8]} />
                    <meshStandardMaterial color={p.isMale ? '#8d5524' : '#a66b3f'} roughness={0.78} />
                  </mesh>
                  <mesh position={[0, 1.79, 0.01]} scale={[0.92, 1.06, 0.96]}>
                    <sphereGeometry args={[0.175, 11, 9]} />
                    <meshStandardMaterial color={p.isMale ? '#8d5524' : '#a66b3f'} roughness={0.74} />
                  </mesh>
                  <mesh position={[0, 1.855, -0.02]} scale={[0.98, 0.74, 1.0]}>
                    <sphereGeometry args={[0.176, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
                    <meshStandardMaterial color="#181210" roughness={0.84} />
                  </mesh>
                  {p.isMale ? (
                    <mesh position={[0, 1.94, 0]} scale={[1.1, 0.56, 1.08]}>
                      <sphereGeometry args={[0.18, 10, 7]} />
                      <meshStandardMaterial color={p.stain} roughness={0.75} />
                    </mesh>
                  ) : (
                    <mesh position={[0, 1.81, -0.17]}>
                      <sphereGeometry args={[0.088, 8, 8]} />
                      <meshStandardMaterial color="#181210" roughness={0.84} />
                    </mesh>
                  )}
                </group>
                {/* Child 3 (animated ref preserved!): Throwing arm holding gulal / pichkari */}
                <group position={[p.armSide * (p.isMale ? 0.29 : 0.24), 1.44, 0.04]} rotation={[0.42, 0, p.armSide * -0.7]}>
                  <mesh position={[0, -0.18, 0]}>
                    <cylinderGeometry args={[0.06, 0.05, 0.36, 7]} />
                    <meshStandardMaterial color={p.kurta} roughness={0.84} />
                  </mesh>
                  <mesh position={[0, -0.44, 0.04]} rotation={[-0.25, 0, 0]}>
                    <cylinderGeometry args={[0.048, 0.04, 0.28, 7]} />
                    <meshStandardMaterial color={p.isMale ? '#8d5524' : '#a66b3f'} roughness={0.78} />
                  </mesh>
                  <mesh position={[0, -0.58, 0.09]}>
                    <sphereGeometry args={[0.08, 7, 6]} />
                    <meshStandardMaterial color={p.stain} roughness={0.9} />
                  </mesh>
                </group>
              </group>
            ))}

            {/* Arcing tossed wispy gulal powder cloud A -> B */}
            <group>
              <sprite scale={[1.55, 1.3, 1]}>
                <spriteMaterial
                  map={gulalPuffTex}
                  color={cl.colorA}
                  transparent
                  opacity={0.72}
                  depthWrite={false}
                />
              </sprite>
              <sprite position={[-0.36, -0.14, 0.08]} scale={[1.05, 0.9, 1]}>
                <spriteMaterial
                  map={gulalPuffTex}
                  color={cl.colorA}
                  transparent
                  opacity={0.44}
                  depthWrite={false}
                />
              </sprite>
            </group>
            {/* Arcing tossed wispy gulal powder cloud B -> A */}
            <group>
              <sprite scale={[1.55, 1.3, 1]}>
                <spriteMaterial
                  map={gulalPuffTex}
                  color={cl.colorB}
                  transparent
                  opacity={0.72}
                  depthWrite={false}
                />
              </sprite>
              <sprite position={[0.36, -0.14, -0.08]} scale={[1.05, 0.9, 1]}>
                <spriteMaterial
                  map={gulalPuffTex}
                  color={cl.colorB}
                  transparent
                  opacity={0.44}
                  depthWrite={false}
                />
              </sprite>
            </group>
            {/* Shimmering pichkari colored water-jet arc between celebrants */}
            <mesh position={[0, 1.25, 0]} rotation={[0, 0, 0]}>
              <torusGeometry args={[1.38, 0.085, 6, 16, Math.PI]} />
              <meshBasicMaterial color={cl.waterColor} transparent opacity={0.78} depthWrite={false} />
            </mesh>
            {/* Copper water tub (balti/matka) brimming with colored Holi water */}
            <group position={[0, 0, 1.15]}>
              <mesh position={[0, 0.32, 0]}>
                <cylinderGeometry args={[0.56, 0.44, 0.64, 12]} />
                <meshStandardMaterial color="#b45309" metalness={0.58} roughness={0.36} />
              </mesh>
              <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.5, 12]} />
                <meshStandardMaterial color={cl.waterColor} roughness={0.18} metalness={0.2} />
              </mesh>
            </group>
            {/* Grounded soft contact shadow discs appended after index 5 to preserve animation refs */}
            <mesh position={[cl.pA[0], 0.015, cl.pA[1]]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.45, 1.45]} />
              <meshBasicMaterial map={shadowTex} transparent opacity={0.34} depthWrite={false} />
            </mesh>
            <mesh position={[cl.pB[0], 0.015, cl.pB[1]]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.45, 1.45]} />
              <meshBasicMaterial map={shadowTex} transparent opacity={0.34} depthWrite={false} />
            </mesh>
            <mesh position={[0, 0.015, 1.15]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.75, 1.75]} />
              <meshBasicMaterial map={shadowTex} transparent opacity={0.36} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Interactive Holi burst gulal clouds (soft billboarded powder puffs) */}
      <instancedMesh ref={holiRef} args={[undefined, undefined, holiCount]} frustumCulled={false}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={gulalPuffTex}
          transparent
          opacity={0.68}
          depthWrite={false}
          side={DoubleSide}
        />
      </instancedMesh>

      {/* Ambient swirling Holi gulal powder haze clouds (soft wispy puffs, never round balls) */}
      <instancedMesh
        ref={ambientHoliRef}
        args={[undefined, undefined, ambientHoliSeeds.length]}
        visible={false}
        frustumCulled={false}
      >
        <planeGeometry args={[2.15, 2.15]} />
        <meshBasicMaterial
          map={gulalPuffTex}
          transparent
          opacity={0.44}
          depthWrite={false}
          side={DoubleSide}
        />
      </instancedMesh>

      {/* Fine airborne swirling gulal dry pigment dust */}
      <points ref={holiDustRef} geometry={holiDustGeom} visible={false} frustumCulled={false}>
        <pointsMaterial
          map={gulalGrainTex}
          size={0.78}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.82}
          depthWrite={false}
        />
      </points>

      {/* Colorful flying kites (patang) drifting high across the Holi spring sky */}
      <group ref={kitesRef} visible={false} name="holi-festive-kites">
        {['#ec4899', '#facc15', '#06b6d4', '#f97316', '#a855f7', '#22c55e'].map((kc, ki) => (
          <group key={ki}>
            <mesh rotation={[0.35, 0, Math.PI / 4]}>
              <boxGeometry args={[2.6, 2.6, 0.08]} />
              <meshBasicMaterial color={kc} />
            </mesh>
            <mesh position={[0, -2.5, 0.2]}>
              <coneGeometry args={[0.45, 1.5, 4]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Diwali multi-stage rising rocket fireworks + radial chrysanthemum streak bursts */}
      <group ref={rocketGroupRef} visible={false} name="diwali-rocket-fireworks">
        {DIWALI_ROCKETS.map((rk, i) => (
          <group key={i} position={[rk.x, 0, rk.z]}>
            {/* Ascending fiery comet rocket with glowing tail */}
            <group>
              <mesh>
                <sphereGeometry args={[0.48, 8, 8]} />
                <meshBasicMaterial color="#fef08a" blending={AdditiveBlending} depthWrite={false} />
              </mesh>
              <mesh position={[0, -3.2, 0]}>
                <coneGeometry args={[0.3, 6.4, 6]} />
                <meshBasicMaterial
                  color="#fb923c"
                  blending={AdditiveBlending}
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                />
              </mesh>
            </group>
            {/* Radial chrysanthemum elongated streak needles + bright golden inner core */}
            <group>
              {sparkStreaks.map((st, k) => (
                <group key={k}>
                  <mesh position={st.dir} quaternion={st.quat}>
                    <cylinderGeometry args={[0.02, 0.008, 0.42, 4]} />
                    <meshBasicMaterial
                      color={rk.color}
                      blending={AdditiveBlending}
                      transparent
                      opacity={0.96}
                      depthWrite={false}
                    />
                  </mesh>
                  <mesh
                    position={[st.dir[0] * 0.56, st.dir[1] * 0.56, st.dir[2] * 0.56]}
                    quaternion={st.quat}
                  >
                    <cylinderGeometry args={[0.016, 0.008, 0.28, 4]} />
                    <meshBasicMaterial
                      color={rk.innerColor}
                      blending={AdditiveBlending}
                      transparent
                      opacity={0.92}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          </group>
        ))}
      </group>

      {/* Conical earthen Diwali Anar Fountain cracker pots */}
      <group ref={anarPotsRef} visible={false} name="diwali-anar-pots">
        {anarPositions.map(([ax, az], i) => (
          <mesh key={i} position={[ax, 0.34, az]}>
            <coneGeometry args={[0.32, 0.68, 10]} />
            <meshStandardMaterial color="#dc2626" roughness={0.78} />
          </mesh>
        ))}
      </group>

      {/* Soft golden radial light pools beneath Anar fountain cracker pots */}
      <group ref={anarGlowRef} visible={false} name="diwali-anar-glows">
        {anarPositions.map(([ax, az], i) => (
          <mesh key={i} position={[ax, 0.05, az]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[5.6, 5.6]} />
            <meshBasicMaterial
              map={glowTex}
              color="#fbbf24"
              blending={AdditiveBlending}
              transparent
              opacity={0.72}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Golden Diwali Anar Fountain spark showers */}
      <instancedMesh ref={anarRef} args={[undefined, undefined, anarSparksCount]} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.6, 5, 5]} />
        <meshBasicMaterial color="#fde047" blending={AdditiveBlending} transparent opacity={0.96} depthWrite={false} />
      </instancedMesh>

      {/* Soft magenta-gold radial light pools beneath spinning ground Chakris */}
      <group ref={chakriGlowRef} visible={false} name="diwali-chakri-glows">
        {chakriPositions.map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.05, cz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[6.4, 6.4]} />
            <meshBasicMaterial
              map={glowTex}
              color="#f0abfc"
              blending={AdditiveBlending}
              transparent
              opacity={0.62}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Spinning Diwali Ground Chakris */}
      <instancedMesh ref={chakriRef} args={[undefined, undefined, chakriSparksCount]} visible={false} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#f5d0fe" blending={AdditiveBlending} transparent opacity={0.94} depthWrite={false} />
      </instancedMesh>

      {/* Shimmering Diwali golden glow across the open Sun-Chariot courtyard */}
      <group ref={poolGlowRef} visible={false} position={[POOL_CENTER[0], POOL_WATER_Y + 0.04, POOL_CENTER[1]]}>
        {[
          [-6.2, -5, '#fde047'],
          [6.6, -2, '#fb7185'],
          [-5.2, 6, '#22d3ee'],
          [5.8, 7, '#fb923c'],
        ].map(([gx, gz, gc], i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[gx as number, 0, gz as number]}>
            <circleGeometry args={[3.8, 18]} />
            <meshBasicMaterial
              color={gc as string}
              blending={AdditiveBlending}
              transparent
              opacity={0.32}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Reactive multi-color Holi gulal powder trail puffs behind moving rider */}
      <instancedMesh ref={holiTrailRef} args={[undefined, undefined, trailCount]} visible={false} frustumCulled={false}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial
          map={gulalPuffTex}
          transparent
          opacity={0.62}
          depthWrite={false}
          side={DoubleSide}
        />
      </instancedMesh>
    </group>
  )
}
