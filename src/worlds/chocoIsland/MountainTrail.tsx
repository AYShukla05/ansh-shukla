import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from 'three'
import {
  MID_BALCONIES,
  MOUNTAIN_TRAIL_HALF_WIDTH,
  SLIDE_LANDING,
  SUMMIT_OVERLOOK,
  SUMMIT_SKYWALK,
  SUMMIT_SLIDE_CURVE,
  SUMMIT_STATIONS,
  TRAILHEAD_POINT,
  TRAILHEAD_YAW,
  mountainTrailSamples,
} from './mountainTrailLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerSolidCircles } from './structureColliders'
import { CandyEntranceSign } from './CandyEntranceSign'
import { CandyStripePost } from './materials/detailKit'
import {
  candy,
  candyShellMaterialProps,
  candyStripeMaterialProps,
  cookieMaterialProps,
  icingMaterialProps,
  waffleMaterialProps,
} from './materials/candyPalette'
import {
  createSignTexture,
  createSummitCompassTexture,
  getPhotoSpotTexture,
  getRainbowSlideTexture,
  type CompassEntry,
} from './materials/proceduralTextures'
import { districts } from './districtLayout'
import { MOUNTAIN_CENTER } from './islandConfig'
import { useChocoStore } from './chocoStore'
import {
  enterTelescopeView,
  interactionPulseState,
  requestSummitPostcard,
  startRainbowSlide,
  tryWalkToClick,
} from './navigation'
import { playSummitBellSound } from './chocoAudio'

const PLANK_WIDTH = MOUNTAIN_TRAIL_HALF_WIDTH * 2
const PLANK_LEN = 1.9
const RAIL_OFFSET = MOUNTAIN_TRAIL_HALF_WIDTH - 0.35
const KERB_OFFSET = MOUNTAIN_TRAIL_HALF_WIDTH - 0.14
const RAIL_HEIGHT = 1.95
const OV_RAIL_HEIGHT = 1.45
const SKY_RAIL_HEIGHT = 1.18
const ENTRY_OPEN_HALF = 0.48
const SKYWALK_OPEN_HALF = 0.24
const SLIDE_OPEN_HALF = 0.25

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const _e = new Euler(0, 0, 0, 'YXZ')

interface PlankSpec {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
}

interface PostSpec {
  x: number
  y: number
  z: number
  h: number
}

function normAngle(a: number): number {
  const twoPi = Math.PI * 2
  return ((a % twoPi) + twoPi) % twoPi
}

function angleDiff(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
}

/** Splits [0, 2π) into solid railing arcs outside the given [center, half] gaps. */
function buildSolidArcs(gaps: ReadonlyArray<{ center: number; half: number }>): Array<{ start: number; len: number }> {
  const twoPi = Math.PI * 2
  const intervals: Array<[number, number]> = []
  for (const g of gaps) {
    const c = normAngle(g.center)
    const lo = c - g.half
    const hi = c + g.half
    if (lo < 0) {
      intervals.push([lo + twoPi, twoPi], [0, hi])
    } else if (hi > twoPi) {
      intervals.push([lo, twoPi], [0, hi - twoPi])
    } else {
      intervals.push([lo, hi])
    }
  }
  intervals.sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const iv of intervals) {
    if (!merged.length || iv[0] > merged[merged.length - 1][1]) {
      merged.push([iv[0], iv[1]])
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1])
    }
  }
  const arcs: Array<{ start: number; len: number }> = []
  let cursor = 0
  for (const [lo, hi] of merged) {
    if (lo - cursor > 0.04) arcs.push({ start: cursor, len: lo - cursor })
    cursor = Math.max(cursor, hi)
  }
  if (twoPi - cursor > 0.04) arcs.push({ start: cursor, len: twoPi - cursor })
  return arcs
}

/** Builds an open U-shaped slide trough geometry along a Catmull-Rom curve so
 *  visitors glide inside a glossy rainbow chute with raised side rims. */
function buildRainbowTroughGeometry(curve: CatmullRomCurve3): {
  geo: BufferGeometry
  stilts: PostSpec[]
} {
  const lenSegs = 128
  // Cross-section [lateral offset, vertical lift]
  const profile: readonly [number, number][] = [
    [-1.95, 1.05],
    [-1.72, 0.55],
    [-1.25, 0.14],
    [-0.6, 0.0],
    [0.0, -0.04],
    [0.6, 0.0],
    [1.25, 0.14],
    [1.72, 0.55],
    [1.95, 1.05],
  ]
  const pCount = profile.length
  const positions = new Float32Array((lenSegs + 1) * pCount * 3)
  const uvs = new Float32Array((lenSegs + 1) * pCount * 2)
  const indices: number[] = []
  const up = new Vector3(0, 1, 0)
  const tangent = new Vector3()
  const right = new Vector3()
  const localUp = new Vector3()
  const pt = new Vector3()
  const stilts: PostSpec[] = []

  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs
    curve.getPointAt(t, pt)
    curve.getTangentAt(t, tangent).normalize()
    right.crossVectors(tangent, up)
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0)
    else right.normalize()
    localUp.crossVectors(right, tangent).normalize()

    for (let j = 0; j < pCount; j++) {
      const [px, py] = profile[j]
      const idx = i * pCount + j
      positions[idx * 3] = pt.x + right.x * px + localUp.x * py
      positions[idx * 3 + 1] = pt.y + right.y * px + localUp.y * py
      positions[idx * 3 + 2] = pt.z + right.z * px + localUp.z * py
      uvs[idx * 2] = j / (pCount - 1)
      uvs[idx * 2 + 1] = t
    }

    if (i > 4 && i < lenSegs - 4 && i % 14 === 0) {
      const gy = getTerrainHeight(pt.x, pt.z)
      const h = pt.y - 0.1 - (gy - 2.2)
      if (h > 1.5) {
        stilts.push({ x: pt.x, y: gy - 2.2 + h * 0.5, z: pt.z, h })
      }
    }

    if (i < lenSegs) {
      for (let j = 0; j < pCount - 1; j++) {
        const a = i * pCount + j
        const b = (i + 1) * pCount + j
        const c = (i + 1) * pCount + (j + 1)
        const d = i * pCount + (j + 1)
        indices.push(a, b, d, b, c, d)
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return { geo, stilts }
}

const COMPASS_COLORS: Record<string, string> = {
  about: candy.pathCookie,
  skills: candy.gingerbreadDeep,
  project: candy.ocean,
  experience: candy.candyGreen,
  education: candy.strawberryDeep,
  contact: candy.candyRed,
}

function setPointer(active: boolean) {
  if (typeof document !== 'undefined') {
    document.body.style.cursor = active ? 'pointer' : ''
  }
}

/** Mini decorative macaroon bench (shared between summit deck & mid-trail balconies). */
function MacaroonBench({
  position,
  rotationY,
  scale = 1,
}: {
  position: [number, number, number]
  rotationY: number
  scale?: number
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Two wafer legs */}
      {([-1.05, 1.05] as const).map((lx) => (
        <mesh key={lx} position={[lx, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.22, 0.84, 10]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.grahamDeep)} />
        </mesh>
      ))}
      {/* Cushioned macaroon seat */}
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.9, 0.24, 1.1]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>
      <mesh position={[0, 1.08, 0]} castShadow>
        <boxGeometry args={[2.78, 0.14, 0.98]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 1.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.9, 0.22, 1.1]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>
      {/* Backrest */}
      <mesh position={[0, 1.85, -0.45]} rotation={[-0.14, 0, 0]} castShadow>
        <boxGeometry args={[2.8, 0.72, 0.2]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyLavender)} />
      </mesh>
    </group>
  )
}

/** Scenic spiral graham-cracker boardwalk winding up Cake Mountain with 2 mid-trail
 *  pull-out balconies, widened Cherry Summit Overlook, cantilevered sugar-glass
 *  skywalk, landmark compass rose, lookout telescope, wish bell & birthday candle,
 *  cozy macaroon café bench, drifting clouds, and Rainbow Frosting Slide. */
export function MountainTrail() {
  const lightPlankRef = useRef<InstancedMesh>(null)
  const darkPlankRef = useRef<InstancedMesh>(null)
  const kerbRef = useRef<InstancedMesh>(null)
  const stiltRef = useRef<InstancedMesh>(null)
  const postRef = useRef<InstancedMesh>(null)
  const finialRef = useRef<InstancedMesh>(null)
  const lanternMatRef = useRef<MeshStandardMaterial>(null)
  const flameRef = useRef<Group>(null)
  const bellRef = useRef<Group>(null)
  const gummyRef = useRef<Group>(null)
  const steamRefs = useRef<Array<Mesh | null>>([])
  const confettiRefs = useRef<Array<Mesh | null>>([])
  const cloudGroupRef = useRef<Group>(null)
  const telescopeGroupRef = useRef<Group>(null)
  const slideGemRef = useRef<Mesh>(null)
  const slideRingRef = useRef<Mesh>(null)
  const scopeGemRef = useRef<Mesh>(null)
  const scopeRingRef = useRef<Mesh>(null)

  const confettiSeeds = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2
        return {
          vx: Math.cos(a) * (2.2 + (i % 3) * 1.1),
          vy: 5.5 + (i % 4) * 1.4,
          vz: Math.sin(a) * (2.2 + (i % 3) * 1.1),
          color:
            i % 4 === 0
              ? candy.crownGold
              : i % 4 === 1
                ? candy.strawberry
                : i % 4 === 2
                  ? candy.candyTeal
                  : candy.candyLavender,
        }
      }),
    [],
  )

  const compassTexture = useMemo(() => {
    const entries: CompassEntry[] = districts.map((d) => {
      const dx = d.position[0] - SUMMIT_OVERLOOK.x
      const dz = d.position[1] - SUMMIT_OVERLOOK.z
      const dist = Math.round(Math.hypot(dx, dz))
      return {
        label: d.label,
        angleRad: Math.atan2(dz, dx),
        color: COMPASS_COLORS[d.id] ?? candy.candyRed,
        distLabel: `${dist}m`,
      }
    })
    return createSummitCompassTexture(entries)
  }, [])

  const slideTexture = useMemo(() => getRainbowSlideTexture(), [])
  const photoSpotTexture = useMemo(() => getPhotoSpotTexture(), [])
  const slideBadgeTexture = useMemo(
    () =>
      createSignTexture('SLIDE DOWN', {
        bg: candy.cream,
        fg: candy.candyRed,
        width: 420,
        height: 112,
      }),
    [],
  )
  const telescopeBadgeTexture = useMemo(
    () =>
      createSignTexture('TELESCOPE', {
        bg: candy.cream,
        fg: candy.chocolateDeep,
        width: 420,
        height: 112,
      }),
    [],
  )

  const data = useMemo(() => {
    const lightPlanks: PlankSpec[] = []
    const darkPlanks: PlankSpec[] = []
    const kerbs: PlankSpec[] = []
    const stilts: PostSpec[] = []
    const posts: PostSpec[] = []
    const finials: { x: number; y: number; z: number }[] = []
    const leftRailPts: Vector3[] = []
    const rightRailSegments: Vector3[][] = [[]]

    // Use arc-length (not sample index) so tighter upper-tier sampling near Tier 4 keeps the full wide doorway
    const isBalconyGap = (idx: number) => {
      const d = mountainTrailSamples[idx].dist
      return MID_BALCONIES.some((b) => Math.abs(d - mountainTrailSamples[b.sampleIndex].dist) <= b.radius - 0.15)
    }

    const n = mountainTrailSamples.length
    let deckEnd = n - 4
    for (let i = n - 1; i >= 0; i--) {
      const s = mountainTrailSamples[i]
      if (Math.hypot(s.x - SUMMIT_OVERLOOK.x, s.z - SUMMIT_OVERLOOK.z) >= SUMMIT_OVERLOOK.radius - 0.85) {
        deckEnd = i + 1
        break
      }
    }

    for (let i = 0; i < deckEnd; i++) {
      const s = mountainTrailSamples[i]
      const spec: PlankSpec = { x: s.x, y: s.y - 0.24, z: s.z, yaw: s.yaw, pitch: -s.pitch }
      if (i % 2 === 0) lightPlanks.push(spec)
      else darkPlanks.push(spec)

      const rx = Math.cos(s.yaw)
      const rz = -Math.sin(s.yaw)
      const gap = isBalconyGap(i)

      kerbs.push({
        x: s.x - rx * KERB_OFFSET,
        y: s.y + 0.16,
        z: s.z - rz * KERB_OFFSET,
        yaw: s.yaw,
        pitch: -s.pitch,
      })
      if (!gap) {
        kerbs.push({
          x: s.x + rx * KERB_OFFSET,
          y: s.y + 0.16,
          z: s.z + rz * KERB_OFFSET,
          yaw: s.yaw,
          pitch: -s.pitch,
        })
      }

      if (i % 2 === 0 || i === deckEnd - 1) {
        leftRailPts.push(new Vector3(s.x - rx * RAIL_OFFSET, s.y + RAIL_HEIGHT, s.z - rz * RAIL_OFFSET))
        const curSeg = rightRailSegments[rightRailSegments.length - 1]
        if (gap) {
          if (curSeg.length > 0) rightRailSegments.push([])
        } else {
          curSeg.push(new Vector3(s.x + rx * RAIL_OFFSET, s.y + RAIL_HEIGHT, s.z + rz * RAIL_OFFSET))
        }
      }

      if (i >= 1 && (i % 3 === 0 || i === deckEnd - 1)) {
        for (const sgn of [-1, 1] as const) {
          if (sgn === 1 && gap) continue
          const px = s.x + rx * RAIL_OFFSET * sgn
          const pz = s.z + rz * RAIL_OFFSET * sgn
          posts.push({ x: px, y: s.y + RAIL_HEIGHT * 0.5, z: pz, h: RAIL_HEIGHT })

          const groundY = getTerrainHeight(px, pz)
          const drop = s.y - 0.25 - (groundY - 2.4)
          if (drop > 1.2) {
            stilts.push({ x: px, y: groundY - 2.4 + drop * 0.5, z: pz, h: drop })
          }
        }

        if (i % 9 === 0 && !gap) {
          const fx = s.x + rx * RAIL_OFFSET
          const fz = s.z + rz * RAIL_OFFSET
          finials.push({ x: fx, y: s.y + RAIL_HEIGHT + 0.28, z: fz })
        }
      }
    }

    const leftRailGeo = new TubeGeometry(new CatmullRomCurve3(leftRailPts), 200, 0.16, 8, false)
    const rightRailGeos = rightRailSegments
      .filter((seg) => seg.length >= 2)
      .map((seg) => new TubeGeometry(new CatmullRomCurve3(seg), Math.max(12, seg.length * 2), 0.16, 8, false))

    // Circular Cherry Summit Overlook stilts & railing perimeter posts
    const ovStilts: PostSpec[] = []
    const ovPosts: { x: number; z: number; lantern: boolean }[] = []
    const ovR = SUMMIT_OVERLOOK.radius
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25
      const sx = SUMMIT_OVERLOOK.x + Math.cos(a) * (ovR - 1.2)
      const sz = SUMMIT_OVERLOOK.z + Math.sin(a) * (ovR - 1.2)
      const gy = getTerrainHeight(sx, sz)
      const h = Math.max(3, SUMMIT_OVERLOOK.y - 0.3 - (gy - 4.5))
      ovStilts.push({ x: sx, y: gy - 4.5 + h * 0.5, z: sz, h })
    }

    const railGaps = [
      { center: SUMMIT_OVERLOOK.entryAngle, half: ENTRY_OPEN_HALF },
      { center: SUMMIT_SKYWALK.angle, half: SKYWALK_OPEN_HALF },
      { center: SUMMIT_STATIONS.slideEntry.angle, half: SLIDE_OPEN_HALF },
    ]
    const ovRailArcs = buildSolidArcs(railGaps)

    const postRingCount = 24
    for (let i = 0; i < postRingCount; i++) {
      const a = (i / postRingCount) * Math.PI * 2
      if (railGaps.some((g) => angleDiff(a, g.center) < g.half)) continue
      ovPosts.push({
        x: Math.cos(a) * (ovR - 0.4),
        z: Math.sin(a) * (ovR - 0.4),
        lantern: i % 4 === 0,
      })
    }

    // Cozy warm fairy bulbs nestled just beneath the rear & side overlook railing
    const fairyBulbs: { x: number; y: number; z: number }[] = []
    for (const arc of ovRailArcs) {
      const steps = Math.max(2, Math.round(arc.len * 5))
      for (let i = 1; i < steps; i++) {
        const u = i / steps
        const a = arc.start + arc.len * u
        if (angleDiff(a, SUMMIT_SKYWALK.angle) < 0.72) continue
        const sag = Math.sin(((i % 4) / 3) * Math.PI) * 0.12
        fairyBulbs.push({
          x: Math.cos(a) * (ovR - 0.44),
          y: OV_RAIL_HEIGHT - 0.2 - sag,
          z: Math.sin(a) * (ovR - 0.44),
        })
      }
    }

    // Balcony stilts & solid perimeter rails
    const balconyData = MID_BALCONIES.map((b) => {
      const bStilts: PostSpec[] = []
      for (let i = 0; i < 3; i++) {
        const a = b.outAngle + (i - 1) * 1.15
        const sx = b.x + Math.cos(a) * (b.radius - 0.85)
        const sz = b.z + Math.sin(a) * (b.radius - 0.85)
        const gy = getTerrainHeight(sx, sz)
        const h = Math.max(2.5, b.y - 0.3 - (gy - 3.5))
        bStilts.push({ x: sx, y: gy - 3.5 + h * 0.5, z: sz, h })
      }
      const inAngle = b.outAngle + Math.PI
      const gapHalf = 1.34
      const arcStart = inAngle + gapHalf
      const arcLen = Math.PI * 2 - gapHalf * 2
      return { balcony: b, stilts: bStilts, arcStart, arcLen }
    })

    // Rainbow frosting slide trough & support stilts
    const slide = buildRainbowTroughGeometry(SUMMIT_SLIDE_CURVE)

    // Soft wispy clouds floating well below eye level around upper mountain shoulders
    const shoulderClouds = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.4
      return {
        angle: a,
        radius: 76 + (i % 3) * 18,
        y: SUMMIT_OVERLOOK.y - 26 - (i % 3) * 10,
        scale: 1.0 + (i % 2) * 0.45,
      }
    })

    // Trailhead arch & signboard anchoring
    const head = mountainTrailSamples[0]
    const hrx = Math.cos(TRAILHEAD_YAW)
    const hrz = -Math.sin(TRAILHEAD_YAW)
    const archLeft: [number, number] = [
      TRAILHEAD_POINT[0] - hrx * (MOUNTAIN_TRAIL_HALF_WIDTH + 0.45),
      TRAILHEAD_POINT[1] - hrz * (MOUNTAIN_TRAIL_HALF_WIDTH + 0.45),
    ]
    const archRight: [number, number] = [
      TRAILHEAD_POINT[0] + hrx * (MOUNTAIN_TRAIL_HALF_WIDTH + 0.45),
      TRAILHEAD_POINT[1] + hrz * (MOUNTAIN_TRAIL_HALF_WIDTH + 0.45),
    ]
    const signX = TRAILHEAD_POINT[0] + hrx * (MOUNTAIN_TRAIL_HALF_WIDTH + 4.3)
    const signZ = TRAILHEAD_POINT[1] + hrz * (MOUNTAIN_TRAIL_HALF_WIDTH + 4.3)

    return {
      lightPlanks,
      darkPlanks,
      kerbs,
      stilts,
      posts,
      finials,
      leftRailGeo,
      rightRailGeos,
      ovStilts,
      ovPosts,
      ovRailArcs,
      fairyBulbs,
      balconyData,
      slideGeo: slide.geo,
      slideStilts: slide.stilts,
      shoulderClouds,
      headY: head.y,
      archLeft,
      archRight,
      signPos: [signX, getTerrainHeight(signX, signZ), signZ] as [number, number, number],
    }
  }, [])

  useEffect(() => {
    return () => {
      data.leftRailGeo.dispose()
      data.rightRailGeos.forEach((g) => g.dispose())
      data.slideGeo.dispose()
      slideBadgeTexture.dispose()
      telescopeBadgeTexture.dispose()
      setPointer(false)
    }
  }, [data.leftRailGeo, data.rightRailGeos, data.slideGeo, slideBadgeTexture, telescopeBadgeTexture])

  useEffect(
    () =>
      registerSolidCircles([
        { x: data.archLeft[0], z: data.archLeft[1], radius: 0.65 },
        { x: data.archRight[0], z: data.archRight[1], radius: 0.65 },
        { x: data.signPos[0], z: data.signPos[2], radius: 2.2 },
        { x: SUMMIT_STATIONS.telescope.x, z: SUMMIT_STATIONS.telescope.z, radius: 0.9 },
        { x: SUMMIT_STATIONS.wishBell.x, z: SUMMIT_STATIONS.wishBell.z, radius: 1.1 },
        { x: SUMMIT_STATIONS.bench.x, z: SUMMIT_STATIONS.bench.z, radius: 1.3 },
      ]),
    [data.archLeft, data.archRight, data.signPos],
  )

  useEffect(() => {
    const fillPlanks = (mesh: InstancedMesh | null, list: PlankSpec[]) => {
      if (!mesh) return
      _s.set(1, 1, 1)
      for (let i = 0; i < list.length; i++) {
        const p = list[i]
        _p.set(p.x, p.y, p.z)
        _e.set(p.pitch, p.yaw, 0, 'YXZ')
        _q.setFromEuler(_e)
        _m.compose(_p, _q, _s)
        mesh.setMatrixAt(i, _m)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }

    const fillVertical = (mesh: InstancedMesh | null, list: PostSpec[]) => {
      if (!mesh) return
      _q.identity()
      for (let i = 0; i < list.length; i++) {
        const p = list[i]
        _p.set(p.x, p.y, p.z)
        _s.set(1, p.h, 1)
        _m.compose(_p, _q, _s)
        mesh.setMatrixAt(i, _m)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }

    fillPlanks(lightPlankRef.current, data.lightPlanks)
    fillPlanks(darkPlankRef.current, data.darkPlanks)
    fillPlanks(kerbRef.current, data.kerbs)
    fillVertical(stiltRef.current, data.stilts)
    fillVertical(postRef.current, data.posts)

    if (finialRef.current) {
      _q.identity()
      _s.set(1, 1, 1)
      for (let i = 0; i < data.finials.length; i++) {
        const f = data.finials[i]
        _p.set(f.x, f.y, f.z)
        _m.compose(_p, _q, _s)
        finialRef.current.setMatrixAt(i, _m)
      }
      finialRef.current.instanceMatrix.needsUpdate = true
      finialRef.current.computeBoundingSphere()
    }
  }, [data])

  // Animate flickering candle flame, wish bell sway + confetti burst, steaming cocoa,
  // lantern glow response to Golden/Twilight mood, and gently drifting shoulder clouds.
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const dt = Math.min(delta, 0.05)

    if (lanternMatRef.current) {
      const mode = useChocoStore.getState().lightingMode
      const targetEmissive = mode === 'twilight' ? 2.1 : mode === 'golden' ? 1.15 : 0.55
      lanternMatRef.current.emissiveIntensity +=
        (targetEmissive - lanternMatRef.current.emissiveIntensity) * (1 - Math.exp(-3.0 * dt))
    }

    if (flameRef.current) {
      const flick = 1 + Math.sin(t * 11.3) * 0.1 + Math.sin(t * 19.7) * 0.06
      flameRef.current.scale.set(0.96 / Math.sqrt(flick), flick, 0.96 / Math.sqrt(flick))
      flameRef.current.rotation.z = Math.sin(t * 7.5) * 0.1
    }

    if (gummyRef.current) {
      gummyRef.current.rotation.z = Math.sin(t * 2.2) * 0.07
      gummyRef.current.position.y = 0.06 + Math.abs(Math.sin(t * 2.2)) * 0.08
    }

    // Rising hot-cocoa steam puffs (4 tiny puffs, 2 per mug)
    for (let i = 0; i < steamRefs.current.length; i++) {
      const m = steamRefs.current[i]
      if (!m) continue
      const phase = (t * 0.65 + i * 0.37) % 1
      m.position.y = 1.48 + phase * 1.15
      m.position.x = (i < 2 ? -0.34 : 0.34) + Math.sin(t * 2.4 + i * 2) * 0.12
      const sc = 0.14 + phase * 0.24
      m.scale.setScalar(sc)
      const mat = m.material as MeshStandardMaterial
      mat.opacity = Math.sin(phase * Math.PI) * 0.52
    }

    const bellAge = (performance.now() - interactionPulseState.bellAt) / 1000
    if (bellRef.current) {
      if (bellAge >= 0 && bellAge < 2.4) {
        bellRef.current.rotation.z = Math.sin(bellAge * 18) * 0.42 * Math.exp(-bellAge * 1.6)
      } else {
        bellRef.current.rotation.z = Math.sin(t * 1.2) * 0.03
      }
    }

    const burstActive = bellAge >= 0 && bellAge < 1.9
    for (let i = 0; i < confettiRefs.current.length; i++) {
      const m = confettiRefs.current[i]
      if (!m) continue
      m.visible = burstActive
      if (!burstActive) continue
      const seed = confettiSeeds[i]
      m.position.set(
        seed.vx * bellAge,
        2.6 + seed.vy * bellAge - 4.8 * bellAge * bellAge,
        seed.vz * bellAge,
      )
      m.rotation.set(bellAge * 6 + i, bellAge * 4, bellAge * 5)
      m.scale.setScalar(Math.max(0.01, 1 - bellAge / 1.9))
    }

    if (cloudGroupRef.current) {
      cloudGroupRef.current.rotation.y = t * 0.018
    }

    if (telescopeGroupRef.current) {
      telescopeGroupRef.current.visible = !useChocoStore.getState().telescopeActive
    }

    const pulse = 1 + Math.sin(t * 3.1) * 0.08
    if (slideGemRef.current) {
      slideGemRef.current.position.y = 6.18 + Math.sin(t * 3.4) * 0.22
      slideGemRef.current.rotation.y = t * 1.4
    }
    if (slideRingRef.current) {
      slideRingRef.current.scale.setScalar(pulse)
    }
    if (scopeGemRef.current) {
      scopeGemRef.current.position.y = 4.48 + Math.sin(t * 3.4 + 1.2) * 0.2
      scopeGemRef.current.rotation.y = -t * 1.4
    }
    if (scopeRingRef.current) {
      scopeRingRef.current.scale.setScalar(1 + Math.sin(t * 3.1 + 1.4) * 0.08)
    }
  })

  const [mx, mz] = MOUNTAIN_CENTER
  const skyYaw = Math.atan2(Math.cos(SUMMIT_SKYWALK.angle), Math.sin(SUMMIT_SKYWALK.angle))
  const slideAngle = SUMMIT_STATIONS.slideEntry.angle
  const slideYaw = Math.atan2(Math.cos(slideAngle), Math.sin(slideAngle))
  const ovR = SUMMIT_OVERLOOK.radius

  const ringWishBell = (e: { stopPropagation: () => void; delta: number }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    interactionPulseState.bellAt = performance.now()
    playSummitBellSound()
    useChocoStore.getState().showToast('Made a wish at Cherry Summit!')
  }

  const handleSlideClick = (e: { stopPropagation: () => void; delta: number }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    startRainbowSlide()
  }

  const handleTelescopeClick = (e: { stopPropagation: () => void; delta: number }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    enterTelescopeView(0)
  }

  const handlePhotoSpotClick = (e: { stopPropagation: () => void; delta: number }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    requestSummitPostcard()
  }

  return (
    <group>
      {/* Alternating graham-cracker boardwalk planks (click-to-walk enabled) */}
      <instancedMesh
        ref={lightPlankRef}
        args={[undefined, undefined, data.lightPlanks.length]}
        castShadow
        receiveShadow
        onClick={(e) => {
          if (tryWalkToClick(e)) e.stopPropagation()
        }}
      >
        <boxGeometry args={[PLANK_WIDTH, 0.52, PLANK_LEN]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
      </instancedMesh>
      <instancedMesh
        ref={darkPlankRef}
        args={[undefined, undefined, data.darkPlanks.length]}
        castShadow
        receiveShadow
        onClick={(e) => {
          if (tryWalkToClick(e)) e.stopPropagation()
        }}
      >
        <boxGeometry args={[PLANK_WIDTH, 0.52, PLANK_LEN]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.grahamDeep)} />
      </instancedMesh>

      {/* Cream icing kerb strips along both deck edges */}
      <instancedMesh ref={kerbRef} args={[undefined, undefined, data.kerbs.length]} receiveShadow>
        <boxGeometry args={[0.32, 0.42, PLANK_LEN]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </instancedMesh>

      {/* Gingerbread support stilts seated into the cake tiers */}
      {data.stilts.length > 0 && (
        <instancedMesh ref={stiltRef} args={[undefined, undefined, data.stilts.length]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.42, 1, 7]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
        </instancedMesh>
      )}

      {/* Candy-cane balusters */}
      {data.posts.length > 0 && (
        <instancedMesh ref={postRef} args={[undefined, undefined, data.posts.length]} castShadow>
          <cylinderGeometry args={[0.11, 0.12, 1, 6]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyTeal, 3)} />
        </instancedMesh>
      )}

      {/* Warm gold lantern finials along the outer spiral rail (brighten in Golden/Twilight) */}
      {data.finials.length > 0 && (
        <instancedMesh ref={finialRef} args={[undefined, undefined, data.finials.length]}>
          <sphereGeometry args={[0.36, 10, 8]} />
          <meshStandardMaterial
            ref={lanternMatRef}
            {...candyShellMaterialProps(candy.goldBright)}
            emissive={candy.gold}
            emissiveIntensity={0.55}
          />
        </instancedMesh>
      )}

      {/* Continuous peppermint-striped handrails (right rail splits cleanly at mid-trail balconies) */}
      <mesh geometry={data.leftRailGeo} castShadow>
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 86)} />
      </mesh>
      {data.rightRailGeos.map((geo, i) => (
        <mesh key={`rr-${i}`} geometry={geo} castShadow>
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 32)} />
        </mesh>
      ))}

      {/* Three scenic mid-trail pull-out balconies with bench, lantern & elevation sign */}
      {data.balconyData.map(({ balcony: b, stilts, arcStart, arcLen }) => {
        const benchYaw = Math.atan2(-Math.cos(b.outAngle), -Math.sin(b.outAngle)) + Math.PI * 0.42
        const signAngle = b.outAngle - 1.05
        const lanternAngle = b.outAngle - 0.56
        return (
          <group key={b.id}>
            {stilts.map((st, idx) => (
              <mesh key={`bs-${idx}`} position={[st.x, st.y, st.z]} castShadow receiveShadow>
                <cylinderGeometry args={[0.38, 0.5, st.h, 7]} />
                <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
              </mesh>
            ))}
            <group position={[b.x, b.y, b.z]}>
              <mesh
                position={[0, -0.28, 0]}
                castShadow
                receiveShadow
                onClick={(e) => {
                  if (tryWalkToClick(e)) e.stopPropagation()
                }}
              >
                <cylinderGeometry args={[b.radius, b.radius + 0.28, 0.58, 24]} />
                <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
              </mesh>
              <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
                <torusGeometry args={[b.radius - 0.14, 0.24, 8, 24]} />
                <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
              </mesh>
              <group position={[0, OV_RAIL_HEIGHT, 0]} rotation={[0, -arcStart, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <torusGeometry args={[b.radius - 0.35, 0.15, 8, 24, arcLen]} />
                  <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 10)} />
                </mesh>
              </group>
              {/* Balcony glow lantern offset off-center so it frames the outward vista */}
              <group
                position={[Math.cos(lanternAngle) * (b.radius - 0.35), 0, Math.sin(lanternAngle) * (b.radius - 0.35)]}
              >
                <mesh position={[0, 1.55, 0]} castShadow>
                  <cylinderGeometry args={[0.13, 0.15, 3.1, 7]} />
                  <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyTeal, 4)} />
                </mesh>
                <mesh position={[0, 3.35, 0]}>
                  <sphereGeometry args={[0.45, 12, 10]} />
                  <meshStandardMaterial
                    {...candyShellMaterialProps(candy.goldBright)}
                    emissive={candy.gold}
                    emissiveIntensity={1.25}
                  />
                </mesh>
              </group>
              {/* Mini macaroon rest bench tucked toward outer rim for an open doorway */}
              <MacaroonBench
                position={[Math.cos(b.outAngle + 0.78) * (b.radius - 1.55), 0, Math.sin(b.outAngle + 0.78) * (b.radius - 1.55)]}
                rotationY={benchYaw}
                scale={0.78}
              />
              {/* Playful elevation sign */}
              <group
                position={[Math.cos(signAngle) * (b.radius - 1.25), 0, Math.sin(signAngle) * (b.radius - 1.25)]}
                rotation={[0, Math.atan2(-Math.cos(signAngle), -Math.sin(signAngle)), 0]}
                scale={0.54}
              >
                <CandyEntranceSign label={b.tierLabel} postColor={candy.candyTeal} />
              </group>
            </group>
          </group>
        )
      })}

      {/* Soft wispy clouds floating below eye level near the upper mountain shoulders */}
      <group ref={cloudGroupRef} position={[mx, 0, mz]}>
        {data.shoulderClouds.map((c, i) => (
          <group
            key={`sc-${i}`}
            position={[Math.cos(c.angle) * c.radius, c.y, Math.sin(c.angle) * c.radius]}
            scale={c.scale}
          >
            <mesh position={[0, 0, 0]}>
              <sphereGeometry args={[7.2, 12, 10]} />
              <meshStandardMaterial color={candy.cloudLight} transparent opacity={0.62} roughness={1} depthWrite={false} />
            </mesh>
            <mesh position={[6.5, -1.2, 1.8]}>
              <sphereGeometry args={[5.4, 10, 8]} />
              <meshStandardMaterial color={candy.cloudPink} transparent opacity={0.56} roughness={1} depthWrite={false} />
            </mesh>
            <mesh position={[-6.2, -1.0, -1.5]}>
              <sphereGeometry args={[5.8, 10, 8]} />
              <meshStandardMaterial color={candy.cloudLight} transparent opacity={0.58} roughness={1} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Trailhead gateway posts, lintel, & signboard */}
      <CandyStripePost
        height={5.8}
        radius={0.34}
        position={[data.archLeft[0], getTerrainHeight(data.archLeft[0], data.archLeft[1]) - 0.3, data.archLeft[1]]}
        colorB={candy.candyRed}
        ball
        ballColor={candy.goldBright}
      />
      <CandyStripePost
        height={5.8}
        radius={0.34}
        position={[data.archRight[0], getTerrainHeight(data.archRight[0], data.archRight[1]) - 0.3, data.archRight[1]]}
        colorB={candy.candyTeal}
        ball
        ballColor={candy.goldBright}
      />
      <mesh
        position={[TRAILHEAD_POINT[0], data.headY + 5.1, TRAILHEAD_POINT[1]]}
        rotation={[0, TRAILHEAD_YAW, 0]}
        castShadow
      >
        <boxGeometry args={[PLANK_WIDTH + 1.5, 0.45, 0.5]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>
      <CandyEntranceSign
        label="CAKE MOUNTAIN"
        position={data.signPos}
        rotationY={TRAILHEAD_YAW + Math.PI}
        postColor={candy.strawberryDeep}
      />

      {/* Cherry Summit Overlook stilts */}
      {data.ovStilts.map((st, i) => (
        <mesh key={`ovs-${i}`} position={[st.x, st.y, st.z]} castShadow receiveShadow>
          <cylinderGeometry args={[0.48, 0.68, st.h, 8]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
        </mesh>
      ))}

      {/* Widened circular Cherry Summit Overlook deck */}
      <group position={[SUMMIT_OVERLOOK.x, SUMMIT_OVERLOOK.y, SUMMIT_OVERLOOK.z]}>
        <mesh
          position={[0, -0.32, 0]}
          castShadow
          receiveShadow
          onClick={(e) => {
            if (tryWalkToClick(e)) e.stopPropagation()
          }}
        >
          <cylinderGeometry args={[ovR, ovR + 0.4, 0.68, 44]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <torusGeometry args={[ovR - 0.14, 0.32, 10, 44]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>

        {/* Inlaid brass-and-cookie Landmark Compass Rose pointing to real district bearings */}
        <mesh
          position={[0, 0.045, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          onClick={(e) => {
            if (tryWalkToClick(e)) e.stopPropagation()
          }}
        >
          <circleGeometry args={[3.25, 40]} />
          <meshStandardMaterial map={compassTexture} roughness={0.48} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.28, 0.1, 8, 40]} />
          <meshStandardMaterial color={candy.brass} metalness={0.65} roughness={0.3} />
        </mesh>

        {/* Curved low candy-cane top rails with 3 crisp openings (entry, skywalk, slide) */}
        {data.ovRailArcs.map((arc, i) => (
          <group key={`ovarc-${i}`} position={[0, OV_RAIL_HEIGHT, 0]} rotation={[0, -arc.start, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[ovR - 0.4, 0.16, 10, Math.max(10, Math.round(arc.len * 10)), arc.len]} />
              <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 10)} />
            </mesh>
          </group>
        ))}

        {data.ovPosts.map((p, i) => (
          <group key={`ovp-${i}`} position={[p.x, 0, p.z]}>
            <mesh position={[0, OV_RAIL_HEIGHT * 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.13, OV_RAIL_HEIGHT, 7]} />
              <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyTeal, 3)} />
            </mesh>
            {p.lantern && (
              <mesh position={[0, OV_RAIL_HEIGHT + 0.32, 0]}>
                <sphereGeometry args={[0.38, 12, 10]} />
                <meshStandardMaterial
                  {...candyShellMaterialProps(candy.goldBright)}
                  emissive={candy.gold}
                  emissiveIntensity={1.1}
                />
              </mesh>
            )}
          </group>
        ))}

        {/* Warm glowing fairy bulbs framing the rear and side summit railing */}
        {data.fairyBulbs.map((b, i) => (
          <mesh key={`fb-${i}`} position={[b.x, b.y, b.z]}>
            <sphereGeometry args={[0.14, 8, 6]} />
            <meshStandardMaterial
              color={candy.fireflyGlow}
              emissive={candy.candleFlame}
              emissiveIntensity={1.45}
              roughness={0.2}
            />
          </mesh>
        ))}

        {/* Gumdrop newels flanking the overlook trail entrance */}
        {([-1, 1] as const).map((sgn) => {
          const a = SUMMIT_OVERLOOK.entryAngle + sgn * ENTRY_OPEN_HALF
          return (
            <mesh
              key={`newel-${sgn}`}
              position={[Math.cos(a) * (ovR - 0.4), OV_RAIL_HEIGHT + 0.2, Math.sin(a) * (ovR - 0.4)]}
              castShadow
            >
              <sphereGeometry args={[0.56, 14, 12]} />
              <meshStandardMaterial {...icingMaterialProps(sgn < 0 ? candy.candyRed : candy.candyTeal)} />
            </mesh>
          )
        })}

        {/* Glowing candy-cane arch framing the Rainbow Frosting Slide launch */}
        <group
          position={[Math.cos(slideAngle) * (ovR - 0.4), 0, Math.sin(slideAngle) * (ovR - 0.4)]}
          rotation={[0, slideYaw, 0]}
          onClick={handleSlideClick}
          onPointerOver={() => setPointer(true)}
          onPointerOut={() => setPointer(false)}
        >
          {([-1.85, 1.85] as const).map((sx) => (
            <mesh key={sx} position={[sx, 2.0, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.22, 4.0, 10]} />
              <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.strawberry, 6)} />
            </mesh>
          ))}
          <mesh position={[0, 4.0, 0]} castShadow>
            <torusGeometry args={[1.85, 0.22, 10, 20, Math.PI]} />
            <meshStandardMaterial
              color={candy.crownGold}
              emissive={candy.gold}
              emissiveIntensity={0.85}
              roughness={0.28}
            />
          </mesh>
          {/* Pulsing glowing entry pad ring so the slide is unmistakable from across the deck */}
          <mesh ref={slideRingRef} position={[0, 0.08, -1.05]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.25, 1.65, 28]} />
            <meshBasicMaterial color={candy.sugarGlassEdge} transparent opacity={0.78} side={DoubleSide} toneMapped={false} />
          </mesh>
          {/* Crisp two-sided SLIDE DOWN banner plaque */}
          <group position={[0, 5.05, 0]}>
            <mesh castShadow>
              <boxGeometry args={[3.5, 0.96, 0.2]} />
              <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
            </mesh>
            <mesh position={[0, 0, 0.11]}>
              <planeGeometry args={[3.18, 0.8]} />
              <meshStandardMaterial map={slideBadgeTexture} emissive={candy.cream} emissiveIntensity={0.22} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, -0.11]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[3.18, 0.8]} />
              <meshStandardMaterial map={slideBadgeTexture} emissive={candy.cream} emissiveIntensity={0.22} roughness={0.35} />
            </mesh>
          </group>
          <mesh ref={slideGemRef} position={[0, 6.18, 0]}>
            <octahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial
              color={candy.candyTeal}
              emissive={candy.sugarGlassEdge}
              emissiveIntensity={1.25}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* CHERRY SUMMIT entrance sign */}
        <group
          position={[
            SUMMIT_STATIONS.sign.x - SUMMIT_OVERLOOK.x,
            0,
            SUMMIT_STATIONS.sign.z - SUMMIT_OVERLOOK.z,
          ]}
          rotation={[
            0,
            Math.atan2(-Math.cos(SUMMIT_STATIONS.sign.angle), -Math.sin(SUMMIT_STATIONS.sign.angle)),
            0,
          ]}
          scale={0.76}
        >
          <CandyEntranceSign label="CHERRY SUMMIT" postColor={candy.candyRed} />
        </group>

        {/* Brass-and-candy coin-op binocular lookout telescope (hidden while peering through) */}
        <group
          ref={telescopeGroupRef}
          position={[
            SUMMIT_STATIONS.telescope.x - SUMMIT_OVERLOOK.x,
            0,
            SUMMIT_STATIONS.telescope.z - SUMMIT_OVERLOOK.z,
          ]}
          rotation={[0, skyYaw, 0]}
          onClick={handleTelescopeClick}
          onPointerOver={() => setPointer(true)}
          onPointerOut={() => setPointer(false)}
        >
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.72, 0.88, 0.32, 16]} />
            <meshStandardMaterial color={candy.brassDark} metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.35, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.28, 2.2, 12]} />
            <meshStandardMaterial color={candy.brass} metalness={0.72} roughness={0.26} />
          </mesh>
          {/* Twin candy-brass barrels */}
          <group position={[0, 2.58, 0.12]} rotation={[0.18, 0, 0]}>
            {([-0.24, 0.24] as const).map((bx) => (
              <group key={bx} position={[bx, 0, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.19, 0.14, 1.35, 14]} />
                  <meshStandardMaterial color={candy.brass} metalness={0.78} roughness={0.2} />
                </mesh>
                <mesh position={[0, 0, 0.68]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.15, 0.15, 0.06, 12]} />
                  <meshStandardMaterial
                    color={candy.sugarGlassEdge}
                    emissive={candy.candyTeal}
                    emissiveIntensity={0.65}
                    roughness={0.1}
                    metalness={0.3}
                  />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0, -0.05]}>
              <boxGeometry args={[0.56, 0.28, 0.42]} />
              <meshStandardMaterial color={candy.candyRed} roughness={0.32} />
            </mesh>
          </group>
          {/* Pulsing golden base ring, two-sided TELESCOPE plaque & floating sparkle */}
          <mesh ref={scopeRingRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.5, 28]} />
            <meshBasicMaterial color={candy.starCore} transparent opacity={0.78} side={DoubleSide} toneMapped={false} />
          </mesh>
          <group position={[0, 3.62, 0]}>
            <mesh castShadow>
              <boxGeometry args={[2.85, 0.78, 0.16]} />
              <meshStandardMaterial {...candyShellMaterialProps(candy.brass)} />
            </mesh>
            <mesh position={[0, 0, 0.09]}>
              <planeGeometry args={[2.58, 0.64]} />
              <meshStandardMaterial map={telescopeBadgeTexture} emissive={candy.cream} emissiveIntensity={0.22} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, -0.09]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[2.58, 0.64]} />
              <meshStandardMaterial map={telescopeBadgeTexture} emissive={candy.cream} emissiveIntensity={0.22} roughness={0.35} />
            </mesh>
          </group>
          <mesh ref={scopeGemRef} position={[0, 4.48, 0]}>
            <octahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial
              color={candy.crownGold}
              emissive={candy.starCore}
              emissiveIntensity={1.25}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* Summit Wish Bell & Giant Birthday Candle (clickable for chime + confetti!) */}
        <group
          position={[
            SUMMIT_STATIONS.wishBell.x - SUMMIT_OVERLOOK.x,
            0,
            SUMMIT_STATIONS.wishBell.z - SUMMIT_OVERLOOK.z,
          ]}
          rotation={[0, -SUMMIT_STATIONS.wishBell.angle, 0]}
          onClick={ringWishBell}
          onPointerOver={() => setPointer(true)}
          onPointerOut={() => setPointer(false)}
        >
          {/* Giant striped birthday candle */}
          <group position={[-0.75, 0, 0]}>
            <mesh position={[0, 1.35, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.42, 2.7, 14]} />
              <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.strawberry, 5)} />
            </mesh>
            <mesh position={[0, 2.74, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.18, 6]} />
              <meshStandardMaterial color={candy.cocoaDark} />
            </mesh>
            <group ref={flameRef} position={[0, 3.06, 0]}>
              <mesh>
                <coneGeometry args={[0.24, 0.58, 10]} />
                <meshStandardMaterial
                  color={candy.candleFlame}
                  emissive={candy.candleFlame}
                  emissiveIntensity={1.65}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, -0.08, 0]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial
                  color={candy.candleFlameCore}
                  emissive={candy.candleFlameCore}
                  emissiveIntensity={2.0}
                />
              </mesh>
            </group>
          </group>

          {/* Hanging brass wish bell arch */}
          <group position={[0.7, 0, 0]}>
            <mesh position={[0, 1.55, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.12, 3.1, 8]} />
              <meshStandardMaterial color={candy.brassDark} metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0.52, 3.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 1.15, 8]} />
              <meshStandardMaterial color={candy.brass} metalness={0.7} roughness={0.28} />
            </mesh>
            <group ref={bellRef} position={[0.88, 2.94, 0]}>
              <mesh position={[0, -0.34, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.42, 0.62, 14]} />
                <meshStandardMaterial color={candy.crownGold} metalness={0.78} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.68, 0]}>
                <sphereGeometry args={[0.12, 8, 8]} />
                <meshStandardMaterial color={candy.brassDark} metalness={0.7} />
              </mesh>
            </group>
          </group>

          {/* Confetti/sparkler burst pool */}
          {confettiSeeds.map((seed, i) => (
            <mesh
              key={`cf-${i}`}
              ref={(el) => {
                confettiRefs.current[i] = el
              }}
              visible={false}
            >
              <boxGeometry args={[0.24, 0.24, 0.08]} />
              <meshStandardMaterial color={seed.color} emissive={seed.color} emissiveIntensity={0.6} />
            </mesh>
          ))}
        </group>

        {/* Cozy macaroon bench + striped café umbrella + 2 steaming hot-cocoa mugs + perched gummy bear */}
        <group
          position={[
            SUMMIT_STATIONS.bench.x - SUMMIT_OVERLOOK.x,
            0,
            SUMMIT_STATIONS.bench.z - SUMMIT_OVERLOOK.z,
          ]}
          rotation={[
            0,
            Math.atan2(-Math.cos(SUMMIT_STATIONS.bench.angle), -Math.sin(SUMMIT_STATIONS.bench.angle)),
            0,
          ]}
        >
          <MacaroonBench position={[0, 0, 0]} rotationY={0} />
          {/* Tiny striped café umbrella */}
          <group position={[1.45, 0, -0.25]} rotation={[0, 0, -0.08]}>
            <mesh position={[0, 2.05, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.11, 4.1, 8]} />
              <meshStandardMaterial color={candy.cream} roughness={0.4} />
            </mesh>
            <mesh position={[0, 3.95, 0]} castShadow>
              <coneGeometry args={[2.35, 1.05, 16]} />
              <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.strawberry, 6)} />
            </mesh>
            <mesh position={[0, 4.5, 0]}>
              <sphereGeometry args={[0.18, 10, 8]} />
              <meshStandardMaterial color={candy.crownGold} metalness={0.6} roughness={0.25} />
            </mesh>
          </group>
          {/* Low wafer side-table with 2 steaming hot-cocoa mugs */}
          <group position={[-1.95, 0, 0.25]}>
            <mesh position={[0, 0.48, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.18, 0.96, 8]} />
              <meshStandardMaterial {...waffleMaterialProps(candy.grahamDeep)} />
            </mesh>
            <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.78, 0.72, 0.14, 16]} />
              <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
            </mesh>
            {([-0.34, 0.34] as const).map((mxOff, idx) => (
              <group key={mxOff} position={[mxOff, 1.05, idx === 0 ? -0.08 : 0.1]}>
                <mesh position={[0, 0.18, 0]} castShadow>
                  <cylinderGeometry args={[0.18, 0.15, 0.36, 12]} />
                  <meshStandardMaterial color={idx === 0 ? candy.candyTeal : candy.strawberry} roughness={0.3} />
                </mesh>
                <mesh position={[0, 0.34, 0]}>
                  <cylinderGeometry args={[0.15, 0.15, 0.04, 10]} />
                  <meshStandardMaterial color={candy.cocoaDark} roughness={0.2} />
                </mesh>
                <mesh position={[0.04, 0.39, 0]}>
                  <sphereGeometry args={[0.06, 6, 6]} />
                  <meshStandardMaterial color={candy.cream} />
                </mesh>
              </group>
            ))}
            {/* Animated rising steam puffs */}
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={`stm-${i}`}
                ref={(el) => {
                  steamRefs.current[i] = el
                }}
                position={[i < 2 ? -0.34 : 0.34, 1.5, 0]}
              >
                <sphereGeometry args={[0.35, 8, 6]} />
                <meshStandardMaterial color={candy.cloudLight} transparent opacity={0.4} depthWrite={false} />
              </mesh>
            ))}
          </group>
          {/* Tiny perched gummy bear watching the sunset beside the bench */}
          <group ref={gummyRef} position={[1.95, 0.06, 0.55]} rotation={[0, -0.45, 0]} scale={0.9}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <sphereGeometry args={[0.38, 12, 10]} />
              <meshStandardMaterial color={candy.strawberry} transparent opacity={0.86} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.88, 0.04]} castShadow>
              <sphereGeometry args={[0.3, 12, 10]} />
              <meshStandardMaterial color={candy.strawberry} transparent opacity={0.86} roughness={0.18} />
            </mesh>
            {([-0.22, 0.22] as const).map((ex) => (
              <mesh key={ex} position={[ex, 1.14, 0.02]}>
                <sphereGeometry args={[0.11, 8, 8]} />
                <meshStandardMaterial color={candy.strawberry} transparent opacity={0.88} roughness={0.18} />
              </mesh>
            ))}
            {([-0.1, 0.1] as const).map((ex) => (
              <mesh key={`eye-${ex}`} position={[ex, 0.92, 0.29]}>
                <sphereGeometry args={[0.04, 6, 6]} />
                <meshStandardMaterial color={candy.cocoaDark} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* Cantilevered translucent sugar-glass skywalk spur */}
      <group
        position={[SUMMIT_SKYWALK.midX, SUMMIT_SKYWALK.y, SUMMIT_SKYWALK.midZ]}
        rotation={[0, skyYaw, 0]}
      >
        <mesh
          position={[0, -0.14, 0]}
          receiveShadow
          onClick={(e) => {
            if (tryWalkToClick(e)) e.stopPropagation()
          }}
        >
          <boxGeometry args={[SUMMIT_SKYWALK.halfWidth * 2, 0.26, SUMMIT_SKYWALK.length]} />
          <meshStandardMaterial
            color={candy.sugarGlass}
            emissive={candy.sugarGlassEdge}
            emissiveIntensity={0.22}
            transparent
            opacity={0.72}
            roughness={0.12}
            metalness={0.15}
          />
        </mesh>
        {/* Low glowing sugar-glass balustrades & frosted glass end panel */}
        {([-SUMMIT_SKYWALK.halfWidth + 0.14, SUMMIT_SKYWALK.halfWidth - 0.14] as const).map((rx) => (
          <group key={rx} position={[rx, 0, 0]}>
            <mesh position={[0, SKY_RAIL_HEIGHT * 0.45, 0]}>
              <boxGeometry args={[0.07, SKY_RAIL_HEIGHT * 0.82, SUMMIT_SKYWALK.length]} />
              <meshStandardMaterial color={candy.sugarGlass} transparent opacity={0.34} roughness={0.1} />
            </mesh>
            <mesh position={[0, SKY_RAIL_HEIGHT, 0]} castShadow>
              <boxGeometry args={[0.16, 0.14, SUMMIT_SKYWALK.length + 0.18]} />
              <meshStandardMaterial color={candy.sugarGlassEdge} emissive={candy.sugarGlassEdge} emissiveIntensity={0.42} roughness={0.2} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, SKY_RAIL_HEIGHT * 0.45, SUMMIT_SKYWALK.length * 0.5 - 0.08]}>
          <boxGeometry args={[SUMMIT_SKYWALK.halfWidth * 2 - 0.2, SKY_RAIL_HEIGHT * 0.82, 0.07]} />
          <meshStandardMaterial color={candy.sugarGlass} transparent opacity={0.34} roughness={0.1} />
        </mesh>
        <mesh position={[0, SKY_RAIL_HEIGHT, SUMMIT_SKYWALK.length * 0.5 - 0.08]} castShadow>
          <boxGeometry args={[SUMMIT_SKYWALK.halfWidth * 2, 0.16, 0.18]} />
          <meshStandardMaterial color={candy.sugarGlassEdge} emissive={candy.sugarGlassEdge} emissiveIntensity={0.46} roughness={0.2} />
        </mesh>

        {/* Marked clickable Postcard Photo Spot medallion near the skywalk tip */}
        <mesh
          position={[0, 0.03, SUMMIT_SKYWALK.length * 0.5 - 1.95]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={handlePhotoSpotClick}
          onPointerOver={() => setPointer(true)}
          onPointerOut={() => setPointer(false)}
        >
          <circleGeometry args={[1.35, 28]} />
          <meshStandardMaterial map={photoSpotTexture} roughness={0.35} />
        </mesh>
      </group>

      {/* Rainbow Frosting Slide sweeping from the summit down into the sunny meadow */}
      <mesh
        geometry={data.slideGeo}
        castShadow
        receiveShadow
        onClick={handleSlideClick}
        onPointerOver={() => setPointer(true)}
        onPointerOut={() => setPointer(false)}
      >
        <meshStandardMaterial map={slideTexture} side={DoubleSide} roughness={0.22} metalness={0.05} />
      </mesh>
      {data.slideStilts.map((st, i) => (
        <mesh key={`ss-${i}`} position={[st.x, st.y, st.z]} castShadow>
          <cylinderGeometry args={[0.34, 0.44, st.h, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyTeal, 12)} />
        </mesh>
      ))}

      {/* Giant cushioned marshmallow splash pad at the bottom of the slide */}
      <group position={[SLIDE_LANDING.x, SLIDE_LANDING.y - 0.55, SLIDE_LANDING.z]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[6.2, 6.6, 1.35, 28]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
        <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[5.9, 0.42, 10, 28]} />
          <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
        </mesh>
        <mesh position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.1, 3.1, 24]} />
          <meshStandardMaterial color={candy.candyYellow} roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}
