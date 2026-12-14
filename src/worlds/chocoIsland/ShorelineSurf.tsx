import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { islandOutline, getTerrainHeight } from './terrainHeight'
import { getRiverPointAt } from './riverPath'
import { HARBOUR_CENTER } from './islandConfig'
import { fbm2D } from './noise'
import { candy, FROSTY_BUMP } from './materials/candyPalette'

// A CONTINUOUS band of sugar-foam surf laid along the whole coastline — the
// same "real piped element, not scattered props" treatment RiverLevee gives
// the river. It sits exactly on the land/water meeting line (found by marching
// seaward from the analytic outline until the terrain drops below the ocean
// surface), so it also masks the last of the ground mesh's raster stair-step
// at the waterline. One instanced chain of overlapping squashed blobs in three
// cream tints + a scatter of seaward scallop dabs, gently bobbing with the sea.
// Skipped across the Project Harbour frontage (its own shore) and the river
// mouth (RiverLevee's delta).

const OCEAN_Y = -1.05
// Dense enough that radius-3+ blobs overlap into one continuous rope with no
// gap for the mesh step to show through (mirrors RiverLevee's spacing logic).
const SAMPLES = 460

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 91.7 + salt * 47.3 + 11.1) * 43758.5453
  return n - Math.floor(n)
}

interface Blob {
  x: number
  y: number
  z: number
  r: number
  squash: number
  tint: number
}

export function ShorelineSurf() {
  const groupRef = useRef<Group>(null)

  const blobs = useMemo(() => {
    const outline = islandOutline(SAMPLES)
    const mouth = getRiverPointAt(1)
    const out: Blob[] = []
    const dir = new Vector3()

    for (let i = 0; i < outline.length; i++) {
      const [ox, oz] = outline[i]
      // march seaward from the nominal outline to the true waterline
      dir.set(ox, 0, oz).normalize()
      let wx = ox
      let wz = oz
      let found = false
      for (let step = 0; step < 30; step++) {
        if (getTerrainHeight(wx, wz) < OCEAN_Y) {
          found = true
          break
        }
        wx += dir.x * 2
        wz += dir.z * 2
      }
      if (!found) continue
      // pull back onto the sand so the band overlaps the mesh seam
      wx -= dir.x * 2.6
      wz -= dir.z * 2.6

      if (Math.hypot(wx - HARBOUR_CENTER[0], wz - HARBOUR_CENTER[1]) < 44) continue
      if (Math.hypot(wx - mouth.x, wz - mouth.z) < 36) continue

      // a low frothy rope — several small overlapping dabs at varied scale
      // and height rather than one big ball, so it reads as surf, not boulders
      const lump = 0.5 + 0.5 * fbm2D(wx * 0.08 + 3, wz * 0.08)
      const base = 1.9 + lump * 1.7
      for (let k = 0; k < 3; k++) {
        const along = (k - 1) * base * 0.55
        // perpendicular-ish jitter using the radial dir's tangent
        const off = (hash(i * 3 + k, 3) - 0.5) * base * 0.7
        const bx = wx - dir.z * along + dir.x * off
        const bz = wz + dir.x * along + dir.z * off
        const rr = base * (0.7 + hash(i * 3 + k, 4) * 0.7)
        out.push({
          x: bx,
          y: OCEAN_Y + 0.15 + rr * 0.16,
          z: bz,
          r: rr,
          squash: 0.26 + hash(i * 3 + k, 1) * 0.12,
          tint: (i + k) % 3,
        })
      }
      // a flatter wash sheet a touch seaward
      out.push({
        x: wx + dir.x * base * 0.9,
        y: OCEAN_Y + 0.06 + base * 0.08,
        z: wz + dir.z * base * 0.9,
        r: base * (0.9 + hash(i, 6) * 0.3),
        squash: 0.16,
        tint: Math.floor(hash(i, 7) * 3),
      })
    }
    return out
  }, [])

  useFrame(({ clock }) => {
    if (groupRef.current) groupRef.current.position.y = Math.sin(clock.elapsedTime * 0.5) * 0.12
  })

  return (
    <group ref={groupRef}>
      {[candy.marshmallow, candy.cream, candy.vanilla].map((c, ti) => (
        <SurfField key={ti} items={blobs.filter((b) => b.tint === ti)} color={c} />
      ))}
    </group>
  )
}

const _m = new Matrix4()
const _p = new Vector3()
const _s = new Vector3()
const IDENT = new Quaternion()

function SurfField({ items, color }: { items: Blob[]; color: string }) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((b, i) => {
      _p.set(b.x, b.y, b.z)
      _s.set(b.r, b.r * b.squash, b.r)
      _m.compose(_p, IDENT, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} receiveShadow>
      <sphereGeometry args={[1, 14, 12]} />
      {/* matte foam — a glossy frosting spec here catches the low sun as a
          blown sparkle line along the shore that the bloom then amplifies */}
      <meshStandardMaterial color={color} roughness={0.95} metalness={0} bumpMap={FROSTY_BUMP} bumpScale={0.35} />
    </instancedMesh>
  )
}
