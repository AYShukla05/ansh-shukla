import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh } from 'three'

const BASE_SCALE = 1
const PULSE_AMOUNT = 0.08
const PULSE_SPEED = 1.6

export function HoloIcosahedron({
  position,
  color,
}: {
  position: [number, number, number]
  color: string
}) {
  const ref = useRef<Mesh>(null)

  useFrame(({ clock }, delta) => {
    if (!ref.current) return
    ref.current.rotation.y += delta * 0.6
    ref.current.rotation.x += delta * 0.25
    // A constant spin alone reads as a mechanism running, not something
    // alive — a slow breathing scale on top is the difference between
    // "spinning prop" and "idling ambient detail worth a second look."
    const pulse = BASE_SCALE + Math.sin(clock.elapsedTime * PULSE_SPEED) * PULSE_AMOUNT
    ref.current.scale.setScalar(pulse)
  })

  return (
    <mesh ref={ref} position={position}>
      <icosahedronGeometry args={[0.6, 0]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1.4}
        wireframe
      />
    </mesh>
  )
}
