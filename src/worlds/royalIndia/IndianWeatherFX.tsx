import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, type Group, type InstancedMesh, Object3D } from 'three'
import { elephantState } from './elephantState'
import { POOL_CENTER, POOL_WATER_Y } from './islandConfig'
import { playFireworkSound } from './royalAudio'
import { useRoyalStore } from './royalStore'

const dummy = new Object3D()

interface RocketSpec {
  x: number
  z: number
  peakY: number
  color: string
  phase: number
  period: number
}

const DIWALI_ROCKETS: readonly RocketSpec[] = [
  { x: -34, z: -96, peakY: 56, color: '#fde047', phase: 0.0, period: 4.8 },
  { x: 36, z: -92, peakY: 62, color: '#f472b6', phase: 0.35, period: 5.2 },
  { x: 0, z: -124, peakY: 68, color: '#2dd4bf', phase: 0.62, period: 4.6 },
  { x: -62, z: -14, peakY: 52, color: '#fb923c', phase: 0.18, period: 5.5 },
  { x: 58, z: 32, peakY: 54, color: '#c084fc', phase: 0.78, period: 5.0 },
  { x: 18, z: 86, peakY: 58, color: '#fde047', phase: 0.48, period: 5.4 },
]

/**
 * Mood-reactive Indian atmospheric weather & celebration layer:
 * - morning/sunset: gently drifting marigold petals across the courtyard
 * - monsoon: slanting silver rain streaks sweeping past India
 * - holi: continuous swirling magenta/marigold/turquoise gulal powder clouds + festive drifting kites
 * - diwali: rising crackling rocket fireworks with comet tails, spherical sparkler blooms,
 *           sky lanterns & golden courtyard anar fountain crackers!
 */
export function IndianWeatherFX({ isEco = false }: { isEco?: boolean }) {
  const petalCount = isEco ? 45 : 110
  const rainCount = isEco ? 140 : 320
  const lanternCount = isEco ? 14 : 28
  const holiCount = isEco ? 110 : 240
  const anarSparksCount = isEco ? 36 : 72

  const petalsRef = useRef<InstancedMesh>(null)
  const rainRef = useRef<InstancedMesh>(null)
  const lanternsRef = useRef<InstancedMesh>(null)
  const holiRef = useRef<InstancedMesh>(null)
  const ambientHoliRef = useRef<InstancedMesh>(null)
  const anarRef = useRef<InstancedMesh>(null)
  const chakriRef = useRef<InstancedMesh>(null)
  const poolGlowRef = useRef<Group>(null)
  const holiTrailRef = useRef<InstancedMesh>(null)
  const kitesRef = useRef<Group>(null)
  const rocketGroupRef = useRef<Group>(null)
  const lastPopCycleRef = useRef<number[]>(DIWALI_ROCKETS.map(() => -1))
  const chakriPositions: [number, number][] = useMemo(
    () => [
      [-6.5, 48],
      [6.5, 48],
      [-7.2, 62],
      [7.2, 62],
    ],
    [],
  )
  const chakriSparksCount = isEco ? 28 : 56
  const trailCount = isEco ? 14 : 24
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

  const lanternSeeds = useMemo(
    () =>
      Array.from({ length: lanternCount }, (_, i) => ({
        angle: (i / lanternCount) * Math.PI * 2 + (i % 3) * 0.25,
        radius: 18 + (i % 5) * 14,
        y: 6 + (i * 5.2) % 58,
        speed: 1.5 + (i % 4) * 0.45,
        phase: i * 1.3,
      })),
    [lanternCount],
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
      Array.from({ length: isEco ? 60 : 120 }, (_, i) => ({
        x: ((i * 31.7) % 130) - 65,
        y: 2 + ((i * 13.3) % 24),
        z: ((i * 47.1) % 140) - 50,
        speed: 1.1 + (i % 5) * 0.28,
        phase: i * 0.9,
        colorIdx: i % 6,
      })),
    [isEco],
  )

  const anarPositions: readonly [number, number][] = useMemo(
    () => [
      [-10.5, 52],
      [10.5, 52],
      [-10.5, 36],
      [10.5, 36],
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

  // Precomputed spherical shell sparkler directions (even Fibonacci sphere distribution!)
  const sparkDirs = useMemo(() => {
    const dirs: [number, number, number][] = []
    const n = 16
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    for (let k = 0; k < n; k++) {
      const y = 1 - (k / (n - 1)) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = goldenAngle * k
      dirs.push([Math.cos(theta) * r, y, Math.sin(theta) * r])
    }
    return dirs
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
  }, [petalCount, petalColors, holiCount, holiColors, holiSeeds, ambientHoliSeeds])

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
          const y = ((p.y - t * p.speed) % 28 + 28) % 28 + 1.5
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
          const y = ((r.y - t * r.speed) % 52 + 52) % 52
          const x = r.x - (52 - y) * 0.14
          dummy.position.set(x, y, r.z)
          dummy.rotation.set(0, 0, -0.14)
          dummy.scale.set(0.085, 2.8, 0.085)
          dummy.updateMatrix()
          rainRef.current.setMatrixAt(i, dummy.matrix)
        }
        rainRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 3. Diwali Rising Glowing Sky Lanterns
    if (lanternsRef.current) {
      const showLanterns = mood === 'diwali'
      lanternsRef.current.visible = showLanterns
      if (showLanterns) {
        for (let i = 0; i < lanternCount; i++) {
          const l = lanternSeeds[i]
          const y = ((l.y + t * l.speed) % 66) + 5
          const drift = t * 0.08 + l.phase
          dummy.position.set(
            Math.cos(l.angle) * l.radius + Math.sin(drift) * 4,
            y,
            Math.sin(l.angle) * l.radius + Math.cos(drift) * 4,
          )
          dummy.rotation.set(0, drift, Math.sin(t + l.phase) * 0.06)
          const pulse = 0.92 + Math.sin(t * 2.5 + l.phase) * 0.08
          dummy.scale.set(pulse, pulse * 1.25, pulse)
          dummy.updateMatrix()
          lanternsRef.current.setMatrixAt(i, dummy.matrix)
        }
        lanternsRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // 4. Interactive Holi Gulal Powder Burst around the Rangoli Plazas
    if (holiRef.current) {
      if (mood !== 'holi') {
        holiAgeRef.current = -1
        holiRef.current.visible = false
      } else {
        const age = holiAgeRef.current
        const active = age >= 0 && age < 6.5
        holiRef.current.visible = active
        if (active) {
          holiAgeRef.current += dt
          const drag = 1 - Math.exp(-(age + 0.12) * 1.25)
          const fade = age < 4.2 ? 1 : Math.max(0, 1 - (age - 4.2) / 2.3)
          for (let i = 0; i < holiCount; i++) {
            const p = holiSeeds[i]
            const y = Math.max(1.2, 2.0 + p.vy * drag - age * age * 0.25)
            dummy.position.set(p.ox + p.vx * drag, y, p.oz + p.vz * drag)
            dummy.rotation.set(t * p.spin, t * 0.7, i)
            const s = (0.68 + drag * 1.05) * p.sizeMul * fade
            dummy.scale.set(s, s, s)
            dummy.updateMatrix()
            holiRef.current.setMatrixAt(i, dummy.matrix)
          }
          holiRef.current.instanceMatrix.needsUpdate = true
        } else if (age >= 6.5) {
          holiAgeRef.current = -1
        }
      }
    }

    // 4b. Ambient swirling Holi gulal clouds (camera-cleared so no puff ever clips the lens!)
    if (ambientHoliRef.current) {
      const showAmbient = mood === 'holi'
      ambientHoliRef.current.visible = showAmbient
      if (showAmbient) {
        const camX = state.camera.position.x
        const camY = state.camera.position.y
        const camZ = state.camera.position.z
        for (let i = 0; i < ambientHoliSeeds.length; i++) {
          const s = ambientHoliSeeds[i]
          const y = ((s.y + Math.sin(t * 0.7 + s.phase) * 2.4) % 24) + 1.8
          const x = s.x + Math.sin(t * 0.45 * s.speed + s.phase) * 6.5
          const z = s.z + Math.cos(t * 0.38 * s.speed + s.phase) * 5.2
          const dSq = (x - camX) * (x - camX) + (y - camY) * (y - camY) + (z - camZ) * (z - camZ)
          const camFade = dSq < 196 ? Math.max(0.001, (Math.sqrt(dSq) - 6) / 8) : 1
          const puff = (0.72 + Math.sin(t * 1.8 + s.phase) * 0.2) * Math.max(0.001, camFade)
          dummy.position.set(x, y, z)
          dummy.rotation.set(t * 0.4 + s.phase, t * 0.3, s.phase)
          dummy.scale.set(puff * 1.15, puff * 0.8, puff * 1.05)
          dummy.updateMatrix()
          ambientHoliRef.current.setMatrixAt(i, dummy.matrix)
        }
        ambientHoliRef.current.instanceMatrix.needsUpdate = true
      }
    }
    if (kitesRef.current) {
      const showKites = mood === 'holi'
      kitesRef.current.visible = showKites
      if (showKites) {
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

    // 5. Diwali Multi-Stage Rising Rockets, Comet Tails & Spherical Sparkler Blooms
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

          if (cyc < 0.34) {
            // Ascending comet rocket trail
            const u = cyc / 0.34
            const y = 3 + (1 - Math.pow(1 - u, 2)) * (rk.peakY - 3)
            const wobbleX = Math.sin(u * 14 + idx) * 0.8
            rocketHead.visible = true
            rocketHead.position.set(wobbleX, y, 0)
            bloom.visible = false
          } else {
            // Trigger subtle celebratory burst sound once per rocket in Diwali mood
            if (mood === 'diwali' && cycleNum !== lastPopCycleRef.current[idx]) {
              lastPopCycleRef.current[idx] = cycleNum
              if (idx < 3) playFireworkSound()
            }
            const u = (cyc - 0.34) / 0.66
            const expand = Math.pow(u, 0.52) * 16.5
            const droop = u * u * 6.5
            const fade = Math.max(0, 1 - u * 1.1)
            rocketHead.visible = false
            bloom.visible = fade > 0.04
            bloom.position.set(0, rk.peakY - droop, 0)
            const sc = Math.max(0.01, expand * (0.4 + 0.6 * fade))
            bloom.scale.set(sc, sc, sc)
            bloom.rotation.y += dt * 0.28
          }
        })
      }
    }

    // 6. Golden Diwali Anar Fountain Crackers flanking the central courtyard
    if (anarRef.current) {
      anarRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        for (let i = 0; i < anarSparksCount; i++) {
          const baseIdx = i % anarPositions.length
          const [ax, az] = anarPositions[baseIdx]
          const localLife = ((t * 1.9 + i * 0.17) % 1)
          const ang = (i * 2.3999) % (Math.PI * 2)
          const spread = localLife * (1.2 + (i % 4) * 0.32)
          const y = 0.55 + localLife * 4.8 - localLife * localLife * 2.8
          const sc = (1 - localLife) * 0.22
          dummy.position.set(ax + Math.cos(ang) * spread, y, az + Math.sin(ang) * spread)
          dummy.scale.set(sc, sc * 1.9, sc)
          dummy.rotation.set(0, 0, Math.cos(ang) * 0.35)
          dummy.updateMatrix()
          anarRef.current.setMatrixAt(i, dummy.matrix)
        }
        anarRef.current.instanceMatrix.needsUpdate = true
      }
    }
    // 7. Spinning Diwali Ground Chakris (whirling golden-violet sparkler wheels)
    if (chakriRef.current) {
      chakriRef.current.visible = mood === 'diwali'
      if (mood === 'diwali') {
        for (let i = 0; i < chakriSparksCount; i++) {
          const [cx, cz] = chakriPositions[i % chakriPositions.length]
          const spin = t * 9.5 + (i * 2.399) % (Math.PI * 2)
          const cycle = (t * 2.4 + i * 0.13) % 1
          const r = 0.35 + cycle * 2.4
          const sc = (1 - cycle) * 0.22 + 0.05
          dummy.position.set(cx + Math.cos(spin) * r, 0.18 + cycle * 0.28, cz + Math.sin(spin) * r)
          dummy.scale.set(sc * 1.9, sc * 0.65, sc * 0.65)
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
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + idx * 1.9)
          const s = 0.75 + pulse * 0.9
          child.scale.set(s, s, 1)
          const mesh = child as { material?: { opacity?: number } }
          if (mesh.material && typeof mesh.material.opacity === 'number') {
            mesh.material.opacity = 0.16 + pulse * 0.26
          }
        })
      }
    }

    // 9. Reactive Holi colored gulal dust puffs rising behind moving rider
    if (holiTrailRef.current) {
      holiTrailRef.current.visible = mood === 'holi'
      if (mood === 'holi') {
        const speed = Math.abs(elephantState.speed)
        trailTimerRef.current += dt
        if (speed > 1.2 && trailTimerRef.current > 0.09) {
          trailTimerRef.current = 0
          const slot = trailDataRef.current[trailCursorRef.current % trailCount]
          trailCursorRef.current++
          slot.x = elephantState.position.x + (Math.random() - 0.5) * 1.8
          slot.y = elephantState.position.y + 0.45
          slot.z = elephantState.position.z + (Math.random() - 0.5) * 1.8
          slot.life = 1.0
        }
        const tArr = trailDataRef.current
        for (let i = 0; i < trailCount; i++) {
          const p = tArr[i]
          if (p.life > 0) {
            p.life = Math.max(0, p.life - dt * 0.95)
            p.y += dt * 1.4
            const s = (1 - p.life * 0.5) * 0.78 * p.life
            const dSq =
              (p.x - state.camera.position.x) ** 2 +
              (p.y - state.camera.position.y) ** 2 +
              (p.z - state.camera.position.z) ** 2
            const cs = dSq < 100 ? s * 0.1 : s
            dummy.position.set(p.x, p.y, p.z)
            dummy.scale.set(cs, cs, cs)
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
        <meshBasicMaterial color="#d8edf8" transparent opacity={0.62} depthWrite={false} />
      </instancedMesh>

      {/* Diwali rising paper sky lanterns */}
      <instancedMesh ref={lanternsRef} args={[undefined, undefined, lanternCount]} visible={false} frustumCulled={false}>
        <cylinderGeometry args={[0.58, 0.42, 0.95, 8]} />
        <meshBasicMaterial color="#ffca6b" />
      </instancedMesh>

      {/* Interactive Holi burst gulal clouds */}
      <instancedMesh ref={holiRef} args={[undefined, undefined, holiCount]} frustumCulled={false}>
        <sphereGeometry args={[0.38, 10, 8]} />
        <meshBasicMaterial transparent opacity={0.34} depthWrite={false} />
      </instancedMesh>

      {/* Ambient swirling Holi gulal powder clouds across courtyard */}
      <instancedMesh
        ref={ambientHoliRef}
        args={[undefined, undefined, ambientHoliSeeds.length]}
        visible={false}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.38, 10, 8]} />
        <meshBasicMaterial transparent opacity={0.22} depthWrite={false} />
      </instancedMesh>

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

      {/* Diwali multi-stage rising rocket fireworks + spherical sparkler blooms */}
      <group ref={rocketGroupRef} visible={false} name="diwali-rocket-fireworks">
        {DIWALI_ROCKETS.map((rk, i) => (
          <group key={i} position={[rk.x, 0, rk.z]}>
            {/* Ascending fiery comet rocket with glowing tail */}
            <group>
              <mesh>
                <sphereGeometry args={[0.45, 8, 8]} />
                <meshBasicMaterial color="#fef08a" blending={AdditiveBlending} depthWrite={false} />
              </mesh>
              <mesh position={[0, -2.8, 0]}>
                <coneGeometry args={[0.28, 5.6, 6]} />
                <meshBasicMaterial
                  color="#fb923c"
                  blending={AdditiveBlending}
                  transparent
                  opacity={0.78}
                  depthWrite={false}
                />
              </mesh>
            </group>
            {/* Spherical double-ring chrysanthemum sparkler burst */}
            <group>
              {sparkDirs.map(([dx, dy, dz], k) => (
                <group key={k}>
                  <mesh position={[dx, dy, dz]}>
                    <sphereGeometry args={[0.068, 6, 6]} />
                    <meshBasicMaterial
                      color={rk.color}
                      blending={AdditiveBlending}
                      transparent
                      opacity={0.96}
                      depthWrite={false}
                    />
                  </mesh>
                  <mesh position={[dx * 0.62, dy * 0.62, dz * 0.62]}>
                    <sphereGeometry args={[0.042, 5, 5]} />
                    <meshBasicMaterial
                      color="#fef9c3"
                      blending={AdditiveBlending}
                      transparent
                      opacity={0.86}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          </group>
        ))}
      </group>

      {/* Diwali Golden Anar Fountain Crackers (conical earthen pots + showering sparks) */}
      <group visible={false} />
      <instancedMesh ref={anarRef} args={[undefined, undefined, anarSparksCount]} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.6, 5, 5]} />
        <meshBasicMaterial color="#fde047" blending={AdditiveBlending} transparent opacity={0.92} depthWrite={false} />
      </instancedMesh>

      {/* Spinning Diwali Ground Chakris */}
      <instancedMesh ref={chakriRef} args={[undefined, undefined, chakriSparksCount]} visible={false} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#f5d0fe" blending={AdditiveBlending} transparent opacity={0.9} depthWrite={false} />
      </instancedMesh>

      {/* Shimmering Diwali Firework Reflections across the Charbagh Lotus Pool */}
      <group ref={poolGlowRef} visible={false} position={[POOL_CENTER[0], POOL_WATER_Y + 0.04, POOL_CENTER[1]]}>
        {[
          [-3.2, -10, '#fde047'],
          [3.6, -2, '#f472b6'],
          [-1.8, 9, '#2dd4bf'],
          [2.8, 16, '#fb923c'],
        ].map(([gx, gz, gc], i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[gx as number, 0, gz as number]}>
            <circleGeometry args={[3.4, 18]} />
            <meshBasicMaterial
              color={gc as string}
              blending={AdditiveBlending}
              transparent
              opacity={0.28}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Reactive Holi colored gulal trail puffs behind moving rider */}
      <instancedMesh ref={holiTrailRef} args={[undefined, undefined, trailCount]} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.65, 10, 8]} />
        <meshBasicMaterial color="#f472b6" transparent opacity={0.42} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}
