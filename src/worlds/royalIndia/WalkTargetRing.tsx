import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group } from 'three'
import { elephantState } from './elephantState'
import { royal } from './palette'

export function WalkTargetRing() {
  const ref = useRef<Group>(null)

  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    g.visible = elephantState.hasWalkTarget
    if (!g.visible) return
    g.position.set(elephantState.walkTarget.x, 0.08, elephantState.walkTarget.z)
    const s = 0.85 + Math.sin(clock.elapsedTime * 5) * 0.14
    g.scale.set(s, 1, s)
  })

  return (
    <group ref={ref} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15, 1.55, 28]} />
        <meshBasicMaterial color={royal.goldBright} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.35, 0.55, 16]} />
        <meshBasicMaterial color={royal.marigold} transparent opacity={0.9} depthWrite={false} />
      </mesh>
    </group>
  )
}
