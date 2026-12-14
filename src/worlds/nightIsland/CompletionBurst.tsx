import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore } from '../../store/useGameStore'
import { sections } from '../../content/sections'

const PARTICLE_COUNT = 28
const BURST_DURATION = 1.6
const BURST_COLORS = ['#22d3c8', '#3b82f6', '#8b7cf6', '#f59e0b']

interface Particle {
  dir: THREE.Vector3
  speed: number
  color: string
}

function makeParticles(): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.4
    const upward = 0.4 + Math.random() * 0.8
    return {
      dir: new THREE.Vector3(Math.cos(angle), upward, Math.sin(angle)).normalize(),
      speed: 3 + Math.random() * 3,
      color: BURST_COLORS[i % BURST_COLORS.length],
    }
  })
}

/** A brief particle burst over the plaza when every stop has been
 * visited — mounts only for the ~1.6s it plays, not a permanent addition
 * to the scene. */
export function CompletionBurst() {
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const [active, setActive] = useState(false)
  const fired = useRef(false)
  const particlesRef = useRef<Particle[]>([])
  const groupRef = useRef<THREE.Group>(null)
  const elapsed = useRef(0)

  useEffect(() => {
    if (fired.current || visitedCount < sections.length) return
    fired.current = true
    particlesRef.current = makeParticles()
    elapsed.current = 0
    setActive(true)
    const timer = setTimeout(() => setActive(false), BURST_DURATION * 1000)
    return () => clearTimeout(timer)
  }, [visitedCount])

  useFrame((_, delta) => {
    if (!active || !groupRef.current) return
    elapsed.current += delta
    const t = Math.min(elapsed.current / BURST_DURATION, 1)
    groupRef.current.children.forEach((child, i) => {
      const particle = particlesRef.current[i]
      if (!particle) return
      child.position.copy(particle.dir).multiplyScalar(particle.speed * t)
      child.position.y += 1.5 - t * 1.2
      const mesh = child as THREE.Mesh
      const material = mesh.material as THREE.MeshStandardMaterial
      material.opacity = 1 - t
      mesh.scale.setScalar(1 - t * 0.5)
    })
  })

  if (!active) return null

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {particlesRef.current.map((particle, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.12, 6, 6]} />
          <meshStandardMaterial
            color={particle.color}
            emissive={particle.color}
            emissiveIntensity={2}
            transparent
            opacity={1}
          />
        </mesh>
      ))}
    </group>
  )
}
