import { useMemo } from 'react'
import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { MOUNTAIN_CENTER, MOUNTAIN_BASE_RADIUS } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { candy, icingMaterialProps } from './materials/candyPalette'

// The 3D drips drooling over the Source Mountain's terrace lips. Two fluids,
// matching the reference: WHITE CREAM tongues all the way around every shelf,
// plus heavier DARK CHOCOLATE tongues concentrated on the front / cascade
// face where the chocolate river pours off. The drip COLOUR bands (white
// icing pooled on each lip, the chocolate stain down the cascade face) are
// painted into the ground mesh by terrainHeight.getGroundColor — this file
// adds the physical droop: teardrop tongues hanging over the shelf edges,
// each capped with a small round bead so it reads as a hanging drop.
//
// Decoration layered on the one continuous GroundMesh, like every landmark's
// trim. Two InstancedMeshes (one per fluid), two plain materials.

const [MX, MZ] = MOUNTAIN_CENTER

// Fraction of each tier radius where its lip sits (matches the TIERS in
// terrainHeight.ts). Skips the outermost skirt, which melts into the meadow.
const RING_RADII = [0.86, 0.72, 0.58, 0.44, 0.29].map((f) => MOUNTAIN_BASE_RADIUS * f)

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 91.7 + salt * 47.3 + 11.1) * 43758.5453
  return n - Math.floor(n)
}

interface Drip {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  /** tip bead world position */
  bx: number
  by: number
  bz: number
  bs: number
}

const _m = new Matrix4()
const _p = new Vector3()
const _s = new Vector3()
const IDENT = new Quaternion()

/** Build a ring of drip tongues. `frontBias` > 0 keeps drips only on the
 * cascade-facing arc (world -Z from the mountain centre) and makes them
 * fatter/longer — that is where the chocolate pours in the reference. */
function buildRing(
  radius: number,
  ri: number,
  count: number,
  saltBase: number,
  lenMin: number,
  lenVar: number,
  arc: 'front' | 'notFront' | 'all',
): Drip[] {
  const frontBias = arc === 'front'
  const out: Drip[] = []
  for (let i = 0; i < count; i++) {
    const a = ((i + hash(i, ri + saltBase) * 0.6) / count) * Math.PI * 2
    // -Z is the front / cascade side → Math.sin(a) most negative. Chocolate
    // owns the front; cream drips take the sides + back so the two fluids
    // don't fight for the same lip.
    // front drips flank the falls (sin between ~-0.75 and 0.2) but leave the
    // cascade centre-line itself clear — the poured chocolate there is the
    // WaterRibbon volume, not a row of dome beads.
    if (arc === 'front' && (Math.sin(a) > 0.2 || Math.sin(a) < -0.75)) continue
    if (arc === 'notFront' && Math.sin(a) < -0.15) continue
    const r = radius * (0.99 + hash(i, ri + saltBase + 4) * 0.02)
    const x = MX + Math.cos(a) * r
    const z = MZ + Math.sin(a) * r
    const lipY = getTerrainHeight(x, z)
    const len = lenMin + hash(i, ri + saltBase + 9) * lenVar
    const sx = (frontBias ? 2.1 : 1.9) + hash(i, ri + saltBase + 2) * 1.0
    const sz = (frontBias ? 1.8 : 1.6) + hash(i, ri + saltBase + 6) * 0.8
    out.push({
      x,
      y: lipY + 1 - len * 0.32,
      z,
      sx,
      sy: len,
      sz,
      bx: x,
      by: lipY + 1 - len * 0.86,
      bz: z,
      bs: sx * (0.6 + hash(i, ri + saltBase + 3) * 0.25),
    })
  }
  return out
}

function applyMatrices(mesh: InstancedMesh, drips: Drip[]) {
  drips.forEach((d, i) => {
    _p.set(d.x, d.y, d.z)
    _s.set(d.sx, d.sy, d.sz)
    _m.compose(_p, IDENT, _s)
    mesh.setMatrixAt(i * 2, _m)
    _p.set(d.bx, d.by, d.bz)
    _s.setScalar(d.bs)
    _m.compose(_p, IDENT, _s)
    mesh.setMatrixAt(i * 2 + 1, _m)
  })
  mesh.instanceMatrix.needsUpdate = true
}

export function MountainIcing() {
  const cream = useMemo(() => {
    const out: Drip[] = []
    RING_RADII.forEach((radius, ri) => {
      out.push(...buildRing(radius, ri, Math.max(9, Math.round(16 - ri * 1.6)), 0, 3.6, 4.4, 'notFront'))
    })
    return out
  }, [])

  const choc = useMemo(() => {
    const out: Drip[] = []
    RING_RADII.forEach((radius, ri) => {
      out.push(...buildRing(radius, ri, Math.max(7, Math.round(14 - ri * 1.4)), 100, 4.5, 5, 'front'))
    })
    return out
  }, [])

  return (
    <group>
      {cream.length > 0 && (
        <instancedMesh
          ref={(m) => m && applyMatrices(m, cream)}
          args={[undefined, undefined, cream.length * 2]}
          receiveShadow
        >
          <sphereGeometry args={[1, 14, 12]} />
          <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} bumpScale={0.2} />
        </instancedMesh>
      )}
      {choc.length > 0 && (
        <instancedMesh
          ref={(m) => m && applyMatrices(m, choc)}
          args={[undefined, undefined, choc.length * 2]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[1, 14, 12]} />
          <meshStandardMaterial {...icingMaterialProps(candy.chocolate)} roughness={0.22} bumpScale={0.18} />
        </instancedMesh>
      )}
    </group>
  )
}
