import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type InstancedMesh, Object3D } from 'three'
import { penguinState, type PenguinSurface } from './penguinState'
import { ice } from './palette'

const MAX_PUFFS = 72
const SPAWN_INTERVAL = 0.036

interface Puff {
  active: boolean
  age: number
  maxAge: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  scale: number
  yaw: number
  surface: PenguinSurface
  isSlide: boolean
}

const dummy = new Object3D()
const SNOW_COLOR = new Color('#eef7ff')
const ICE_STREAK_COLOR = new Color('#a5f3fc')
const OCEAN_FOAM_COLOR = new Color('#cbd5e1')

/** Instanced surface-reactive trail: icy frost streaks on frozen lagoon, kicked-up snow powder, or seafoam wake. */
export function IceWakeTrail() {
  const meshRef = useRef<InstancedMesh>(null)
  const spawnTimer = useRef(0)
  const cursor = useRef(0)
  const puffsRef = useRef<Puff[]>([])

  useEffect(() => {
    puffsRef.current = Array.from({ length: MAX_PUFFS }, () => ({
      active: false,
      age: 0,
      maxAge: 0.7,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      scale: 0.3,
      yaw: 0,
      surface: 'snow' as PenguinSurface,
      isSlide: false,
    }))

    const mesh = meshRef.current
    if (!mesh) return
    for (let i = 0; i < MAX_PUFFS; i++) {
      mesh.setColorAt(i, SNOW_COLOR)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const mesh = meshRef.current
    const puffs = puffsRef.current
    if (!mesh || puffs.length === 0) return

    const speed = penguinState.speed
    const slide = penguinState.slideAmount
    const surface = penguinState.surface

    if (penguinState.landingImpulse > 0.05) {
      const burstCount = Math.round(6 + penguinState.landingImpulse * 8)
      const burstCol = surface === 'ice' ? ICE_STREAK_COLOR : surface === 'ocean' ? OCEAN_FOAM_COLOR : SNOW_COLOR
      for (let b = 0; b < burstCount; b++) {
        const idx = cursor.current
        const p = puffs[idx]
        cursor.current = (cursor.current + 1) % MAX_PUFFS
        const ang = (b / burstCount) * Math.PI * 2 + b * 0.3
        const spd = 2.6 + (b % 3) * 1.1
        p.active = true
        p.age = 0
        p.surface = surface
        p.isSlide = false
        p.yaw = ang
        p.maxAge = 0.55 + (b % 2) * 0.18
        p.x = penguinState.position.x + Math.cos(ang) * 0.7
        p.y = penguinState.position.y + 0.24
        p.z = penguinState.position.z + Math.sin(ang) * 0.7
        p.vx = Math.cos(ang) * spd
        p.vy = 1.8 + penguinState.landingImpulse * 2.2
        p.vz = Math.sin(ang) * spd
        p.scale = 0.48 + penguinState.landingImpulse * 0.42
        mesh.setColorAt(idx, burstCol)
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      penguinState.landingImpulse = 0
    }

    if (!penguinState.airborne && (speed > 5.5 || (slide > 0.35 && speed > 1.8))) {
      spawnTimer.current += dt
      const interval = surface === 'ice' && slide > 0.3 ? SPAWN_INTERVAL * 0.75 : SPAWN_INTERVAL
      if (spawnTimer.current >= interval) {
        spawnTimer.current = 0
        const p = puffs[cursor.current]
        const idx = cursor.current
        cursor.current = (cursor.current + 1) % MAX_PUFFS

        const side = (idx % 2 === 0 ? 1 : -1) * (0.38 + slide * 0.42)
        const bx = -Math.sin(penguinState.yaw)
        const bz = -Math.cos(penguinState.yaw)
        const rx = Math.cos(penguinState.yaw)
        const rz = -Math.sin(penguinState.yaw)
        const iceSlide = surface === 'ice' && slide > 0.3

        p.active = true
        p.age = 0
        p.surface = surface
        p.isSlide = iceSlide
        p.yaw = penguinState.yaw
        p.maxAge = iceSlide ? 0.65 + slide * 0.4 : 0.5 + slide * 0.35
        p.x = penguinState.position.x + bx * (iceSlide ? 1.25 : 1.05) + rx * side
        p.y = penguinState.position.y + (iceSlide ? 0.14 : 0.28)
        p.z = penguinState.position.z + bz * (iceSlide ? 1.25 : 1.05) + rz * side
        p.vx = rx * side * (iceSlide ? 1.05 : 1.8) + bx * (iceSlide ? 0.65 : 1.2)
        p.vy = iceSlide ? 0.32 + slide * 0.45 : surface === 'ocean' ? 0.55 : 1.1 + slide * 1.4
        p.vz = rz * side * (iceSlide ? 1.05 : 1.8) + bz * (iceSlide ? 0.65 : 1.2)
        p.scale = iceSlide ? 0.42 + slide * 0.48 : 0.38 + slide * 0.4

        mesh.setColorAt(
          idx,
          surface === 'ice' ? ICE_STREAK_COLOR : surface === 'ocean' ? OCEAN_FOAM_COLOR : SNOW_COLOR,
        )
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }

    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = puffs[i]
      if (!p.active) {
        dummy.position.set(0, -100, 0)
        dummy.scale.setScalar(0.001)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        continue
      }

      p.age += dt
      if (p.age >= p.maxAge) {
        p.active = false
        dummy.position.set(0, -100, 0)
        dummy.scale.setScalar(0.001)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        continue
      }

      const life = p.age / p.maxAge
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= (p.isSlide ? 1.3 : 3.2) * dt
      if (p.isSlide && p.y < penguinState.position.y + 0.08) {
        p.y = penguinState.position.y + 0.08
        p.vy = 0
      }

      const s = Math.max(0.01, p.scale * Math.sin((1 - life) * Math.PI * 0.5))
      dummy.position.set(p.x, p.y, p.z)
      if (p.isSlide) {
        dummy.rotation.set(0, p.yaw, 0)
        dummy.scale.set(s * 0.46, s * 0.22, s * 2.35)
      } else if (p.surface === 'ocean') {
        dummy.rotation.set(0, p.yaw, 0)
        dummy.scale.set(s * 1.35, s * 0.38, s * 1.35)
      } else {
        dummy.rotation.set(p.age * 2.5, p.age * 1.9, 0)
        dummy.scale.setScalar(s)
      }
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_PUFFS]} frustumCulled={false}>
      <dodecahedronGeometry args={[0.4, 0]} />
      <meshStandardMaterial
        color="#ffffff"
        emissive={ice.auroraCyan}
        emissiveIntensity={0.22}
        roughness={0.45}
        transparent
        opacity={0.78}
      />
    </instancedMesh>
  )
}
