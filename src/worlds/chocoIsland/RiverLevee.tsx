import { useMemo } from 'react'
import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { riverCurve, getRiverWidthAt, getRiverChannelInfo, WATERFALL_T_END } from './riverPath'
import { getTerrainHeight } from './terrainHeight'
import { getBridgeApproach } from './bridgeLayout'
import { clamp01, smoothstep, fbm2D } from './noise'
import { candy, frostyMaterialProps, FROSTY_BUMP } from './materials/candyPalette'

// A CONTINUOUS whipped-cream levee running both banks of the river, from the
// waterfall's base pool all the way to the delta — reference: the cream isn't
// a flat colour or scattered props, it's a real raised, piped wall that
// physically contains the chocolate flow, with sprinkles riding along it the
// whole way (not scattered independently). One instanced chain of overlapping
// blobs (the levee body) + smaller drip blobs melting toward the water +
// rainbow sprinkle studs, all keyed off the exact same river stations so
// everything reads as belonging to the flow.

const SAMPLES = 320
const T_START = WATERFALL_T_END - 0.01
const T_END = 0.95

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 91.7 + salt * 47.3 + 11.1) * 43758.5453
  return n - Math.floor(n)
}

interface Blob {
  x: number
  y: number
  z: number
  r: number
  tint: number
}
interface Sprinkle {
  x: number
  y: number
  z: number
  rot: number
  tint: number
}

const SPRINKLE_C = [candy.candyRed, candy.candyYellow, candy.candyTeal, candy.candyPurple, candy.strawberry, candy.candyBlue]

export function RiverLevee() {
  const { blobs, drips, sprinkles } = useMemo(() => {
    const pts = riverCurve.getSpacedPoints(SAMPLES)
    const blobs: Blob[] = []
    const drips: Blob[] = []
    const sprinkles: Sprinkle[] = []
    const tan = new Vector3()
    const side = new Vector3()
    const up = new Vector3(0, 1, 0)

    const iStart = Math.max(0, Math.floor(T_START * SAMPLES))
    const iEnd = Math.min(SAMPLES, Math.ceil(T_END * SAMPLES))

    // Every 2nd station — still overlaps into a continuous rope up close
    // (blob radius 1.5-3 easily bridges the ~2-3u gap), but roughly halves
    // the instance count so the bank doesn't alias into visual "noise" when
    // seen from far above (top-down map view).
    for (let i = iStart; i <= iEnd; i += 2) {
      const t = i / SAMPLES
      const p = pts[i]
      tan.subVectors(pts[Math.min(SAMPLES, i + 1)], pts[Math.max(0, i - 1)]).normalize()
      side.crossVectors(tan, up).normalize()

      // ease in right at the plunge pool (continuous with the falls' own
      // froth), ease out before the delta so it doesn't cut off hard
      const fadeIn = smoothstep(clamp01((t - T_START) / 0.04))
      const fadeOut = 1 - smoothstep(clamp01((t - 0.88) / 0.07))
      const fade = fadeIn * fadeOut
      if (fade < 0.03) continue

      const halfW = getRiverWidthAt(t) / 2

      for (const s of [-1, 1] as const) {
        // sits just past the water's own rounded edge, on the bank rim
        const bankOff = halfW + 1.8
        const bx = p.x + side.x * s * bankOff
        const bz = p.z + side.z * s * bankOff
        if ((getBridgeApproach(bx, bz)?.weight ?? 0) > 0.3) continue

        const info = getRiverChannelInfo(bx, bz)
        const groundY = getTerrainHeight(bx, bz)
        const baseline = Math.max(info.surfaceY, groundY)
        const lump = 0.5 + 0.5 * fbm2D(bx * 0.1 + 4, bz * 0.1)
        const radius = (1.5 + lump * 1.5) * (0.5 + fade * 0.5)
        blobs.push({
          x: bx,
          y: baseline + radius * 0.6,
          z: bz,
          r: radius,
          tint: Math.floor(hash(i, s + 2) * 3),
        })

        // a melt-drip hanging over the wetted edge, toward the chocolate
        if (hash(i, s + 9) > 0.55) {
          const dOff = halfW - 0.3
          const dx = p.x + side.x * s * dOff
          const dz = p.z + side.z * s * dOff
          const dr = radius * 0.4
          drips.push({ x: dx, y: baseline - dr * 0.2, z: dz, r: Math.max(0.3, dr), tint: 0 })
        }

        // rainbow sprinkles riding the levee — connected to the flow, not
        // scattered independently
        if (hash(i, s + 15) > 0.4) {
          const n = 1 + Math.floor(hash(i, s + 16) * 2)
          for (let k = 0; k < n; k++) {
            const jx = (hash(i * 3 + k, s + 17) - 0.5) * radius * 1.6
            const jz = (hash(i * 3 + k, s + 18) - 0.5) * radius * 1.6
            sprinkles.push({
              x: bx + tan.x * jx + side.x * jz,
              y: baseline + radius * (0.9 + hash(i * 5 + k, s + 19) * 0.5),
              z: bz + tan.z * jx + side.z * jz,
              rot: hash(i * 7 + k, s + 20) * Math.PI * 2,
              tint: Math.floor(hash(i * 11 + k, s + 21) * SPRINKLE_C.length),
            })
          }
        }
      }
    }
    return { blobs, drips, sprinkles }
  }, [])

  return (
    <group>
      {[candy.marshmallow, candy.cream, candy.vanilla].map((c, ti) => (
        <BlobField key={`lv${ti}`} items={blobs.filter((b) => b.tint === ti)} color={c} squash={0.72} />
      ))}
      <BlobField items={drips} color={candy.cream} squash={1.3} castShadow={false} />
      <SprinkleField items={sprinkles} />
    </group>
  )
}

const _m = new Matrix4()
const _p = new Vector3()
const _s = new Vector3()
const IDENT = new Quaternion()

function BlobField({
  items,
  color,
  squash,
  castShadow = true,
}: {
  items: Blob[]
  color: string
  squash: number
  castShadow?: boolean
}) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((b, i) => {
      _p.set(b.x, b.y, b.z)
      _s.set(b.r, b.r * squash, b.r)
      _m.compose(_p, IDENT, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow>
      <sphereGeometry args={[1, 14, 12]} />
      <meshStandardMaterial {...frostyMaterialProps(color)} bumpMap={FROSTY_BUMP} bumpScale={0.9} />
    </instancedMesh>
  )
}

const _q = new Quaternion()

function SprinkleField({ items }: { items: Sprinkle[] }) {
  return (
    <group>
      {SPRINKLE_C.map((c, ti) => {
        const own = items.filter((s) => s.tint === ti)
        const onRef = (mesh: InstancedMesh | null) => {
          if (!mesh) return
          own.forEach((sp, i) => {
            _p.set(sp.x, sp.y, sp.z)
            _q.setFromAxisAngle(new Vector3(0.3, 1, 0.2).normalize(), sp.rot)
            _s.set(0.42, 0.18, 0.18)
            _m.compose(_p, _q, _s)
            mesh.setMatrixAt(i, _m)
          })
          mesh.instanceMatrix.needsUpdate = true
        }
        if (own.length === 0) return null
        return (
          <instancedMesh key={ti} ref={onRef} args={[undefined, undefined, own.length]} castShadow>
            <capsuleGeometry args={[1, 1.4, 4, 6]} />
            <meshStandardMaterial color={c} roughness={0.3} />
          </instancedMesh>
        )
      })}
    </group>
  )
}
