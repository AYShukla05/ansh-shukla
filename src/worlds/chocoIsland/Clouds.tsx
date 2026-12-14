import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { candy } from './materials/candyPalette'

interface CloudSpec {
  position: [number, number, number]
  scale: number
  driftSpeed: number
  puffs: { offset: [number, number, number]; radius: number }[]
}

function hash(i: number, seed: number): number {
  const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
  return n - Math.floor(n)
}

/** Puffy cotton-candy cloud banks — each a cluster of offset puffs (never
 * one smooth blob) drifting slowly across the sky. */
export function IslandClouds() {
  const groupRef = useRef<Group>(null)
  const clouds = useMemo<CloudSpec[]>(() => {
    const list: CloudSpec[] = []
    for (let i = 0; i < 26; i++) {
      const angle = hash(i, 1) * Math.PI * 2
      const dist = 280 + hash(i, 2) * 460
      const height = 110 + hash(i, 3) * 150
      const scale = 10 + hash(i, 4) * 20
      const puffCount = 4 + Math.floor(hash(i, 5) * 4)
      const puffs = Array.from({ length: puffCount }, (_, p) => ({
        offset: [
          (hash(i * 7 + p, 6) - 0.5) * 2.6,
          (hash(i * 7 + p, 7) - 0.5) * 0.7,
          (hash(i * 7 + p, 8) - 0.5) * 1.8,
        ] as [number, number, number],
        radius: 0.6 + hash(i * 7 + p, 9) * 0.6,
      }))
      list.push({
        position: [Math.cos(angle) * dist, height, Math.sin(angle) * dist],
        scale,
        driftSpeed: 0.5 + hash(i, 10) * 1.0,
        puffs,
      })
    }
    return list
  }, [])

  useFrame((_, delta) => {
    if (!groupRef.current) return
    // The bird's-eye camera now rides ~60 units above the character and well
    // under the cloud deck (110-260), looking along the heading rather than
    // straight down, so no cloud sits between it and the ground — clouds read
    // fine from it and add depth to the horizon, so they stay visible in
    // every mode.
    groupRef.current.visible = true
    groupRef.current.children.forEach((child, i) => {
      child.position.x += clouds[i].driftSpeed * delta
      if (child.position.x > 1000) child.position.x = -1000
    })
  })

  return (
    <group ref={groupRef}>
      {clouds.map((cloud, i) => (
        <group key={i} position={cloud.position} scale={cloud.scale}>
          {cloud.puffs.map((puff, p) => (
            <mesh key={p} position={puff.offset}>
              <sphereGeometry args={[puff.radius, 12, 10]} />
              <meshStandardMaterial
                color={p % 2 === 0 ? candy.cloudLight : candy.cloudPink}
                roughness={0.96}
                metalness={0}
                fog={false}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
