import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { getTerrainHeight, getMountainHeight } from './terrainHeight'
import { getRiverChannelInfo, riverCurve, SHELF_LANDINGS } from './riverPath'
import { getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { districts, ambientLandmarks, dressingAnchors } from './districtLayout'
import { SPAWN_POINT, MOUNTAIN_CENTER, MOUNTAIN_BASE_RADIUS, ISLAND_HALF_X, ISLAND_HALF_Z } from './islandConfig'
import { TRAILHEAD_POINT } from './mountainTrailLayout'
import { registerSolidCircles } from './structureColliders'
import { candy } from './materials/candyPalette'
import { getContactShadowTexture } from './materials/proceduralTextures'

// Ambient scatter — the density pass. Seeded, deterministic placement of
// candy trees / gumdrop bushes / lollipops / marshmallow boulders / jelly
// flowers, DENSE near paths and landmarks and thinning toward the wild
// coast, with hard exclusion zones around the spawn, path corridors, every
// landmark footprint and the river so nothing embeds the chase camera or
// blocks a route.
//
// Each colour variant of each prop is its OWN InstancedMesh with a plain
// solid material — per-instance vertex colour on an InstancedMesh rendered
// solid black here, so colour variety comes from splitting fields instead.
// Still only a couple dozen draw calls for the whole ~600-prop scatter.

function rand(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7 + 1337) * 43758.5453
  return n - Math.floor(n)
}

const EXCLUDE: { x: number; z: number; r: number }[] = [
  { x: SPAWN_POINT[0], z: SPAWN_POINT[1], r: 28 },
  { x: TRAILHEAD_POINT[0], z: TRAILHEAD_POINT[1], r: 15 },
  { x: MOUNTAIN_CENTER[0], z: MOUNTAIN_CENTER[1], r: MOUNTAIN_BASE_RADIUS * 0.62 },
  ...districts.map((d) => ({ x: d.position[0], z: d.position[1], r: d.triggerRadius + 16 })),
  ...ambientLandmarks.map((a) => ({ x: a.position[0], z: a.position[1], r: 30 })),
  ...dressingAnchors.map((a) => ({ x: a.x, z: a.z, r: a.r })),
]

function density(x: number, z: number): number {
  const ed = Math.hypot(x / ISLAND_HALF_X, z / ISLAND_HALF_Z)
  // A generous outer bound only — the real gate is the terrain-height check
  // below, so the long southern peninsula and the eastern lobes (both well past
  // the nominal ellipse) still get planted instead of reading as bald ground.
  if (ed > 1.12) return 0
  // Never scatter onto the shelving seabed / waterline — props must not float.
  if (getTerrainHeight(x, z) < 0.35) return 0
  if (getMountainHeight(x, z) > 3) return 0
  const river = getRiverChannelInfo(x, z)
  if (river.distance < river.halfWidth + 14) return 0
  for (const e of EXCLUDE) if (Math.hypot(x - e.x, z - e.z) < e.r) return 0

  const pathD = getPathDistance(x, z)
  if (pathD < PATH_HALF_WIDTH + 8.5) return 0
  const nearPath = 1 - Math.min(1, Math.max(0, (pathD - (PATH_HALF_WIDTH + 8.5)) / 26))
  let nearLandmark = 0
  for (const d of districts) {
    const dd = Math.hypot(x - d.position[0], z - d.position[1])
    nearLandmark = Math.max(nearLandmark, 1 - Math.min(1, Math.max(0, (dd - d.triggerRadius - 16) / 42)))
  }
  const core = 1 - Math.min(1, Math.max(0, (ed - 0.7) / 0.52))
  return Math.min(1, 0.58 + 0.42 * nearPath + 0.42 * nearLandmark) * (0.65 + 0.35 * core)
}

type P = {
  x: number
  z: number
  y: number
  s: number
  rot: number
  kind: number
  tint: number
  phase: number
  /** 0..1 style roll — trees below CONIFER_CUT render as green spruces. */
  form: number
  canopyW: number
  canopyH: number
}
const CONIFER_CUT = 0.42
const isConifer = (p: P) => p.form < CONIFER_CUT
const TREE = 0
const BUSH = 1
const LOLLI = 2
const BOULDER = 3
const FLOWER = 4

function buildPlacements(count: number): P[] {
  const out: P[] = []
  let i = 0
  let guard = 0
  while (out.length < count && guard < count * 50) {
    guard++
    i++
    const x = (rand(i, 1) * 2 - 1) * ISLAND_HALF_X * 1.06
    const z = (rand(i, 2) * 2 - 1) * ISLAND_HALF_Z * 1.06
    const d = density(x, z)
    if (d <= 0 || rand(i, 3) > d) continue
    const r = rand(i, 4)
    const kind = r < 0.4 ? TREE : r < 0.64 ? BUSH : r < 0.78 ? LOLLI : r < 0.9 ? FLOWER : BOULDER
    const s = 0.68 + rand(i, 5) ** 1.7 * 0.78
    const phase = rand(i, 8) * Math.PI * 2
    out.push({
      x,
      z,
      y: getTerrainHeight(x, z),
      s,
      rot: rand(i, 6) * Math.PI * 2,
      kind,
      tint: Math.floor(rand(i, 7) * 4),
      phase,
      form: rand(i, 9),
      canopyW: (1.5 + rand(phase, 2) * 1.0) * s,
      canopyH: (1.4 + rand(phase, 5) * 1.2) * s,
    })
  }
  return out
}

// Smooth candy pebbles lining the meadow river + heaped at the waterfall
// base — glossy malt-ball / gumball spheres in the reference's "Candy Rock"
// palette: chocolate browns, strawberry pinks and creams with just a couple
// of brighter pops.
const STONE_C = [
  candy.chocolate,
  candy.chocolateMilk,
  candy.strawberry,
  candy.strawberryDeep,
  candy.cream,
  candy.marshmallow,
  candy.candyRed,
  candy.caramel,
]

// Candy pebbles bordering the riverbank — tumbled clusters sitting just
// OUTSIDE the whipped-cream levee (RiverLevee.tsx owns the immediate water's
// edge now), thinning out into the meadow. Size shrinks with distance.
function buildRiverStones(): P[] {
  const out: P[] = []
  const N = 120
  // three offset zones, all past the levee's outer edge, with a size falloff
  const ZONES: [number, number, number][] = [
    [5, 8, 0.85],
    [8, 12, 0.65],
    [12, 18, 0.45],
  ]
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N
    if (t < 0.2) continue
    const p = riverCurve.getPointAt(t)
    const p2 = riverCurve.getPointAt(Math.min(1, t + 0.004))
    const tx = p2.x - p.x
    const tz = p2.z - p.z
    const tl = Math.hypot(tx, tz) || 1
    const nx = -tz / tl
    const nz = tx / tl
    const info = getRiverChannelInfo(p.x, p.z)
    for (let side = -1; side <= 1; side += 2) {
      for (let zi = 0; zi < ZONES.length; zi++) {
        const [lo, hi, sz] = ZONES[zi]
        const clumps = zi === 0 ? 2 : 1 + Math.floor(rand(i * 9 + side + zi * 3, 41) * 2)
        for (let k = 0; k < clumps; k++) {
          const off = info.halfWidth + lo + rand(i * 17 + k * 3 + side + zi, 42) * (hi - lo)
          const along = (rand(i * 5 + k + side + zi * 7, 43) - 0.5) * 6
          const x = p.x + nx * side * off + (tx / tl) * along
          const z = p.z + nz * side * off + (tz / tl) * along
          if (getPathDistance(x, z) < PATH_HALF_WIDTH + 3) continue
          const y = getTerrainHeight(x, z)
          if (y > 6) continue
          out.push({
            x,
            z,
            y: Math.max(-1, y),
            s: (0.4 + rand(i * 3 + k + side + zi, 44) ** 1.7 * 1.2) * sz,
            rot: rand(i + k * 2 + side + zi, 45) * Math.PI * 2,
            kind: BOULDER,
            tint: Math.floor(rand(i * 2 + k + side + zi, 46) * STONE_C.length),
            phase: 0,
            form: 1,
            canopyW: 1,
            canopyH: 1,
          })
        }
      }
    }
  }
  return out
}

// Bigger candy rocks heaped on both banks of the waterfall plunge pool, from
// the reference close-up where the chocolate falls land in a rubble of
// glossy spheres.
function buildWaterfallRocks(): P[] {
  const out: P[] = []
  const [px, , pz] = SHELF_LANDINGS[SHELF_LANDINGS.length - 1]
  const N = 60
  for (let i = 0; i < N; i++) {
    const a = rand(i, 61) * Math.PI * 2
    const rad = 8 + rand(i, 62) ** 0.7 * 22
    const x = px + Math.cos(a) * rad
    const z = pz + Math.sin(a) * rad * 0.7
    const info = getRiverChannelInfo(x, z)
    if (info.distance < info.halfWidth + 0.5) continue
    if (getPathDistance(x, z) < PATH_HALF_WIDTH + 3) continue
    const y = getTerrainHeight(x, z)
    if (y < 0.3 || y > 16) continue
    out.push({
      x,
      z,
      y,
      s: 0.5 + rand(i, 63) ** 1.7 * 1.15,
      rot: rand(i, 64) * Math.PI * 2,
      kind: BOULDER,
      tint: Math.floor(rand(i, 65) * STONE_C.length),
      phase: 0,
      form: 1,
      canopyW: 1,
      canopyH: 1,
    })
  }
  return out
}

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _sc = new Vector3()
const UP = new Vector3(0, 1, 0)

function Field({
  items,
  fill,
  animate,
  geometry,
  color,
  roughness = 0.7,
  metalness = 0,
  opacity,
  castShadow = true,
  receiveShadow = false,
}: {
  items: P[]
  fill: (mesh: InstancedMesh, p: P, i: number) => void
  animate?: (mesh: InstancedMesh, p: P, i: number, t: number) => void
  geometry: React.ReactNode
  color: string
  roughness?: number
  metalness?: number
  opacity?: number
  castShadow?: boolean
  receiveShadow?: boolean
}) {
  const ref = useRef<InstancedMesh>(null)
  const accRef = useRef(0)
  const onRef = (mesh: InstancedMesh | null) => {
    ref.current = mesh
    if (!mesh || items.length === 0) return
    items.forEach((p, i) => fill(mesh, p, i))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  useFrame(({ clock }, delta) => {
    if (!animate || !ref.current || items.length === 0) return
    accRef.current += Math.min(delta, 0.05)
    if (accRef.current < 1 / 30) return
    accRef.current = 0
    const t = clock.elapsedTime
    items.forEach((p, i) => animate(ref.current!, p, i, t))
    ref.current.instanceMatrix.needsUpdate = true
  })
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow={receiveShadow}>
      {geometry}
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} transparent={opacity !== undefined} opacity={opacity ?? 1} />
    </instancedMesh>
  )
}

// Wider spread than the old two-pinks-plus-teal so the canopy field varies.
const CANOPY = [candy.strawberry, candy.candyGreen, candy.candyLavender, candy.mintDeep]
const CONIFERC = [candy.candyGreen, candy.mintRich, candy.mintDeep]
const BUSHC = [candy.candyTeal, candy.candyYellow, candy.candyRed, candy.candyGreen]
const LOLLIC = [candy.candyRed, candy.candyTeal, candy.candyYellow, candy.candyPurple]
const FLOWERC = [candy.candyRed, candy.candyYellow, candy.candyPink, candy.candyOrange]

function fillStatic(mesh: InstancedMesh, p: P, i: number, yOff: number, scl: number, rot: number) {
  _p.set(p.x, p.y + yOff, p.z)
  _q.setFromAxisAngle(UP, rot)
  _sc.setScalar(scl)
  _m.compose(_p, _q, _sc)
  mesh.setMatrixAt(i, _m)
}

const _xAxis = new Vector3(1, 0, 0)

function ScatterContactShadows({ items }: { items: P[] }) {
  const tex = useMemo(() => getContactShadowTexture(), [])
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((p, i) => {
      const r = p.kind === TREE ? p.canopyW * 1.15 : 1.35 * Math.min(p.s, 1.05)
      _p.set(p.x, p.y + 0.08, p.z)
      _q.setFromAxisAngle(_xAxis, -Math.PI / 2)
      _sc.set(r * 2, r * 2, 1)
      _m.compose(_p, _q, _sc)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} opacity={0.62} side={DoubleSide} />
    </instancedMesh>
  )
}

export function AmbientScatter({ count = 1380, lowPerf = false }: { count?: number; lowPerf?: boolean }) {
  const items = useMemo(() => buildPlacements(count), [count])
  const shadowCasters = useMemo(() => items.filter((p) => p.kind === TREE || p.kind === BOULDER), [items])
  const riverStones = useMemo<P[]>(() => [...buildRiverStones(), ...buildWaterfallRocks()], [])
  const byKindTint = useMemo(() => {
    const map = new Map<string, P[]>()
    for (const p of items) {
      const k = `${p.kind}:${p.tint}`
      const arr = map.get(k) ?? []
      arr.push(p)
      map.set(k, arr)
    }
    return map
  }, [items])

  useEffect(() => {
    const circles = items
      .filter((p) => p.kind === TREE || p.kind === BOULDER)
      .map((p) => ({
        x: p.x,
        z: p.z,
        radius:
          p.kind === TREE
            ? isConifer(p)
              ? 0.78 * p.s
              : Math.max(0.45, 0.52 * p.s)
            : 0.95 * Math.min(p.s, 1.05),
      }))
    return registerSolidCircles(circles)
  }, [items])

  const get = (kind: number, tint: number) => byKindTint.get(`${kind}:${tint}`) ?? []

  return (
    <group>
      {/* candy-tree trunks — all tints share one gingerbread trunk field */}
      <Field
        items={items.filter((p) => p.kind === TREE)}
        color={candy.gingerbread}
        roughness={0.85}
        receiveShadow
        geometry={<cylinderGeometry args={[0.32, 0.46, 3.8, 8]} />}
        fill={(mesh, p, i) => fillStatic(mesh, p, i, 1.9 * p.s, p.s, p.rot)}
      />
      {/* blobby candy-tree canopies, one field per tint, gently swaying —
          per-instance width/height jitter so no two read the same */}
      {CANOPY.map((c, ti) => (
        <Field
          key={`c${ti}`}
          items={get(TREE, ti).filter((p) => !isConifer(p))}
          color={c}
          roughness={0.72}
          geometry={<icosahedronGeometry args={[1, 3]} />}
          fill={(mesh, p, i) => {
            _p.set(p.x, p.y + (2.9 + p.canopyH) * 0.55, p.z)
            _q.setFromAxisAngle(UP, p.rot)
            _sc.set(p.canopyW, p.canopyH, p.canopyW)
            _m.compose(_p, _q, _sc)
            mesh.setMatrixAt(i, _m)
          }}
          animate={(mesh, p, i, t) => {
            _p.set(
              p.x + Math.sin(t * 1.2 + p.phase) * 0.14,
              p.y + (2.9 + p.canopyH) * 0.55,
              p.z + Math.cos(t + p.phase) * 0.12,
            )
            _q.setFromAxisAngle(UP, p.rot + Math.sin(t + p.phase) * 0.05)
            _sc.set(p.canopyW, p.canopyH, p.canopyW)
            _m.compose(_p, _q, _sc)
            mesh.setMatrixAt(i, _m)
          }}
        />
      ))}
      {/* soft "scoop pines" — three rounded frosting scoops stacked and
          shrinking upward. Keeps the reference's little-spruce vertical accent
          among the blob canopies, but in the world's no-sharp-edges shape
          language (this was a stack of hard 12-gon cones — the last jagged
          asset in the scatter). Static, stiffer than the swaying blobs. */}
      {CONIFERC.map((c, ti) => {
        const scoop = (yOff: number, rad: number) => (
          <Field
            key={`cf${ti}-${yOff}`}
            items={items.filter((p) => p.kind === TREE && isConifer(p) && p.tint % CONIFERC.length === ti)}
            color={c}
            roughness={0.72}
            geometry={<sphereGeometry args={[1, 16, 13]} />}
            fill={(mesh, p, i) => {
              const j = 0.85 + rand(p.phase, 4) * 0.4
              _p.set(p.x, p.y + yOff * p.s * j, p.z)
              _q.setFromAxisAngle(UP, p.rot)
              _sc.set(rad * p.s * j, rad * 0.92 * p.s * j, rad * p.s * j)
              _m.compose(_p, _q, _sc)
              mesh.setMatrixAt(i, _m)
            }}
          />
        )
        return (
          <group key={`cf${ti}`}>
            {scoop(2.5, 2.5)}
            {scoop(4.5, 1.7)}
            {scoop(6.1, 1.0)}
          </group>
        )
      })}
      {/* gumdrop bushes */}
      {BUSHC.map((c, ti) => (
        <Field
          key={`b${ti}`}
          items={get(BUSH, ti)}
          color={c}
          roughness={0.2}
          metalness={0.05}
          receiveShadow
          geometry={<sphereGeometry args={[1.3, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />}
          fill={(mesh, p, i) => {
            const bs = Math.min(p.s, 1.05)
            fillStatic(mesh, p, i, 0.55 * bs, bs, p.rot)
          }}
        />
      ))}
      {/* lollipop sticks (shared) + spinning tops per tint. Top size is
          clamped so a big size-roll doesn't turn it into a table. */}
      <Field
        items={items.filter((p) => p.kind === LOLLI)}
        color={candy.cream}
        roughness={0.35}
        geometry={<cylinderGeometry args={[0.12, 0.12, 4.2, 6]} />}
        fill={(mesh, p, i) => fillStatic(mesh, p, i, 2.1 * Math.min(p.s, 1.3), Math.min(p.s, 1.3), 0)}
      />
      {LOLLIC.map((c, ti) => (
        <Field
          key={`l${ti}`}
          items={get(LOLLI, ti)}
          color={c}
          roughness={0.18}
          metalness={0.05}
          geometry={<sphereGeometry args={[1, 18, 14]} />}
          fill={(mesh, p, i) => {
            const ls = 0.9 + Math.min(p.s, 1.3) * 0.55
            _p.set(p.x, p.y + 4.3 * Math.min(p.s, 1.3), p.z)
            _q.setFromAxisAngle(UP, p.rot)
            _sc.set(ls, ls * 0.78, ls)
            _m.compose(_p, _q, _sc)
            mesh.setMatrixAt(i, _m)
          }}
          animate={(mesh, p, i, t) => {
            const ls = 0.9 + Math.min(p.s, 1.3) * 0.55
            _p.set(p.x, p.y + 4.3 * Math.min(p.s, 1.3) + Math.sin(t * 2 + p.phase) * 0.12, p.z)
            _q.setFromAxisAngle(UP, t * 0.5 + p.phase)
            _sc.set(ls, ls * 0.78, ls)
            _m.compose(_p, _q, _sc)
            mesh.setMatrixAt(i, _m)
          }}
        />
      ))}
      {/* marshmallow boulders */}
      <Field
        items={items.filter((p) => p.kind === BOULDER)}
        color={candy.marshmallow}
        roughness={0.78}
        receiveShadow
        geometry={<sphereGeometry args={[1, 14, 10]} />}
        fill={(mesh, p, i) => {
          // candy pebbles, not monoliths — a boulder tops out ~1.4u radius
          const bs = Math.min(p.s, 1.05)
          _p.set(p.x, p.y + 0.62 * bs, p.z)
          _q.setFromUnitVectors(UP, new Vector3(rand(p.phase, 1) - 0.5, 3, rand(p.phase, 2) - 0.5).normalize())
          _sc.set(1.15 * bs, 0.82 * bs, 1.0 * bs)
          _m.compose(_p, _q, _sc)
          mesh.setMatrixAt(i, _m)
        }}
      />
      {/* candy pebbles lining both river banks + heaped at the falls — one
          field per colour, half-buried, no shadow (small + numerous). Only
          lightly glossy: at near-mirror roughness the heap at the plunge pool
          catches the low sun as a blown sparkle cluster the bloom amplifies. */}
      {STONE_C.map((c, ti) => (
        <Field
          key={`rs${ti}`}
          items={riverStones.filter((p) => p.tint === ti)}
          color={c}
          roughness={0.36}
          metalness={0.02}
          receiveShadow
          castShadow={false}
          geometry={<sphereGeometry args={[1, 12, 10]} />}
          fill={(mesh, p, i) => {
            _p.set(p.x, p.y + 0.3 * p.s, p.z)
            _q.setFromAxisAngle(UP, p.rot)
            _sc.set(1.15 * p.s, 0.82 * p.s, 1.15 * p.s)
            _m.compose(_p, _q, _sc)
            mesh.setMatrixAt(i, _m)
          }}
        />
      ))}
      {/* jelly flowers */}
      {FLOWERC.map((c, ti) => (
        <Field
          key={`f${ti}`}
          items={get(FLOWER, ti)}
          color={c}
          roughness={0.25}
          metalness={0.05}
          opacity={0.85}
          geometry={<icosahedronGeometry args={[0.7, 0]} />}
          fill={(mesh, p, i) => fillStatic(mesh, p, i, 0.5 * p.s, p.s, p.rot)}
        />
      ))}
      {lowPerf && <ScatterContactShadows items={shadowCasters} />}
    </group>
  )
}
