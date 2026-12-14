import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { districts, ambientLandmarks } from '../districtLayout'
import { MOUNTAIN_CENTER, ISLAND_RADIUS } from '../islandConfig'
import { candy } from '../materials/candyPalette'

// The tiny diorama inside Choco Island's WorldHub glass sphere — a scaled
// stand-in of the real island (mountain + a marker per landmark at its real
// position) rather than a generic placeholder shape.
const SCALE = 1.5 / ISLAND_RADIUS
const GROUND_Y = -0.3

function MiniGround() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
      <circleGeometry args={[1.5, 48]} />
      <meshStandardMaterial color={candy.ocean} roughness={0.3} metalness={0.1} />
    </mesh>
  )
}

function MiniMountain() {
  const [mx, mz] = MOUNTAIN_CENTER
  return (
    <group position={[mx * SCALE, 0, mz * SCALE]}>
      <mesh position={[0, 0.08, 0]}>
        <coneGeometry args={[0.36, 0.16, 20]} />
        <meshStandardMaterial color={candy.strawberry} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.19, 0]}>
        <coneGeometry args={[0.2, 0.14, 20]} />
        <meshStandardMaterial color={candy.vanilla} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <coneGeometry args={[0.09, 0.1, 20]} />
        <meshStandardMaterial color={candy.cream} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.34, 0]}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshStandardMaterial color={candy.candyRed} />
      </mesh>
    </group>
  )
}

function MiniLandmark({ position, color }: { position: [number, number]; color: string }) {
  const ref = useRef<Group>(null)
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.4
  })
  return (
    <group position={[position[0] * SCALE, 0, position[1] * SCALE]}>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 0.1, 10]} />
        <meshStandardMaterial color={candy.gingerbread} />
      </mesh>
      <group ref={ref} position={[0, 0.13, 0]}>
        <mesh>
          <icosahedronGeometry args={[0.05, 0]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
        </mesh>
      </group>
    </group>
  )
}

const LANDMARK_COLORS: Record<string, string> = {
  about: candy.candyRed,
  skills: candy.toffee,
  experience: candy.candyGreen,
  education: candy.candyLavender,
  contact: candy.candyPurple,
  project: candy.candyYellow,
  windmill: candy.graham,
}

export function ChocoIslandPreview() {
  return (
    <group position={[0, GROUND_Y, 0]}>
      <MiniGround />
      <MiniMountain />
      {districts.map((d) => (
        <MiniLandmark key={d.id} position={d.position} color={LANDMARK_COLORS[d.id] ?? candy.strawberry} />
      ))}
      {ambientLandmarks.map((a) => (
        <MiniLandmark key={a.id} position={a.position} color={LANDMARK_COLORS[a.id] ?? candy.graham} />
      ))}
    </group>
  )
}
