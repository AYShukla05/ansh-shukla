import { useEffect, useMemo, useRef } from 'react'
import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Matrix4,
  Quaternion,
  Vector3,
  type InstancedMesh,
} from 'three'
import {
  candy,
  icingMaterialProps,
  candyShellMaterialProps,
  frostyMaterialProps,
  candyStripeMaterialProps,
} from './candyPalette'

// A shared toolkit of reusable dessert-geometry so every landmark and prop
// hits the same "genuinely multi-part, non-primitive" bar — instead of each
// file re-deriving its own idea of "detailed" under time pressure, the
// mistake that let this world drift back to boxes-and-cones every previous
// attempt. Everything here is soft: rounded segments, stacked rings,
// blobbed clusters — never a bare primitive left as a finished surface.

function hash(i: number, seed: number): number {
  const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
  return n - Math.floor(n)
}

// ---------------------------------------------------------------------
// BlobCluster — one dominant blob plus offset, differently-scaled,
// differently-shaded satellites. Frosting mounds, foam, tree canopy, bush.
// ---------------------------------------------------------------------
export interface BlobClusterProps {
  position?: [number, number, number]
  baseRadius: number
  satelliteCount?: number
  spread?: number
  colors: string[]
  materialKind?: 'icing' | 'candyShell' | 'frosty'
  seed?: number
  castShadow?: boolean
  /** Force a fully-matte, bump-free material — for big white foam masses that
   * otherwise catch a low sun as a blown specular sparkle the bloom amplifies. */
  matte?: boolean
}

export function BlobCluster({
  position = [0, 0, 0],
  baseRadius,
  satelliteCount = 5,
  spread = 0.9,
  colors,
  materialKind = 'icing',
  seed = 0,
  castShadow = true,
  matte = false,
}: BlobClusterProps) {
  const blobs = useMemo(() => {
    const list = [{ x: 0, y: 0, z: 0, r: baseRadius, c: 0 }]
    for (let i = 0; i < satelliteCount; i++) {
      const a = hash(i, seed + 1) * Math.PI * 2
      const d = (0.35 + hash(i, seed + 2) * 0.65) * spread * baseRadius
      list.push({
        x: Math.cos(a) * d,
        y: (hash(i, seed + 3) - 0.35) * baseRadius * 0.6,
        z: Math.sin(a) * d,
        r: baseRadius * (0.4 + hash(i, seed + 4) * 0.45),
        c: 1 + (i % Math.max(1, colors.length - 1)),
      })
    }
    return list
  }, [baseRadius, satelliteCount, spread, seed, colors.length])

  const matFn =
    materialKind === 'candyShell'
      ? candyShellMaterialProps
      : materialKind === 'frosty'
        ? frostyMaterialProps
        : icingMaterialProps

  return (
    <group position={position}>
      {blobs.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} castShadow={castShadow}>
          <sphereGeometry args={[b.r, 16, 14]} />
          {matte ? (
            <meshStandardMaterial color={colors[b.c % colors.length]} roughness={1} metalness={0} />
          ) : (
            <meshStandardMaterial {...matFn(colors[b.c % colors.length])} />
          )}
        </mesh>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------
// IcingDripTrim — a chain of icing beads sagging under their own weight
// along a path of points.
// ---------------------------------------------------------------------
export interface IcingDripTrimProps {
  points: [number, number][]
  y?: number
  beadRadius?: number
  droop?: number
  color?: string
}

const _dm = new Matrix4()
const _dp = new Vector3()
const _dq = new Quaternion()
const _ds = new Vector3()

export function IcingDripTrim({
  points,
  y = 0,
  beadRadius = 0.22,
  droop = 0.16,
  color = candy.cream,
}: IcingDripTrimProps) {
  const ref = useRef<InstancedMesh>(null)
  const matProps = useMemo(() => icingMaterialProps(color), [color])

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || points.length === 0) return
    _dq.identity()
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i]
      const sag = Math.abs(Math.sin(i * 1.7)) * droop
      const scale = 0.85 + Math.abs(Math.sin(i * 2.3)) * 0.35
      _dp.set(x, y - sag, z)
      _ds.setScalar(scale)
      _dm.compose(_dp, _dq, _ds)
      mesh.setMatrixAt(i, _dm)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [points, y, droop])

  if (points.length === 0) return null
  return (
    <instancedMesh key={points.length} ref={ref} args={[undefined, undefined, points.length]} castShadow>
      <sphereGeometry args={[beadRadius, 10, 9]} />
      <meshStandardMaterial {...matProps} />
    </instancedMesh>
  )
}

// ---------------------------------------------------------------------
// ScallopEdge — a row of half-dome icing scallops along one straight edge.
// ---------------------------------------------------------------------
export function ScallopEdge({
  length,
  count,
  radius = 0.5,
  color = candy.cream,
  rotationY = 0,
  position = [0, 0, 0],
}: {
  length: number
  count: number
  radius?: number
  color?: string
  rotationY?: number
  position?: [number, number, number]
}) {
  const ref = useRef<InstancedMesh>(null)
  const matProps = useMemo(() => icingMaterialProps(color), [color])

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || count <= 0) return
    const denom = Math.max(1, count - 1)
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? 0 : -length / 2 + (i / denom) * length
      _dm.makeTranslation(x, 0, 0)
      mesh.setMatrixAt(i, _dm)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [length, count])

  if (count <= 0) return null
  return (
    <instancedMesh
      key={count}
      ref={ref}
      position={position}
      rotation={[0, rotationY, 0]}
      args={[undefined, undefined, count]}
      castShadow
    >
      <sphereGeometry args={[radius, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial {...matProps} />
    </instancedMesh>
  )
}

// ---------------------------------------------------------------------
// GumdropRow — glossy candy domes along a point list (walls, roof rings).
// ---------------------------------------------------------------------
const DEFAULT_GUMDROP_COLORS = [
  candy.candyRed,
  candy.candyBlue,
  candy.candyYellow,
  candy.candyTeal,
  candy.candyPurple,
]

function PointInstanceBatch({
  positions,
  radius,
  color,
}: {
  positions: [number, number, number][]
  radius: number
  color: string
}) {
  const ref = useRef<InstancedMesh>(null)
  const matProps = useMemo(() => candyShellMaterialProps(color), [color])

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || positions.length === 0) return
    for (let i = 0; i < positions.length; i++) {
      const [x, y, z] = positions[i]
      _dm.makeTranslation(x, y, z)
      mesh.setMatrixAt(i, _dm)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [positions])

  if (positions.length === 0) return null
  return (
    <instancedMesh key={positions.length} ref={ref} args={[undefined, undefined, positions.length]} castShadow>
      <sphereGeometry args={[radius, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
      <meshStandardMaterial {...matProps} />
    </instancedMesh>
  )
}

export function GumdropRow({
  points,
  y = 0,
  radius = 0.4,
  colors = DEFAULT_GUMDROP_COLORS,
}: {
  points: [number, number][]
  y?: number
  radius?: number
  colors?: string[]
}) {
  const colorKey = colors.join('|')
  const batches = useMemo(() => {
    const map = new Map<string, [number, number, number][]>()
    for (let i = 0; i < points.length; i++) {
      const col = colors[i % colors.length]
      let arr = map.get(col)
      if (!arr) {
        arr = []
        map.set(col, arr)
      }
      arr.push([points[i][0], y, points[i][1]])
    }
    return Array.from(map.entries())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, y, colorKey])

  if (points.length === 0) return null
  return (
    <group>
      {batches.map(([col, positions]) => (
        <PointInstanceBatch key={col} color={col} positions={positions} radius={radius} />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------
// CandyStripePost — a candy-cane pole. Optional gloss ball on top.
// ---------------------------------------------------------------------
export function CandyStripePost({
  height,
  radius = 0.34,
  position = [0, 0, 0],
  colorA = candy.cream,
  colorB = candy.candyRed,
  ball = false,
  ballColor = candy.candyRed,
}: {
  height: number
  radius?: number
  position?: [number, number, number]
  colorA?: string
  colorB?: string
  ball?: boolean
  ballColor?: string
}) {
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius * 1.05, height, 16]} />
        <meshStandardMaterial {...candyStripeMaterialProps(colorA, colorB, Math.max(3, Math.round(height / 1.4)))} />
      </mesh>
      {ball && (
        <mesh position={[0, height + radius * 1.4, 0]} castShadow>
          <sphereGeometry args={[radius * 1.7, 16, 14]} />
          <meshStandardMaterial {...candyShellMaterialProps(ballColor)} />
        </mesh>
      )}
    </group>
  )
}

// ---------------------------------------------------------------------
// SwirlCone — a soft swirled frosting cone from stacked shrinking rings.
// Tower roofs, cupcake tops, tree tips. Never a raw cone.
// ---------------------------------------------------------------------
export function SwirlCone({
  baseRadius,
  height,
  turns = 2.4,
  rings = 14,
  color = candy.cream,
  position = [0, 0, 0],
  materialKind = 'frosty',
}: {
  baseRadius: number
  height: number
  turns?: number
  rings?: number
  color?: string
  position?: [number, number, number]
  materialKind?: 'frosty' | 'icing'
}) {
  const ref = useRef<InstancedMesh>(null)
  const matProps = useMemo(
    () => (materialKind === 'frosty' ? frostyMaterialProps(color) : icingMaterialProps(color)),
    [materialKind, color],
  )

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || rings <= 0) return
    const denom = Math.max(1, rings - 1)
    _dq.identity()
    for (let i = 0; i < rings; i++) {
      const f = rings === 1 ? 0 : i / denom
      const r = baseRadius * (1 - f) ** 0.85 + 0.05
      const y = f * height
      const a = f * turns * Math.PI * 2
      const wobble = baseRadius * 0.12 * (1 - f)
      _dp.set(Math.cos(a) * wobble, y, Math.sin(a) * wobble)
      _ds.setScalar(r)
      _dm.compose(_dp, _dq, _ds)
      mesh.setMatrixAt(i, _dm)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [baseRadius, height, turns, rings])

  if (rings <= 0) return null
  return (
    <instancedMesh key={rings} ref={ref} position={position} args={[undefined, undefined, rings]} castShadow>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial {...matProps} />
    </instancedMesh>
  )
}

// ---------------------------------------------------------------------
// Cherry — the standard topper.
// ---------------------------------------------------------------------
export function Cherry({ radius = 0.8, position = [0, 0, 0] }: { radius?: number; position?: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <sphereGeometry args={[radius, 18, 16]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
      <mesh position={[0, radius * 1.3, 0]} rotation={[0, 0, 0.3]} castShadow>
        <cylinderGeometry args={[radius * 0.08, radius * 0.08, radius * 1.4, 8]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyGreen)} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------
// ArchWindow — rounded-top window mountable on a wall. `dir` is the wall's
// outward sign on its axis; the frame is offset off the wall by its own
// half-depth so it never embeds. `axis` = which world axis the wall faces.
// ---------------------------------------------------------------------
export function ArchWindow({
  width = 1.4,
  height = 2.2,
  position = [0, 0, 0],
  axis = 'z',
  dir = 1,
  glow = candy.candyYellow,
  frame = candy.gingerbread,
}: {
  width?: number
  height?: number
  position?: [number, number, number]
  axis?: 'x' | 'z'
  dir?: 1 | -1
  glow?: string
  frame?: string
}) {
  const rotY = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI
  const arch = width / 2
  // Layers stack outward along +local-Z: recess (0) -> glowing pane (0.16)
  // -> frame border ribs (0.24). The pane is always the frontmost solid so
  // it can never be occluded by its own frame.
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* dark recess behind the glass */}
      <mesh position={[0, -0.1, 0.02]}>
        <boxGeometry args={[width + 0.1, height + 0.05, 0.1]} />
        <meshStandardMaterial color={candy.gingerbreadDeep} roughness={0.9} />
      </mesh>
      {/* glowing pane: rectangular body + rounded arch top */}
      <mesh position={[0, -0.1, 0.16]}>
        <boxGeometry args={[width, height, 0.08]} />
        <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.15} roughness={0.35} />
      </mesh>
      <mesh position={[0, height / 2 - 0.1, 0.16]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[arch, arch, 0.08, 20, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.15} roughness={0.35} />
      </mesh>
      {/* icing frame ribs around the opening, proud of the pane */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 + 0.11), -0.1, 0.22]} castShadow>
          <boxGeometry args={[0.22, height + 0.2, 0.24]} />
          <meshStandardMaterial {...icingMaterialProps(frame)} />
        </mesh>
      ))}
      <mesh position={[0, -height / 2 - 0.1, 0.22]} castShadow>
        <boxGeometry args={[width + 0.44, 0.22, 0.24]} />
        <meshStandardMaterial {...icingMaterialProps(frame)} />
      </mesh>
      <mesh position={[0, height / 2 - 0.1, 0.22]} castShadow>
        <torusGeometry args={[arch + 0.11, 0.12, 8, 22, Math.PI]} />
        <meshStandardMaterial {...icingMaterialProps(frame)} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------
// Pennant — a small triangular flag on a thin pole, gently curved.
// ---------------------------------------------------------------------
export function Pennant({
  poleHeight = 3,
  color = candy.candyRed,
  position = [0, 0, 0],
}: {
  poleHeight?: number
  color?: string
  position?: [number, number, number]
}) {
  return (
    <group position={position}>
      <mesh position={[0, poleHeight / 2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, poleHeight, 8]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0.55, poleHeight - 0.5, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <coneGeometry args={[0.5, 1.4, 3]} />
        <meshStandardMaterial color={color} roughness={0.5} side={DoubleSide} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------
// Bunting — a sagging string of triangular pennants between two points.
// ---------------------------------------------------------------------
const DEFAULT_BUNTING_COLORS = [
  candy.candyRed,
  candy.candyYellow,
  candy.candyTeal,
  candy.candyBlue,
  candy.candyPurple,
]

function BuntingBatch({ positions, color }: { positions: [number, number, number][]; color: string }) {
  const ref = useRef<InstancedMesh>(null)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || positions.length === 0) return
    for (let i = 0; i < positions.length; i++) {
      const [x, y, z] = positions[i]
      _dm.makeTranslation(x, y, z)
      mesh.setMatrixAt(i, _dm)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [positions])

  if (positions.length === 0) return null
  return (
    <instancedMesh key={positions.length} ref={ref} args={[undefined, undefined, positions.length]} castShadow>
      <coneGeometry args={[0.28, 0.7, 3]} />
      <meshStandardMaterial color={color} roughness={0.5} side={DoubleSide} />
    </instancedMesh>
  )
}

export function Bunting({
  from,
  to,
  count = 10,
  sag = 1.2,
  colors = DEFAULT_BUNTING_COLORS,
}: {
  from: [number, number, number]
  to: [number, number, number]
  count?: number
  sag?: number
  colors?: string[]
}) {
  const [fx, fy, fz] = from
  const [tx, ty, tz] = to
  const colorKey = colors.join('|')
  const batches = useMemo(() => {
    if (count <= 0) return []
    const a = new Vector3(fx, fy, fz)
    const b = new Vector3(tx, ty, tz)
    const mid = a.clone().lerp(b, 0.5)
    mid.y -= sag
    const curve = new CatmullRomCurve3([a, mid, b])
    const map = new Map<string, [number, number, number][]>()
    for (let i = 0; i < count; i++) {
      const p = curve.getPoint((i + 0.5) / count)
      const col = colors[i % colors.length]
      let arr = map.get(col)
      if (!arr) {
        arr = []
        map.set(col, arr)
      }
      arr.push([p.x, p.y - 0.35, p.z])
    }
    return Array.from(map.entries())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx, fy, fz, tx, ty, tz, count, sag, colorKey])

  if (count <= 0) return null
  return (
    <group>
      {batches.map(([col, positions]) => (
        <BuntingBatch key={col} color={col} positions={positions} />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------
// Sprinkles — many tiny coloured capsules scattered over a disc or box
// footprint, one InstancedMesh. For dusting frosting domes / plazas.
// ---------------------------------------------------------------------
const SPRINKLE_COLORS = [
  candy.candyRed,
  candy.candyBlue,
  candy.candyYellow,
  candy.candyTeal,
  candy.candyPurple,
  candy.cream,
]

export function Sprinkles({
  count = 120,
  area = 6,
  shape = 'disc',
  y = 0,
  seed = 1,
  length = 0.34,
  thickness = 0.07,
  drape,
}: {
  count?: number
  area?: number
  shape?: 'disc' | 'box'
  y?: number
  seed?: number
  length?: number
  thickness?: number
  /** optional (x,z) -> y so sprinkles sit on a curved surface */
  drape?: (x: number, z: number) => number
}) {
  const ref = useRef<InstancedMesh>(null)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh || count <= 0) return
    _ds.set(1, 1, 1)
    for (let i = 0; i < count; i++) {
      let x: number
      let z: number
      if (shape === 'disc') {
        const r = Math.sqrt(hash(i, seed)) * area
        const a = hash(i, seed + 1) * Math.PI * 2
        x = Math.cos(a) * r
        z = Math.sin(a) * r
      } else {
        x = (hash(i, seed) - 0.5) * area
        z = (hash(i, seed + 1) - 0.5) * area
      }
      const yy = (drape ? drape(x, z) : 0) + y
      _dp.set(x, yy, z)
      // Bias flat: capsule long axis mostly horizontal (a small random
      // tilt), so a scatter reads as sprinkles lying on a surface rather
      // than a bed of spikes.
      _dq.setFromAxisAngle(_X, Math.PI / 2 + (hash(i, seed + 2) - 0.5) * 0.5)
      _spin.setFromAxisAngle(_Y, hash(i, seed + 5) * Math.PI * 2)
      _dq.multiply(_spin)
      _dm.compose(_dp, _dq, _ds)
      mesh.setMatrixAt(i, _dm)
      mesh.setColorAt(i, colorFor(i, seed))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [count, area, shape, y, seed, drape])

  if (count <= 0) return null
  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} castShadow>
      <capsuleGeometry args={[thickness, length, 4, 6]} />
      <meshStandardMaterial roughness={0.35} />
    </instancedMesh>
  )
}

const _c = new Color()
const _X = new Vector3(1, 0, 0)
const _Y = new Vector3(0, 1, 0)
const _spin = new Quaternion()
function colorFor(i: number, seed: number): Color {
  return _c.set(SPRINKLE_COLORS[Math.floor(hash(i, seed + 9) * SPRINKLE_COLORS.length) % SPRINKLE_COLORS.length])
}
