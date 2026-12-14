import { useMemo } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'
import { MOUNTAIN_CENTER, MOUNTAIN_BASE_RADIUS } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { candy, candyShellMaterialProps, frostyMaterialProps } from './materials/candyPalette'
import { SwirlCone, Sprinkles } from './materials/detailKit'

// The Source Mountain's confectionery dressing — the pieces of the reference
// wedding-cake that can't be a heightfield: gold filigree railings wrapping
// the tier lips, little gold turret spires on the upper shelves, rows of
// piped strawberry rosettes on the riser faces, and a rainbow-sprinkle
// dusting over the whole cake. Decoration layered on the one GroundMesh, the
// same pattern as MountainIcing.

const [MX, MZ] = MOUNTAIN_CENTER

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 73.13 + salt * 39.7 + 5.7) * 43758.5453
  return n - Math.floor(n)
}

// Tier lip radii as a fraction of the base radius (mirrors TIERS in
// terrainHeight.ts). Index 0 = broad lower shelf, last = near the summit.
const TIER_R = [0.86, 0.72, 0.58, 0.44, 0.29].map((f) => MOUNTAIN_BASE_RADIUS * f)

// World bearing (from the mountain centre) of the chocolate cascade, and the
// half-arc it occupies — the railings, balusters and turrets all leave this
// wedge open so nothing horizontal cuts across the waterfall.
const CASCADE_BEARING = -1.33
const CASCADE_ARC_HALF = 0.85
/** Railings only wrap the BACK of the cake — the whole cascade-facing
 * hemisphere is left bare so no gold hoop reads against the waterfall. */
const RAIL_ARC_HALF = 1.7
/** Shortest angular gap between two bearings. */
function arcGap(a: number, b: number): number {
  return Math.abs(((a - b + Math.PI) % (Math.PI * 2)) - Math.PI)
}

/** Mean terrain height around a ring of the given radius. */
function ringY(radius: number): number {
  let sum = 0
  const N = 32
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    sum += getTerrainHeight(MX + Math.cos(a) * radius, MZ + Math.sin(a) * radius)
  }
  return sum / N
}

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const UP = new Vector3(0, 1, 0)

interface Baluster {
  x: number
  z: number
  y: number
  h: number
}
interface Rosette {
  x: number
  z: number
  y: number
  r: number
}

export function MountainOrnaments() {
  const { railRings, balusters, rosettes, turrets } = useMemo(() => {
    const railRings: { radius: number; y: number }[] = []
    const balusters: Baluster[] = []
    const rosettes: Rosette[] = []
    const turrets: { x: number; z: number; y: number; scale: number; gold: boolean }[] = []

    TIER_R.forEach((tierRadius, ti) => {
      const lipR = tierRadius * 0.94
      const lipY = ringY(lipR)

      // Gold railing — only on the upper tiers and only around the BACK
      // hemisphere, so the whole waterfall face is clear of gold hoops.
      if (ti >= 2) railRings.push({ radius: lipR, y: lipY + 1.4 })
      const postCount = Math.round(lipR * 0.5)
      for (let i = 0; ti >= 2 && i < postCount; i++) {
        const a = (i / postCount) * Math.PI * 2
        if (arcGap(a, CASCADE_BEARING) < RAIL_ARC_HALF) continue
        balusters.push({
          x: MX + Math.cos(a) * lipR,
          z: MZ + Math.sin(a) * lipR,
          y: lipY,
          h: 2.6,
        })
      }

      // Three stacked rows of piped strawberry rosettes hugging the riser —
      // skipped across the cascade wedge so no horizontal band of pink beads
      // crosses the waterfall.
      const roseR = tierRadius * 0.965
      const roseCount = Math.round(roseR * 1.0)
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < roseCount; i++) {
          const a = ((i + row * 0.5) / roseCount) * Math.PI * 2
          if (arcGap(a, CASCADE_BEARING) < CASCADE_ARC_HALF + 0.7) continue
          rosettes.push({
            x: MX + Math.cos(a) * roseR,
            z: MZ + Math.sin(a) * roseR,
            y: lipY - 1.4 - row * 2.3,
            r: 1.4 + hash(i, ti * 7 + row) * 0.8,
          })
        }
      }

      // Turret spires on the upper three tiers only.
      if (ti >= 2) {
        const spireCount = ti === 2 ? 6 : ti === 3 ? 5 : 4
        for (let i = 0; i < spireCount; i++) {
          const a = ((i + 0.5) / spireCount) * Math.PI * 2 + ti
          if (arcGap(a, CASCADE_BEARING) < CASCADE_ARC_HALF + 0.3) continue
          const rr = tierRadius * 0.78
          const x = MX + Math.cos(a) * rr
          const z = MZ + Math.sin(a) * rr
          turrets.push({
            x,
            z,
            y: getTerrainHeight(x, z),
            scale: 0.85 + hash(i, ti) * 0.4,
            gold: (i + ti) % 2 === 0,
          })
        }
      }
    })

    return { railRings, balusters, rosettes, turrets }
  }, [])

  return (
    <group>
      {/* gold railing hoops — open rings, the sweep stops short of the
          cascade wedge so no bar crosses the waterfall */}
      {railRings.map((r, i) => {
        const arc = Math.PI * 2 - RAIL_ARC_HALF * 2
        const gapRot = CASCADE_BEARING - (Math.PI + arc / 2)
        return (
          <group key={`rail${i}`} position={[MX, r.y, MZ]} rotation={[0, gapRot, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[r.radius, 0.42, 10, Math.max(56, Math.round(r.radius)), arc]} />
              <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
            </mesh>
          </group>
        )
      })}

      {/* railing balusters — one instanced field */}
      {balusters.length > 0 && (
        <instancedMesh
          ref={(mesh) => {
            if (!mesh) return
            balusters.forEach((b, i) => {
              _p.set(b.x, b.y + b.h / 2, b.z)
              _s.set(1, b.h, 1)
              _m.compose(_p, _q.identity(), _s)
              mesh.setMatrixAt(i, _m)
            })
            mesh.instanceMatrix.needsUpdate = true
          }}
          args={[undefined, undefined, balusters.length]}
          castShadow
        >
          <cylinderGeometry args={[0.32, 0.32, 1, 6]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </instancedMesh>
      )}

      {/* piped strawberry rosettes on the riser faces */}
      {rosettes.length > 0 && (
        <instancedMesh
          ref={(mesh) => {
            if (!mesh) return
            rosettes.forEach((r, i) => {
              _p.set(r.x, r.y, r.z)
              _q.setFromAxisAngle(UP, i * 1.3)
              _s.set(r.r, r.r * 0.82, r.r)
              _m.compose(_p, _q, _s)
              mesh.setMatrixAt(i, _m)
            })
            mesh.instanceMatrix.needsUpdate = true
          }}
          args={[undefined, undefined, rosettes.length]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.strawberryDeep)} />
        </instancedMesh>
      )}

      {/* gold / cream turret spires */}
      {turrets.map((t, i) => (
        <group key={`t${i}`} position={[t.x, t.y - 1, t.z]}>
          <mesh position={[0, 3.4 * t.scale, 0]} castShadow>
            <cylinderGeometry args={[1.5 * t.scale, 1.7 * t.scale, 6.8 * t.scale, 12]} />
            <meshStandardMaterial {...candyShellMaterialProps(t.gold ? candy.goldBright : candy.cream)} />
          </mesh>
          <SwirlCone
            baseRadius={2.1 * t.scale}
            height={4.6 * t.scale}
            turns={2.6}
            rings={12}
            color={t.gold ? candy.strawberry : candy.gold}
            materialKind="frosty"
            position={[0, 6.6 * t.scale, 0]}
          />
          <mesh position={[0, 11.4 * t.scale, 0]} castShadow>
            <sphereGeometry args={[0.7 * t.scale, 12, 10]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
          </mesh>
        </group>
      ))}

      {/* rainbow sprinkle dusting draped over every shelf */}
      <group position={[MX, 0, MZ]}>
        <Sprinkles
          count={280}
          area={MOUNTAIN_BASE_RADIUS * 0.82}
          y={0}
          seed={23}
          length={1.1}
          thickness={0.22}
          drape={(x, z) => getTerrainHeight(MX + x, MZ + z) + 0.35}
        />
      </group>
    </group>
  )
}
