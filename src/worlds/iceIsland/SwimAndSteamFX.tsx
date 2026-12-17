import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, InstancedMesh, Object3D } from 'three'
import { SPAWN_POINT } from './islandConfig'
import { penguinState } from './penguinState'

const RIPPLE_COUNT = 22
const STEAM_COUNT = 18

const GEOTHERMAL_POOL_X = SPAWN_POINT[0] + 12
const GEOTHERMAL_POOL_Z = SPAWN_POINT[1] - 6
const IGLOO_HEARTH_X = -118
const IGLOO_HEARTH_Z = -105

interface RippleItem {
  x: number
  z: number
  age: number
  life: number
  maxScale: number
}

interface SteamItem {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  baseScale: number
}

const dummy = new Object3D()
const rippleColor = new Color()
const rippleTint = new Color('#7dd3fc')

/**
 * Expanding concentric ripples while swimming in the Southern Ocean and warm
 * mist wisps rising around the penguin near the geothermal tarn or hearthfire.
 */
export function SwimAndSteamFX() {
  const rippleMeshRef = useRef<InstancedMesh>(null)
  const steamMeshRef = useRef<InstancedMesh>(null)

  const ripplesRef = useRef<RippleItem[]>([])
  const steamRef = useRef<SteamItem[]>([])
  const rippleCursor = useRef(0)
  const steamCursor = useRef(0)
  const rippleTimer = useRef(0)
  const steamTimer = useRef(0)

  useEffect(() => {
    ripplesRef.current = Array.from({ length: RIPPLE_COUNT }, () => ({
      x: 0,
      z: 0,
      age: 99,
      life: 1,
      maxScale: 3.6,
    }))
    steamRef.current = Array.from({ length: STEAM_COUNT }, () => ({
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 99,
      life: 1,
      baseScale: 0.4,
    }))

    const rMesh = rippleMeshRef.current
    if (rMesh) {
      for (let i = 0; i < RIPPLE_COUNT; i++) {
        dummy.position.set(0, -10, 0)
        dummy.scale.setScalar(0)
        dummy.updateMatrix()
        rMesh.setMatrixAt(i, dummy.matrix)
        rMesh.setColorAt(i, rippleColor.setRGB(0, 0, 0))
      }
      rMesh.instanceMatrix.needsUpdate = true
      if (rMesh.instanceColor) rMesh.instanceColor.needsUpdate = true
    }

    const sMesh = steamMeshRef.current
    if (sMesh) {
      for (let i = 0; i < STEAM_COUNT; i++) {
        dummy.position.set(0, -10, 0)
        dummy.scale.setScalar(0)
        dummy.updateMatrix()
        sMesh.setMatrixAt(i, dummy.matrix)
      }
      sMesh.instanceMatrix.needsUpdate = true
    }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const px = penguinState.position.x
    const py = penguinState.position.y
    const pz = penguinState.position.z
    const speed = penguinState.speed

    // 1. Expanding Southern Ocean swim ripples
    const rMesh = rippleMeshRef.current
    if (rMesh && ripplesRef.current.length > 0) {
      const ripples = ripplesRef.current
      if (penguinState.swimAmount > 0.3) {
        const interval = speed > 6 ? 0.2 : 0.34
        rippleTimer.current += dt
        if (rippleTimer.current >= interval) {
          rippleTimer.current = 0
          const item = ripples[rippleCursor.current]
          rippleCursor.current = (rippleCursor.current + 1) % RIPPLE_COUNT
          item.x = px + (Math.random() - 0.5) * 0.35
          item.z = pz + (Math.random() - 0.5) * 0.35
          item.age = 0
          item.life = 1.45 + Math.random() * 0.35
          item.maxScale = 3.2 + Math.min(1.6, speed * 0.08)
        }
      }

      for (let i = 0; i < RIPPLE_COUNT; i++) {
        const r = ripples[i]
        r.age += dt
        if (r.age >= r.life) {
          dummy.position.set(0, -10, 0)
          dummy.rotation.set(0, 0, 0)
          dummy.scale.setScalar(0)
          dummy.updateMatrix()
          rMesh.setMatrixAt(i, dummy.matrix)
          rMesh.setColorAt(i, rippleColor.setRGB(0, 0, 0))
          continue
        }

        const t = r.age / r.life
        const ease = 1 - Math.pow(1 - t, 2)
        const scale = 0.85 + ease * r.maxScale
        const fade = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * Math.pow(1 - t, 1.35)

        dummy.position.set(r.x, -0.22, r.z)
        dummy.rotation.set(-Math.PI / 2, 0, 0)
        dummy.scale.setScalar(scale)
        dummy.updateMatrix()
        rMesh.setMatrixAt(i, dummy.matrix)

        rippleColor.copy(rippleTint).multiplyScalar(fade * 0.72)
        rMesh.setColorAt(i, rippleColor)
      }
      rMesh.instanceMatrix.needsUpdate = true
      if (rMesh.instanceColor) rMesh.instanceColor.needsUpdate = true
    }

    // 2. Warm geothermal mist wisps around the penguin near tarn or hearthfire
    const sMesh = steamMeshRef.current
    if (sMesh && steamRef.current.length > 0) {
      const steam = steamRef.current
      const dPool = Math.hypot(px - GEOTHERMAL_POOL_X, pz - GEOTHERMAL_POOL_Z)
      const dIgloo = Math.hypot(px - IGLOO_HEARTH_X, pz - IGLOO_HEARTH_Z)
      const nearWarmth = dPool < 16 || dIgloo < 16

      if (nearWarmth) {
        steamTimer.current += dt
        if (steamTimer.current >= 0.14) {
          steamTimer.current = 0
          const item = steam[steamCursor.current]
          steamCursor.current = (steamCursor.current + 1) % STEAM_COUNT
          item.x = px + (Math.random() - 0.5) * 1.4
          item.y = py + 0.35 + Math.random() * 0.4
          item.z = pz + (Math.random() - 0.5) * 1.4
          item.vx = (Math.random() - 0.5) * 0.35
          item.vy = 1.05 + Math.random() * 0.65
          item.vz = (Math.random() - 0.5) * 0.35
          item.age = 0
          item.life = 1.15 + Math.random() * 0.55
          item.baseScale = 0.26 + Math.random() * 0.24
        }
      }

      for (let i = 0; i < STEAM_COUNT; i++) {
        const p = steam[i]
        p.age += dt
        if (p.age >= p.life) {
          dummy.position.set(0, -10, 0)
          dummy.scale.setScalar(0)
          dummy.updateMatrix()
          sMesh.setMatrixAt(i, dummy.matrix)
          continue
        }

        const t = p.age / p.life
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        const s = p.baseScale * Math.sin(t * Math.PI) * (0.8 + t * 1.1)

        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        sMesh.setMatrixAt(i, dummy.matrix)
      }
      sMesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <instancedMesh ref={rippleMeshRef} args={[undefined, undefined, RIPPLE_COUNT]} frustumCulled={false}>
        <ringGeometry args={[0.42, 0.54, 24]} />
        <meshBasicMaterial color="#ffffff" transparent blending={AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={steamMeshRef} args={[undefined, undefined, STEAM_COUNT]} frustumCulled={false}>
        <sphereGeometry args={[0.7, 8, 6]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.18} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}
