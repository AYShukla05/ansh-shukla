import { useMemo } from 'react'
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { getTerrainHeight, getMountainHeight } from './terrainHeight'
import { getRiverChannelInfo } from './riverPath'
import { getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { districts, ambientLandmarks, dressingAnchors } from './districtLayout'
import { SPAWN_POINT, ISLAND_HALF_X, ISLAND_HALF_Z } from './islandConfig'
import { candy } from './materials/candyPalette'

// A light, world-wide dusting of hundred-and-thousands (nonpareils) pressed
// into the frosting ground — a signature "sugary candy world" cue from the
// reference sheet, kept sparse so it reads as a dusting, not clutter. One
// instanced mesh; the path gets its own denser sprinkles in PathRibbon.

const COUNT = 1500
const COLORS = [
  candy.candyRed,
  candy.candyYellow,
  candy.candyTeal,
  candy.candyPink,
  candy.candyPurple,
  candy.candyGreen,
  candy.candyBlue,
  candy.cream,
]

function rand(i: number, s: number): number {
  const n = Math.sin(i * 91.7 + s * 311.3 + 12.9) * 43758.5453
  return n - Math.floor(n)
}

const EXCLUDE = [
  { x: SPAWN_POINT[0], z: SPAWN_POINT[1], r: 20 },
  ...districts.map((d) => ({ x: d.position[0], z: d.position[1], r: d.triggerRadius + 12 })),
  ...ambientLandmarks.map((a) => ({ x: a.position[0], z: a.position[1], r: 22 })),
  ...dressingAnchors.map((a) => ({ x: a.x, z: a.z, r: a.r })),
]

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const _c = new Color()
const AXIS = new Vector3(0.35, 1, 0.2).normalize()

export function GroundSprinkles() {
  const items = useMemo(() => {
    const out: { x: number; y: number; z: number; rot: number; tint: number }[] = []
    let i = 0
    let guard = 0
    while (out.length < COUNT && guard < COUNT * 40) {
      guard++
      i++
      const x = (rand(i, 1) * 2 - 1) * ISLAND_HALF_X * 1.02
      const z = (rand(i, 2) * 2 - 1) * ISLAND_HALF_Z * 1.02
      const y = getTerrainHeight(x, z)
      if (y < 0.5) continue // no floating on the sea / river
      if (getMountainHeight(x, z) > 3) continue
      const rv = getRiverChannelInfo(x, z)
      if (rv.distance < rv.halfWidth + 6) continue
      if (getPathDistance(x, z) < PATH_HALF_WIDTH + 4) continue
      let blocked = false
      for (const e of EXCLUDE) {
        if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r) {
          blocked = true
          break
        }
      }
      if (blocked) continue
      out.push({ x, y: y + 0.06, z, rot: rand(i, 3) * Math.PI, tint: Math.floor(rand(i, 4) * COLORS.length) })
    }
    return out
  }, [])

  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((it, k) => {
      _p.set(it.x, it.y, it.z)
      _q.setFromAxisAngle(AXIS, it.rot)
      _s.set(0.3, 0.09, 0.09)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(k, _m)
      mesh.setColorAt(k, _c.set(COLORS[it.tint]))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} castShadow>
      <capsuleGeometry args={[1, 1.6, 3, 6]} />
      <meshStandardMaterial roughness={0.45} />
    </instancedMesh>
  )
}
