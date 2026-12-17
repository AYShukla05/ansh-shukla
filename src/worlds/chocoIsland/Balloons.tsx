import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { candy, candyStripeMaterialProps, cookieMaterialProps, icingMaterialProps } from './materials/candyPalette'

// Drifting hot-air balloons — a reference signature. Slow circular drift
// plus a gentle bob; canopies are candy-striped, baskets are gingerbread.
// Purely atmospheric, well above everything, no collision.

function hash(i: number, s: number): number {
  const n = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453
  return n - Math.floor(n)
}

const STRIPES: [string, string][] = [
  [candy.cream, candy.candyRed],
  [candy.cream, candy.candyTeal],
  [candy.candyYellow, candy.strawberryDeep],
  [candy.cream, candy.candyPurple],
  [candy.candyOrange, candy.cream],
]

function Balloon({ i }: { i: number }) {
  const ref = useRef<Group>(null)
  const spec = useMemo(() => {
    const midValley = i >= 7
    const valleyPhases = [-0.2, 1.8, 4.1]
    const radius = midValley ? 130 + (i - 7) * 34 + hash(i, 1) * 14 : 220 + hash(i, 1) * 260
    const height = midValley ? 68 + (i - 7) * 16 + hash(i, 2) * 10 : 95 + hash(i, 2) * 90
    const speed = midValley ? 0.022 + (i - 7) * 0.008 : 0.03 + hash(i, 3) * 0.05
    const phase = midValley ? valleyPhases[(i - 7) % valleyPhases.length] : hash(i, 4) * Math.PI * 2
    const scale = midValley ? 4.4 + (i - 7) * 0.7 : 5 + hash(i, 5) * 4
    return { radius, height, speed, phase, scale, stripe: STRIPES[i % STRIPES.length] }
  }, [i])

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime * spec.speed + spec.phase
    ref.current.position.set(
      Math.cos(t) * spec.radius,
      spec.height + Math.sin(clock.elapsedTime * 0.4 + spec.phase) * 3,
      Math.sin(t) * spec.radius,
    )
    ref.current.rotation.y = -t
  })

  return (
    <group ref={ref} scale={spec.scale}>
      {/* teardrop canopy: a sphere pinched to a point at the bottom */}
      <mesh castShadow>
        <sphereGeometry args={[1, 20, 16]} />
        <meshStandardMaterial {...candyStripeMaterialProps(spec.stripe[0], spec.stripe[1], 8)} />
      </mesh>
      <mesh position={[0, -1.1, 0]} castShadow>
        <coneGeometry args={[0.7, 1.2, 16]} />
        <meshStandardMaterial {...icingMaterialProps(spec.stripe[1])} />
      </mesh>
      {/* rigging + basket */}
      {[
        [0.4, 0.4],
        [-0.4, 0.4],
        [0.4, -0.4],
        [-0.4, -0.4],
      ].map(([x, z], k) => (
        <mesh key={k} position={[x, -1.9, z]}>
          <cylinderGeometry args={[0.03, 0.03, 1.4, 5]} />
          <meshStandardMaterial color={candy.gingerbreadDeep} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, -2.7, 0]} castShadow>
        <boxGeometry args={[0.9, 0.7, 0.9]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
    </group>
  )
}

export function Balloons({ count = 10 }: { count?: number }) {
  return (
    <group>
      {Array.from({ length: count }, (_, i) => (
        <Balloon key={i} i={i} />
      ))}
    </group>
  )
}
