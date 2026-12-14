import { useMemo } from 'react'
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { getTerrainHeight } from './terrainHeight'
import { getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { candy, candyShellMaterialProps, icingMaterialProps, caramelMaterialProps, cookieMaterialProps } from './materials/candyPalette'

// BONBONS — this is Bonbon Isle, so the signature sweet is scattered through
// the meadow: a glossy domed chocolate/fondant candy sitting in a little
// fluted paper cup with a piped cream dot on top, exactly like one lifted from
// a box of chocolates. Clusters of them dot the open grass, a welcome HEAP sits
// on the arrival platform, and one HERO bonbon the size of a hut crowns the
// central meadow rise so it reads from anywhere on the isle.
//
// All parts are instanced (cup / dome / cream dot) with per-instance colour —
// ~180 bonbons cost three draw calls.

const DOME_C = [candy.chocolate, candy.chocolateMilk, candy.strawberryRich, candy.caramelDeep, candy.candyPink, candy.mintRich]
const CUP_C = [candy.cream, candy.vanilla, candy.strawberry, candy.mint, candy.candyLavender]

function hash(i: number, s: number): number {
  const n = Math.sin(i * 127.1 + s * 311.7 + 74.7) * 43758.5453
  return n - Math.floor(n)
}

interface B {
  x: number
  y: number
  z: number
  s: number
  rot: number
  dome: number
  cup: number
}

// clusters of table-scale bonbons dropped in the open meadow, clear of the trail
const CLUSTER_SPOTS: [number, number][] = [
  [120, 25], [85, 65], [25, 95], [-45, 55], [-75, -15], [-55, -115], [-125, -95],
  [5, -95], [55, -35], [115, -105], [-15, -45], [140, -25], [45, 12], [-20, 18],
]

function collect(): B[] {
  const out: B[] = []
  let k = 0

  const drop = (cx: number, cz: number, cy: number, s: number, seed: number) => {
    out.push({
      x: cx,
      y: cy,
      z: cz,
      s,
      rot: hash(seed, 3) * Math.PI * 2,
      dome: Math.floor(hash(seed, 1) * DOME_C.length),
      cup: Math.floor(hash(seed, 2) * CUP_C.length),
    })
  }

  // meadow clusters — 4..7 chunky bonbons within ~2.4u of each spot
  for (const [cx, cz] of CLUSTER_SPOTS) {
    if (getPathDistance(cx, cz) < PATH_HALF_WIDTH + 10) continue
    const n = 4 + Math.floor(hash(k, 9) * 4)
    for (let j = 0; j < n; j++) {
      const a = hash(k + j * 7, 4) * Math.PI * 2
      const r = hash(k + j * 7, 5) * 2.4
      const x = cx + Math.cos(a) * r
      const z = cz + Math.sin(a) * r
      drop(x, z, getTerrainHeight(x, z), 1.7 + hash(k + j * 7, 6) * 1.0, k * 13 + j)
    }
    k++
  }

  return out
}

// welcome HEAP — a piled bowl of bonbons a few steps ahead-left of the spawn,
// so it's the first thing seen when you step off and face the isle.
const HEAP_X = SPAWN_POINT[0] + Math.sin(SPAWN_YAW) * 8 + Math.cos(SPAWN_YAW) * -6
const HEAP_Z = SPAWN_POINT[1] + Math.cos(SPAWN_YAW) * 8 - Math.sin(SPAWN_YAW) * -6
const HEAP_Y = getTerrainHeight(HEAP_X, HEAP_Z)

function heapBonbons(): B[] {
  const out: B[] = []
  const layers = [
    { ring: 9, r: 2.0, y: 0.7, s: 1.9 },
    { ring: 6, r: 1.3, y: 1.7, s: 1.9 },
    { ring: 3, r: 0.6, y: 2.5, s: 1.9 },
  ]
  layers.forEach((L, li) =>
    Array.from({ length: L.ring }, (_, j) => {
      const a = (j / L.ring) * Math.PI * 2 + li * 0.5
      out.push({
        x: HEAP_X + Math.cos(a) * L.r,
        y: HEAP_Y + L.y,
        z: HEAP_Z + Math.sin(a) * L.r,
        s: L.s,
        rot: hash(li * 30 + j, 3) * Math.PI * 2,
        dome: Math.floor(hash(li * 30 + j, 1) * DOME_C.length),
        cup: Math.floor(hash(li * 30 + j, 2) * CUP_C.length),
      })
    }),
  )
  out.push({ x: HEAP_X, y: HEAP_Y + 3.3, z: HEAP_Z, s: 2.1, rot: 0, dome: 0, cup: 0 })
  return out
}

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const _c = new Color()
const _up = new Vector3(0, 1, 0)
const IDENT = new Quaternion()

function Field({ bonbons }: { bonbons: B[] }) {
  const cupRef = (mesh: InstancedMesh | null) => {
    if (!mesh) return
    bonbons.forEach((b, i) => {
      _p.set(b.x, b.y + 0.14 * b.s, b.z)
      _q.setFromAxisAngle(_up, b.rot)
      _s.setScalar(b.s)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
      mesh.setColorAt(i, _c.set(CUP_C[b.cup]))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  const domeRef = (mesh: InstancedMesh | null) => {
    if (!mesh) return
    bonbons.forEach((b, i) => {
      _p.set(b.x, b.y + 0.27 * b.s, b.z)
      _s.setScalar(b.s)
      _m.compose(_p, IDENT, _s)
      mesh.setMatrixAt(i, _m)
      mesh.setColorAt(i, _c.set(DOME_C[b.dome]))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  const dotRef = (mesh: InstancedMesh | null) => {
    if (!mesh) return
    bonbons.forEach((b, i) => {
      _p.set(b.x, b.y + 0.56 * b.s, b.z)
      _s.setScalar(b.s)
      _m.compose(_p, IDENT, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  const n = bonbons.length
  return (
    <group>
      {/* fluted paper cup — wider at the rim, low segment count reads as flutes */}
      <instancedMesh ref={cupRef} args={[undefined, undefined, n]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.34, 0.3, 9]} />
        <meshStandardMaterial {...icingMaterialProps('#ffffff')} />
      </instancedMesh>
      {/* glossy dome candy */}
      <instancedMesh ref={domeRef} args={[undefined, undefined, n]} castShadow receiveShadow>
        <sphereGeometry args={[0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <meshStandardMaterial {...candyShellMaterialProps('#ffffff')} />
      </instancedMesh>
      {/* piped cream dot on top */}
      <instancedMesh ref={dotRef} args={[undefined, undefined, n]} castShadow>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </instancedMesh>
    </group>
  )
}

/** One oversized bonbon on a small dais — a mid-island monument. */
function HeroBonbon({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[4.6, 5.2, 0.8, 24]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanillaDeep)} />
      </mesh>
      <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.6, 2.4, 2.2, 11]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 3.9, 0]} castShadow>
        <sphereGeometry args={[3.3, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>
      {/* poured drizzle across the dome */}
      {[0.5, 1.3, 2.1].map((a, i) => (
        <mesh key={i} position={[0, 4.1 + i * 0.15, 0]} rotation={[Math.PI / 2, 0, a]} castShadow>
          <torusGeometry args={[2.7 - i * 0.2, 0.16, 6, 24, Math.PI * 1.2]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
      ))}
      <mesh position={[0, 6.6, 0]} castShadow>
        <sphereGeometry args={[0.7, 14, 12]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 7.5, 0]} castShadow>
        <sphereGeometry args={[0.55, 14, 12]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
    </group>
  )
}

/** The bowl the welcome heap is piled in. */
function HeapBowl() {
  return (
    <group position={[HEAP_X, HEAP_Y, HEAP_Z]}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <sphereGeometry args={[3.1, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} side={2} />
      </mesh>
      <mesh position={[0, 1.7, 0]} castShadow>
        <torusGeometry args={[3.0, 0.28, 10, 28]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 0.35, 0]} receiveShadow>
        <cylinderGeometry args={[2.9, 2.2, 0.8, 20]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
    </group>
  )
}

export function Bonbons() {
  const bonbons = useMemo(() => collect(), [])
  const heap = useMemo(() => heapBonbons(), [])
  // central meadow rise (see terrainHeight.HILLS) — visible island-wide
  const heroXZ: [number, number] = [40, -10]
  const heroY = getTerrainHeight(heroXZ[0], heroXZ[1])
  return (
    <group>
      <Field bonbons={bonbons} />
      <Field bonbons={heap} />
      <HeapBowl />
      <HeroBonbon position={[heroXZ[0], heroY, heroXZ[1]]} />
    </group>
  )
}
