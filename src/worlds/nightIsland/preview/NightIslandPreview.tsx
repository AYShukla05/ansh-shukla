import { useRef } from 'react'
import type { ComponentType } from 'react'
import { useFrame } from '@react-three/fiber'
import { Stars, Sparkles } from '@react-three/drei'
import type { Group, Mesh } from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { buildings } from '../buildings/buildingLayout'

// Scales the real world's ~15.3-unit road-loop radius (buildingLayout.ts —
// 1.6x'd from the original ~9.5 for more real driving distance) down to
// fit inside a glass sphere of radius 1.7 with margin to spare. Every
// position/height below is derived from this one factor applied to the
// real world's actual numbers, not hand-guessed — so if the real layout
// changes, updating this file to match is a small, obvious diff, not a
// re-invention.
const SCALE = 0.0875
// Closer to sphere-center than the ground truly needs, on purpose: it fills
// more of the sphere's own volume (less empty dome above the buildings)
// rather than sitting entirely in the bottom third, which is closer to how
// the reference dioramas actually use the space.
const GROUND_Y = -0.35

function SpinningIcosahedron({ position }: { position: [number, number, number] }) {
  const ref = useRef<Mesh>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame((_, delta) => {
    if (reducedMotion || !ref.current) return
    ref.current.rotation.x += delta * 0.6
    ref.current.rotation.y += delta * 0.9
  })

  return (
    <mesh ref={ref} position={position}>
      <icosahedronGeometry args={[0.05, 0]} />
      <meshStandardMaterial color="#eafcff" emissive="#8b7cf6" emissiveIntensity={0.8} flatShading />
    </mesh>
  )
}

// Same two-ring geometry and colors as the real RoadLoop (src/scene/RoadLoop.tsx).
function MiniRoadLoop() {
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[7.8 * SCALE, 9.8 * SCALE, 48]} />
        <meshStandardMaterial color="#25335c" />
      </mesh>
      <mesh position={[0, 0, 0.001]}>
        <ringGeometry args={[8.7 * SCALE, 8.9 * SCALE, 48]} />
        <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={0.8} transparent opacity={0.6} />
      </mesh>
    </group>
  )
}

// A solid ground disc under everything — without this the buildings/road
// had nothing to actually sit on, reading as pieces floating in empty
// space rather than a small contained world. Lighter and less metallic
// than the real world's own ground plane (which relies on the real
// world's dim night lighting for contrast) — under this diorama's bright
// display-case lighting, that same dark navy stayed hard to tell apart
// from the void beyond the sphere's contents.
function MiniGround() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
      <circleGeometry args={[1.5, 48]} />
      <meshStandardMaterial color="#2c3e6b" roughness={0.65} metalness={0.12} />
    </mesh>
  )
}

// The same three primitives as the real Plaza monument (src/scene/Plaza.tsx),
// scaled down, minus its Html nameplate.
function MiniPlaza() {
  return (
    <group scale={SCALE}>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[2.4, 2.6, 0.3, 16]} />
        <meshStandardMaterial color="#1a2340" flatShading />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <torusGeometry args={[2.5, 0.08, 6, 24]} />
        <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.35, 0.5, 1.2, 6]} />
        <meshStandardMaterial color="#22d3c8" flatShading />
      </mesh>
    </group>
  )
}

// Simplified stand-ins for each real building kind (src/scene/buildings/
// Building.tsx) — same silhouette language and the exact accent color from
// buildingLayout.ts per building, with labels/glow/collision/audio stripped
// out since none of that applies to a static diorama.
function MiniHouse({ color, height }: { color: string; height: number }) {
  return (
    <>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[0.42, height, 0.42]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height + 0.06, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.32, 0.13, 4]} />
        <meshStandardMaterial color="#9c6234" flatShading />
      </mesh>
    </>
  )
}

function MiniWorkshop({ color, height }: { color: string; height: number }) {
  const domeRadius = 0.32
  return (
    <>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[0.42, height, 0.42]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height + 0.01, 0]}>
        <sphereGeometry args={[domeRadius, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.3}
          transparent
          opacity={0.5}
          flatShading
        />
      </mesh>
      <SpinningIcosahedron position={[0, height + domeRadius * 0.55, 0]} />
    </>
  )
}

function MiniPavilion({ color, height }: { color: string; height: number }) {
  return (
    <>
      <mesh position={[0, 0.017, 0]}>
        <boxGeometry args={[0.2, 0.034, 0.2]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, height, 6]} />
        <meshStandardMaterial color="#3b4664" flatShading />
      </mesh>
      <mesh position={[0, height + 0.015, 0]}>
        <boxGeometry args={[0.224, 0.025, 0.224]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
    </>
  )
}

function MiniTower({ color, height }: { color: string; height: number }) {
  const tier1 = height * 0.52
  const tier2 = height * 0.48
  return (
    <>
      <mesh position={[0, tier1 / 2, 0]}>
        <boxGeometry args={[0.39, tier1, 0.39]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, tier1 + tier2 / 2, 0]}>
        <boxGeometry args={[0.34, tier2, 0.34]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height + 0.06, 0]}>
        <sphereGeometry args={[0.028, 8, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} />
      </mesh>
    </>
  )
}

function MiniLighthouse({ color, height }: { color: string; height: number }) {
  const shaftHeight = height * 0.82
  const lanternY = shaftHeight + 0.05

  return (
    <>
      <mesh position={[0, shaftHeight / 2, 0]}>
        <cylinderGeometry args={[0.12, 0.196, shaftHeight, 10]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, lanternY, 0]}>
        <boxGeometry args={[0.182, 0.084, 0.182]} />
        <meshStandardMaterial color="#eafcff" emissive={color} emissiveIntensity={2} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, lanternY + 0.09, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.14, 0.08, 4]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, lanternY + 0.14, 0]}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2.5} />
      </mesh>
    </>
  )
}

// A simplified open-carport stand-in — two side walls, a roof, and a
// glowing lintel — echoing Building.tsx's GarageBuilding silhouette at
// diorama scale, same as every other Mini* stand-in here.
function MiniGarage({ color, height }: { color: string; height: number }) {
  const halfWidth = 0.16
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * halfWidth, height / 2, 0]}>
          <boxGeometry args={[0.03, height, 0.34]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
      ))}
      <mesh position={[0, height + 0.02, 0]}>
        <boxGeometry args={[halfWidth * 2 + 0.08, 0.03, 0.4]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height - 0.02, 0.17]}>
        <boxGeometry args={[halfWidth * 2, 0.03, 0.02]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
      </mesh>
    </>
  )
}

const KIND_RENDERERS: Record<string, ComponentType<{ color: string; height: number }>> = {
  house: MiniHouse,
  workshop: MiniWorkshop,
  pavilion: MiniPavilion,
  tower: MiniTower,
  lighthouse: MiniLighthouse,
  garage: MiniGarage,
}

// A tiny version of the actual Car (src/scene/Car.tsx) — same blue
// chassis / teal cabin — circling the loop at the real road's radius.
function MiniCar() {
  const ref = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()
  const radius = 8.8 * SCALE

  useFrame(({ clock }) => {
    if (reducedMotion || !ref.current) return
    const angle = clock.elapsedTime * 0.4
    ref.current.position.set(Math.sin(angle) * radius, 0.02, Math.cos(angle) * radius)
    ref.current.rotation.y = angle
  })

  return (
    <group ref={ref}>
      <mesh>
        <boxGeometry args={[0.06, 0.02, 0.13]} />
        <meshStandardMaterial color="#3b82f6" flatShading />
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.05, 0.015, 0.065]} />
        <meshStandardMaterial color="#22d3c8" flatShading />
      </mesh>
    </group>
  )
}

// The same two atmosphere layers the real world uses (src/scene/Sky.tsx,
// Ambience.tsx) — drei's Stars/Sparkles, already a dependency and cheap
// (both are just point clouds). Centered on the sphere itself, not shifted
// down with the ground, so they fill the dome's empty upper volume instead
// of leaving it bare — this is what a real snow-globe's glass actually has
// throughout its whole interior, not just around the miniature at the base.
function MiniSky() {
  return <Stars radius={1.55} depth={0.6} count={90} factor={0.045} saturation={0} fade speed={0.4} />
}

function MiniAmbience() {
  return (
    <>
      <Sparkles count={22} scale={[1.3, 0.8, 1.3]} size={1.4} speed={0.25} opacity={0.55} color="#8b7cf6" />
      <Sparkles count={18} scale={[1.55, 0.6, 1.55]} size={1.8} speed={0.1} opacity={0.2} color="#3b82f6" />
    </>
  )
}

// The tiny scene living inside Night Island's glass sphere: a genuine
// scaled-down replica of the real world (buildingLayout.ts + RoadLoop +
// Plaza + Car) — every building's kind, position, and accent color matches
// its real counterpart exactly, just rebuilt from far fewer primitives
// (no labels/glow/collision/audio, none of which apply to a static
// diorama). Not generic stand-in shapes.
export function NightIslandPreview() {
  return (
    <>
      <MiniSky />
      <MiniAmbience />
      <group position={[0, GROUND_Y, 0]}>
        <MiniGround />
        <MiniRoadLoop />
        <MiniPlaza />
        <MiniCar />
        {buildings.map((building) => {
          const Renderer = KIND_RENDERERS[building.kind]
          const [x, , z] = building.position
          return (
            <group key={building.id} position={[x * SCALE, 0, z * SCALE]}>
              <Renderer color={building.color} height={building.height * SCALE} />
            </group>
          )
        })}
      </group>
    </>
  )
}
