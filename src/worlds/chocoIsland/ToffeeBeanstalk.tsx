import { useEffect, useMemo } from 'react'
import { Quaternion, Vector3 } from 'three'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { candy, caramelMaterialProps, icingMaterialProps, frostyMaterialProps, cookieMaterialProps, candyShellMaterialProps } from './materials/candyPalette'
import { BlobCluster, Cherry, IcingDripTrim, Sprinkles } from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'

// Toffee Beanstalk — the Experience landmark. A tall tapering spiral
// toffee trunk with a wraparound cookie staircase, a few caged "pods"
// clinging to the spiral, crowned by a huge warm flower bloom.

const D = getDistrict('experience')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)
const COLLIDER_RADIUS = 12

const H = 62
const TURNS = 3.2
const HELIX_R0 = 6
const SEGMENTS = 60
const UP = new Vector3(0, 1, 0)

function helixPoint(t: number): Vector3 {
  const a = t * TURNS * Math.PI * 2
  const r = HELIX_R0 * (1 - t * 0.72)
  return new Vector3(Math.cos(a) * r, t * H, Math.sin(a) * r)
}
function trunkRadius(t: number): number {
  return 2.6 * (1 - t) ** 0.75 + 0.7
}

export function ToffeeBeanstalk() {
  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS)
    return () => unregisterStructureCollider(id)
  }, [])

  const segs = useMemo(() => {
    const list: { pos: [number, number, number]; quat: [number, number, number, number]; len: number; r: number }[] = []
    let prev = helixPoint(0)
    for (let i = 1; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS
      const p = helixPoint(t)
      const dir = p.clone().sub(prev)
      const len = dir.length()
      dir.normalize()
      const q = new Quaternion().setFromUnitVectors(UP, dir)
      const mid = prev.clone().add(p).multiplyScalar(0.5)
      list.push({ pos: [mid.x, mid.y, mid.z], quat: [q.x, q.y, q.z, q.w], len: len + 0.4, r: trunkRadius(t) })
      prev = p
    }
    return list
  }, [])

  const stairs = useMemo(() => {
    const list: { pos: [number, number, number]; rotY: number }[] = []
    const steps = 92
    for (let i = 0; i < steps; i++) {
      const t = i / steps
      const p = helixPoint(t)
      const a = t * TURNS * Math.PI * 2
      const helixR = HELIX_R0 * (1 - t * 0.72)
      const treadR = helixR + trunkRadius(t) + 1.2
      list.push({ pos: [Math.cos(a) * treadR, p.y, Math.sin(a) * treadR], rotY: -a })
    }
    return list
  }, [])

  const pods = useMemo(() => [0.28, 0.52, 0.74].map((t) => {
    const p = helixPoint(t)
    const a = t * TURNS * Math.PI * 2
    const out = trunkRadius(t) + 2.4
    return { pos: [p.x + Math.cos(a) * out, p.y, p.z + Math.sin(a) * out] as [number, number, number] }
  }), [])

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* root mound */}
      <mesh position={[0, -0.6, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[9, 11, 3, 32]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      <mesh position={[0, 1, 0]} receiveShadow>
        <cylinderGeometry args={[8.4, 8.6, 0.5, 32]} />
        <meshStandardMaterial {...icingMaterialProps(candy.mint)} />
      </mesh>
      <IcingDripTrim points={circleRimPoints(8.7, 26)} y={1.1} beadRadius={0.4} droop={0.9} color={candy.cream} />
      {/* gnarled toffee roots splaying out of the mound and gripping the ground */}
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.4
        const len = 5.5 + (i % 3) * 2
        return (
          <group key={i} position={[Math.cos(a) * 6, 0.3, Math.sin(a) * 6]} rotation={[0, -a, 0]}>
            <mesh rotation={[0, 0, -0.9]} position={[len / 2 - 1, -0.4, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.5, 1.4, len, 10]} />
              <meshStandardMaterial {...caramelMaterialProps(i % 2 ? candy.toffee : candy.caramelDeep)} />
            </mesh>
            <mesh position={[len - 1.5, -1, 0]} castShadow>
              <sphereGeometry args={[0.7, 10, 8]} />
              <meshStandardMaterial {...caramelMaterialProps(candy.caramelDeep)} />
            </mesh>
          </group>
        )
      })}
      <Sprinkles count={90} area={8} y={1.3} seed={12} length={0.7} thickness={0.16} />
      {/* glowing toffee motes hanging in the air around the lower trunk */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = i * 2.4
        const t = 0.12 + (i / 10) * 0.5
        const rr = 7 - t * 6
        return (
          <mesh key={i} position={[Math.cos(a) * rr, 6 + i * 3.4, Math.sin(a) * rr]}>
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshStandardMaterial color={candy.goldBright} emissive={candy.goldBright} emissiveIntensity={1.5} roughness={0.3} />
          </mesh>
        )
      })}

      {/* tapering spiral trunk */}
      {segs.map((s, i) => (
        <group key={i} position={s.pos} quaternion={s.quat}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[s.r, s.r * 1.05, s.len, 14]} />
            <meshStandardMaterial {...caramelMaterialProps(i % 2 ? candy.toffee : candy.caramelDeep)} />
          </mesh>
        </group>
      ))}
      {/* candy-cane handrail following the helix */}
      {stairs.filter((_, i) => i % 2 === 0).map((s, i) => (
        <group key={i} position={s.pos} rotation={[0, s.rotY, 0]}>
          <mesh position={[0, -1, 0]} castShadow>
            <boxGeometry args={[3, 0.5, 1.4]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
          </mesh>
          <mesh position={[1.4, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 2.6, 8]} />
            <meshStandardMaterial {...icingMaterialProps(candy.candyRed)} />
          </mesh>
        </group>
      ))}

      {/* caged pods clinging to the spiral */}
      {pods.map((pod, i) => (
        <group key={i} position={pod.pos}>
          <mesh position={[0, -0.6, 0]} castShadow>
            <cylinderGeometry args={[1.8, 1.6, 0.6, 14]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
          </mesh>
          {Array.from({ length: 8 }, (_, k) => {
            const a = (k / 8) * Math.PI * 2
            return (
              <mesh key={k} position={[Math.cos(a) * 1.7, 1, Math.sin(a) * 1.7]} castShadow>
                <cylinderGeometry args={[0.09, 0.09, 3.4, 6]} />
                <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
              </mesh>
            )
          })}
          <mesh position={[0, 2.7, 0]} castShadow>
            <sphereGeometry args={[1.7, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial {...frostyMaterialProps([candy.strawberryDeep, candy.candyBlue, candy.candyPurple][i])} />
          </mesh>
          {/* glowing candy seed suspended in the cage */}
          <mesh position={[0, 1.2, 0]} castShadow>
            <sphereGeometry args={[0.95, 16, 14]} />
            <meshStandardMaterial
              color={[candy.candyYellow, candy.candyTeal, candy.candyPink][i]}
              emissive={[candy.candyYellow, candy.candyTeal, candy.candyPink][i]}
              emissiveIntensity={1.2}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}

      {/* flower bloom crown */}
      <group position={[helixPoint(1).x, H + 2, helixPoint(1).z]}>
        <mesh position={[0, -1, 0]} castShadow>
          <sphereGeometry args={[2.2, 16, 14]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.candyYellow)} />
        </mesh>
        {Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 3.4, 0.4, Math.sin(a) * 3.4]} rotation={[Math.PI / 3, 0, -a]} castShadow>
              <sphereGeometry args={[2.6, 16, 12]} />
              <meshStandardMaterial {...frostyMaterialProps(i % 2 ? candy.candyOrange : candy.candyRed)} />
            </mesh>
          )
        })}
        <BlobCluster position={[0, 1, 0]} baseRadius={1.5} satelliteCount={6} spread={0.7} colors={[candy.candyYellow, candy.gold]} materialKind="candyShell" seed={5} />
        <Cherry radius={0.7} position={[0, 3.2, 0]} />
      </group>
    </group>
  )
}
