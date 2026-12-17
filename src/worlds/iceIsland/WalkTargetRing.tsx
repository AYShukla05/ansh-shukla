import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { walkTargetState } from './penguinState'
import { ice } from './palette'

/** Pulsing aurora beacon ring shown at the active click-to-walk destination. */
export function WalkTargetRing() {
  const groupRef = useRef<Group>(null)
  const outerRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const g = groupRef.current
    if (!g) return
    if (!walkTargetState.active) {
      g.visible = false
      return
    }
    g.visible = true
    g.position.set(walkTargetState.x, walkTargetState.y + 0.18, walkTargetState.z)
    const pulse = 1 + Math.sin(clock.elapsedTime * 5.2) * 0.18
    if (outerRef.current) {
      outerRef.current.scale.setScalar(pulse)
    }
  })

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={outerRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.5, 28]} />
        <meshBasicMaterial color={ice.auroraEmerald} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.38, 0.68, 24]} />
        <meshBasicMaterial color={ice.auroraCyan} transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>
  )
}
