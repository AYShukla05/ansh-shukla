import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { CandyEntranceSign } from './CandyEntranceSign'
import { candy, frostyMaterialProps, icingMaterialProps, caramelMaterialProps, candyShellMaterialProps } from './materials/candyPalette'
import { ArchWindow, Cherry, GumdropRow, IcingDripTrim, SwirlCone, Sprinkles, CandyStripePost } from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'
import { interactionPulseState } from './navigation'
import { playSchoolBellSound } from './chocoAudio'
import { useChocoStore } from './chocoStore'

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
  const starCrownRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)
  const crownAngleRef = useRef(0)

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS, { solidRadius: 13 })
    return () => {
      unregisterStructureCollider(id)
      document.body.style.cursor = ''
    }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const age = (performance.now() - interactionPulseState.academyAt) / 1000
    const active = age >= 0 && age < 1.8
    const boost = active ? Math.exp(-age * 2.1) * 5.8 : 0
    crownAngleRef.current += dt * (0.55 + boost)
    if (starCrownRef.current) {
      starCrownRef.current.rotation.y = crownAngleRef.current
    }
    if (bodyRef.current) {
      if (active) {
        const wave = Math.sin(age * 16) * Math.exp(-age * 2.8) * 0.085
        const sy = 1 + wave
        const sxz = 1 / Math.sqrt(sy)
        bodyRef.current.scale.set(sxz, sy, sxz)
      } else {
        bodyRef.current.scale.set(1, 1, 1)
      }
    }
  })

  const handleAcademyClick = (e: { delta: number; stopPropagation: () => void }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    interactionPulseState.academyAt = performance.now()
    playSchoolBellSound()
    useChocoStore.getState().showToast('Cupcake Academy bell!')
  }

  const domeDrape = (x: number, z: number) => {
    const r = Math.hypot(x, z)
    return Math.max(0, WRAP_R * 0.95 - (r * r) / (WRAP_R * 1.4))
  }

  return (
    <group
      position={[CX, GROUND, CZ]}
      rotation={[0, 0.4, 0]}
      onClick={handleAcademyClick}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      <group ref={bodyRef}>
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
      {/* candy-cane bollards with warm glowing scholar lanterns */}
      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, 0, WRAP_R * 0.86 + 2.4]}>
          <CandyStripePost height={3.4} radius={0.22} position={[0, 0, 0]} />
          <mesh position={[0, 3.65, 0]}>
            <sphereGeometry args={[0.42, 12, 10]} />
            <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.25} roughness={0.25} />
          </mesh>
        </group>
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
      {/* open candy storybook crest over the academy arch */}
      <group position={[0, 9.25, WRAP_R * 0.86 + 0.65]}>
        <mesh position={[-1.05, 0.12, 0]} rotation={[0.15, 0, 0.24]} castShadow>
          <boxGeometry args={[2.1, 1.4, 0.22]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
        <mesh position={[1.05, 0.12, 0]} rotation={[0.15, 0, -0.24]} castShadow>
          <boxGeometry args={[2.1, 1.4, 0.22]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
        <mesh position={[0, -0.05, -0.05]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 1.45, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </mesh>
        <mesh position={[0.35, -0.78, 0.14]} rotation={[0, 0, 0.12]} castShadow>
          <boxGeometry args={[0.24, 0.85, 0.08]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.strawberryDeep)} />
        </mesh>
      </group>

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
      {/* gently orbiting golden academy star crown */}
      <group ref={starCrownRef} position={[0, WRAP_H + 1.5 + WRAP_R * 1.7 + 1.4, 0]}>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 3.1, Math.sin(i * 1.3) * 0.35, Math.sin(a) * 3.1]}>
              <octahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} emissive={candy.gold} emissiveIntensity={0.45} />
            </mesh>
          )
        })}
      </group>

      </group>
      <CandyEntranceSign label="EDUCATION · ACADEMY" position={[6.5, 0.35, 13.5]} rotationY={-0.3} postColor={candy.candyPurple} />
    </group>
  )
}
