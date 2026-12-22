import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group } from 'three'
import { getSoftShadowTexture } from './IndianRides'
import { royal } from './palette'
import { getRoyalTextures } from './proceduralTextures'

interface ElephantModelProps {
  walkPhaseRef: React.RefObject<number>
  speedRef: React.RefObject<number>
  saluteRef: React.RefObject<number>
  blessed?: boolean
}

/** Multi-part sculpted & decorated Royal Indian Elephant wearing an embroidered
 *  crimson-and-gold jhol caparison, gold anklets, tusk caps, forehead tilak,
 *  and an ornate gilded howdah carrying the royal rider silhouette. */
export function ElephantModel({ walkPhaseRef, speedRef, saluteRef, blessed = false }: ElephantModelProps) {
  const bodyRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const earLRef = useRef<Group>(null)
  const earRRef = useRef<Group>(null)
  const trunk1Ref = useRef<Group>(null)
  const trunk2Ref = useRef<Group>(null)
  const trunk3Ref = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const legFLRef = useRef<Group>(null)
  const legFRRef = useRef<Group>(null)
  const legBLRef = useRef<Group>(null)
  const legBRRef = useRef<Group>(null)
  const haloRef = useRef<Group>(null)

  const textures = useMemo(() => getRoyalTextures(), [])
  const shadowTex = useMemo(() => getSoftShadowTexture(), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const phase = walkPhaseRef.current ?? 0
    const spd = Math.min(1, (speedRef.current ?? 0) / 15)
    const salute = saluteRef.current ?? 0
    const saluteLift = salute > 0 ? Math.sin(Math.min(1, salute / 1.65) * Math.PI) : 0

    // Heavy, dignified stride gait
    const swing = 0.29 * spd
    if (legFLRef.current) legFLRef.current.rotation.x = Math.sin(phase) * swing
    if (legBRRef.current) legBRRef.current.rotation.x = Math.sin(phase + 0.15) * swing
    if (legFRRef.current) legFRRef.current.rotation.x = Math.sin(phase + Math.PI) * swing
    if (legBLRef.current) legBLRef.current.rotation.x = Math.sin(phase + Math.PI + 0.15) * swing

    // Subtle weighty body sway & breathing bob
    if (bodyRef.current) {
      bodyRef.current.position.y = 1.98 + Math.abs(Math.cos(phase)) * 0.11 * spd + Math.sin(t * 1.6) * 0.025
      bodyRef.current.rotation.z = Math.sin(phase) * 0.028 * spd
      bodyRef.current.rotation.x = Math.sin(phase * 2) * 0.016 * spd - saluteLift * 0.04
    }

    // Head nod & ear flapping
    if (headRef.current) {
      headRef.current.rotation.x = Math.sin(phase * 2) * 0.03 * spd - saluteLift * 0.22
      headRef.current.rotation.y = Math.sin(t * 0.7) * 0.06 * (1 - spd * 0.6)
    }
    const earFlap = 0.22 + Math.sin(t * 2.1) * 0.09 + saluteLift * 0.24
    if (earLRef.current) earLRef.current.rotation.y = -earFlap
    if (earRRef.current) earRRef.current.rotation.y = earFlap

    // Articulated trunk sway & high salute curl
    if (trunk1Ref.current) trunk1Ref.current.rotation.x = 0.16 + Math.sin(t * 1.5) * 0.06 - saluteLift * 1.05
    if (trunk2Ref.current) trunk2Ref.current.rotation.x = 0.2 + Math.sin(t * 1.5 - 0.5) * 0.08 - saluteLift * 0.55
    if (trunk3Ref.current) trunk3Ref.current.rotation.x = 0.24 + Math.sin(t * 1.5 - 1.0) * 0.1 - saluteLift * 0.45

    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * 2.4) * 0.12
    }
    if (haloRef.current) {
      haloRef.current.rotation.y = t * 0.65
    }
  })

  return (
    <group name="royal-elephant">
      {/* Soft radial contact shadow blended cleanly into marble, sand, or grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[5.2, 5.6]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* Main articulated body group */}
      <group ref={bodyRef} position={[0, 1.98, 0]}>
        {/* Barrel torso */}
        <mesh castShadow receiveShadow scale={[1.06, 1.02, 1.38]}>
          <sphereGeometry args={[1.18, 22, 18]} />
          <meshStandardMaterial color={royal.elephantSkin} roughness={0.86} metalness={0.04} />
        </mesh>

        {/* Rounded shoulders */}
        <mesh castShadow position={[0, 0.14, 0.78]} scale={[1.0, 1.04, 0.9]}>
          <sphereGeometry args={[0.96, 18, 16]} />
          <meshStandardMaterial color={royal.elephantLight} roughness={0.84} metalness={0.04} />
        </mesh>

        {/* Rounded hindquarters */}
        <mesh castShadow position={[0, -0.02, -0.88]} scale={[0.98, 0.98, 0.92]}>
          <sphereGeometry args={[0.94, 18, 16]} />
          <meshStandardMaterial color={royal.elephantSkin} roughness={0.84} metalness={0.04} />
        </mesh>
        {/* Rear ceremonial crimson-and-gold crupper band & medallion visible from follow camera */}
        <mesh position={[0, 0.08, -1.48]} rotation={[0.35, 0, 0]}>
          <torusGeometry args={[0.64, 0.055, 8, 22, Math.PI]} />
          <meshStandardMaterial color={royal.crimsonSilk} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.16, -1.72]}>
          <cylinderGeometry args={[0.18, 0.18, 0.08, 14]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.18} />
        </mesh>

        {/* Embroidered crimson-and-gold royal caparison (jhol) */}
        <mesh castShadow position={[0, 0.24, -0.06]} scale={[1.09, 0.98, 1.24]}>
          <cylinderGeometry args={[1.04, 1.18, 1.05, 22, 1, true, Math.PI * 0.12, Math.PI * 0.76]} />
          <meshStandardMaterial map={textures.brocade} roughness={0.58} metalness={0.18} />
        </mesh>
        <mesh castShadow position={[0, 0.24, -0.06]} scale={[1.09, 0.98, 1.24]}>
          <cylinderGeometry args={[1.04, 1.18, 1.05, 22, 1, true, -Math.PI * 0.88, Math.PI * 0.76]} />
          <meshStandardMaterial map={textures.brocade} roughness={0.58} metalness={0.18} />
        </mesh>
        {/* Top blanket saddle pad */}
        <mesh castShadow position={[0, 0.98, -0.04]} scale={[1.02, 0.22, 1.05]}>
          <boxGeometry args={[1.72, 1.0, 1.85]} />
          <meshStandardMaterial map={textures.brocade} roughness={0.55} metalness={0.22} />
        </mesh>
        {/* Gold trim fringe bars on both flanks */}
        {[-1.12, 1.12].map((sx) => (
          <mesh key={sx} position={[sx, -0.26, -0.06]}>
            <boxGeometry args={[0.08, 0.12, 2.05]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.82} roughness={0.24} />
          </mesh>
        ))}

        {/* Chest harness strap with gold bell */}
        <mesh position={[0, -0.04, 1.32]} rotation={[0.18, 0, 0]}>
          <torusGeometry args={[0.68, 0.045, 8, 22, Math.PI]} />
          <meshStandardMaterial color={royal.crimsonSilk} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.52, 1.56]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.18} />
        </mesh>

        {/* Ornate Gilded Howdah & Rider */}
        <group position={[0, 1.12, -0.06]}>
          {/* Carved teak & gold base box */}
          <mesh castShadow>
            <boxGeometry args={[1.28, 0.34, 1.48]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.5} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <boxGeometry args={[1.38, 0.09, 1.58]} />
            <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.24} />
          </mesh>
          {/* Corner brass posts */}
          {[
            [-0.56, 0.72, -0.62],
            [0.56, 0.72, -0.62],
            [-0.56, 0.72, 0.62],
            [0.56, 0.72, 0.62],
          ].map(([px, py, pz], idx) => (
            <mesh key={idx} castShadow position={[px, py, pz]}>
              <cylinderGeometry args={[0.045, 0.055, 1.15, 10]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
            </mesh>
          ))}
          {/* Scalloped canopy roof & gold finial */}
          <mesh castShadow position={[0, 1.32, 0]}>
            <cylinderGeometry args={[0.25, 0.92, 0.34, 8]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.48} metalness={0.18} />
          </mesh>
          <mesh position={[0, 1.17, 0]}>
            <boxGeometry args={[1.36, 0.08, 1.46]} />
            <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0, 1.56, 0]}>
            <sphereGeometry args={[0.13, 12, 10]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
          <mesh position={[0, 1.72, 0]}>
            <coneGeometry args={[0.05, 0.24, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
          {/* Swaying golden howdah silk tassel bells */}
          {[
            [-0.58, 1.02, -0.64],
            [0.58, 1.02, -0.64],
            [-0.58, 1.02, 0.64],
            [0.58, 1.02, 0.64],
          ].map(([bx, by, bz], bi) => (
            <mesh key={bi} position={[bx, by, bz]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.16} />
            </mesh>
          ))}
          {/* Festive marigold garland draped over front mahout rail */}
          <mesh position={[0, 0.34, 0.78]} rotation={[0.45, 0, 0]}>
            <torusGeometry args={[0.62, 0.085, 7, 18, Math.PI]} />
            <meshStandardMaterial color={royal.marigold} roughness={0.62} />
          </mesh>

          {/* Stylized royal rider inside the howdah */}
          <group position={[0, 0.24, 0.08]}>
            <mesh castShadow position={[0, 0.22, 0]}>
              <cylinderGeometry args={[0.2, 0.28, 0.56, 12]} />
              <meshStandardMaterial color={royal.saffronSilk} roughness={0.62} />
            </mesh>
            {/* Shoulder stole */}
            <mesh position={[0, 0.34, 0.14]} rotation={[0.22, 0, 0]}>
              <boxGeometry args={[0.42, 0.24, 0.1]} />
              <meshStandardMaterial color={royal.marble} roughness={0.6} />
            </mesh>
            {/* Head */}
            <mesh castShadow position={[0, 0.62, 0]}>
              <sphereGeometry args={[0.17, 12, 10]} />
              <meshStandardMaterial color="#8d5524" roughness={0.75} />
            </mesh>
            {/* Royal turban */}
            <mesh castShadow position={[0, 0.72, -0.02]}>
              <sphereGeometry args={[0.2, 14, 10]} />
              <meshStandardMaterial color={royal.crimsonSilk} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.78, 0.18]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
            </mesh>
          </group>

          {/* Golden halo blessing earned after collecting all 5 Royal Lotuses */}
          {blessed && (
            <group ref={haloRef} position={[0, 1.38, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.18, 0.032, 8, 36]} />
                <meshStandardMaterial
                  color={royal.goldBright}
                  emissive={royal.gold}
                  emissiveIntensity={1.1}
                  roughness={0.2}
                />
              </mesh>
            </group>
          )}
        </group>

        {/* Head, Painted Ears, Tusks & Articulated Trunk */}
        <group ref={headRef} position={[0, 0.36, 1.62]}>
          <mesh castShadow receiveShadow scale={[1.0, 1.08, 0.98]}>
            <sphereGeometry args={[0.78, 20, 18]} />
            <meshStandardMaterial color={royal.elephantLight} roughness={0.82} metalness={0.04} />
          </mesh>
          {/* Twin Asian elephant forehead domes */}
          <mesh position={[-0.24, 0.44, 0.2]}>
            <sphereGeometry args={[0.38, 12, 12]} />
            <meshStandardMaterial color={royal.elephantLight} roughness={0.82} />
          </mesh>
          <mesh position={[0.24, 0.44, 0.2]}>
            <sphereGeometry args={[0.38, 12, 12]} />
            <meshStandardMaterial color={royal.elephantLight} roughness={0.82} />
          </mesh>
          {/* Ceremonial gold forehead headdress & crimson tilak */}
          <mesh position={[0, 0.38, 0.7]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.42, 0.16, 0.08]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.16, 0.76]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshStandardMaterial color="#dc2626" roughness={0.45} />
          </mesh>
          {/* Eyes */}
          {[-0.44, 0.44].map((ex) => (
            <mesh key={ex} position={[ex, 0.12, 0.58]}>
              <sphereGeometry args={[0.065, 8, 8]} />
              <meshStandardMaterial color="#1f1815" roughness={0.2} />
            </mesh>
          ))}

          {/* Left flapping ear with gold trim */}
          <group ref={earLRef} position={[0.68, 0.08, 0.04]}>
            <mesh castShadow position={[0.42, -0.06, -0.14]} scale={[0.92, 1.18, 0.16]}>
              <sphereGeometry args={[0.56, 14, 12]} />
              <meshStandardMaterial color={royal.elephantDark} roughness={0.86} />
            </mesh>
            <mesh position={[0.42, -0.06, -0.06]} scale={[0.64, 0.82, 0.08]}>
              <sphereGeometry args={[0.45, 12, 10]} />
              <meshStandardMaterial color={royal.marigold} roughness={0.55} />
            </mesh>
          </group>

          {/* Right flapping ear with gold trim */}
          <group ref={earRRef} position={[-0.68, 0.08, 0.04]}>
            <mesh castShadow position={[-0.42, -0.06, -0.14]} scale={[0.92, 1.18, 0.16]}>
              <sphereGeometry args={[0.56, 14, 12]} />
              <meshStandardMaterial color={royal.elephantDark} roughness={0.86} />
            </mesh>
            <mesh position={[-0.42, -0.06, -0.06]} scale={[0.64, 0.82, 0.08]}>
              <sphereGeometry args={[0.45, 12, 10]} />
              <meshStandardMaterial color={royal.marigold} roughness={0.55} />
            </mesh>
          </group>

          {/* Ivory Tusks with hammered gold caps */}
          {[-0.36, 0.36].map((tx) => (
            <group key={tx} position={[tx, -0.28, 0.56]} rotation={[1.18, tx > 0 ? 0.18 : -0.18, 0]}>
              <mesh castShadow position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.045, 0.1, 0.88, 10]} />
                <meshStandardMaterial color="#fbf5e8" roughness={0.34} metalness={0.04} />
              </mesh>
              <mesh position={[0, 0.78, 0]}>
                <cylinderGeometry args={[0.04, 0.062, 0.18, 10]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
              </mesh>
            </group>
          ))}

          {/* Articulated 3-segment trunk */}
          <group ref={trunk1Ref} position={[0, -0.16, 0.68]}>
            <mesh castShadow position={[0, -0.32, 0.04]}>
              <cylinderGeometry args={[0.24, 0.3, 0.68, 12]} />
              <meshStandardMaterial color={royal.elephantLight} roughness={0.85} />
            </mesh>
            <group ref={trunk2Ref} position={[0, -0.62, 0.06]}>
              <mesh castShadow position={[0, -0.3, 0.03]}>
                <cylinderGeometry args={[0.17, 0.24, 0.64, 12]} />
                <meshStandardMaterial color={royal.elephantSkin} roughness={0.85} />
              </mesh>
              {/* Gold decorative band on trunk */}
              <mesh position={[0, -0.18, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.21, 0.025, 8, 16]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
              </mesh>
              <group ref={trunk3Ref} position={[0, -0.58, 0.04]}>
                <mesh castShadow position={[0, -0.22, 0.02]}>
                  <cylinderGeometry args={[0.11, 0.17, 0.48, 10]} />
                  <meshStandardMaterial color={royal.elephantDark} roughness={0.86} />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* Tufted tail */}
        <group ref={tailRef} position={[0, 0.08, -1.78]}>
          <mesh position={[0, -0.42, -0.06]} rotation={[0.15, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.055, 0.88, 8]} />
            <meshStandardMaterial color={royal.elephantDark} roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.88, -0.12]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshStandardMaterial color="#2f292c" roughness={0.95} />
          </mesh>
        </group>

        {/* Four stout pillar legs grounded exactly to y = 0 with gold anklets */}
        {[
          { ref: legFLRef, x: 0.64, z: 0.78 },
          { ref: legFRRef, x: -0.64, z: 0.78 },
          { ref: legBLRef, x: 0.6, z: -0.78 },
          { ref: legBRRef, x: -0.6, z: -0.78 },
        ].map(({ ref, x, z }, idx) => (
          <group key={idx} ref={ref} position={[x, -0.34, z]}>
            <mesh castShadow receiveShadow position={[0, -0.8, 0]}>
              <cylinderGeometry args={[0.31, 0.34, 1.62, 12]} />
              <meshStandardMaterial color={royal.elephantSkin} roughness={0.88} />
            </mesh>
            {/* Foot pad */}
            <mesh castShadow position={[0, -1.56, 0]}>
              <cylinderGeometry args={[0.36, 0.39, 0.16, 12]} />
              <meshStandardMaterial color={royal.elephantDark} roughness={0.9} />
            </mesh>
            {/* Gold anklet ring */}
            <mesh position={[0, -1.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.34, 0.032, 8, 18]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
