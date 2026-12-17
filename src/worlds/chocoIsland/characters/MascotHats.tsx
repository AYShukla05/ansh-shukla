import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import type { AvatarId, HatId } from '../chocoStore'
import { characterState } from '../characterState'
import { candy, icingMaterialProps } from '../materials/candyPalette'

const HAT_OFFSETS: Record<AvatarId, [number, number, number]> = {
  choco: [0, 1.96, 0],
  marshmallow: [0, 2.06, 0],
  chip: [0, 1.78, 0],
  puff: [0, 1.52, 0.48],
  berry: [0, 2.16, 0],
}

/** Unlockable wearable flair perched atop each of the 5 candy mascots:
 *  - 'cherry': Mini Cherry Summit Topper (earned by climbing Cake Mountain on foot)
 *  - 'crown': Golden Star Crown (earned by collecting all 5 Sugar Stars) */
export function MascotHat({ avatarId, hatId }: { avatarId: AvatarId; hatId: HatId }) {
  const ref = useRef<Group>(null)
  const strideRef = useRef(0)

  useFrame(({ clock }, delta) => {
    const g = ref.current
    if (!g) return
    const dt = Math.min(delta, 0.05)
    const [bx, by, bz] = HAT_OFFSETS[avatarId]
    const norm = Math.min(1.4, Math.abs(characterState.speed) / 30)
    strideRef.current += dt * (4 + norm * 12)
    const hop =
      avatarId !== 'choco' && characterState.airHeight <= 0.08
        ? Math.abs(Math.sin(strideRef.current)) * 0.22 * Math.min(1, norm)
        : Math.sin(clock.elapsedTime * 3.4) * 0.04
    const swimBob = Math.sin(clock.elapsedTime * 3.8) * 0.1 * characterState.swim
    g.position.set(bx, by + hop * (1 - characterState.swim * 0.7) + swimBob - characterState.swim * 0.25, bz)
    g.rotation.y = hatId === 'crown' ? clock.elapsedTime * 0.45 : Math.sin(clock.elapsedTime * 2.1) * 0.08
    g.rotation.z = Math.sin(strideRef.current) * 0.07 * Math.min(1, norm)
  })

  if (hatId === 'none') return null

  const [bx, by, bz] = HAT_OFFSETS[avatarId]

  return (
    <group ref={ref} position={[bx, by, bz]}>
      {hatId === 'cherry' ? (
        <group scale={0.92}>
          {/* Whipped-cream swirl base */}
          <mesh position={[0, 0.08, 0]} castShadow>
            <coneGeometry args={[0.38, 0.28, 12]} />
            <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.32, 0.1, 8, 14]} />
            <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
          </mesh>
          {/* Glossy maraschino cherry */}
          <mesh position={[0, 0.34, 0]} castShadow>
            <sphereGeometry args={[0.24, 14, 12]} />
            <meshStandardMaterial
              color={candy.candyRed}
              emissive={candy.candyRed}
              emissiveIntensity={0.28}
              roughness={0.14}
              metalness={0.08}
            />
          </mesh>
          {/* Curved stem + tiny mint leaf */}
          <mesh position={[0.04, 0.6, 0]} rotation={[0, 0, -0.22]}>
            <cylinderGeometry args={[0.025, 0.025, 0.26, 6]} />
            <meshStandardMaterial color={candy.candyGreen} roughness={0.35} />
          </mesh>
          <mesh position={[0.16, 0.62, 0.02]} rotation={[0.2, 0, -0.75]} scale={[1.3, 0.6, 0.5]}>
            <sphereGeometry args={[0.09, 8, 6]} />
            <meshStandardMaterial color={candy.candyGreen} roughness={0.35} />
          </mesh>
        </group>
      ) : (
        <group scale={0.95}>
          {/* Scalloped golden crown band */}
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.34, 0.24, 10, 1, false]} />
            <meshStandardMaterial
              color={candy.crownGold}
              emissive={candy.gold}
              emissiveIntensity={0.42}
              metalness={0.76}
              roughness={0.2}
            />
          </mesh>
          {/* 5 crown points + ruby-pink candy gems */}
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2
            return (
              <group key={i} rotation={[0, a, 0]}>
                <mesh position={[0, 0.34, 0.36]} castShadow>
                  <coneGeometry args={[0.11, 0.24, 4]} />
                  <meshStandardMaterial
                    color={candy.crownGold}
                    emissive={candy.gold}
                    emissiveIntensity={0.45}
                    metalness={0.76}
                    roughness={0.2}
                  />
                </mesh>
                <mesh position={[0, 0.12, 0.4]}>
                  <octahedronGeometry args={[0.065, 0]} />
                  <meshStandardMaterial
                    color={candy.crownGem}
                    emissive={candy.crownGem}
                    emissiveIntensity={0.65}
                    roughness={0.15}
                  />
                </mesh>
              </group>
            )
          })}
          {/* Floating glowing star finial */}
          <mesh position={[0, 0.56, 0]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color={candy.goldBright}
              emissive={candy.gold}
              emissiveIntensity={1.1}
              metalness={0.5}
              roughness={0.18}
            />
          </mesh>
        </group>
      )}
    </group>
  )
}
