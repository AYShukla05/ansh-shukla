import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh, MeshBasicMaterial } from 'three'
import { carState } from './carState'

// A fixed-size ring buffer of reused decal meshes rather than spawning
// and destroying objects — cheap, and avoids GC churn from a mark
// appearing every ~0.7 units of travel while driving.
const POOL_SIZE = 100
const SPAWN_INTERVAL = 0.08
const DRIFT_SPAWN_INTERVAL = 0.035
const LIFETIME = 3.5
const REAR_WHEEL_X = 0.56
const REAR_WHEEL_Z = -0.75
const MAX_OPACITY = 0.3
const DRIFT_MAX_OPACITY = 0.62
const DRIFT_SCALE = 1.6

interface Decal {
  age: number
  active: boolean
  peakOpacity: number
}

/** Faint scuff marks left behind the rear wheels, fading out after a few
 * seconds — a cheap way to make the ground read as something the car is
 * actually touching, not just driving over a static texture. Drifting
 * spawns them faster, bigger, and darker, so a handbrake turn leaves a
 * genuine burnout streak instead of the same thin trail as normal driving. */
export function TireTrails() {
  const meshRefs = useRef<(Mesh | null)[]>([])
  const decals = useRef<Decal[]>(
    Array.from({ length: POOL_SIZE }, () => ({ age: LIFETIME, active: false, peakOpacity: MAX_OPACITY })),
  )
  const nextIndex = useRef(0)
  const sinceSpawn = useRef(0)

  function placeDecal(x: number, z: number, drifting: boolean) {
    const index = nextIndex.current
    nextIndex.current = (nextIndex.current + 1) % POOL_SIZE
    const mesh = meshRefs.current[index]
    const decal = decals.current[index]
    if (!mesh) return
    mesh.position.set(x, 0.02, z)
    mesh.scale.setScalar(drifting ? DRIFT_SCALE : 1)
    mesh.visible = true
    decal.active = true
    decal.age = 0
    decal.peakOpacity = drifting ? DRIFT_MAX_OPACITY : MAX_OPACITY
    ;(mesh.material as MeshBasicMaterial).opacity = decal.peakOpacity
  }

  useFrame((_, delta) => {
    if (Math.abs(carState.speed) > 0.3) {
      sinceSpawn.current += delta
      const interval = carState.drifting ? DRIFT_SPAWN_INTERVAL : SPAWN_INTERVAL
      if (sinceSpawn.current >= interval) {
        sinceSpawn.current = 0
        const cos = Math.cos(carState.yaw)
        const sin = Math.sin(carState.yaw)
        for (const side of [-1, 1]) {
          const localX = side * REAR_WHEEL_X
          placeDecal(
            carState.position.x + localX * cos + REAR_WHEEL_Z * sin,
            carState.position.z - localX * sin + REAR_WHEEL_Z * cos,
            carState.drifting,
          )
        }
      }
    }

    for (let i = 0; i < POOL_SIZE; i++) {
      const decal = decals.current[i]
      const mesh = meshRefs.current[i]
      if (!decal.active || !mesh) continue
      decal.age += delta
      if (decal.age >= LIFETIME) {
        decal.active = false
        mesh.visible = false
        continue
      }
      ;(mesh.material as MeshBasicMaterial).opacity = decal.peakOpacity * (1 - decal.age / LIFETIME)
    }
  })

  return (
    <group>
      {Array.from({ length: POOL_SIZE }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <circleGeometry args={[0.13, 8]} />
          <meshBasicMaterial color="#05070c" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
