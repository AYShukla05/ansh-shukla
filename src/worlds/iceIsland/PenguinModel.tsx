import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { penguinState } from './penguinState'
import { useIceShowcaseStore } from './iceShowcaseState'
import { ice } from './palette'

/**
 * Stylized chunky Emperor penguin carrying a bundled-up polar explorer.
 * Smoothly pitches onto its belly when `penguinState.slideAmount` rises,
 * spreads flippers for balance, waddles while walking, and flutters its scarf.
 */
export function PenguinModel() {
  const auroraRush = useIceShowcaseStore((s) => s.auroraRush)
  const pivotRef = useRef<Group>(null)
  const leftFlipperRef = useRef<Group>(null)
  const rightFlipperRef = useRef<Group>(null)
  const leftFootRef = useRef<Group>(null)
  const rightFootRef = useRef<Group>(null)
  const scarfTailRef = useRef<Group>(null)
  const explorerRef = useRef<Group>(null)
  const crownRef = useRef<Group>(null)
  const walkPhase = useRef(0)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const speedNorm = Math.min(1.3, penguinState.speed / 24)
    const slide = penguinState.slideAmount
    const swim = penguinState.swimAmount

    walkPhase.current += dt * (4.5 + speedNorm * 10.5)
    const step = Math.sin(walkPhase.current)
    const moveFactor = Math.min(1, penguinState.speed / 3)

    if (pivotRef.current) {
      // Pitch forward ~82deg onto the white belly while sliding or swimming, plus subtle flight arc pitch
      const airPitch = penguinState.airborne ? Math.max(-0.28, Math.min(0.28, -penguinState.vy * 0.032)) : 0
      const bellyPitch = Math.max(slide, swim * 0.85) * 1.42 + airPitch
      const waddleRoll = step * 0.13 * moveFactor * (1 - slide)
      const strideBob = Math.abs(step) * 0.12 * moveFactor * (1 - slide) + Math.sin(t * 3.5) * 0.08 * swim
      pivotRef.current.rotation.x = bellyPitch
      pivotRef.current.rotation.z = waddleRoll
      // Drop pivot height when belly-sliding so the belly rests smoothly on the ice
      pivotRef.current.position.y = 0.85 - slide * 0.34 + strideBob
    }

    if (leftFlipperRef.current && rightFlipperRef.current) {
      const emote = penguinState.emoteTimer > 0 ? 1 : 0
      const flap = emote ? Math.sin(t * 24) * 0.48 : Math.sin(t * 8.5) * 0.28 * moveFactor
      const spread = 0.32 + slide * 0.72 + swim * 0.45 + (penguinState.airborne ? 0.34 : 0) + emote * 0.42
      leftFlipperRef.current.rotation.z = spread + flap
      rightFlipperRef.current.rotation.z = -spread - flap
      leftFlipperRef.current.rotation.x = -slide * 0.4
      rightFlipperRef.current.rotation.x = -slide * 0.4
    }

    if (leftFootRef.current && rightFootRef.current) {
      const kick = step * 0.55 * moveFactor * (1 - slide * 0.7)
      leftFootRef.current.rotation.x = kick + slide * 0.9
      rightFootRef.current.rotation.x = -kick + slide * 0.9
    }

    if (explorerRef.current) {
      // Explorer leans forward slightly to keep upright relative to the diving penguin
      explorerRef.current.rotation.x = -slide * 0.55
      explorerRef.current.position.y = 1.05 - slide * 0.15
    }

    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x = 0.25 + speedNorm * 0.65 + Math.sin(t * 14) * 0.15 * (0.3 + speedNorm)
      scarfTailRef.current.rotation.y = Math.cos(t * 11) * 0.18 * (0.2 + speedNorm)
    }

    if (crownRef.current) {
      crownRef.current.rotation.y = t * 1.45
      crownRef.current.position.y = 1.48 + Math.sin(t * 2.8) * 0.06
    }
  })

  return (
    <group>
      <group ref={pivotRef} position={[0, 0.85, 0]}>
        {/* Penguin plump torso */}
        <mesh position={[0, 0.25, 0]} scale={[1.05, 1.32, 0.98]} castShadow>
          <sphereGeometry args={[0.92, 20, 16]} />
          <meshStandardMaterial color={ice.penguinCoat} roughness={0.62} />
        </mesh>

        {/* Cream-white belly shield (gleams during belly-slide) */}
        <mesh position={[0, 0.2, 0.24]} scale={[0.88, 1.15, 0.84]} castShadow>
          <sphereGeometry args={[0.88, 18, 14]} />
          <meshStandardMaterial color={ice.penguinBelly} roughness={0.28} metalness={0.05} />
        </mesh>

        {/* Penguin head */}
        <mesh position={[0, 1.36, 0.08]} castShadow>
          <sphereGeometry args={[0.64, 18, 14]} />
          <meshStandardMaterial color={ice.penguinCoat} roughness={0.6} />
        </mesh>

        {/* Cheek patches */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.34, 1.28, 0.42]} scale={[0.7, 0.85, 0.5]}>
            <sphereGeometry args={[0.25, 10, 10]} />
            <meshStandardMaterial color={ice.penguinBelly} roughness={0.5} />
          </mesh>
        ))}

        {/* Eyes */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.24, 1.44, 0.55]}>
            <sphereGeometry args={[0.085, 10, 10]} />
            <meshStandardMaterial color="#0b1120" roughness={0.2} />
          </mesh>
        ))}

        {/* Golden-amber beak */}
        <mesh position={[0, 1.34, 0.72]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.16, 0.42, 8]} />
          <meshStandardMaterial color={ice.penguinBeak} roughness={0.4} />
        </mesh>

        {/* Short tail */}
        <mesh position={[0, -0.58, -0.78]} rotation={[-0.7, 0, 0]} castShadow>
          <coneGeometry args={[0.24, 0.56, 8]} />
          <meshStandardMaterial color={ice.penguinCoat} roughness={0.65} />
        </mesh>

        {/* Left & Right Flippers */}
        <group ref={leftFlipperRef} position={[0.86, 0.55, 0.04]}>
          <mesh position={[0.14, -0.42, 0]} scale={[0.28, 0.92, 0.46]} castShadow>
            <sphereGeometry args={[0.62, 12, 10]} />
            <meshStandardMaterial color={ice.penguinCoat} roughness={0.58} />
          </mesh>
        </group>
        <group ref={rightFlipperRef} position={[-0.86, 0.55, 0.04]}>
          <mesh position={[-0.14, -0.42, 0]} scale={[0.28, 0.92, 0.46]} castShadow>
            <sphereGeometry args={[0.62, 12, 10]} />
            <meshStandardMaterial color={ice.penguinCoat} roughness={0.58} />
          </mesh>
        </group>

        {/* Left & Right Feet */}
        <group ref={leftFootRef} position={[0.36, -0.78, 0.1]}>
          <mesh position={[0, -0.08, 0.16]} scale={[1.1, 0.4, 1.65]} castShadow>
            <boxGeometry args={[0.32, 0.22, 0.34]} />
            <meshStandardMaterial color={ice.penguinBeak} roughness={0.5} />
          </mesh>
        </group>
        <group ref={rightFootRef} position={[-0.36, -0.78, 0.1]}>
          <mesh position={[0, -0.08, 0.16]} scale={[1.1, 0.4, 1.65]} castShadow>
            <boxGeometry args={[0.32, 0.22, 0.34]} />
            <meshStandardMaterial color={ice.penguinBeak} roughness={0.5} />
          </mesh>
        </group>

        {/* Tiny Winter Explorer perched behind the penguin's shoulders */}
        <group ref={explorerRef} position={[0, 1.05, -0.34]}>
          {/* Teal parka */}
          <mesh position={[0, 0.28, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.38, 0.62, 12]} />
            <meshStandardMaterial color={ice.parkaTeal} roughness={0.78} />
          </mesh>
          {/* Explorer head */}
          <mesh position={[0, 0.74, 0.02]} castShadow>
            <sphereGeometry args={[0.26, 14, 12]} />
            <meshStandardMaterial color="#f5d0b5" roughness={0.65} />
          </mesh>
          {/* Knit beanie + pom-pom */}
          <mesh position={[0, 0.85, 0]} castShadow>
            <sphereGeometry args={[0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={ice.scarfRed} roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color={ice.penguinBelly} roughness={0.9} />
          </mesh>
          {/* Cyan snow goggles */}
          <mesh position={[0, 0.78, 0.21]}>
            <boxGeometry args={[0.34, 0.11, 0.12]} />
            <meshStandardMaterial
              color={ice.goggleCyan}
              emissive={ice.goggleCyan}
              emissiveIntensity={0.35}
              roughness={0.2}
              metalness={0.3}
            />
          </mesh>
          {/* Red knit scarf collar + wind-trailing tail */}
          <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.075, 8, 16]} />
            <meshStandardMaterial color={ice.scarfRed} roughness={0.85} />
          </mesh>
          <group ref={scarfTailRef} position={[0.14, 0.54, -0.22]}>
            <mesh position={[0, -0.22, -0.18]} rotation={[0.5, 0, 0]} castShadow>
              <boxGeometry args={[0.14, 0.52, 0.05]} />
              <meshStandardMaterial color={ice.scarfRed} roughness={0.85} />
            </mesh>
          </group>
          {/* Warm miniature camp lantern clipped to explorer pack */}
          <mesh position={[0, 0.34, -0.35]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial
              color={ice.warmHearth}
              emissive={ice.warmEmber}
              emissiveIntensity={1.4}
              roughness={0.3}
            />
          </mesh>
          {/* Orbiting Aurora Halo Crown unlocked at 5/5 Aurora Shards */}
          {auroraRush && (
            <group ref={crownRef} position={[0, 1.48, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.36, 0.036, 8, 24]} />
                <meshStandardMaterial
                  color={ice.auroraEmerald}
                  emissive={ice.auroraEmerald}
                  emissiveIntensity={1.6}
                  roughness={0.2}
                />
              </mesh>
              {[0, 1, 2].map((i) => {
                const a = (i / 3) * Math.PI * 2
                return (
                  <mesh key={i} position={[Math.cos(a) * 0.36, 0.06, Math.sin(a) * 0.36]}>
                    <octahedronGeometry args={[0.07, 0]} />
                    <meshStandardMaterial
                      color={ice.auroraCyan}
                      emissive={ice.auroraCyan}
                      emissiveIntensity={1.7}
                    />
                  </mesh>
                )
              })}
            </group>
          )}
        </group>
      </group>
    </group>
  )
}
