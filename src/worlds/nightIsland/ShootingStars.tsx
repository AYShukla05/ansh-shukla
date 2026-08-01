import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Trail } from '@react-three/drei'
import * as THREE from 'three'

const MIN_DELAY = 7
const MAX_DELAY = 18
const TRAVEL_DURATION = 1.3

function randomDelay() {
  return MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY)
}

// Cheap, rare ambient life in the sky — most visits will only ever catch
// one or two of these. A single reused head mesh (drei's Trail draws the
// fading streak behind it automatically) rather than a real particle
// system, since only one is ever on screen at a time.
export function ShootingStars() {
  const headRef = useRef<THREE.Mesh>(null)
  const startPos = useRef(new THREE.Vector3())
  const endPos = useRef(new THREE.Vector3())
  const elapsed = useRef(0)
  const nextAt = useRef(randomDelay())
  const traveling = useRef(false)

  useFrame((_, delta) => {
    if (!headRef.current) return

    if (!traveling.current) {
      headRef.current.visible = false
      nextAt.current -= delta
      if (nextAt.current <= 0) {
        const angle = Math.random() * Math.PI * 2
        const radius = 25 + Math.random() * 20
        const height = 22 + Math.random() * 14
        startPos.current.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius)
        endPos.current
          .copy(startPos.current)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 26,
              -10 - Math.random() * 8,
              (Math.random() - 0.5) * 26,
            ),
          )
        elapsed.current = 0
        traveling.current = true
      }
      return
    }

    elapsed.current += delta
    const t = Math.min(elapsed.current / TRAVEL_DURATION, 1)
    headRef.current.visible = true
    headRef.current.position.lerpVectors(startPos.current, endPos.current, t)

    if (t >= 1) {
      traveling.current = false
      nextAt.current = randomDelay()
    }
  })

  return (
    <Trail width={2.2} length={7} color="#eafcff" decay={3} attenuation={(w) => w}>
      <mesh ref={headRef} visible={false}>
        <sphereGeometry args={[0.08, 6, 6]} />
        <meshBasicMaterial color="#eafcff" />
      </mesh>
    </Trail>
  )
}
