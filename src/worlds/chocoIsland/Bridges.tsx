import { bridges } from './bridgeLayout'
import { tryWalkToClick } from './navigation'
import {
  candy,
  waffleMaterialProps,
  candyStripeMaterialProps,
  cookieMaterialProps,
  icingMaterialProps,
} from './materials/candyPalette'

// Humpbacked candy footbridges at every path-over-river crossing, generated
// from bridgeLayout.ts. The deck arches from embankment to embankment (the
// trail ramps up to the deck ends via terrainHeight's bridge-approach), so
// each bridge reads as a segment of the path. Graham-cracker slabs on the
// curve, a gingerbread arch rib underneath, an icing kerb, a curved candy-
// cane balustrade, gumdrop newels at the abutments.

export function Bridges() {
  return (
    <group>
      {bridges.map((b, i) => {
        const planks = Math.max(11, Math.round(b.length / 1.6))
        const hump = (t: number) => b.rise * Math.cos(t * Math.PI) // t ∈ [-0.5, 0.5]
        const slopeAt = (t: number) => (-b.rise * Math.PI * Math.sin(t * Math.PI)) / b.length
        const plankLen = b.length / planks + 0.4
        const railN = Math.max(4, Math.round(b.length / 3))

        return (
          <group key={i} position={[b.x, b.deckY, b.z]} rotation={[0, b.yaw, 0]}>
            {/* arched deck — graham-cracker slabs following the curve, each
                tilted to sit flush along the tangent (local +Z is the span) */}
            {Array.from({ length: planks }, (_, p) => {
              const t = p / (planks - 1) - 0.5
              return (
                <mesh
                  key={p}
                  position={[0, hump(t), t * b.length]}
                  rotation={[-Math.atan(slopeAt(t)), 0, 0]}
                  castShadow
                  receiveShadow
                  onClick={(e) => {
                    if (tryWalkToClick(e)) e.stopPropagation()
                  }}
                >
                  <boxGeometry args={[b.width, 0.55, plankLen]} />
                  <meshStandardMaterial {...waffleMaterialProps(p % 2 ? candy.graham : candy.grahamDeep)} />
                </mesh>
              )
            })}

            {/* gingerbread arch rib under each deck edge */}
            {[-1, 1].map((sgn) => (
              <group key={sgn}>
                {Array.from({ length: planks }, (_, p) => {
                  const t = p / (planks - 1) - 0.5
                  return (
                    <mesh
                      key={p}
                      position={[sgn * (b.width / 2 - 0.5), hump(t) - 1.2, t * b.length]}
                      rotation={[-Math.atan(slopeAt(t)), 0, 0]}
                      castShadow
                    >
                      <boxGeometry args={[0.7, 1.3, plankLen]} />
                      <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
                    </mesh>
                  )
                })}
              </group>
            ))}

            {/* icing kerb running the curve along each edge */}
            {[-1, 1].map((sgn) => (
              <group key={sgn}>
                {Array.from({ length: planks }, (_, p) => {
                  const t = p / (planks - 1) - 0.5
                  return (
                    <mesh
                      key={p}
                      position={[sgn * (b.width / 2 - 0.15), hump(t) + 0.4, t * b.length]}
                      rotation={[-Math.atan(slopeAt(t)), 0, 0]}
                    >
                      <boxGeometry args={[0.35, 0.45, plankLen]} />
                      <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
                    </mesh>
                  )
                })}
              </group>
            ))}

            {/* curved candy-cane handrail + balusters along each edge */}
            {[-1, 1].map((sgn) => (
              <group key={sgn} position={[sgn * (b.width / 2 - 0.35), 0, 0]}>
                {Array.from({ length: planks - 1 }, (_, p) => {
                  const t0 = p / (planks - 1) - 0.5
                  const t1 = (p + 1) / (planks - 1) - 0.5
                  const z0 = t0 * b.length
                  const z1 = t1 * b.length
                  const y0 = hump(t0) + 1.95
                  const y1 = hump(t1) + 1.95
                  const seg = Math.hypot(z1 - z0, y1 - y0)
                  const ang = Math.atan2(y1 - y0, z1 - z0)
                  return (
                    <mesh
                      key={p}
                      position={[0, (y0 + y1) / 2, (z0 + z1) / 2]}
                      rotation={[Math.PI / 2 - ang, 0, 0]}
                      castShadow
                    >
                      <cylinderGeometry args={[0.14, 0.14, seg + 0.06, 8]} />
                      <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, Math.max(2, Math.round(seg)))} />
                    </mesh>
                  )
                })}
                {Array.from({ length: railN }, (_, k) => {
                  const t = k / (railN - 1) - 0.5
                  return (
                    <mesh key={k} position={[0, hump(t) + 1, t * b.length]} castShadow>
                      <cylinderGeometry args={[0.1, 0.1, 2, 6]} />
                      <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyTeal, 3)} />
                    </mesh>
                  )
                })}
              </group>
            ))}

            {/* gumdrop newel posts at the four abutment corners */}
            {[-1, 1].map((end) =>
              [-1, 1].map((sgn) => (
                <mesh
                  key={`${end}:${sgn}`}
                  position={[sgn * (b.width / 2 - 0.3), hump(end * 0.5) + 0.55, end * (b.length / 2 - 1)]}
                  castShadow
                >
                  <sphereGeometry args={[0.8, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
                  <meshStandardMaterial {...icingMaterialProps(end * sgn > 0 ? candy.candyRed : candy.candyTeal)} />
                </mesh>
              )),
            )}
          </group>
        )
      })}
    </group>
  )
}
