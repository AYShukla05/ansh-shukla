import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { allPathCurves, getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { getTerrainHeight } from './terrainHeight'
import { getRiverChannelInfo } from './riverPath'
import { getBridgeApproach } from './bridgeLayout'
import {
  icingMaterialProps,
  frostyMaterialProps,
  candyShellMaterialProps,
  candyStripeMaterialProps,
  candy,
} from './materials/candyPalette'
import { createCookiePathTextures } from './materials/proceduralTextures'

// A BAKED-COOKIE TRAIL — the path a kid points at and wants to run down: a warm
// golden biscuit ribbon, gently crowned, framed both sides by an IRREGULAR
// PIPED-WHITE-FROSTING rope (varying lobes, connectors that fuse it into a
// continuous line, the odd tall peak and drip), SPRINKLES dusted along the
// EDGES only so the centre stays clean and readable, deliberate little CANDY
// CLUSTERS at the bends and landmark-spur mouths, and LOLLIPOPS planted along
// the verge. The main loop is a deeper graham bake; the landmark spurs are a
// lighter vanilla biscuit, so the network reads as primary road + side trails.
// AmbientScatter / AmbientDecor keep the corridor clear; the deck stops at the
// water and the Bridges carry it across.

// The trail corridor is flattened in terrainHeight to roughly path grade, but
// that flatten still carries the ground's fine bump/noise — at only 0.3 of lift
// the GroundMesh poked up through the deck in pale patches. 0.6 clears it; the
// skirt is deepened to match so no gap opens under the deck edge.
const DECK_LIFT = 0.6
const SKIRT = 0.7
const CROWN = 0.1 // centre rises this much above the edges — a barely-there dome
// (higher and the 3-vert-wide strip shades as three lengthwise facets)
const FROST_SPACING = 0.5
const LOLLI_SPACING = 17
const SPRINKLE_SPACING = 2.6

// EDGE_TINT is multiplied into the deck map at the outer verts — a subtle warm
// darkening so the ribbon has baked, slightly-overdone edges rather than a flat
// slab. Centre verts stay at full map colour.
const EDGE_TINT: [number, number, number] = [0.9, 0.85, 0.78]

const SPRINKLE_C = [candy.candyRed, candy.candyYellow, candy.candyTeal, candy.candyPink, candy.candyPurple, candy.candyGreen, candy.candyOrange]
const LOLLI_C = [candy.candyRed, candy.candyPink, candy.candyTeal, candy.candyYellow, candy.candyPurple, candy.candyGreen, candy.candyOrange]
const CLUSTER_C = [candy.candyRed, candy.candyOrange, candy.candyYellow, candy.candyGreen, candy.candyTeal, candy.candyPurple, candy.candyPink]

function hash(i: number, s: number): number {
  const n = Math.sin(i * 127.1 + s * 311.7 + 74.7) * 43758.5453
  return n - Math.floor(n)
}

interface Band {
  positions: number[]
  uvs: number[]
  colors: number[]
  normals: number[]
  indices: number[]
}

/** True only where the deck hands off to a bridge span — over the water
 * (+ a small margin). Everywhere else the cookie deck is laid, up the approach
 * embankment too, so it meets the abutment with no bare gap. */
function overGap(x: number, z: number): boolean {
  const r = getRiverChannelInfo(x, z)
  if (r.distance < r.halfWidth + 1.5) return true
  const ap = getBridgeApproach(x, z)
  return !!ap && ap.weight > 0.92
}

function frameAt(samples: Vector3[], i: number): { nx: number; nz: number; head: number } {
  const a = samples[Math.max(0, i - 1)]
  const b = samples[Math.min(samples.length - 1, i + 1)]
  const tx = b.x - a.x
  const tz = b.z - a.z
  const tl = Math.hypot(tx, tz) || 1
  return { nx: -tz / tl, nz: tx / tl, head: Math.atan2(tx / tl, tz / tl) }
}

/** The cookie ribbon — a soft-crowned strip with a shallow skirt for depth.
 * 3 verts across per sample: left edge, crowned centre, right edge, plus 2
 * skirt verts. Per-vertex colour carries the warm edge darkening. Normals are
 * set by hand — computeVertexNormals would average the skirt's outward face
 * into the shared top-edge verts, tilting them and making some segments shade
 * as bright flat facets across an otherwise smooth deck. */
function addDeckBand(samples: Vector3[], out: Band) {
  const base = out.positions.length / 3
  const [er, eg, eb] = EDGE_TINT
  let along = 0
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i]
    const { nx, nz } = frameAt(samples, i)
    if (i > 0) along += Math.hypot(p.x - samples[i - 1].x, p.z - samples[i - 1].z)
    const lx = p.x + nx * -PATH_HALF_WIDTH
    const lz = p.z + nz * -PATH_HALF_WIDTH
    const rx = p.x + nx * PATH_HALF_WIDTH
    const rz = p.z + nz * PATH_HALF_WIDTH
    const ly = getTerrainHeight(lx, lz) + DECK_LIFT
    const ry = getTerrainHeight(rx, rz) + DECK_LIFT
    const cy = getTerrainHeight(p.x, p.z) + DECK_LIFT + CROWN
    // per sample: 0 topL, 1 topC, 2 topR, 3 botL, 4 botR
    out.positions.push(lx, ly, lz, p.x, cy, p.z, rx, ry, rz, lx, ly - SKIRT, lz, rx, ry - SKIRT, rz)
    const v = along * 0.28
    out.uvs.push(0, v, 0.5, v, 1, v, 0, v, 1, v)
    out.colors.push(er, eg, eb, 1, 1, 1, er, eg, eb, er * 0.88, eg * 0.88, eb * 0.88, er * 0.88, eg * 0.88, eb * 0.88)
    // top verts face straight up; skirt bottom verts face outward + slightly down
    const sl = 1 / Math.hypot(nx, 0.4, nz)
    out.normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, -nx * sl, -0.4 * sl, -nz * sl, nx * sl, -0.4 * sl, nz * sl)
  }
  for (let i = 0; i < samples.length - 1; i++) {
    const cx = (samples[i].x + samples[i + 1].x) / 2
    const cz = (samples[i].z + samples[i + 1].z) / 2
    if (overGap(cx, cz)) continue
    const a = base + i * 5
    const b = base + (i + 1) * 5
    // two top strips (L->C, C->R)
    out.indices.push(a, a + 1, b, a + 1, b + 1, b)
    out.indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1)
    // skirts
    out.indices.push(a, b, a + 3, b, b + 3, a + 3)
    out.indices.push(a + 2, a + 4, b + 2, a + 4, b + 4, b + 2)
  }
}

interface Blob {
  x: number
  y: number
  z: number
  r: number
  squash: number
}

/** A continuous piped-frosting rope down one edge. Fat lobes at an IRREGULAR
 * cadence with a wide size + squash wobble, TWO connector blobs bridging each
 * gap so the rope fuses into a line rather than a bead chain, a frequent fatter
 * outer lobe, a tall piped PEAK roughly every fourth station, and a rare drip
 * down the skirt. */
function collectFrosting(samples: Vector3[], side: number, rope: Blob[], drip: Blob[], counter: { n: number }) {
  let acc = 0
  let next = FROST_SPACING
  for (let i = 1; i < samples.length; i++) {
    acc += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z)
    if (acc < next) continue
    acc = 0
    const p = samples[i]
    const k = counter.n++
    next = FROST_SPACING * (0.7 + hash(k, 8) * 0.7) // 0.35..0.7 — the cadence wobble
    if (overGap(p.x, p.z)) continue // resume the rope past the bridge
    const { nx, nz } = frameAt(samples, i)
    const tanx = nz
    const tanz = -nx
    // a small perpendicular wander so the rope isn't laid on a ruler
    const wander = (hash(k, 11) - 0.5) * 0.5
    const ex = p.x + nx * side * (PATH_HALF_WIDTH - 0.15 + wander)
    const ez = p.z + nz * side * (PATH_HALF_WIDTH - 0.15 + wander)
    // Where the loop doubles back on itself or a spur meets the loop, this
    // edge point can land on TOP of a neighbouring deck — a rope of frosting
    // then reads as an arc thrown across the trail. Skip those: a blob on its
    // own curve's edge sits ~PATH_HALF_WIDTH out; anything much closer to some
    // deck centreline is over that deck.
    if (getPathDistance(ex, ez) < PATH_HALF_WIDTH - 1.5) continue
    const y = getTerrainHeight(ex, ez) + DECK_LIFT
    const r = 0.4 + hash(k, 1) * 0.5 // 0.4..0.9
    const squash = 0.55 + hash(k, 3) * 0.6 // 0.55..1.15
    rope.push({ x: ex, y: y + r * 0.5, z: ez, r, squash })
    // two connectors bridging the gap to the next lobe so the rope reads solid
    for (const f of [0.34, 0.67]) {
      const drift = (hash(k * 3 + f, 12) - 0.5) * 0.4
      rope.push({
        x: ex + tanx * next * f + nx * side * drift,
        y: y + r * 0.34,
        z: ez + tanz * next * f + nz * side * drift,
        r: r * (0.72 + hash(k * 3 + f, 2) * 0.24),
        squash: 0.85,
      })
    }
    // a fatter outer lobe — most stations, for the scalloped piped read
    if (hash(k, 9) > 0.38) {
      rope.push({ x: ex + nx * side * 0.34, y: y + r * 0.26, z: ez + nz * side * 0.34, r: 0.34 + hash(k, 10) * 0.34, squash: 0.68 })
    }
    // a tall piped peak roughly every fourth station
    if (hash(k, 4) > 0.72) {
      rope.push({ x: ex, y: y + r * 1.05, z: ez, r: r * 0.46, squash: 2.4 })
    }
    // the odd drip down the skirt
    if (hash(k, 5) > 0.88) {
      drip.push({ x: ex + nx * side * 0.5, y: y - 0.34, z: ez + nz * side * 0.5, r: 0.18 + hash(k, 6) * 0.16, squash: 1.9 })
    }
  }
}

interface Bead {
  x: number
  y: number
  z: number
  r: number
  tint: number
}

/** A little pile of 4-6 glossy candy beads around (cx,cz). */
function addCluster(cx: number, cz: number, seed: number, out: Bead[]) {
  const n = 4 + Math.floor(hash(seed, 20) * 3) // 4..6
  for (let j = 0; j < n; j++) {
    const a = hash(seed + j * 7, 21) * Math.PI * 2
    const rad = hash(seed + j * 7, 22) * 0.95
    const x = cx + Math.cos(a) * rad
    const z = cz + Math.sin(a) * rad
    if (getRiverChannelInfo(x, z).distance < 3) continue
    const r = 0.34 + hash(seed + j * 7, 23) * 0.44 // 0.34..0.78
    out.push({
      x,
      y: getTerrainHeight(x, z) + DECK_LIFT + r * 0.5,
      z,
      r,
      tint: Math.floor(hash(seed + j * 7, 24) * CLUSTER_C.length),
    })
  }
}

/** Deliberate candy piles — the "designed, not procedurally covered" read: one
 * on the inside of a bend every so often, and one either side of each landmark-
 * spur mouth (both where it forks off the loop and where it meets the
 * forecourt). Everywhere else the deck stays clean. */
function collectClusters(samples: Vector3[], isSpur: boolean, out: Bead[], counter: { n: number }) {
  for (let i = 5; i < samples.length - 5; i++) {
    const h0 = frameAt(samples, i - 4).head
    const h1 = frameAt(samples, i + 4).head
    const turn = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))
    if (Math.abs(turn) < 0.32) continue // not enough of a bend
    const k = counter.n++
    if (hash(k, 30) > 0.62) {
      i += 6
      continue
    }
    const p = samples[i]
    if (overGap(p.x, p.z)) continue
    const { nx, nz } = frameAt(samples, i)
    const inSide = turn > 0 ? 1 : -1 // roughly toward the inside of the bend
    addCluster(p.x + nx * inSide * (PATH_HALF_WIDTH - 1.4), p.z + nz * inSide * (PATH_HALF_WIDTH - 1.4), k * 17 + 3, out)
    i += 6 // don't stack clusters through one long curve
  }
  if (isSpur && samples.length > 4) {
    for (const idx of [2, samples.length - 2]) {
      const p = samples[idx]
      if (overGap(p.x, p.z)) continue
      const { nx, nz } = frameAt(samples, idx)
      const k = counter.n++
      addCluster(p.x + nx * 2.6, p.z + nz * 2.6, k * 17 + 5, out)
      addCluster(p.x - nx * 2.6, p.z - nz * 2.6, k * 17 + 9, out)
    }
  }
}

interface Sprinkle {
  x: number
  y: number
  z: number
  rot: number
  tint: number
}

/** Coloured sprinkles dusted along the OUTER half of the deck only — both
 * edges, nothing down the walking line. */
function collectSprinkles(samples: Vector3[], out: Sprinkle[], counter: { n: number }) {
  const inner = PATH_HALF_WIDTH * 0.52
  const outer = PATH_HALF_WIDTH - 0.7
  let acc = SPRINKLE_SPACING
  for (let i = 1; i < samples.length; i++) {
    acc += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z)
    if (acc < SPRINKLE_SPACING) continue
    acc = 0
    const p = samples[i]
    if (overGap(p.x, p.z)) continue
    const { nx, nz } = frameAt(samples, i)
    // tangent (along the path) for the along-axis jitter
    const tx = nz
    const tz = -nx
    const row = counter.n++
    const per = 1 + Math.floor(hash(row, 1) * 2) // 1..2
    for (let s = 0; s < per; s++) {
      const sgn = hash(row * 5 + s, 7) < 0.5 ? -1 : 1
      const across = sgn * (inner + hash(row * 5 + s, 2) * (outer - inner))
      const alongJit = (hash(row * 5 + s, 3) - 0.5) * SPRINKLE_SPACING
      const x = p.x + nx * across + tx * alongJit
      const z = p.z + nz * across + tz * alongJit
      out.push({
        x,
        y: getTerrainHeight(x, z) + DECK_LIFT + CROWN * 0.4 + 0.08,
        z,
        rot: hash(row * 5 + s, 4) * Math.PI,
        tint: Math.floor(hash(row * 5 + s, 6) * SPRINKLE_C.length),
      })
    }
  }
}

interface Lolli {
  x: number
  y: number
  z: number
  tint: number
}

/** A sparse run of lollipops planted just outside the frosting border,
 * alternating sides — the reference close-up lines the path with them. */
function collectLollies(samples: Vector3[], out: Lolli[], counter: { n: number }) {
  let acc = LOLLI_SPACING * 0.5
  for (let i = 1; i < samples.length; i++) {
    acc += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z)
    if (acc < LOLLI_SPACING) continue
    acc = 0
    const p = samples[i]
    if (overGap(p.x, p.z)) continue
    const k = counter.n++
    const { nx, nz } = frameAt(samples, i)
    const side = k % 2 ? 1 : -1
    const off = PATH_HALF_WIDTH + 1.7 + hash(k, 7) * 0.8
    const x = p.x + nx * side * off
    const z = p.z + nz * side * off
    if (getRiverChannelInfo(x, z).distance < 4) continue
    out.push({ x, y: getTerrainHeight(x, z), z, tint: k % LOLLI_C.length })
  }
}

function toGeometry(band: Band): BufferGeometry {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(band.positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(band.uvs), 2))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(band.colors), 3))
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(band.normals), 3))
  geo.setIndex(band.indices)
  return geo
}

// Warm baked-cookie deck. The landmark spurs keep the lighter toffee-biscuit
// base; the main loop gets a deeper graham bake (a warm multiply over that
// base), so the network reads as a primary road with side trails.
const SPUR_COOKIE = createCookiePathTextures()
const MAIN_COOKIE = createCookiePathTextures('#ecdcbe')
for (const t of [SPUR_COOKIE, MAIN_COOKIE]) {
  // ~12-unit tile (one repeat across the full deck width) so the bake mottle
  // registers as surface noise, not rows of banding across the trail.
  t.map.repeat.set(1, 0.3)
  t.bump.repeat.set(1, 0.3)
}

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const IDENT = new Quaternion()
const TILT = new Vector3(0.3, 1, 0.2).normalize()

function BlobField({ blobs, color, finish = 'frosty' }: { blobs: Blob[]; color: string; finish?: 'frosty' | 'glossy' }) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || blobs.length === 0) return
    blobs.forEach((b, i) => {
      _p.set(b.x, b.y, b.z)
      _s.set(b.r, b.r * b.squash, b.r)
      _m.compose(_p, IDENT, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (blobs.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, blobs.length]} castShadow receiveShadow>
      <sphereGeometry args={[1, 12, 10]} />
      <meshStandardMaterial {...(finish === 'glossy' ? icingMaterialProps(color) : frostyMaterialProps(color))} />
    </instancedMesh>
  )
}

function SprinkleField({ items, color }: { items: Sprinkle[]; color: string }) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z)
      _q.setFromAxisAngle(TILT, sp.rot)
      _s.set(0.32, 0.1, 0.1)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} castShadow>
      <capsuleGeometry args={[1, 1.6, 4, 10]} />
      <meshStandardMaterial color={color} roughness={0.35} />
    </instancedMesh>
  )
}

function BeadField({ items, color }: { items: Bead[]; color: string }) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((it, i) => {
      _p.set(it.x, it.y, it.z)
      _s.set(it.r, it.r * 0.82, it.r)
      _m.compose(_p, IDENT, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} castShadow receiveShadow>
      <sphereGeometry args={[1, 12, 10]} />
      <meshStandardMaterial {...candyShellMaterialProps(color)} />
    </instancedMesh>
  )
}

function PathLollies({ items }: { items: Lolli[] }) {
  if (items.length === 0) return null
  return (
    <group>
      {items.map((it, i) => {
        const h = 2.4 + (i % 3) * 0.4
        return (
          <group key={i} position={[it.x, it.y, it.z]}>
            <mesh position={[0, h / 2, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.11, h, 8]} />
              <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
            </mesh>
            <mesh position={[0, h + 0.1, 0]} rotation={[Math.PI / 2, 0, i]} castShadow>
              <cylinderGeometry args={[0.85, 0.85, 0.32, 20]} />
              <meshStandardMaterial {...candyShellMaterialProps(LOLLI_C[it.tint])} />
            </mesh>
            <mesh position={[0, h + 0.1, 0.18]} rotation={[Math.PI / 2, 0, i]}>
              <torusGeometry args={[0.55, 0.12, 6, 18]} />
              <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export function PathRibbon() {
  const { deckMain, deckSpur, rope, drips, beads, lollies, sprinkles } = useMemo(() => {
    const mainBand: Band = { positions: [], uvs: [], colors: [], normals: [], indices: [] }
    const spurBand: Band = { positions: [], uvs: [], colors: [], normals: [], indices: [] }
    const rope: Blob[] = []
    const drips: Blob[] = []
    const beads: Bead[] = []
    const lollies: Lolli[] = []
    const sprinkles: Sprinkle[] = []
    const fc = { n: 0 }
    const lc = { n: 0 }
    const sc = { n: 0 }
    const cc = { n: 0 }
    allPathCurves.forEach(({ curve }, ci) => {
      const isSpur = ci > 0
      const n = Math.max(40, Math.ceil(curve.getLength() / 1.4))
      const samples = curve.getSpacedPoints(n)
      addDeckBand(samples, isSpur ? spurBand : mainBand)
      collectFrosting(samples, -1, rope, drips, fc)
      collectFrosting(samples, 1, rope, drips, fc)
      collectLollies(samples, lollies, lc)
      collectSprinkles(samples, sprinkles, sc)
      collectClusters(samples, isSpur, beads, cc)
    })
    return { deckMain: toGeometry(mainBand), deckSpur: toGeometry(spurBand), rope, drips, beads, lollies, sprinkles }
  }, [])

  return (
    <group>
      {/* The warm baked-cookie ribbon — deeper graham on the main loop, lighter
          vanilla biscuit on the spurs. receiveShadow only: a flat ground-hugging
          deck casting its own shadow buys nothing and, in the shadow map, gives
          the long thin strip self-shadow acne in lengthwise stripes. */}
      <mesh geometry={deckMain} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={MAIN_COOKIE.map}
          bumpMap={MAIN_COOKIE.bump}
          bumpScale={0.4}
          roughness={0.82}
          metalness={0}
          side={2}
        />
      </mesh>
      <mesh geometry={deckSpur} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={SPUR_COOKIE.map}
          bumpMap={SPUR_COOKIE.bump}
          bumpScale={0.4}
          roughness={0.82}
          metalness={0}
          side={2}
        />
      </mesh>
      {/* the irregular piped-white-frosting border, both edges + drips */}
      <BlobField blobs={rope} color={candy.marshmallow} finish="frosty" />
      <BlobField blobs={drips} color={candy.cream} finish="glossy" />
      {/* deliberate candy clusters at the bends + spur mouths */}
      {CLUSTER_C.map((c, i) => (
        <BeadField key={i} items={beads.filter((b) => b.tint === i)} color={c} />
      ))}
      {/* coloured sprinkles dusted along the edges only */}
      {SPRINKLE_C.map((c, i) => (
        <SprinkleField key={i} items={sprinkles.filter((s) => s.tint === i)} color={c} />
      ))}
      {/* lollipops lining the verge */}
      <PathLollies items={lollies} />
    </group>
  )
}
