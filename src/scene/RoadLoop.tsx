import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'

const PULSE_RADIUS = 8.8
const PULSE_SPEED = 0.35

// A small glowing point continuously circling the track — a cheap way to
// give the whole loop a sense of current running through it, rather than
// the road only reading as "lit" where the player happens to be standing.
function RoadPulse() {
  const ref = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (!ref.current) return
    const angle = clock.elapsedTime * PULSE_SPEED
    ref.current.position.set(Math.sin(angle) * PULSE_RADIUS, 0.06, Math.cos(angle) * PULSE_RADIUS)
  })

  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={3} />
      </mesh>
      <pointLight color="#8b7cf6" intensity={6} distance={4} decay={2} />
    </group>
  )
}

export function RoadLoop() {
  return (
    <>
      <group position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh receiveShadow>
          <ringGeometry args={[7.8, 9.8, 64]} />
          <meshStandardMaterial color="#25335c" />
        </mesh>
        <mesh position={[0, 0, 0.001]}>
          <ringGeometry args={[8.7, 8.9, 64]} />
          <meshStandardMaterial
            color="#3b82f6"
            emissive="#3b82f6"
            emissiveIntensity={0.8}
            transparent
            opacity={0.6}
          />
        </mesh>
      </group>
      <RoadPulse />
    </>
  )
}
