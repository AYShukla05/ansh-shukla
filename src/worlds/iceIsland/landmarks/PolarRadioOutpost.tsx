import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { districts } from '../districtLayout'
import { getTerrainHeight } from '../terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from '../structureColliders'
import { createArcticSignTexture } from '../proceduralTextures'
import {
  BoardwalkDeck,
  BoulderCluster,
  ExpeditionPennants,
  SupplyGearCluster,
  TussockClump,
  WarmLanternPost,
} from '../arcticKit'
import { useGameStore } from '../../../store/useGameStore'
import { ice } from '../palette'

const D = districts.find((d) => d.id === 'contact')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)

/**
 * Contact Landmark: Macquarie / Scott Base Polar Radio Outpost —
 * weathered corrugated-and-timber research station raised on stilts above snowdrifts,
 * timber entry ramp, bright red Polar Postbox, antenna mast with blinking red beacon,
 * and a sweeping lattice-framed parabolic dish tracking the Aurora Australis.
 */
export function PolarRadioOutpost() {
  const dishPivotRef = useRef<Group>(null)
  const beaconRef = useRef<Mesh>(null)
  const roofBeaconRef = useRef<Mesh>(null)
  const visited = useGameStore((s) => s.visitedSectionIds.includes('contact'))

  const signTex = useMemo(() => createArcticSignTexture('CONTACT POST', { accent: ice.scarfRed }), [])

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, 7.0)
    return () => unregisterStructureCollider(id)
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (dishPivotRef.current) {
      dishPivotRef.current.rotation.y = Math.sin(t * 0.42) * 0.55
    }
    const pulse = 1.0 + Math.sin(t * 3.8) * 0.75
    if (beaconRef.current) {
      const mat = beaconRef.current.material as { emissiveIntensity?: number }
      if (mat) mat.emissiveIntensity = pulse
    }
    if (roofBeaconRef.current) {
      const mat = roofBeaconRef.current.material as { emissiveIntensity?: number }
      if (mat) mat.emissiveIntensity = 1.1 + Math.cos(t * 4.2) * 0.9
    }
  })

  return (
    <group position={[CX, GROUND, CZ]} rotation={[0, 0.35, 0]}>
      {/* Raised Antarctic Research Station Stilts */}
      {[
        [-5.2, -3.8],
        [5.2, -3.8],
        [-5.2, 3.8],
        [5.2, 3.8],
        [0, -3.8],
        [0, 3.8],
      ].map(([sx, sz], idx) => (
        <mesh key={idx} position={[sx, 0.65, sz]} castShadow>
          <cylinderGeometry args={[0.24, 0.3, 1.5, 8]} />
          <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
        </mesh>
      ))}

      {/* Elevated Timber Deck Platform & Entry Ramp */}
      <BoardwalkDeck position={[0, 1.15, 0]} width={11.8} length={9.0} planks={10} />
      <group position={[-1.8, 0.55, 6.2]} rotation={[-0.28, 0, 0]}>
        <BoardwalkDeck position={[0, 0, 0]} width={3.0} length={4.2} planks={6} posts={false} />
      </group>

      {/* Insulated Station Cabin */}
      <mesh position={[-1.8, 3.35, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[6.5, 3.7, 5.7]} />
        <meshStandardMaterial color={ice.timberWarm} roughness={0.82} />
      </mesh>
      {/* Corrugated metal accent siding */}
      <mesh position={[-1.8, 3.35, 2.48]}>
        <boxGeometry args={[6.1, 3.3, 0.1]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.62} metalness={0.35} />
      </mesh>

      {/* Sloped roof + snow cap */}
      <mesh position={[-1.8, 5.45, -0.4]} rotation={[0.14, 0, 0]} castShadow>
        <boxGeometry args={[7.4, 0.38, 6.8]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.65} metalness={0.35} />
      </mesh>
      <mesh position={[-1.8, 5.75, -0.4]} rotation={[0.14, 0, 0]} receiveShadow>
        <boxGeometry args={[7.3, 0.3, 6.6]} />
        <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
      </mesh>

      {/* Roof weather whip antenna + blinking red beacon */}
      <group position={[-4.2, 5.9, -1.8]}>
        <mesh position={[0, 1.6, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.08, 3.2, 6]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh ref={roofBeaconRef} position={[0, 3.25, 0]}>
          <sphereGeometry args={[0.18, 10, 8]} />
          <meshStandardMaterial color={ice.beaconRed} emissive={ice.beaconRed} emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* Glowing warm cabin windows & door */}
      <mesh position={[-2.4, 3.4, 2.55]}>
        <boxGeometry args={[2.3, 1.4, 0.16]} />
        <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0.4, 3.0, 2.55]}>
        <boxGeometry args={[1.1, 2.2, 0.16]} />
        <meshStandardMaterial color={ice.scarfRed} roughness={0.55} />
      </mesh>

      {/* Bright Red Antarctic Postbox on veranda */}
      <group position={[2.4, 1.5, 3.2]}>
        <mesh position={[0, 0.75, 0]} castShadow>
          <boxGeometry args={[0.28, 1.5, 0.28]} />
          <meshStandardMaterial color={ice.timberDark} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.65, 0]} castShadow>
          <boxGeometry args={[0.96, 1.1, 1.28]} />
          <meshStandardMaterial color={ice.scarfRed} roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.24, 0]}>
          <boxGeometry args={[1.02, 0.18, 1.34]} />
          <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
        </mesh>
      </group>

      {/* Sweeping Lattice-Supported Parabolic Radio Dish aimed at Aurora Australis */}
      <group position={[3.5, 1.5, -1.2]}>
        <mesh position={[0, 1.9, 0]} castShadow>
          <cylinderGeometry args={[0.4, 0.62, 3.8, 10]} />
          <meshStandardMaterial color={ice.graniteFrost} metalness={0.45} roughness={0.5} />
        </mesh>
        <group ref={dishPivotRef} position={[0, 4.0, 0]}>
          <group rotation={[-0.75, 0, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[2.75, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.32} metalness={0.45} side={2} />
            </mesh>
            {/* Three tripod feed-horn struts */}
            {[0, 2.09, 4.18].map((a, idx) => (
              <mesh
                key={idx}
                position={[Math.cos(a) * 0.9, 1.7, Math.sin(a) * 0.9]}
                rotation={[Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42]}
              >
                <cylinderGeometry args={[0.05, 0.06, 2.8, 6]} />
                <meshStandardMaterial color={ice.basaltDark} metalness={0.6} roughness={0.35} />
              </mesh>
            ))}
            <mesh ref={beaconRef} position={[0, 3.1, 0]}>
              <sphereGeometry args={[0.25, 12, 10]} />
              <meshStandardMaterial
                color={visited ? ice.auroraEmerald : ice.auroraCyan}
                emissive={visited ? ice.auroraEmerald : ice.auroraCyan}
                emissiveIntensity={visited ? 2.1 : 1.6}
              />
            </mesh>
          </group>
        </group>
      </group>

      {/* Outpost Plaque & Expedition Props */}
      <group position={[0, 1.55, 4.4]}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <boxGeometry args={[4.5, 1.2, 0.22]} />
          <meshStandardMaterial map={signTex} roughness={0.35} />
        </mesh>
      </group>
      <SupplyGearCluster position={[4.2, 1.5, 1.8]} rotation={0.5} />
      <WarmLanternPost position={[-4.8, 0, 5.6]} rotation={0.6} />
      <WarmLanternPost position={[3.8, 0, 5.6]} rotation={2.4} />
      <ExpeditionPennants from={[-4.8, 2.8, 5.6]} to={[3.8, 2.8, 5.6]} count={8} />
      <BoulderCluster position={[7.2, 0, -2.5]} scale={1.2} seed={27} />
      <TussockClump position={[-6.8, 0, -3.0]} scale={1.25} />

      <pointLight
        position={[-1.8, 4.0, 4.4]}
        color={ice.warmHearth}
        intensity={visited ? 28 : 20}
        distance={34}
        decay={2}
      />
    </group>
  )
}
