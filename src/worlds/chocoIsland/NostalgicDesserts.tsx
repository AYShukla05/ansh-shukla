import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CatmullRomCurve3,
  DoubleSide,
  type Group,
  type InstancedMesh,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from 'three'
import { getTerrainHeight } from './terrainHeight'
import { getRiverChannelInfo } from './riverPath'
import { harbourLocalToWorld } from './harbourLayout'
import { SUMMIT_OVERLOOK, SUMMIT_SKYWALK, TRAILHEAD_POINT, TRAILHEAD_YAW } from './mountainTrailLayout'
import { registerSolidCircles } from './structureColliders'
import { getContactShadowTexture } from './materials/proceduralTextures'
import {
  candy,
  candyShellMaterialProps,
  candyStripeMaterialProps,
  caramelMaterialProps,
  cookieMaterialProps,
  frostyMaterialProps,
  icingMaterialProps,
} from './materials/candyPalette'

// =========================================================================
// Nostalgic 90s / 2000s Candy & Dessert Props — curated, logo-free, playful
// silhouettes placed across Bonbon Isle for instant delight and storytelling.
// Every material resolves strictly through candyPalette.ts (zero raw hex).
// =========================================================================

const OCEAN_Y = -1.2
const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const UP = new Vector3(0, 1, 0)

const BRIGHT_CANDY = [
  candy.candyRed,
  candy.candyYellow,
  candy.candyBlue,
  candy.candyGreen,
  candy.candyPink,
  candy.candyOrange,
]

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7 + 91.3) * 43758.5453
  return n - Math.floor(n)
}

function isDryLand(x: number, z: number): boolean {
  const y = getTerrainHeight(x, z)
  if (y < 0.35) return false
  const river = getRiverChannelInfo(x, z)
  return river.distance > river.halfWidth + 4.5
}

// -------------------------------------------------------------------------
// 1. Sprinkled Glazed Donut (float ring / life-preserver / scenic prop)
// -------------------------------------------------------------------------
function GlazedDonut({
  radius = 2.6,
  tube = 0.92,
  glaze,
  seed = 1,
}: {
  radius?: number
  tube?: number
  glaze: string
  seed?: number
}) {
  const sprinkles = useMemo(() => {
    const out: { pos: [number, number, number]; rot: [number, number, number]; color: string }[] = []
    for (let i = 0; i < 18; i++) {
      const u = (i / 18) * Math.PI * 2 + hash(i, seed) * 0.25
      const v = (hash(i, seed + 7) - 0.5) * 1.15
      const r = radius + Math.cos(v) * (tube + 0.08)
      const y = Math.sin(v) * (tube + 0.08)
      out.push({
        pos: [Math.cos(u) * r, y + 0.14, Math.sin(u) * r],
        rot: [hash(i, seed + 13) * 0.8, u + hash(i, seed + 19) * 1.4, hash(i, seed + 23) * 0.8],
        color: BRIGHT_CANDY[i % BRIGHT_CANDY.length],
      })
    }
    return out
  }, [radius, tube, seed])

  return (
    <group>
      {/* golden fried dough ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[radius, tube, 14, 28]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      {/* glossy top glaze cap */}
      <mesh position={[0, tube * 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.72]} castShadow>
        <torusGeometry args={[radius, tube * 0.96, 12, 28]} />
        <meshStandardMaterial {...icingMaterialProps(glaze)} />
      </mesh>
      {/* cheerful sprinkles */}
      {sprinkles.map((sp, i) => (
        <mesh key={i} position={sp.pos} rotation={sp.rot}>
          <capsuleGeometry args={[tube * 0.075, tube * 0.24, 4, 6]} />
          <meshStandardMaterial {...candyShellMaterialProps(sp.color)} />
        </mesh>
      ))}
    </group>
  )
}

function FloatingDonut({
  x,
  z,
  glaze,
  seed,
  scale = 1,
}: {
  x: number
  z: number
  glaze: string
  seed: number
  scale?: number
}) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!ref.current) return
    ref.current.position.y = OCEAN_Y + 0.32 + Math.sin(t * 1.15 + seed * 1.7) * 0.18
    ref.current.rotation.z = Math.sin(t * 0.75 + seed) * 0.08
    ref.current.rotation.x = Math.cos(t * 0.65 + seed * 2) * 0.07
    ref.current.rotation.y = seed + t * 0.12
  })
  return (
    <group ref={ref} position={[x, OCEAN_Y + 0.32, z]} scale={scale}>
      <GlazedDonut radius={2.5} tube={0.9} glaze={glaze} seed={seed} />
    </group>
  )
}

// -------------------------------------------------------------------------
// 2. Red-White-Blue Rocket Popsicle channel marker buoys
// -------------------------------------------------------------------------
function RocketPopsicleBuoy({ x, z, seed }: { x: number; z: number; seed: number }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!ref.current) return
    ref.current.position.y = OCEAN_Y + 0.15 + Math.sin(t * 1.05 + seed * 2.1) * 0.2
    ref.current.rotation.z = 0.14 + Math.sin(t * 0.8 + seed) * 0.07
    ref.current.rotation.x = Math.cos(t * 0.7 + seed * 1.3) * 0.06
  })
  return (
    <group ref={ref} position={[x, OCEAN_Y + 0.15, z]}>
      {/* wooden stick */}
      <mesh position={[0, -1.1, 0]} castShadow>
        <boxGeometry args={[0.7, 3.6, 0.26]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      {/* blue base band */}
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[1.3, 1.38, 2.2, 6]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyBlue)} />
      </mesh>
      {/* white lemon-lime middle band */}
      <mesh position={[0, 3.55, 0]} castShadow>
        <cylinderGeometry args={[1.15, 1.3, 2.0, 6]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
      </mesh>
      {/* cherry red rocket tip */}
      <mesh position={[0, 5.45, 0]} castShadow>
        <cylinderGeometry args={[0.32, 1.15, 2.0, 6]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
      <mesh position={[0, 6.45, 0]} castShadow>
        <sphereGeometry args={[0.34, 12, 10]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
    </group>
  )
}

// -------------------------------------------------------------------------
// 3. Stacked Chocolate-and-Cream Sandwich Cookies
// -------------------------------------------------------------------------
function SandwichCookie({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: {
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.7, 0.34, 22]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.chocolateDeep)} />
      </mesh>
      <mesh position={[0, 0.56, 0]} castShadow>
        <cylinderGeometry args={[1.56, 1.56, 0.32, 22]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
      </mesh>
      <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.7, 1.65, 0.34, 22]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.chocolateDeep)} />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.15, 0.08, 8, 20]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.chocolate)} />
      </mesh>
    </group>
  )
}

function SandwichCookieStack({ x, z, rot = 0 }: { x: number; z: number; rot?: number }) {
  const y = getTerrainHeight(x, z)
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      <SandwichCookie position={[0, 0, 0]} />
      <SandwichCookie position={[0.14, 1.05, -0.08]} rotation={[0.02, 0.6, -0.03]} scale={0.96} />
      <SandwichCookie position={[-0.08, 2.06, 0.06]} rotation={[-0.03, 1.3, 0.02]} scale={0.92} />
      <SandwichCookie position={[2.25, 1.15, 0.55]} rotation={[0.1, 0.3, 1.24]} scale={0.92} />
    </group>
  )
}

// -------------------------------------------------------------------------
// 4. Cosmic Brownie Square stepping stones (fudge + rainbow candy chips)
// -------------------------------------------------------------------------
function BrownieStone({ x, z, rot, seed }: { x: number; z: number; rot: number; seed: number }) {
  const y = getTerrainHeight(x, z)
  const chips = useMemo(() => {
    return Array.from({ length: 10 }, (_, i) => ({
      x: (hash(i, seed) - 0.5) * 2.1,
      z: (hash(i, seed + 5) - 0.5) * 2.1,
      color: BRIGHT_CANDY[i % BRIGHT_CANDY.length],
    }))
  }, [seed])
  return (
    <group position={[x, y + 0.14, z]} rotation={[0, rot, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.75, 0.42, 2.75]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.chocolateDeep)} />
      </mesh>
      <mesh position={[0, 0.24, 0]} receiveShadow>
        <boxGeometry args={[2.62, 0.12, 2.62]} />
        <meshStandardMaterial {...icingMaterialProps(candy.chocolate)} />
      </mesh>
      {/* signature center score line */}
      <mesh position={[0, 0.31, 0]}>
        <boxGeometry args={[2.6, 0.04, 0.07]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.chocolateDeep)} />
      </mesh>
      {chips.map((c, i) => (
        <mesh key={i} position={[c.x, 0.34, c.z]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial {...candyShellMaterialProps(c.color)} />
        </mesh>
      ))}
    </group>
  )
}

// -------------------------------------------------------------------------
// 5. Striped Vintage Ice-Cream & Popsicle Cart (90s/2000s nostalgia hero)
// -------------------------------------------------------------------------
function IceCreamCart({ x, z, rot }: { x: number; z: number; rot: number }) {
  const y = getTerrainHeight(x, z)
  const tubs = [
    { x: -1.15, color: candy.strawberry },
    { x: -0.38, color: candy.mintDeep },
    { x: 0.38, color: candy.candyYellow },
    { x: 1.15, color: candy.chocolateMilk },
  ]
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      {/* cart body */}
      <mesh position={[0, 2.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 2.2, 2.5]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      {/* strawberry trim waist stripe */}
      <mesh position={[0, 2.05, 0]}>
        <boxGeometry args={[4.5, 0.55, 2.58]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberryDeep)} />
      </mesh>
      {/* counter top */}
      <mesh position={[0, 3.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.75, 0.24, 2.85]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.mint)} />
      </mesh>
      {/* swirl ice-cream tubs on display */}
      {tubs.map((t, i) => (
        <group key={i} position={[t.x, 3.52, -0.32]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.32, 0.26, 0.36, 12]} />
            <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
          </mesh>
          <mesh position={[0, 0.26, 0]} castShadow>
            <sphereGeometry args={[0.3, 12, 10]} />
            <meshStandardMaterial {...frostyMaterialProps(t.color)} />
          </mesh>
        </group>
      ))}
      {/* little orange-bar & choco-bar popsicle stand */}
      {[
        { x: -0.7, c: candy.candyOrange },
        { x: 0, c: candy.chocolate },
        { x: 0.7, c: candy.candyPink },
      ].map((bar, i) => (
        <group key={i} position={[bar.x, 3.75, 0.68]} rotation={[0.18, 0, (i - 1) * 0.14]}>
          <mesh position={[0, -0.25, 0]}>
            <boxGeometry args={[0.1, 0.48, 0.05]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.38, 0.62, 0.18]} />
            <meshStandardMaterial {...candyShellMaterialProps(bar.c)} />
          </mesh>
        </group>
      ))}
      {/* candy-cane canopy poles */}
      {[
        [-2.05, -1.1],
        [2.05, -1.1],
        [-2.05, 1.1],
        [2.05, 1.1],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 4.75, pz]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 3.1, 10]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
        </mesh>
      ))}
      {/* striped awning canopy */}
      <mesh position={[0, 6.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[3.95, 1.55, 4]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.strawberryRich, 8)} />
      </mesh>
      <mesh position={[0, 7.35, 0]} castShadow>
        <sphereGeometry args={[0.38, 12, 10]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
      </mesh>
      {/* two spoked biscuit wheels */}
      {[-1.38, 1.38].map((wz, i) => (
        <group key={i} position={[0, 1.15, wz]}>
          <mesh castShadow>
            <torusGeometry args={[1.05, 0.18, 10, 22]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.24, 0.24, 0.28, 12]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} rotation={[0, 0, (k / 4) * Math.PI]}>
              <boxGeometry args={[1.95, 0.1, 0.1]} />
              <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
            </mesh>
          ))}
        </group>
      ))}
      {/* gold push handle */}
      <mesh position={[2.65, 3.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 2.2, 10]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
      </mesh>
      {[-1.0, 1.0].map((hz, i) => (
        <mesh key={i} position={[2.35, 3.0, hz]} rotation={[0, 0, -0.35]}>
          <cylinderGeometry args={[0.08, 0.08, 0.72, 8]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
        </mesh>
      ))}
    </group>
  )
}

// -------------------------------------------------------------------------
// 6. Choco-Pie Lounge Cushions (chocolate-coated marshmallow cake discs)
// -------------------------------------------------------------------------
function ChocoPieCluster({ x, z, rot }: { x: number; z: number; rot: number }) {
  const y = getTerrainHeight(x, z)
  const Pie = ({ p, s = 1 }: { p: [number, number, number]; s?: number }) => (
    <group position={p} scale={s}>
      <mesh position={[0, 0.45, 0]} scale={[1, 0.48, 1]} castShadow receiveShadow>
        <sphereGeometry args={[1.75, 20, 14]} />
        <meshStandardMaterial {...icingMaterialProps(candy.chocolate)} />
      </mesh>
      <mesh position={[0, 0.44, 0]}>
        <cylinderGeometry args={[1.76, 1.76, 0.24, 22]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
      </mesh>
    </group>
  )
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      <Pie p={[0, 0, 0]} />
      <Pie p={[0.12, 0.76, -0.1]} s={0.94} />
      <Pie p={[2.8, 0, 1.2]} s={0.86} />
    </group>
  )
}

// -------------------------------------------------------------------------
// 7. Twisted-Wrapper Mango & Caramel Toffee Benches / Bollards
// -------------------------------------------------------------------------
function TwistedToffee({
  x,
  z,
  rot,
  color,
  trim,
}: {
  x: number
  z: number
  rot: number
  color: string
  trim: string
}) {
  const y = getTerrainHeight(x, z)
  return (
    <group position={[x, y + 0.78, z]} rotation={[0, rot, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1.1, 0.85]} castShadow receiveShadow>
        <capsuleGeometry args={[0.78, 1.9, 8, 16]} />
        <meshStandardMaterial {...candyShellMaterialProps(color)} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} scale={[1.02, 1, 0.88]}>
        <cylinderGeometry args={[0.8, 0.8, 0.65, 16]} />
        <meshStandardMaterial {...candyShellMaterialProps(trim)} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * 2.15, 0, 0]}
          rotation={[0, 0, s * -Math.PI / 2]}
          scale={[1, 1, 0.72]}
          castShadow
        >
          <coneGeometry args={[0.88, 1.1, 7]} />
          <meshStandardMaterial {...caramelMaterialProps(trim)} />
        </mesh>
      ))}
    </group>
  )
}

// -------------------------------------------------------------------------
// 8. Frosted Sprinkle Toaster Pastry (picnic mat / quirky luggage)
// -------------------------------------------------------------------------
function ToasterPastry({
  x,
  z,
  rot,
  glaze,
  upright = false,
}: {
  x: number
  z: number
  rot: number
  glaze: string
  upright?: boolean
}) {
  const y = getTerrainHeight(x, z)
  return (
    <group
      position={[x, upright ? y + 1.55 : y + 0.16, z]}
      rotation={upright ? [0.18, rot, 0] : [0, rot, 0]}
    >
      <mesh rotation={upright ? [Math.PI / 2, 0, 0] : [0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.2, 0.34, 4.4]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      <mesh
        position={upright ? [0, 0, 0.19] : [0, 0.2, 0]}
        rotation={upright ? [Math.PI / 2, 0, 0] : [0, 0, 0]}
        receiveShadow
      >
        <boxGeometry args={[2.55, 0.12, 3.65]} />
        <meshStandardMaterial {...icingMaterialProps(glaze)} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const sx = ((i % 3) - 1) * 0.78 + (hash(i, 31) - 0.5) * 0.28
        const sz = (Math.floor(i / 3) - 1.5) * 0.78 + (hash(i, 37) - 0.5) * 0.24
        return (
          <mesh
            key={i}
            position={upright ? [sx, sz, 0.28] : [sx, 0.29, sz]}
            rotation={upright ? [0, 0, hash(i, 41) * Math.PI] : [Math.PI / 2, 0, hash(i, 41) * Math.PI]}
          >
            <capsuleGeometry args={[0.07, 0.28, 4, 6]} />
            <meshStandardMaterial {...candyShellMaterialProps(BRIGHT_CANDY[i % BRIGHT_CANDY.length])} />
          </mesh>
        )
      })}
    </group>
  )
}

// -------------------------------------------------------------------------
// 9. Frosting-and-Sprinkle Biscuit Dip Tub
// -------------------------------------------------------------------------
function BiscuitDipTub({ x, z }: { x: number; z: number }) {
  const y = getTerrainHeight(x, z)
  return (
    <group position={[x, y, z]} rotation={[0, 0.45, 0]}>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.1, 1.75, 1.9, 20]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyRed)} />
      </mesh>
      <mesh position={[0, 1.92, 0]}>
        <torusGeometry args={[2.08, 0.16, 10, 22]} />
        <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
      </mesh>
      {/* vanilla frosting half & strawberry half */}
      <mesh position={[-0.78, 1.88, 0]} scale={[0.9, 0.45, 1.5]}>
        <sphereGeometry args={[1.05, 14, 10]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.vanilla)} />
      </mesh>
      <mesh position={[0.78, 1.88, 0]} scale={[0.9, 0.45, 1.5]}>
        <sphereGeometry args={[1.05, 14, 10]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.strawberry)} />
      </mesh>
      {/* dipped graham biscuit sticks sticking out */}
      {[-0.6, 0, 0.65].map((bx, i) => (
        <mesh key={i} position={[bx, 2.75, (i - 1) * 0.42]} rotation={[0.25, i * 0.4, (i - 1) * 0.28]} castShadow>
          <boxGeometry args={[0.42, 2.2, 0.18]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
        </mesh>
      ))}
    </group>
  )
}

// -------------------------------------------------------------------------
// 10. Giant Jewel-Candy Ring Lanterns (Ring Pop style)
// -------------------------------------------------------------------------
function JewelRingLantern({ x, z, color, rot = 0 }: { x: number; z: number; color: string; rot?: number }) {
  const y = getTerrainHeight(x, z)
  const gemRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (gemRef.current) {
      gemRef.current.rotation.y = rot + Math.sin(clock.elapsedTime * 0.9 + x) * 0.18
    }
  })
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      {/* ring band seated in the frosting */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <torusGeometry args={[1.15, 0.3, 12, 22]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
      </mesh>
      {/* collar cup */}
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[1.15, 0.72, 0.52, 8]} />
        <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
      </mesh>
      {/* glowing faceted jewel candy */}
      <group ref={gemRef} position={[0, 3.85, 0]}>
        <mesh castShadow scale={[1.05, 1.35, 1.05]}>
          <octahedronGeometry args={[1.38, 0]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.72}
            roughness={0.12}
            metalness={0.08}
            transparent
            opacity={0.9}
          />
        </mesh>
      </group>
    </group>
  )
}

// -------------------------------------------------------------------------
// 11. Giant Playful Gummy Worms arching through the frosting meadow
// -------------------------------------------------------------------------
function GummyWorm({
  x,
  z,
  rot,
  colorA,
  colorB,
}: {
  x: number
  z: number
  rot: number
  colorA: string
  colorB: string
}) {
  const y = getTerrainHeight(x, z)
  const { geoA, geoB } = useMemo(() => {
    const curveA = new CatmullRomCurve3([
      new Vector3(-6.2, -0.5, 0),
      new Vector3(-4.2, 3.2, 0.9),
      new Vector3(-1.4, 2.8, -0.4),
      new Vector3(0.4, -0.2, 0.2),
    ])
    const curveB = new CatmullRomCurve3([
      new Vector3(0.2, -0.2, 0.2),
      new Vector3(2.2, 2.4, -0.8),
      new Vector3(4.8, 2.6, 0.5),
      new Vector3(6.4, -0.5, 0),
    ])
    return {
      geoA: new TubeGeometry(curveA, 22, 0.72, 12, false),
      geoB: new TubeGeometry(curveB, 22, 0.72, 12, false),
    }
  }, [])

  useEffect(() => {
    return () => {
      geoA.dispose()
      geoB.dispose()
    }
  }, [geoA, geoB])

  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      <mesh geometry={geoA} castShadow>
        <meshStandardMaterial {...candyShellMaterialProps(colorA)} transparent opacity={0.92} />
      </mesh>
      <mesh geometry={geoB} castShadow>
        <meshStandardMaterial {...candyShellMaterialProps(colorB)} transparent opacity={0.92} />
      </mesh>
    </group>
  )
}

// -------------------------------------------------------------------------
// 12. Two-Tone Jelly Cup & Sugar-Dusted Sour Belt ribbon
// -------------------------------------------------------------------------
function JellyCup({ x, y, z, bottom, top }: { x: number; y: number; z: number; bottom: string; top: string }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.78, 0.96, 0.76, 16]} />
        <meshStandardMaterial {...candyShellMaterialProps(bottom)} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 1.02, 0]} castShadow>
        <cylinderGeometry args={[0.58, 0.78, 0.48, 16]} />
        <meshStandardMaterial {...candyShellMaterialProps(top)} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 1.28, 0]}>
        <sphereGeometry args={[0.24, 10, 8]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
      </mesh>
    </group>
  )
}

function SourBelt({ x, y, z, rot }: { x: number; y: number; z: number; rot: number }) {
  const stripes = [candy.candyRed, candy.candyYellow, candy.candyGreen, candy.candyBlue]
  return (
    <group position={[x, y + 0.14, z]} rotation={[0, rot, 0]}>
      {stripes.map((c, i) => (
        <mesh key={i} position={[0, 0, (i - 1.5) * 0.22]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.14, 0.2]} />
          <meshStandardMaterial {...frostyMaterialProps(c)} />
        </mesh>
      ))}
    </group>
  )
}

// -------------------------------------------------------------------------
// 13. Glossy Candy-Button Cobblestones (Gems/M&M style, split by color)
// -------------------------------------------------------------------------
function CandyButtonField({ color, points }: { color: string; points: { x: number; y: number; z: number; s: number }[] }) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || points.length === 0) return
    points.forEach((pt, i) => {
      _p.set(pt.x, pt.y + 0.08 * pt.s, pt.z)
      _q.identity()
      _s.set(0.46 * pt.s, 0.18 * pt.s, 0.46 * pt.s)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  if (points.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, points.length]} receiveShadow>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial {...candyShellMaterialProps(color)} />
    </instancedMesh>
  )
}

function PropContactShadows({ points }: { points: { x: number; y: number; z: number; r: number }[] }) {
  const tex = useMemo(() => getContactShadowTexture(), [])
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || points.length === 0) return
    points.forEach((pt, i) => {
      _p.set(pt.x, pt.y + 0.07, pt.z)
      _q.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
      _s.set(pt.r * 2.3, pt.r * 2.3, 1)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  if (points.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, points.length]} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} opacity={0.78} side={DoubleSide} />
    </instancedMesh>
  )
}

export function NostalgicDesserts({ lowPerf = false }: { lowPerf?: boolean }) {
  const bayDonuts = useMemo(() => {
    const locals: [number, number, string, number, number][] = [
      [-15, 24, candy.candyPink, 1, 1.05],
      [20, 38, candy.candyTeal, 2, 0.96],
      [58, 22, candy.candyYellow, 3, 1.08],
      [28, 56, candy.candyLavender, 4, 1.0],
    ]
    return locals.flatMap(([lx, lz, glaze, seed, scale]) => {
      const [x, z] = harbourLocalToWorld(lx, lz)
      return getTerrainHeight(x, z) < -0.9 ? [{ x, z, glaze, seed, scale }] : []
    })
  }, [])

  const rocketPops = useMemo(() => {
    const locals: [number, number, number][] = [
      [-24, 34, 1],
      [10, 48, 2],
      [52, 46, 3],
    ]
    return locals.flatMap(([lx, lz, seed]) => {
      const [x, z] = harbourLocalToWorld(lx, lz)
      return getTerrainHeight(x, z) < -0.9 ? [{ x, z, seed }] : []
    })
  }, [])

  const landDonuts = useMemo(() => {
    const [hx, hz] = harbourLocalToWorld(-14, -6)
    const raw: { x: number; z: number; glaze: string; tilt: [number, number, number]; scale: number; seed: number }[] = [
      { x: hx, z: hz, glaze: candy.strawberryDeep, tilt: [1.18, 0.6, 0], scale: 0.92, seed: 11 },
      { x: 194, z: -36, glaze: candy.candyBlue, tilt: [1.14, -0.8, 0], scale: 0.88, seed: 12 },
      { x: 16, z: 50, glaze: candy.candyPink, tilt: [0, 0.4, 0], scale: 1.05, seed: 13 },
      { x: 136, z: 86, glaze: candy.mintDeep, tilt: [0, 1.2, 0], scale: 0.96, seed: 14 },
    ]
    return raw.filter((d) => isDryLand(d.x, d.z))
  }, [])

  const cookieStacks = useMemo(
    () =>
      [
        { x: 66, z: -158, rot: 0.5 },
        { x: 166, z: -28, rot: -0.4 },
        { x: -82, z: -78, rot: 1.1 },
        { x: -24, z: 52, rot: 0.2 },
        { x: -128, z: -124, rot: 2.1 },
      ].filter((c) => isDryLand(c.x, c.z)),
    [],
  )

  const carts = useMemo(
    () =>
      [
        { x: 56, z: -134, rot: 0.85 },
        { x: 8, z: 36, rot: -0.75 },
      ].filter((c) => isDryLand(c.x, c.z)),
    [],
  )

  const chocoPies = useMemo(
    () =>
      [
        { x: -22, z: 66, rot: 0.3 },
        { x: 4, z: 68, rot: -0.9 },
        { x: 146, z: 72, rot: 0.6 },
        { x: 176, z: 72, rot: 2.2 },
      ].filter((c) => isDryLand(c.x, c.z)),
    [],
  )

  const toffees = useMemo(
    () =>
      [
        { x: 184, z: -26, rot: 0.2, color: candy.candyOrange, trim: candy.candyYellow },
        { x: 184, z: -6, rot: -0.25, color: candy.caramel, trim: candy.goldBright },
        { x: -126, z: -136, rot: 0.8, color: candy.candyOrange, trim: candy.candyYellow },
        { x: -148, z: -122, rot: -0.6, color: candy.caramel, trim: candy.goldBright },
      ].filter((t) => isDryLand(t.x, t.z)),
    [],
  )

  const ringLanterns = useMemo(
    () =>
      [
        { x: -74, z: 28, color: candy.candyPink, rot: 0.4 },
        { x: -74, z: 12, color: candy.candyBlue, rot: -0.4 },
        { x: 152, z: 82, color: candy.candyTeal, rot: 0.2 },
        { x: 168, z: 82, color: candy.candyPurple, rot: -0.2 },
      ].filter((r) => isDryLand(r.x, r.z)),
    [],
  )

  const gummies = useMemo(
    () =>
      [
        { x: -18, z: -196, rot: 0.5, colorA: candy.strawberryRich, colorB: candy.candyYellow },
        { x: -58, z: -198, rot: -0.8, colorA: candy.candyGreen, colorB: candy.candyOrange },
        { x: -78, z: -182, rot: 1.4, colorA: candy.candyBlue, colorB: candy.candyPink },
      ].filter((g) => isDryLand(g.x, g.z)),
    [],
  )

  const brownies = useMemo(() => {
    const tfx = Math.sin(TRAILHEAD_YAW)
    const tfz = Math.cos(TRAILHEAD_YAW)
    const raw: [number, number, number][] = [
      [166, -10, 0.2],
      [162.5, -7.8, 0.5],
      [159, -5.8, 0.1],
      [-35, -42, -0.3],
      [-31.6, -40.2, 0.15],
      [-28.2, -38.6, -0.2],
      [TRAILHEAD_POINT[0] - tfx * 4.5, TRAILHEAD_POINT[1] - tfz * 4.5, TRAILHEAD_YAW],
      [TRAILHEAD_POINT[0] - tfx * 8.2, TRAILHEAD_POINT[1] - tfz * 8.2, TRAILHEAD_YAW + 0.12],
    ]
    return raw.filter(([x, z]) => isDryLand(x, z)).map(([x, z, rot], i) => ({ x, z, rot, seed: 50 + i }))
  }, [])

  const trailTreats = useMemo(() => {
    const rx = Math.cos(TRAILHEAD_YAW)
    const rz = -Math.sin(TRAILHEAD_YAW)
    const thLeft: [number, number] = [TRAILHEAD_POINT[0] - rx * 5.8, TRAILHEAD_POINT[1] - rz * 5.8]
    const thRight: [number, number] = [TRAILHEAD_POINT[0] + rx * 5.8, TRAILHEAD_POINT[1] + rz * 5.8]
    const sky = SUMMIT_SKYWALK.angle
    const entry = SUMMIT_OVERLOOK.entryAngle
    const sr = SUMMIT_OVERLOOK.radius - 1.45
    const aAngle = sky - 0.58
    const bAngle = entry + 1.56
    const beltAngle = sky + 1.63
    return {
      thLeft: { x: thLeft[0], y: getTerrainHeight(thLeft[0], thLeft[1]), z: thLeft[1] },
      thRight: { x: thRight[0], y: getTerrainHeight(thRight[0], thRight[1]), z: thRight[1] },
      sumA: {
        x: SUMMIT_OVERLOOK.x + Math.cos(aAngle) * sr,
        y: SUMMIT_OVERLOOK.y,
        z: SUMMIT_OVERLOOK.z + Math.sin(aAngle) * sr,
      },
      sumB: {
        x: SUMMIT_OVERLOOK.x + Math.cos(bAngle) * sr,
        y: SUMMIT_OVERLOOK.y,
        z: SUMMIT_OVERLOOK.z + Math.sin(bAngle) * sr,
      },
      sumBelt: {
        x: SUMMIT_OVERLOOK.x + Math.cos(beltAngle) * (sr - 0.15),
        y: SUMMIT_OVERLOOK.y,
        z: SUMMIT_OVERLOOK.z + Math.sin(beltAngle) * (sr - 0.15),
        rot: -beltAngle + Math.PI / 2,
      },
    }
  }, [])

  const buttonBuckets = useMemo(() => {
    const hubs: [number, number, number][] = [
      [-45, -45, 9.5],
      [176, -16, 11],
      [62, -150, 9.5],
      [10, 20, 9.5],
    ]
    const buckets: { x: number; y: number; z: number; s: number }[][] = BRIGHT_CANDY.map(() => [])
    let idx = 0
    for (const [hx, hz, rad] of hubs) {
      for (let i = 0; i < 36; i++) {
        idx++
        const a = hash(idx, 71) * Math.PI * 2
        const r = 3.2 + Math.sqrt(hash(idx, 73)) * (rad - 3.2)
        const x = hx + Math.cos(a) * r
        const z = hz + Math.sin(a) * r
        if (!isDryLand(x, z)) continue
        buckets[idx % BRIGHT_CANDY.length].push({
          x,
          y: getTerrainHeight(x, z),
          z,
          s: 0.72 + hash(idx, 79) * 0.62,
        })
      }
    }
    return buckets
  }, [])

  const shadowPoints = useMemo(() => {
    const pts: { x: number; y: number; z: number; r: number }[] = []
    for (const c of carts) pts.push({ x: c.x, y: getTerrainHeight(c.x, c.z), z: c.z, r: 3.1 })
    for (const d of landDonuts) pts.push({ x: d.x, y: getTerrainHeight(d.x, d.z), z: d.z, r: 2.9 * d.scale })
    for (const s of cookieStacks) pts.push({ x: s.x, y: getTerrainHeight(s.x, s.z), z: s.z, r: 2.5 })
    for (const p of chocoPies) pts.push({ x: p.x, y: getTerrainHeight(p.x, p.z), z: p.z, r: 2.4 })
    for (const t of toffees) pts.push({ x: t.x, y: getTerrainHeight(t.x, t.z), z: t.z, r: 2.2 })
    for (const r of ringLanterns) pts.push({ x: r.x, y: getTerrainHeight(r.x, r.z), z: r.z, r: 1.9 })
    return pts
  }, [carts, landDonuts, cookieStacks, chocoPies, toffees, ringLanterns])

  // Register solid colliders only for large walk-blocking props (ice-cream carts & biscuit dip tub)
  useEffect(() => {
    return registerSolidCircles([
      ...carts.map((c) => ({ x: c.x, z: c.z, radius: 2.8 })),
      { x: -132, z: -122, radius: 2.1 },
    ])
  }, [carts])

  // Clean up UP unused warning if any
  void UP

  return (
    <group>
      {bayDonuts.map((d) => (
        <FloatingDonut key={`bd-${d.seed}`} {...d} />
      ))}
      {rocketPops.map((r) => (
        <RocketPopsicleBuoy key={`rp-${r.seed}`} {...r} />
      ))}
      {landDonuts.map((d) => {
        const y = getTerrainHeight(d.x, d.z)
        const standing = d.tilt[0] > 0.5
        return (
          <group
            key={`ld-${d.seed}`}
            position={[d.x, y + (standing ? 2.85 * d.scale : 0.9 * d.scale), d.z]}
            rotation={d.tilt}
            scale={d.scale}
          >
            <GlazedDonut glaze={d.glaze} seed={d.seed} />
          </group>
        )
      })}
      {cookieStacks.map((c, i) => (
        <SandwichCookieStack key={`cs-${i}`} {...c} />
      ))}
      {brownies.map((b) => (
        <BrownieStone key={`br-${b.seed}`} {...b} />
      ))}
      {carts.map((c, i) => (
        <IceCreamCart key={`ic-${i}`} {...c} />
      ))}
      {chocoPies.map((c, i) => (
        <ChocoPieCluster key={`cp-${i}`} {...c} />
      ))}
      {toffees.map((t, i) => (
        <TwistedToffee key={`tf-${i}`} {...t} />
      ))}
      {isDryLand(88, 16) && <ToasterPastry x={88} z={16} rot={0.35} glaze={candy.strawberry} />}
      {isDryLand(102, 4) && <ToasterPastry x={102} z={4} rot={-0.55} glaze={candy.candyLavender} />}
      {isDryLand(186, -20) && <ToasterPastry x={186} z={-20} rot={-1.45} glaze={candy.strawberryDeep} upright />}
      {isDryLand(-132, -122) && <BiscuitDipTub x={-132} z={-122} />}
      {ringLanterns.map((r, i) => (
        <JewelRingLantern key={`rl-${i}`} {...r} />
      ))}
      {gummies.map((g, i) => (
        <GummyWorm key={`gw-${i}`} {...g} />
      ))}
      <JellyCup {...trailTreats.thLeft} bottom={candy.candyOrange} top={candy.candyYellow} />
      <JellyCup {...trailTreats.thRight} bottom={candy.strawberryRich} top={candy.candyPink} />
      <SourBelt
        x={trailTreats.thRight.x + 1.4}
        y={getTerrainHeight(trailTreats.thRight.x + 1.4, trailTreats.thRight.z - 2.2)}
        z={trailTreats.thRight.z - 2.2}
        rot={0.9}
      />
      <JellyCup {...trailTreats.sumA} bottom={candy.candyTeal} top={candy.mintDeep} />
      <JellyCup {...trailTreats.sumB} bottom={candy.candyPurple} top={candy.candyLavender} />
      <SourBelt {...trailTreats.sumBelt} />

      {BRIGHT_CANDY.map((c, i) => (
        <CandyButtonField key={`cb-${i}`} color={c} points={buttonBuckets[i]} />
      ))}

      {lowPerf && <PropContactShadows points={shadowPoints} />}
    </group>
  )
}
