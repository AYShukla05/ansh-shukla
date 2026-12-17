import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh } from 'three'
import { LAGOON_Y } from './islandConfig'
import { ice } from './palette'
import { penguinState } from './penguinState'
import { useIceShowcaseStore } from './iceShowcaseState'
import { playIceDiscoverySound, playTelescopeLockSound } from './polarAudio'

interface SlalomGate {
  x: number
  z: number
  yaw: number
}

// 5-gate serpentine belly-slide slalom curve across the mirror-smooth Frozen Lagoon
const SLALOM_GATES: SlalomGate[] = [
  { x: -16, z: -2, yaw: 2.15 },
  { x: 4, z: -14, yaw: 2.45 },
  { x: 14, z: -30, yaw: 3.75 },
  { x: -4, z: -38, yaw: 4.82 },
  { x: -28, z: -26, yaw: 5.45 },
]

export function LagoonSlalom() {
  const activeGateIndex = useIceShowcaseStore((s) => s.slalomGateIndex)
  const startMsRef = useRef<number>(0)
  const ringRefs = useRef<Array<Mesh | null>>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const store = useIceShowcaseStore.getState()
    const idx = store.slalomGateIndex
    const target = SLALOM_GATES[idx]

    if (target) {
      const dist = Math.hypot(penguinState.position.x - target.x, penguinState.position.z - target.z)
      if (dist < 4.9 && penguinState.position.y < LAGOON_Y + 3.2) {
        if (idx === 0) {
          startMsRef.current = performance.now()
          store.setSlalomGateIndex(1)
          playTelescopeLockSound()
        } else if (idx < SLALOM_GATES.length - 1) {
          store.setSlalomGateIndex(idx + 1)
          playTelescopeLockSound()
        } else {
          const sec = Math.max(1.2, (performance.now() - startMsRef.current) / 1000)
          const isBest = store.recordSlalomFinish(sec)
          store.setSlalomGateIndex(0)
          playIceDiscoverySound(true)
          store.setDescentToast(
            `Lagoon Slalom · ${sec.toFixed(1)}s${isBest ? ' (New Record!)' : ''}`,
          )
        }
      } else if (idx > 0) {
        const elapsed = (performance.now() - startMsRef.current) / 1000
        if (penguinState.position.y > 7.5 || elapsed > 45) {
          store.setSlalomGateIndex(0)
        }
      }
    }

    for (let i = 0; i < SLALOM_GATES.length; i++) {
      const ring = ringRefs.current[i]
      if (!ring) continue
      const isActive = i === idx
      const pulse = isActive ? 1 + 0.08 * Math.sin(t * 5.2) : 1
      ring.scale.set(pulse, pulse, 1)
    }
  })

  return (
    <group>
      {SLALOM_GATES.map((g, i) => {
        const isPassed = i < activeGateIndex
        const isNext = i === activeGateIndex
        const beaconCol = isPassed ? ice.auroraEmerald : isNext ? ice.warmHearth : ice.glacierIce
        const ringOpacity = isNext ? 0.56 : isPassed ? 0.34 : 0.16

        return (
          <group key={i} position={[g.x, LAGOON_Y, g.z]} rotation={[0, g.yaw, 0]}>
            {[-4.2, 4.2].map((sideX, sIdx) => (
              <group key={sIdx} position={[sideX, 0, 0]}>
                <mesh position={[0, 1.85, 0]} castShadow>
                  <cylinderGeometry args={[0.14, 0.22, 3.7, 7]} />
                  <meshPhysicalMaterial
                    color={ice.lagoonIce}
                    roughness={0.2}
                    clearcoat={0.9}
                    transparent
                    opacity={0.86}
                  />
                </mesh>
                <mesh position={[0, 3.92, 0]}>
                  <octahedronGeometry args={[0.34, 0]} />
                  <meshStandardMaterial
                    color={beaconCol}
                    emissive={beaconCol}
                    emissiveIntensity={isNext ? 2.2 : isPassed ? 1.5 : 0.7}
                  />
                </mesh>
              </group>
            ))}

            {/* Translucent glowing ice ribbon arch overhead */}
            <mesh position={[0, 3.7, 0]}>
              <boxGeometry args={[8.6, 0.18, 0.24]} />
              <meshStandardMaterial
                color={beaconCol}
                emissive={beaconCol}
                emissiveIntensity={isNext ? 1.4 : 0.45}
                transparent
                opacity={isNext ? 0.85 : 0.45}
              />
            </mesh>

            {/* Target ice ring on Frozen Lagoon below */}
            <mesh
              ref={(m) => {
                ringRefs.current[i] = m
              }}
              position={[0, 0.04, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[3.4, 3.9, 28]} />
              <meshBasicMaterial color={beaconCol} transparent opacity={ringOpacity} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
