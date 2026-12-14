import { getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { getTerrainHeight, getMountainHeight } from './terrainHeight'
import { getRiverChannelInfo } from './riverPath'
import { dressingAnchors } from './districtLayout'
import { candy } from './materials/candyPalette'
import { BlobCluster, Cherry } from './materials/detailKit'

// Ambient decor — the hand-placed feature layer that sits on top of the
// procedural AmbientScatter: a few dense feature-tree clusters set beside the
// path junctions so the routes feel deliberately landscaped. (The path's own
// candy-brick curb, from PathRibbon, is the trail border now — the old
// candy-cane fence run alongside it was redundant clutter and was removed.)

function FeatureTree({ pos, scale = 1, tint = candy.strawberryDeep }: { pos: [number, number, number]; scale?: number; tint?: string }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.8, 5, 10]} />
        <meshStandardMaterial color={candy.gingerbread} roughness={0.85} />
      </mesh>
      <BlobCluster position={[0, 6.5, 0]} baseRadius={3} satelliteCount={7} spread={1.05} colors={[tint, candy.strawberry, candy.candyPink, candy.mintDeep]} materialKind="frosty" seed={pos[0] + pos[2]} />
      <Cherry radius={0.7} position={[0, 9.5, 0]} />
    </group>
  )
}

// Landscaped feature-tree clusters filling the open meadow BETWEEN the (now
// island-wide) landmarks, so the walk between stops never crosses a bare
// plain. Each anchor is set well off the trail; treeSiteClear() is the
// backstop that drops any that still land too close to a path/river/structure.
const JUNCTIONS: [number, number][] = [
  // The loop + landmarks ring the RIM now, so the big CENTRAL meadow is the
  // space to plant (treeSiteClear drops any that land on a path/river/mountain):
  [45, 40], // central meadow, N of the big central hill
  [0, 10], // dead-centre meadow
  [-40, -25], // central-west meadow, W of the river
  [55, -55], // central-south meadow
  [90, -25], // central-east meadow
  [-25, 48], // central-north meadow
  [25, -88], // south-central meadow
  [-58, 18], // west-central meadow, W of the river
  // + the corners the rim loop doesn't quite fill:
  [-160, -55], // far-west meadow
  [182, 58], // NE gap, between the Academy and the Station
  [-72, -172], // deep south, between the Village and the Harbour
]

/** A big feature tree must not stand on the trail, in the chocolate river, up
 * the mountain, or inside a filler structure. */
function treeSiteClear(x: number, z: number): boolean {
  // feature trees are large — keep their trunks well back so no canopy reaches
  // over the deck
  if (getPathDistance(x, z) < PATH_HALF_WIDTH + 15) return false
  const river = getRiverChannelInfo(x, z)
  if (river.distance < river.halfWidth + 10) return false
  if (getMountainHeight(x, z) > 2) return false
  for (const a of dressingAnchors) if (Math.hypot(x - a.x, z - a.z) < a.r + 6) return false
  return true
}

export function AmbientDecor() {
  return (
    <group>
      {JUNCTIONS.map(([x, z], i) => {
        const spots: { d: [number, number]; scale: number; tint?: string }[] = [
          { d: [0, 0], scale: 0.85 + (i % 3) * 0.18, tint: [candy.strawberryDeep, candy.candyPurple, candy.mintDeep][i % 3] },
          { d: [6, -4], scale: 0.72 },
          { d: [-5, 5], scale: 0.82, tint: candy.candyPink },
        ]
        return (
          <group key={i}>
            {spots.map((s, k) => {
              const tx = x + s.d[0]
              const tz = z + s.d[1]
              if (!treeSiteClear(tx, tz)) return null
              return <FeatureTree key={k} pos={[tx, getTerrainHeight(tx, tz), tz]} scale={s.scale} tint={s.tint} />
            })}
          </group>
        )
      })}
    </group>
  )
}
