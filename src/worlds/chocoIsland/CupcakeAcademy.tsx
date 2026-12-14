import { useEffect } from 'react'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { candy, frostyMaterialProps, icingMaterialProps, caramelMaterialProps } from './materials/candyPalette'
import { ArchWindow, Cherry, GumdropRow, IcingDripTrim, SwirlCone, Sprinkles, CandyStripePost } from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'

// Cupcake Academy — the Education landmark. A giant cupcake: a fluted
// lavender paper-wrapper drum ringed with glowing arched windows, a big
// swirled vanilla frosting dome dusted with sprinkles, a cherry on top.

const D = getDistrict('education')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)
const COLLIDER_RADIUS = 20

const WRAP_R = 13
const WRAP_H = 15
const FLUTES = 30

export function CupcakeAcademy() {
  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS)
    return () => unregisterStructureCollider(id)
  }, [])

  const domeDrape = (x: number, z: number) => {
    const r = Math.hypot(x, z)
    return Math.max(0, WRAP_R * 0.95 - (r * r) / (WRAP_R * 1.4))
  }

  return (
    <group position={[CX, GROUND, CZ]} rotation={[0, 0.4, 0]}>
      {/* sunk base ring + a piped kerb, a gumdrop stud course and a low step
          so the wrapper meets the ground with the same layered trim as the
          castle platform rather than just sinking into the meadow */}
      <mesh position={[0, -1, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[WRAP_R + 1, WRAP_R + 3, 3, 44]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanillaDeep)} />
      </mesh>
      <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[WRAP_R + 2.4, WRAP_R + 2.8, 0.7, 44]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <IcingDripTrim points={circleRimPoints(WRAP_R + 2.6, 34)} y={0.7} beadRadius={0.6} droop={1.1} color={candy.cream} />
      <GumdropRow points={circleRimPoints(WRAP_R + 1.5, 20)} y={0.9} radius={0.42} />
      {/* candy-cane bollards flanking the entrance */}
      {[-3.4, 3.4].map((x) => (
        <CandyStripePost key={x} height={3.4} radius={0.22} position={[x, 0, WRAP_R * 0.86 + 2.4]} ball ballColor={candy.candyYellow} />
      ))}
      {[0, 1].map((i) => (
        <mesh key={i} position={[0, 0.4 - i * 0.35, WRAP_R * 0.86 + 1.2 - i * 1.4]} receiveShadow castShadow>
          <boxGeometry args={[6 - i * 1.4, 0.6, 1.8]} />
          <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
        </mesh>
      ))}

      {/* fluted paper wrapper — a core drum + a ring of rounded flute ribs
          that flare outward toward the top like a real cupcake liner */}
      <mesh position={[0, WRAP_H / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[WRAP_R, WRAP_R * 0.82, WRAP_H, 48]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.candyLavender)} />
      </mesh>
      {Array.from({ length: FLUTES }, (_, i) => {
        const a = (i / FLUTES) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * WRAP_R * 0.92, WRAP_H / 2, Math.sin(a) * WRAP_R * 0.92]} rotation={[0, -a, 0.09]} castShadow>
            <capsuleGeometry args={[WRAP_R * 0.055, WRAP_H * 0.98, 4, 8]} />
            <meshStandardMaterial {...frostyMaterialProps(candy.candyPurple)} />
          </mesh>
        )
      })}
      {/* wrapper rim */}
      <mesh position={[0, WRAP_H, 0]} castShadow>
        <torusGeometry args={[WRAP_R * 1.02, 0.6, 12, 48]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.candyLavender)} />
      </mesh>

      {/* ring of glowing arched windows around the wrapper */}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.4
        return (
          <group key={i} rotation={[0, -a + Math.PI / 2, 0]}>
            <ArchWindow position={[0, WRAP_H * 0.44, WRAP_R * 0.92 + 0.5]} axis="z" dir={1} width={2} height={3.6} glow={candy.candyYellow} frame={candy.candyPurple} />
          </group>
        )
      })}
      {/* arched entrance facing +Z (front) */}
      <mesh position={[0, 4.4, WRAP_R * 0.86 + 0.3]} castShadow>
        <boxGeometry args={[4, 8.6, 1]} />
        <meshStandardMaterial {...icingMaterialProps(candy.gold)} />
      </mesh>
      <mesh position={[0, 3.8, WRAP_R * 0.86 + 0.5]}>
        <boxGeometry args={[2.8, 6.6, 0.5]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>

      {/* frosting: overspilling icing lip + a big swirl dome + sprinkles + cherry */}
      <IcingDripTrim points={circleRimPoints(WRAP_R * 1.04, 40)} y={WRAP_H + 0.2} beadRadius={0.9} droop={2.4} color={candy.cream} />
      <mesh position={[0, WRAP_H + 1.5, 0]} castShadow>
        <sphereGeometry args={[WRAP_R * 1.02, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <SwirlCone position={[0, WRAP_H + 1.5, 0]} baseRadius={WRAP_R * 0.9} height={WRAP_R * 1.7} color={candy.vanilla} turns={3.4} rings={22} />
      <Sprinkles count={260} area={WRAP_R * 0.95} y={WRAP_H + 2} seed={4} drape={domeDrape} length={0.6} thickness={0.12} />
      <GumdropRow points={circleRimPoints(WRAP_R * 0.78, 14)} y={WRAP_H + 3.6} radius={0.44} />
      <Cherry radius={1.6} position={[0, WRAP_H + 1.5 + WRAP_R * 1.7 + 1, 0]} />
    </group>
  )
}
