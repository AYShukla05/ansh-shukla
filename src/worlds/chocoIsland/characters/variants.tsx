import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { candy, candyShellMaterialProps } from '../materials/candyPalette'

// Sibling concepts to the ChocoSprite, all in the same soft-creature vein
// (Kirby / mochi / Astro Bot) — for the ?charpick comparison only. Each is a
// static model; the winner gets ChocoSprite's full bounce rig. Shared idle
// bob + blink so they read alive.

const CREAM = candy.cream
const FROST = candy.marshmallow

function Eye({ x, r = 0.25 }: { x: number; r?: number }) {
  return (
    <group position={[x, 0, 0]} rotation={[0, x > 0 ? -0.16 : 0.16, 0]} scale={[0.72, 1, 0.5]}>
      <mesh castShadow>
        <sphereGeometry args={[r, 22, 20]} />
        <meshStandardMaterial color={candy.licorice} roughness={0.26} />
      </mesh>
      <mesh position={[0, -0.11 * (r / 0.25), 0.06]} scale={[0.9, 0.55, 1]}>
        <sphereGeometry args={[r * 0.92, 18, 16]} />
        <meshStandardMaterial color={candy.skyMid} roughness={0.3} emissive={candy.candyBlue} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[-0.06, 0.11, 0.16]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color={candy.marshmallow} emissive={candy.marshmallow} emissiveIntensity={0.65} />
      </mesh>
    </group>
  )
}

function Blush({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <mesh position={[x, y, z]} scale={[1.25, 0.7, 0.3]}>
      <sphereGeometry args={[0.075, 14, 12]} />
      <meshStandardMaterial color={candy.candyPink} roughness={0.55} transparent opacity={0.55} />
    </mesh>
  )
}

function Mouth({ y, z }: { y: number; z: number }) {
  return (
    <mesh position={[0, y, z]} rotation={[0.12, 0, Math.PI]}>
      <torusGeometry args={[0.07, 0.02, 10, 18, Math.PI * 0.95]} />
      <meshStandardMaterial color={candy.cocoa} roughness={0.5} />
    </mesh>
  )
}

/** Idle breathe/hop + optional showcase turn (disabled when driven by Character.tsx). */
function Alive({ children, offset = 0, showcase = true }: { children: ReactNode; offset?: number; showcase?: boolean }) {
  const g = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + offset
    if (g.current) {
      g.current.rotation.y = showcase ? -0.3 + Math.sin(t * 0.35) * 0.6 : 0
      g.current.position.y = Math.abs(Math.sin(t * 1.4)) * (showcase ? 0.06 : 0.03)
      const s = 1 + Math.sin(t * 2.6) * 0.02
      g.current.scale.set(2 - s, s, 2 - s)
    }
    const bp = (t + offset) % 3.1
    const bl = bp < 0.12 ? Math.sin((bp / 0.12) * Math.PI) : 0
    if (eyes.current) eyes.current.scale.y = 1 - bl * 0.9
  })
  return (
    <group ref={g}>
      {children}
      <group ref={eyes} name="eyes" />
    </group>
  )
}

export interface VariantProps {
  showcase?: boolean
}

// ---------------------------------------------------------------------------
// 2 · Marshmallow Blob — roundest & simplest, one frosting tuft + cherry
export function MarshmallowBlob({ showcase = true }: VariantProps = {}) {
  return (
    <Alive offset={11} showcase={showcase}>
      <mesh castShadow position={[0, 0.86, 0]}>
        <sphereGeometry args={[0.86, 34, 28]} />
        <meshStandardMaterial color={FROST} roughness={0.9} />
      </mesh>
      {/* mint underside band */}
      <mesh position={[0, 0.42, 0]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[0.855, 28, 20, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38]} />
        <meshStandardMaterial color={candy.mint} roughness={0.85} />
      </mesh>
      {/* nub arms */}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.82, 0.78, 0.06]} scale={[0.7, 1, 0.7]}>
          <sphereGeometry args={[0.16, 14, 12]} />
          <meshStandardMaterial color={FROST} roughness={0.9} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.3, 0.06, 0.12]} scale={[1, 0.5, 1.3]}>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial color={candy.strawberry} roughness={0.7} />
        </mesh>
      ))}
      {/* eyes / face */}
      <group position={[-0.24, 1.02, 0.64]}>
        <Eye x={0} r={0.24} />
      </group>
      <group position={[0.24, 1.02, 0.64]}>
        <Eye x={0} r={0.24} />
      </group>
      <Mouth y={0.82} z={0.82} />
      <Blush x={-0.52} y={0.9} z={0.56} />
      <Blush x={0.52} y={0.9} z={0.56} />
      {/* single frosting tuft + cherry */}
      <mesh castShadow position={[0, 1.6, 0]} scale={[1, 1.3, 1]}>
        <sphereGeometry args={[0.22, 18, 14]} />
        <meshStandardMaterial color={FROST} roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0.02, 1.84, 0]} scale={[1, 1.2, 1]}>
        <sphereGeometry args={[0.12, 14, 12]} />
        <meshStandardMaterial color={FROST} roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0.03, 2.0, 0.02]}>
        <sphereGeometry args={[0.12, 18, 14]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
    </Alive>
  )
}

// ---------------------------------------------------------------------------
// 3 · Chip Creature — cream body, choc-chip spots, floppy chocolate ears
export function ChipCreature({ showcase = true }: VariantProps = {}) {
  const chips: [number, number, number][] = [
    [0.32, 1.0, 0.66],
    [-0.4, 0.78, 0.6],
    [0.12, 0.62, 0.78],
    [-0.16, 1.24, 0.6],
    [0.46, 1.3, 0.42],
  ]
  return (
    <Alive offset={4} showcase={showcase}>
      <mesh castShadow position={[0, 0.92, 0]} scale={[1, 1.04, 0.98]}>
        <sphereGeometry args={[0.82, 34, 28]} />
        <meshStandardMaterial color={CREAM} roughness={0.86} />
      </mesh>
      {chips.map((p, i) => (
        <mesh key={i} castShadow position={p} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.055, 0.075, 8]} />
          <meshStandardMaterial color={candy.chocolate} roughness={0.5} />
        </mesh>
      ))}
      {/* floppy chocolate ears */}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.6, 1.5, 0]} rotation={[0.2, 0, s * 0.9]} scale={[0.7, 1.2, 0.5]}>
          <sphereGeometry args={[0.2, 16, 14]} />
          <meshStandardMaterial color={candy.chocolateMilk} roughness={0.6} />
        </mesh>
      ))}
      {/* caramel paws */}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.3, 0.06, 0.12]} scale={[1, 0.5, 1.35]}>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial color={candy.caramel} roughness={0.6} />
        </mesh>
      ))}
      {/* mint scarf accent */}
      <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.6, 0.06, 10, 24]} />
        <meshStandardMaterial color={candy.mintRich} roughness={0.5} />
      </mesh>
      {/* swirl tail */}
      <mesh castShadow position={[0, 0.9, -0.78]} rotation={[Math.PI / 2, 0.4, 0]}>
        <torusGeometry args={[0.11, 0.05, 10, 18, Math.PI * 1.6]} />
        <meshStandardMaterial color={candy.chocolateMilk} roughness={0.6} />
      </mesh>
      <group position={[-0.24, 1.06, 0.64]}>
        <Eye x={0} r={0.23} />
      </group>
      <group position={[0.24, 1.06, 0.64]}>
        <Eye x={0} r={0.23} />
      </group>
      <Mouth y={0.86} z={0.8} />
      <Blush x={-0.52} y={0.94} z={0.55} />
      <Blush x={0.52} y={0.94} z={0.55} />
    </Alive>
  )
}

// ---------------------------------------------------------------------------
// 4 · Puff Animal — a four-legged fantasy critter with a candy-swirl tail
export function PuffAnimal({ showcase = true }: VariantProps = {}) {
  return (
    <Alive offset={7} showcase={showcase}>
      {/* horizontal fluffy body */}
      <mesh castShadow position={[0, 0.7, -0.1]} scale={[1, 0.92, 1.25]}>
        <sphereGeometry args={[0.62, 30, 24]} />
        <meshStandardMaterial color={CREAM} roughness={0.9} />
      </mesh>
      {/* head merges at the front */}
      <mesh castShadow position={[0, 0.82, 0.5]} scale={[1, 0.95, 0.95]}>
        <sphereGeometry args={[0.5, 28, 22]} />
        <meshStandardMaterial color={CREAM} roughness={0.9} />
      </mesh>
      {/* oversized ears */}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.34, 1.28, 0.42]} rotation={[0.1, 0, s * 0.35]} scale={[0.55, 1.3, 0.4]}>
          <sphereGeometry args={[0.22, 16, 14]} />
          <meshStandardMaterial color={CREAM} roughness={0.9} />
        </mesh>
      ))}
      {/* pink patch on the back */}
      <mesh position={[0, 1.06, -0.24]} scale={[1.1, 0.4, 1]}>
        <sphereGeometry args={[0.42, 20, 16]} />
        <meshStandardMaterial color={candy.strawberry} roughness={0.7} transparent opacity={0.5} />
      </mesh>
      {/* four stubby legs */}
      {[
        [-0.34, 0.6],
        [0.34, 0.6],
        [-0.32, -0.62],
        [0.32, -0.62],
      ].map(([x, z], i) => (
        <mesh key={i} castShadow position={[x, 0.14, z]} scale={[1, 0.7, 1]}>
          <sphereGeometry args={[0.17, 14, 12]} />
          <meshStandardMaterial color={candy.strawberry} roughness={0.7} />
        </mesh>
      ))}
      {/* candy-swirl tail */}
      <mesh castShadow position={[0, 0.9, -0.78]} rotation={[Math.PI / 2, 0.5, 0]}>
        <torusGeometry args={[0.13, 0.055, 12, 22, Math.PI * 1.8]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyPink)} />
      </mesh>
      <group position={[-0.19, 0.9, 0.92]}>
        <Eye x={0} r={0.2} />
      </group>
      <group position={[0.19, 0.9, 0.92]}>
        <Eye x={0} r={0.2} />
      </group>
      <mesh position={[0, 0.74, 1.0]}>
        <sphereGeometry args={[0.05, 12, 10]} />
        <meshStandardMaterial color={candy.strawberryRich} roughness={0.5} />
      </mesh>
      <Blush x={-0.42} y={0.78} z={0.82} />
      <Blush x={0.42} y={0.78} z={0.82} />
    </Alive>
  )
}

// ---------------------------------------------------------------------------
// 5 · Berry Sprout — grew out of the frosting; strawberry head, cream body
export function BerrySprout({ showcase = true }: VariantProps = {}) {
  const seeds: [number, number][] = [
    [-0.22, 1.18],
    [0.18, 1.06],
    [-0.05, 1.34],
    [0.3, 1.3],
    [-0.34, 0.98],
    [0.08, 0.86],
  ]
  return (
    <Alive offset={2} showcase={showcase}>
      {/* strawberry head */}
      <mesh castShadow position={[0, 1.18, 0]} scale={[1, 1.08, 0.95]}>
        <sphereGeometry args={[0.62, 30, 24]} />
        <meshStandardMaterial color={candy.strawberry} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.78, 0]} scale={[0.7, 0.7, 0.7]}>
        <sphereGeometry args={[0.62, 24, 20]} />
        <meshStandardMaterial color={candy.strawberryDeep} roughness={0.7} />
      </mesh>
      {/* cream lower body */}
      <mesh castShadow position={[0, 0.5, 0.06]} scale={[1, 0.9, 1]}>
        <sphereGeometry args={[0.44, 24, 20]} />
        <meshStandardMaterial color={CREAM} roughness={0.88} />
      </mesh>
      {/* seed freckles */}
      {seeds.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.58 + (i % 3) * 0.008]} rotation={[0.4, 0, 0.3]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshStandardMaterial color={candy.vanillaDeep} roughness={0.5} />
        </mesh>
      ))}
      {/* leaf ears */}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.42, 1.62, -0.02]} rotation={[0.2, 0, s * 0.7]} scale={[0.5, 1, 0.35]}>
          <sphereGeometry args={[0.22, 14, 12]} />
          <meshStandardMaterial color={candy.candyGreen} roughness={0.55} />
        </mesh>
      ))}
      {/* frosting + leaf sprout on top */}
      <mesh castShadow position={[0, 1.86, 0]} scale={[1, 1.2, 1]}>
        <sphereGeometry args={[0.13, 14, 12]} />
        <meshStandardMaterial color={FROST} roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0.06, 2.02, 0]} rotation={[0.3, 0.4, 0.5]} scale={[0.5, 1, 0.3]}>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshStandardMaterial color={candy.candyGreen} roughness={0.55} />
      </mesh>
      {/* tiny legs */}
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 0.22, 0.1, 0.1]} scale={[1, 0.5, 1.3]}>
          <sphereGeometry args={[0.16, 14, 12]} />
          <meshStandardMaterial color={candy.strawberryDeep} roughness={0.7} />
        </mesh>
      ))}
      <group position={[-0.2, 1.14, 0.56]}>
        <Eye x={0} r={0.2} />
      </group>
      <group position={[0.2, 1.14, 0.56]}>
        <Eye x={0} r={0.2} />
      </group>
      <Mouth y={0.96} z={0.62} />
      <Blush x={-0.44} y={1.02} z={0.48} />
      <Blush x={0.44} y={1.02} z={0.48} />
    </Alive>
  )
}
