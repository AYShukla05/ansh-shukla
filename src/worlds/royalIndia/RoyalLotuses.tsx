import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group } from 'three'
import { ROYAL_LOTUS_POINTS } from './islandConfig'
import { elephantState } from './elephantState'
import { royal } from './palette'
import { playLotusPickupSound } from './royalAudio'
import { useRoyalStore } from './royalStore'

export function RoyalLotuses() {
  const collected = useRoyalStore((s) => s.collectedLotuses)
  const groupRefs = useRef<(Group | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const store = useRoyalStore.getState()
    const ex = elephantState.position.x
    const ez = elephantState.position.z

    ROYAL_LOTUS_POINTS.forEach((lotus, idx) => {
      if (store.collectedLotuses.includes(lotus.id)) return
      const grp = groupRefs.current[idx]
      if (grp) {
        grp.rotation.y = t * 1.4 + idx
        grp.position.y = 2.0 + Math.sin(t * 2.4 + idx * 0.9) * 0.35
      }
      if (Math.hypot(ex - lotus.x, ez - lotus.z) < 4.5) {
        store.collectLotus(lotus.id)
        playLotusPickupSound()
      }
    })
  })

  return (
    <group>
      {ROYAL_LOTUS_POINTS.map((lotus, idx) => {
        if (collected.includes(lotus.id)) return null
        return (
          <group
            key={lotus.id}
            ref={(el) => {
              groupRefs.current[idx] = el
            }}
            position={[lotus.x, 2.0, lotus.z]}
          >
            <mesh>
              <octahedronGeometry args={[0.72, 0]} />
              <meshStandardMaterial
                color={royal.goldBright}
                emissive={royal.gold}
                emissiveIntensity={0.95}
                metalness={0.78}
                roughness={0.18}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.05, 0.06, 8, 24]} />
              <meshBasicMaterial color="#fef08a" transparent opacity={0.7} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
