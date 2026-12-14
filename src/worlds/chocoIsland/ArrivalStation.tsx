import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Vector3 } from 'three'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import {
  candy,
  icingMaterialProps,
  cookieMaterialProps,
  candyStripeMaterialProps,
  candyShellMaterialProps,
  frostyMaterialProps,
} from './materials/candyPalette'
import { ArchWindow, Bunting, Cherry, IcingDripTrim } from './materials/detailKit'
import { rectPerimeterPoints } from './materials/trimPoints'
import { createSignTexture } from './materials/proceduralTextures'

// ARRIVAL STATION — the spawn is where a visitor steps off the line and turns
// to explore the isle. The group is rotated to SPAWN_YAW so local +Z is "the
// way the traveller faces" = INTO THE ISLAND, with the whole station BEHIND
// them (local −Z, toward the shore): the platform runs back from their feet to
// the gingerbread hall, a striped canopy over it, a candy-cane track alongside
// on the left with a parked locomotive + three coaches, its rails running on
// past the platform into the meadow. One flat FOUNDATION slab carries it all so
// nothing sinks on the uneven shore; a deep skirt hides the grade change. The
// trail (pathNetwork STATION_FORECOURT) leaves straight ahead of the spawn.

const [SX, SZ] = SPAWN_POINT
const GROUND = getTerrainHeight(SX, SZ) - 0.6

const DECK = 1.0 // local y of every walkable / rail surface (on the foundation)

// platform: from the traveller's feet (local z ≈ 0) running BACK to the hall
const PLAT_W = 11
const PLAT_Z0 = -42 // hall end
const PLAT_Z1 = 4 // island end (at the spawn point)
const PLAT_MID = (PLAT_Z0 + PLAT_Z1) / 2
const PLAT_LEN = PLAT_Z1 - PLAT_Z0

const TRACK_X = -10 // track centre, off the platform's left edge
const TRACK_Z0 = -60
const TRACK_Z1 = 24 // rails run a little past the platform into the meadow
const LOCO_FRONT_Z = 3 // loco's front (+Z, island end), coaches trail back (−Z)

const HALL_Z = -46 // hall centre, behind the traveller
const HALL_W = 13
const HALL_D = 8
const HALL_H = 5.8
const ROOF_RISE = 3.4
const OVERHANG = 0.7

const NAME = 'BONBON ISLE'
const SIGN_TEX = createSignTexture(NAME, { bg: '#fff2d6', fg: '#7a3b1c', width: 960, height: 216 })

const COLLIDER_R = 10

// ---------------------------------------------------------------------------

function NameBoard({
  width,
  height = 1.9,
  position,
  rotationY = 0,
}: {
  width: number
  height?: number
  position: [number, number, number]
  rotationY?: number
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow>
        <boxGeometry args={[width, height, 0.3]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      {[0.16, -0.16].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[width - 0.5, height - 0.4]} />
          <meshStandardMaterial map={SIGN_TEX} roughness={0.55} side={DoubleSide} />
        </mesh>
      ))}
      <IcingDripTrim points={rectPerimeterPoints(width, height, 0.9)} y={0} beadRadius={0.11} droop={0.05} />
    </group>
  )
}

const GABLE_GEO = (() => {
  const d = HALL_D / 2
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([-d, 0, 0, d, 0, 0, 0, ROOF_RISE, 0]), 3))
  g.computeVertexNormals()
  return g
})()

/** The hall stands at the BACK (−Z) end of the platform, its FRONT (+Z) facing
 * up the platform toward the traveller / the island. The pitch runs along
 * local X, so the gable ends face ±Z. */
function StationHall() {
  const frontZ = HALL_D / 2
  const halfDepth = HALL_D / 2 + OVERHANG
  const slopeLen = Math.hypot(halfDepth, ROOF_RISE)
  const angle = Math.atan2(ROOF_RISE, halfDepth)
  const roofStripe = candyStripeMaterialProps(candy.cream, candy.candyRed, 3)

  return (
    <group position={[0, DECK, HALL_Z]}>
      <mesh position={[0, HALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[HALL_W, HALL_H, HALL_D]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {/* triangular biscuit gable ends (facing ±Z) */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GABLE_GEO} position={[0, HALL_H, (s * HALL_D) / 2]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} castShadow>
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} side={DoubleSide} />
        </mesh>
      ))}
      {/* pitched candy-stripe roof — two slabs meeting at the ridge, ridge ∥ Z */}
      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[(halfDepth / 2) * side, HALL_H + ROOF_RISE / 2, 0]}
          rotation={[0, 0, side > 0 ? -angle : angle]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[slopeLen, 0.26, HALL_D + OVERHANG * 2]} />
          <meshStandardMaterial {...roofStripe} />
        </mesh>
      ))}
      <mesh position={[0, HALL_H + ROOF_RISE + 0.12, 0]} castShadow>
        <boxGeometry args={[0.4, 0.3, HALL_D + OVERHANG * 2 + 0.1]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanilla)} />
      </mesh>
      <IcingDripTrim
        points={rectPerimeterPoints(HALL_W + OVERHANG * 2, HALL_D + OVERHANG * 2, 0.9)}
        y={HALL_H + 0.02}
        beadRadius={0.16}
      />
      {/* front (+Z, platform-facing) elevation */}
      <Bunting from={[-HALL_W / 2, HALL_H + 0.5, frontZ + 0.1]} to={[HALL_W / 2, HALL_H + 0.5, frontZ + 0.1]} count={11} sag={1.5} />
      <mesh position={[0, 1.2, frontZ + 0.02]} castShadow>
        <boxGeometry args={[1.8, 2.6, 0.4]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      <mesh position={[0, 1.15, frontZ + 0.22]}>
        <boxGeometry args={[1.3, 2.4, 0.08]} />
        <meshStandardMaterial color={candy.candyRed} roughness={0.4} />
      </mesh>
      <ArchWindow position={[-4.2, 1.5, frontZ + 0.02]} axis="z" dir={1} glow={candy.candyYellow} />
      <ArchWindow position={[4.2, 1.5, frontZ + 0.02]} axis="z" dir={1} glow={candy.candyYellow} />
      <NameBoard width={10} position={[0, HALL_H - 0.3, frontZ + 0.35]} rotationY={0} />
      <ArchWindow position={[-4.2, 1.5, -frontZ - 0.02]} axis="z" dir={-1} glow={candy.candyOrange} />
      <ArchWindow position={[4.2, 1.5, -frontZ - 0.02]} axis="z" dir={-1} glow={candy.candyOrange} />
    </group>
  )
}

function Foundation() {
  const cx = (TRACK_X - 2 + PLAT_W / 2 + 3) / 2
  const w = PLAT_W / 2 + 3 - (TRACK_X - 2) // covers platform + track
  const z0 = HALL_Z - HALL_D / 2 - 2 // behind the hall
  const z1 = PLAT_Z1 + 3 // just past the platform's island end
  const len = z1 - z0
  const cz = (z0 + z1) / 2
  return (
    <group>
      {/* flat top the whole station sits on */}
      <mesh position={[cx, DECK - 0.4, cz]} receiveShadow castShadow>
        <boxGeometry args={[w, 0.8, len]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      {/* deep skirt to sink into the uneven shore ground */}
      <mesh position={[cx, DECK - 0.8 - 2, cz]}>
        <boxGeometry args={[w - 0.8, 4, len - 0.8]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
    </group>
  )
}

function Platform() {
  return (
    <group position={[0, DECK, PLAT_MID]}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[PLAT_W, 0.2, PLAT_LEN]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {/* cream coping down the platform edges */}
      {[-1, 1].map((s) => (
        <IcingDripTrim
          key={s}
          points={Array.from({ length: 30 }, (_, i) => [(s * PLAT_W) / 2, -PLAT_LEN / 2 + (i / 29) * PLAT_LEN] as [number, number])}
          y={0.24}
          beadRadius={0.16}
          droop={0.04}
        />
      ))}
    </group>
  )
}

/** Striped canopy on candy-cane posts running along the platform. */
// The canopy covers the platform's BACK half only — its front edge stops well
// clear of the spawn point so the low chase camera (which trails the player
// toward the station) never clips the roof.
function Canopy() {
  const z0 = PLAT_Z0 + 2
  const z1 = -16
  const H = 5.4
  const W = PLAT_W + 1.2
  const posts: [number, number][] = []
  for (let z = z0; z <= z1; z += 6) {
    posts.push([-PLAT_W / 2 + 0.6, z])
    posts.push([PLAT_W / 2 - 0.6, z])
  }
  return (
    <group position={[0, DECK, 0]}>
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, H / 2, z]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, H, 10]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
        </mesh>
      ))}
      {/* two shallow-pitched roof slabs, a small open gap at the ridge */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * W) / 4.2, H + 0.5, (z0 + z1) / 2]} rotation={[0, 0, s > 0 ? -0.28 : 0.28]} castShadow receiveShadow>
          <boxGeometry args={[W / 2, 0.18, z1 - z0 + 2]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.mintDeep, 3)} />
        </mesh>
      ))}
      <mesh position={[0, H + 1.05, (z0 + z1) / 2]} castShadow>
        <boxGeometry args={[0.3, 0.28, z1 - z0 + 2.2]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanilla)} />
      </mesh>
      <IcingDripTrim
        points={Array.from({ length: 24 }, (_, i) => [-W / 2, z0 - 1 + (i / 23) * (z1 - z0 + 2)] as [number, number])}
        y={H + 0.15}
        beadRadius={0.12}
      />
      <IcingDripTrim
        points={Array.from({ length: 24 }, (_, i) => [W / 2, z0 - 1 + (i / 23) * (z1 - z0 + 2)] as [number, number])}
        y={H + 0.15}
        beadRadius={0.12}
      />
    </group>
  )
}

/** Candy-cane rails + sleepers running along local Z at TRACK_X. */
function Rails() {
  const railStripe = candyStripeMaterialProps(candy.cream, candy.chocolateDeep, 14)
  const len = TRACK_Z1 - TRACK_Z0
  const cz = (TRACK_Z0 + TRACK_Z1) / 2
  return (
    <group position={[TRACK_X, DECK, cz]}>
      {/* ballast strip */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.3, len]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} position={[x, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, len, 10]} />
          <meshStandardMaterial {...railStripe} />
        </mesh>
      ))}
      {Array.from({ length: Math.round(len / 1.4) }, (_, i) => (
        <mesh key={i} position={[0, 0.06, -len / 2 + 0.7 + i * 1.4]} castShadow>
          <boxGeometry args={[2.4, 0.14, 0.4]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
        </mesh>
      ))}
    </group>
  )
}

/** Pairs of flat wheels along local Z; wheel bottoms sit at group y = 0. */
function Wheels({ count, spacing, radius }: { count: number; spacing: number; radius: number }) {
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const z = (i - (count - 1) / 2) * spacing
        return [-0.75, 0.75].map((x) => (
          <mesh key={`${i}-${x}`} position={[x, radius, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[radius, radius, 0.2, 16]} />
            <meshStandardMaterial {...icingMaterialProps(candy.candyPurple)} />
          </mesh>
        ))
      })}
    </group>
  )
}

function CowcatcherSwirl() {
  const curve = useMemo(() => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 48; i++) {
      const t = i / 48
      const r = 0.5 * (1 - t)
      const a = t * 2.2 * Math.PI * 2
      pts.push(new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0))
    }
    return new CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
  }, [])
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 48, 0.07, 6, false]} />
      <meshStandardMaterial color={candy.candyRed} roughness={0.3} />
    </mesh>
  )
}

const BOILER_R = 1.05
const BOILER_LEN = 5.0

/** Locomotive facing +Z (toward the hall). Body long-axis = local Z. */
function Locomotive() {
  return (
    <group>
      <Wheels count={3} spacing={1.6} radius={0.62} />
      <mesh position={[0, 0.62 + BOILER_R, 0.4]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[BOILER_R, BOILER_R, BOILER_LEN, 18]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
      </mesh>
      {/* smokebox + swirl cowcatcher at the front (+Z) */}
      <mesh position={[0, 0.62 + BOILER_R, BOILER_LEN / 2 + 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[BOILER_R * 1.03, BOILER_R * 1.03, 0.16, 18]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.chocolate)} />
      </mesh>
      <group position={[0, 0.55, BOILER_LEN / 2 + 0.7]}>
        <CowcatcherSwirl />
      </group>
      {/* funnel + steam dome */}
      <mesh position={[0, 0.62 + BOILER_R * 2 + 0.55, BOILER_LEN * 0.28]} castShadow>
        <cylinderGeometry args={[0.34, 0.46, 1.3, 12]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      <mesh position={[0, 0.62 + BOILER_R * 2 + 1.3, BOILER_LEN * 0.28]} castShadow>
        <sphereGeometry args={[0.32, 12, 10]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 0.62 + BOILER_R * 2 + 0.2, -BOILER_LEN * 0.06]} castShadow>
        <sphereGeometry args={[0.44, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
      </mesh>
      {/* cab at the back (−Z) */}
      <mesh position={[0, 0.62 + 1.3, -BOILER_LEN / 2 - 1.2]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 2.6, 2.6]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      <mesh position={[0, 0.62 + 2.75, -BOILER_LEN / 2 - 1.2]} castShadow>
        <boxGeometry args={[2.9, 0.24, 2.9]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
      </mesh>
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x * 1.32, 0.62 + 1.5, -BOILER_LEN / 2 - 1.2]}>
          <boxGeometry args={[0.08, 1.0, 1.3]} />
          <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/** One passenger coach. Body long-axis = local Z. `tint` colours the stripes. */
function Coach({ tint }: { tint: string }) {
  const LEN = 6.6
  const H = 2.6
  const Y = 0.55
  return (
    <group>
      <Wheels count={2} spacing={3.6} radius={0.55} />
      <mesh position={[0, Y + H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.7, H, LEN]} />
        <meshStandardMaterial {...candyStripeMaterialProps(tint, candy.cream, 9)} />
      </mesh>
      {/* rounded clerestory roof */}
      <mesh position={[0, Y + H + 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[1.4, 1.4, LEN, 16, 1, false, 0, Math.PI]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      {/* windows down both sides */}
      {[-1, 1].map((x) =>
        [-2, 0, 2].map((z) => (
          <mesh key={`${x}-${z}`} position={[x * 1.38, Y + H * 0.6, z]}>
            <boxGeometry args={[0.08, 1.1, 1.3]} />
            <meshStandardMaterial color="#ffe9a8" emissive="#ffcf80" emissiveIntensity={0.8} roughness={0.35} />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, Y + 0.2, s * (LEN / 2 + 0.22)]} castShadow>
          <boxGeometry args={[0.3, 0.3, 0.44]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.chocolate)} />
        </mesh>
      ))}
    </group>
  )
}

function LampPost({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 3, 10]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 3)} />
      </mesh>
      <mesh position={[0, 3.15, 0]}>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial color="#fff2c9" emissive="#ffcf80" emissiveIntensity={1} />
      </mesh>
      <mesh position={[0, 3.5, 0]} castShadow>
        <coneGeometry args={[0.34, 0.4, 10]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyRed)} />
      </mesh>
    </group>
  )
}

function Luggage({ position }: { position: [number, number, number] }) {
  const cases: [number, number, number, string][] = [
    [0, 0.5, 0, candy.caramel],
    [0.15, 1.35, 0.1, candy.strawberryDeep],
    [1.3, 0.42, -0.3, candy.mintRich],
  ]
  return (
    <group position={position}>
      {cases.map(([x, y, z, c], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, i * 0.5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.3, i === 1 ? 0.7 : 0.9, 0.9]} />
            <meshStandardMaterial {...cookieMaterialProps(c)} />
          </mesh>
          <mesh position={[0, 0, 0.46]}>
            <boxGeometry args={[1.32, 0.16, 0.04]} />
            <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function ArrivalStation() {
  useEffect(() => {
    // collider at the hall's real world position (local [0,0,HALL_Z] rotated)
    const hx = SX + Math.sin(SPAWN_YAW) * HALL_Z
    const hz = SZ + Math.cos(SPAWN_YAW) * HALL_Z
    const id = registerStructureCollider(hx, hz, COLLIDER_R)
    return () => unregisterStructureCollider(id)
  }, [])

  // coaches coupled behind the loco (toward −Z, deeper toward the hall)
  const coaches = [candy.strawberry, candy.candyTeal, candy.candyPurple]

  return (
    <group position={[SX, GROUND, SZ]} rotation={[0, SPAWN_YAW, 0]}>
      <Foundation />
      <Platform />
      <Canopy />
      <StationHall />

      <Rails />
      <group position={[TRACK_X, DECK, LOCO_FRONT_Z - BOILER_LEN / 2 - 1]}>
        <Locomotive />
      </group>
      {coaches.map((tint, i) => (
        <group key={i} position={[TRACK_X, DECK, LOCO_FRONT_Z - BOILER_LEN - 4 - i * 7.4]}>
          <Coach tint={tint} />
        </group>
      ))}

      {/* platform name totem, on the traveller's right at spawn (train's on the left) */}
      <group position={[PLAT_W / 2 + 1, DECK, 1]}>
        <mesh position={[0, 2.4, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 4.8, 10]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
        </mesh>
        <NameBoard width={5.4} height={1.5} position={[0, 3.9, 0]} rotationY={-Math.PI / 2} />
        <Cherry radius={0.34} position={[0, 4.9, 0]} />
      </group>

      <LampPost position={[PLAT_W / 2 - 0.9, DECK, PLAT_Z0 + 5]} />
      <LampPost position={[PLAT_W / 2 - 0.9, DECK, PLAT_MID]} />
      <LampPost position={[PLAT_W / 2 - 0.9, DECK, -8]} />

      <Luggage position={[PLAT_W / 2 - 3, DECK, PLAT_Z0 + 6]} />
      <Luggage position={[-PLAT_W / 2 + 2.5, DECK, -6]} />
    </group>
  )
}
