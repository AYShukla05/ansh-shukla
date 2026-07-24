import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry,
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  MathUtils,
  NoColorSpace,
  RGBAFormat,
} from 'three'
import type { Group, MeshStandardMaterial, Texture } from 'three'
import { buildings, type BuildingConfig } from './buildings/buildingLayout'
import { HUB_POINT, DOOR_NODES, RING_NODE_ORDER, type PathPoint } from '../world/nightIsland/navGraph'
import { carState } from './carState'

const PULSE_SPEED = 0.35
const ROAD_ACCENT_COLOR = '#3b82f6'

// A small glowing point continuously circling the ring edges (not a plain
// circle any more — the ring is now the 5 straight chords between doors) —
// a cheap way to give the loop a sense of current running through it,
// rather than the road only reading as "lit" where the player is standing.
function RoadPulse() {
  const ref = useRef<Group>(null)

  const { points, cumulative, perimeter } = useMemo(() => {
    const pts = RING_NODE_ORDER.map((n) => n.door)
    const cum: number[] = [0]
    let total = 0
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      total += Math.hypot(b.x - a.x, b.z - a.z)
      cum.push(total)
    }
    return { points: pts, cumulative: cum, perimeter: total }
  }, [])

  useFrame(({ clock }) => {
    if (!ref.current || perimeter === 0) return
    const d = (clock.elapsedTime * PULSE_SPEED * (perimeter / (Math.PI * 2))) % perimeter
    let segment = 0
    while (segment < points.length - 1 && cumulative[segment + 1] < d) segment++
    const a = points[segment]
    const b = points[(segment + 1) % points.length]
    const segLen = cumulative[segment + 1] - cumulative[segment]
    const t = segLen > 0 ? (d - cumulative[segment]) / segLen : 0
    ref.current.position.set(a.x + (b.x - a.x) * t, 0.06, a.z + (b.z - a.z) * t)
  })

  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={3} />
      </mesh>
      <pointLight color="#8b7cf6" intensity={6} distance={4} decay={2} />
    </group>
  )
}

// A touch past a building's own center, so the strip visibly runs into/
// under its footprint rather than stopping short of it — buildings sit
// close to their door node by design, so this reads as a short, deliberate
// driveway rather than a long road crossing open ground.
const SPOKE_OUTER_OVERSHOOT = 1.4
const SPOKE_HUB_WIDTH = 0.9
// Ring edges connect two door nodes directly (a straight chord, not an arc)
// — kept a constant width along their whole length rather than tapered,
// since neither end is more "important" than the other.
const RING_EDGE_WIDTH = 1.3
// The ring's own base-to-accent gap (kept from the original ring geometry)
// renders cleanly at this scale, so it's the safe per-layer margin to match
// here: fill sits just above the Grid (0.015) and every other flat layer in
// this area, core sits just above that.
const FILL_Y = 0.012
const CORE_Y = 0.02
const CORE_RATIO = 0.55
// The core's own gradient leans this far toward white on top of its base
// hue — a small highlight so it still reads as a "hot" inner stripe, not
// zero. Kept low on purpose: pushed further (0.35, tried earlier) washed
// the core all the way to white at high brightness, losing the color
// entirely — the opposite of the point of a gradient.
const CORE_WHITE_LERP = 0.12

// How far back from a shared node (hub or door) a strip's own end gets
// pulled in, so two roads meeting at the same point stop painting the same
// ground pixels — the actual source of the z-fighting flicker at every
// junction. Spokes run continuously from HUB straight through each door
// on their way to the building itself (see RoadSpokes below), so only the
// ring edges — which actually terminate at a door already sitting on that
// continuous strip — need trimming; a junction patch (below) then bridges
// the gap this leaves and caps the crossing.
const JUNCTION_TRIM = 0.55

// Baseline (car not currently on this segment) vs. active (car currently
// driving it) glow levels. Dropped well down from the old always-on
// brightness so the road reads as a present-but-ambient surface instead of
// competing with the content panels that sit right next to it. Active
// peaks are bright enough to clearly pop, but capped short of the point
// (tried higher and it happened) where bloom washes the gradient out to a
// flat white stripe and the color disappears — the brief is vivid color,
// not a blown-out highlight.
const FILL_BASE_INTENSITY = 0.28
const FILL_ACTIVE_INTENSITY = 1
const FILL_BASE_OPACITY = 0.45
const FILL_ACTIVE_OPACITY = 0.95
const CORE_BASE_INTENSITY = 0.6
const CORE_ACTIVE_INTENSITY = 1.9
const CORE_BASE_OPACITY = 0.5
const CORE_ACTIVE_OPACITY = 0.95
// How quickly the glow ramps toward its target once the car crosses the
// activation radius — fast enough to read as an immediate response to
// arriving on a segment, slow enough not to flicker if the car is
// straddling the boundary.
const GLOW_DAMP = 5

// Sample count for the gradient texture below — plenty for a smooth sweep
// at this texture's tiny size (1 pixel wide), cheap regardless.
const GRADIENT_STEPS = 32

// A true smooth gradient along a strip's length, as a 1xN texture rather
// than a handful of flat-colored bands (tried first — even with bloom
// softening the seams, the band edges were still clearly visible). Sampled
// through both `map` and `emissiveMap` on a plain white material, so the
// texture's own colors come through directly (both the lit and the glowing
// component), and GPU-interpolated between texels — genuinely smooth, not
// stepped. Written as raw linear bytes with colorSpace left as NoColorSpace
// (matching how MeshStandardMaterial's own `color`/`emissive` props already
// store linear values internally) so a texture's color at u=0/u=1 matches
// exactly what a flat, non-gradient material in that same color would show
// — no extra darkening or washing out from a mismatched color-space pass.
function makeGradientTexture(colorA: Color, colorB: Color): Texture {
  const data = new Uint8Array(GRADIENT_STEPS * 4)
  for (let i = 0; i < GRADIENT_STEPS; i++) {
    const t = i / (GRADIENT_STEPS - 1)
    data[i * 4 + 0] = Math.round(MathUtils.lerp(colorA.r, colorB.r, t) * 255)
    data[i * 4 + 1] = Math.round(MathUtils.lerp(colorA.g, colorB.g, t) * 255)
    data[i * 4 + 2] = Math.round(MathUtils.lerp(colorA.b, colorB.b, t) * 255)
    data[i * 4 + 3] = 255
  }
  const texture = new DataTexture(data, 1, GRADIENT_STEPS, RGBAFormat)
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.colorSpace = NoColorSpace
  texture.needsUpdate = true
  return texture
}

// Builds one trapezoid, trimmed in from `start`/`end` by trimStart/trimEnd
// (see JUNCTION_TRIM above). The v coordinate — sampled by the gradient
// texture along the strip's length — is set to the trimmed point's true
// fractional position along the FULL untrimmed start-to-end span (not 0/1
// at the trimmed edges), so the color at the cut is exactly what it would
// have been without the trim: the small junction patch that covers the cut
// then reads as a continuation of the same gradient, not a seam.
function buildTrapezoidGeometry(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  startWidth: number,
  endWidth: number,
  y: number,
  trimStart: number,
  trimEnd: number,
) {
  const dx = endX - startX
  const dz = endZ - startZ
  const len = Math.hypot(dx, dz) || 1
  const ux = dx / len
  const uz = dz / len
  const px = -uz
  const pz = ux

  const t0 = Math.min(trimStart / len, 0.45)
  const t1 = Math.min(trimEnd / len, 0.45)

  const sx = startX + ux * trimStart
  const sz = startZ + uz * trimStart
  const ex = endX - ux * trimEnd
  const ez = endZ - uz * trimEnd
  const sWidth = MathUtils.lerp(startWidth, endWidth, t0)
  const eWidth = MathUtils.lerp(startWidth, endWidth, 1 - t1)
  const vStart = t0
  const vEnd = 1 - t1

  const positions = new Float32Array([
    sx + (px * sWidth) / 2, y, sz + (pz * sWidth) / 2,
    sx - (px * sWidth) / 2, y, sz - (pz * sWidth) / 2,
    ex - (px * eWidth) / 2, y, ez - (pz * eWidth) / 2,
    ex + (px * eWidth) / 2, y, ez + (pz * eWidth) / 2,
  ])
  const normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0])
  const uvs = new Float32Array([0, vStart, 1, vStart, 1, vEnd, 0, vEnd])

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  // DoubleSide on the materials below makes winding order harmless, so no
  // need to reason about CCW-from-above here.
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  return geometry
}

function RoadStrip({
  start,
  end,
  startWidth,
  endWidth,
  colorStart,
  colorEnd,
  trimStart = 0,
  trimEnd = 0,
  activeRadius,
}: {
  start: PathPoint
  end: PathPoint
  startWidth: number
  endWidth: number
  colorStart: Color
  colorEnd: Color
  trimStart?: number
  trimEnd?: number
  activeRadius: number
}) {
  const fillGeometry = useMemo(
    () => buildTrapezoidGeometry(start.x, start.z, end.x, end.z, startWidth, endWidth, FILL_Y, trimStart, trimEnd),
    [start, end, startWidth, endWidth, trimStart, trimEnd],
  )
  const coreGeometry = useMemo(
    () =>
      buildTrapezoidGeometry(
        start.x,
        start.z,
        end.x,
        end.z,
        startWidth * CORE_RATIO,
        endWidth * CORE_RATIO,
        CORE_Y,
        trimStart,
        trimEnd,
      ),
    [start, end, startWidth, endWidth, trimStart, trimEnd],
  )

  const fillTexture = useMemo(() => makeGradientTexture(colorStart, colorEnd), [colorStart, colorEnd])
  const coreTexture = useMemo(() => {
    const white = new Color('#ffffff')
    return makeGradientTexture(
      colorStart.clone().lerp(white, CORE_WHITE_LERP),
      colorEnd.clone().lerp(white, CORE_WHITE_LERP),
    )
  }, [colorStart, colorEnd])

  const fillMatRef = useRef<MeshStandardMaterial>(null)
  const coreMatRef = useRef<MeshStandardMaterial>(null)
  const activeFactor = useRef(0)

  // Reads carState directly (not autopilot state) so the segment the car
  // is actually standing on lights up whether it got there by autopilot or
  // by hand — "this is the live path" means wherever the car currently is,
  // not just wherever autopilot last routed it.
  useFrame((_, delta) => {
    const ax = end.x - start.x
    const az = end.z - start.z
    const lenSq = ax * ax + az * az
    let t = 0
    if (lenSq > 1e-6) {
      t = ((carState.position.x - start.x) * ax + (carState.position.z - start.z) * az) / lenSq
      t = MathUtils.clamp(t, 0, 1)
    }
    const cx = start.x + ax * t
    const cz = start.z + az * t
    const dist = Math.hypot(carState.position.x - cx, carState.position.z - cz)
    const target = dist < activeRadius ? 1 : 0
    activeFactor.current = MathUtils.damp(activeFactor.current, target, GLOW_DAMP, delta)
    const f = activeFactor.current

    if (fillMatRef.current) {
      fillMatRef.current.emissiveIntensity = MathUtils.lerp(FILL_BASE_INTENSITY, FILL_ACTIVE_INTENSITY, f)
      fillMatRef.current.opacity = MathUtils.lerp(FILL_BASE_OPACITY, FILL_ACTIVE_OPACITY, f)
    }
    if (coreMatRef.current) {
      coreMatRef.current.emissiveIntensity = MathUtils.lerp(CORE_BASE_INTENSITY, CORE_ACTIVE_INTENSITY, f)
      coreMatRef.current.opacity = MathUtils.lerp(CORE_BASE_OPACITY, CORE_ACTIVE_OPACITY, f)
    }
  })

  return (
    <>
      <mesh geometry={fillGeometry} receiveShadow>
        <meshStandardMaterial
          ref={fillMatRef}
          color="#ffffff"
          map={fillTexture}
          emissive="#ffffff"
          emissiveMap={fillTexture}
          emissiveIntensity={FILL_BASE_INTENSITY}
          transparent
          opacity={FILL_BASE_OPACITY}
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={coreGeometry}>
        <meshStandardMaterial
          ref={coreMatRef}
          color="#ffffff"
          map={coreTexture}
          emissive="#ffffff"
          emissiveMap={coreTexture}
          emissiveIntensity={CORE_BASE_INTENSITY}
          transparent
          opacity={CORE_BASE_OPACITY}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </>
  )
}

// One spoke per building, straight from the hub out to (just past) the
// building itself — matches navGraph.ts's SPOKE_EDGES exactly, so what the
// player sees is what auto-drive actually drives on. Runs uninterrupted
// through its own door node (ring edges stop there instead, see RoadRing)
// so only its HUB end needs a junction trim. Gradients from the hub's
// electric blue straight to the building's own color — no muddy blend
// toward a shared accent, so the far end reads as unambiguously that
// building's own hue.
function RoadSpokes() {
  return (
    <>
      {buildings.map((b: BuildingConfig) => {
        const door = DOOR_NODES.find((d) => d.buildingId === b.id)
        if (!door) return null
        const [bx, , bz] = b.position
        const len = Math.hypot(bx, bz) || 1
        const overshoot = (len + SPOKE_OUTER_OVERSHOOT) / len
        const end: PathPoint = { x: bx * overshoot, z: bz * overshoot }
        const endWidth = Math.min(b.collisionRadius * 1.15, 2.6)
        return (
          <RoadStrip
            key={b.id}
            start={HUB_POINT}
            end={end}
            startWidth={SPOKE_HUB_WIDTH}
            endWidth={endWidth}
            colorStart={new Color(ROAD_ACCENT_COLOR)}
            colorEnd={new Color(b.color)}
            trimStart={JUNCTION_TRIM}
            activeRadius={Math.max(SPOKE_HUB_WIDTH, endWidth) / 2 + 1.6}
          />
        )
      })}
    </>
  )
}

// One ring edge between each pair of angularly-adjacent buildings, closing
// the loop — matches navGraph.ts's RING_EDGES (built from the same
// RING_NODE_ORDER) exactly. Trimmed back from both door nodes: each door
// already sits on the middle of an uninterrupted spoke (see RoadSpokes), so
// without the trim the ring's own fill would paint directly over the
// spoke's at that point — the ring-vs-spoke half of the junction flicker.
// Gradients between the two buildings it connects — every stretch of road
// in the whole loop carries real color now, nothing reads as a flat neutral
// "just a connector."
function RoadRing() {
  return (
    <>
      {RING_NODE_ORDER.map((n, i) => {
        const next = RING_NODE_ORDER[(i + 1) % RING_NODE_ORDER.length]
        return (
          <RoadStrip
            key={`${n.building.id}-${next.building.id}`}
            start={n.door}
            end={next.door}
            startWidth={RING_EDGE_WIDTH}
            endWidth={RING_EDGE_WIDTH}
            colorStart={new Color(n.building.color)}
            colorEnd={new Color(next.building.color)}
            trimStart={JUNCTION_TRIM}
            trimEnd={JUNCTION_TRIM}
            activeRadius={RING_EDGE_WIDTH / 2 + 1.6}
          />
        )
      })}
    </>
  )
}

// Small glowing discs marking every junction node — the hub where all 5
// spokes converge, and each door where a ring edge stops short of the
// spoke passing through it (see the trims above). Sitting on its own Y
// layer clearly above both the fill and core layers means it always wins
// the depth test outright at every junction, cleanly capping whatever
// those trimmed strips leave behind instead of leaving a bare seam — the
// actual fix for the z-fighting flicker, not a band-aid on top of it.
const JUNCTION_PATCH_Y = CORE_Y + 0.01
const HUB_PATCH_RADIUS = 1.2
// One radius for every door: JUNCTION_TRIM (how far the ring pulls back)
// plus half the ring's own width plus a little extra so the patch reads as
// a deliberate cap rather than a disc that just barely covers the gap.
const DOOR_PATCH_RADIUS = JUNCTION_TRIM + RING_EDGE_WIDTH / 2 + 0.5

function RoadHub() {
  return (
    <mesh position={[HUB_POINT.x, JUNCTION_PATCH_Y, HUB_POINT.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[HUB_PATCH_RADIUS, 24]} />
      <meshStandardMaterial
        color={ROAD_ACCENT_COLOR}
        emissive={ROAD_ACCENT_COLOR}
        emissiveIntensity={0.9}
        transparent
        opacity={0.7}
      />
    </mesh>
  )
}

// Colored to match the pure building hue every spoke and ring edge is
// already gradiating toward right at this point (a spoke's gradient is
// nearly at colorEnd here, and a ring edge's is exactly at colorStart/End)
// rather than blended with the hub's blue, so the patch reads as a
// continuation of both instead of a third, different color dropped in
// between them.
function DoorJunctionPatches() {
  return (
    <>
      {DOOR_NODES.map((d) => {
        const building = buildings.find((b) => b.id === d.buildingId)
        if (!building) return null
        return (
          <mesh
            key={d.buildingId}
            position={[d.point.x, JUNCTION_PATCH_Y, d.point.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[DOOR_PATCH_RADIUS, 20]} />
            <meshStandardMaterial
              color={building.color}
              emissive={building.color}
              emissiveIntensity={0.9}
              transparent
              opacity={0.7}
            />
          </mesh>
        )
      })}
    </>
  )
}

export function RoadLoop() {
  return (
    <>
      <RoadHub />
      <DoorJunctionPatches />
      <RoadSpokes />
      <RoadRing />
      <RoadPulse />
    </>
  )
}
