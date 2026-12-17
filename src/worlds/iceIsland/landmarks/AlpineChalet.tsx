import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh } from 'three'
import { districts } from '../districtLayout'
import { getTerrainHeight } from '../terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from '../structureColliders'
import { createArcticSignTexture } from '../proceduralTextures'
import {
  BoardwalkDeck,
  BoulderCluster,
  ExpeditionPennants,
  IcicleFringe,
  SupplyGearCluster,
  TussockClump,
  WarmLanternPost,
} from '../arcticKit'
import { useGameStore } from '../../../store/useGameStore'
import { ice } from '../palette'

const D = districts.find((d) => d.id === 'experience')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)

const SMOKE_PUFFS = Array.from({ length: 6 }, (_, i) => ({
  phase: i / 6,
  speed: 0.22,
}))

/**
 * Experience Landmark: NZ Southern Alps Backcountry A-Frame Hut & Belly-Slide Chute —
 * raised stone plinth & wrap-around timber veranda, snow-laden pitched roof with
 * hanging icicle eaves, smoking mortared schist chimney, alpine ski rack, and
 * glowing Slide Gate launching straight into the Frozen Lagoon ice chute.
 */
export function AlpineChalet() {
  const smokeRefs = useRef<(Mesh | null)[]>([])
  const visited = useGameStore((s) => s.visitedSectionIds.includes('experience'))

  const signTex = useMemo(() => createArcticSignTexture('EXPERIENCE', { accent: ice.warmHearth }), [])
  const chuteTex = useMemo(() => createArcticSignTexture('BELLY SLIDE  ↓', { accent: ice.auroraEmerald }), [])

  useEffect(() => {
    const id = registerStructureCollider(CX + 2, CZ + 2, 7.6)
    return () => unregisterStructureCollider(id)
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < SMOKE_PUFFS.length; i++) {
      const m = smokeRefs.current[i]
      if (!m) continue
      const p = (t * SMOKE_PUFFS[i].speed + SMOKE_PUFFS[i].phase) % 1
      m.position.set(4.1 + Math.sin(t + i) * 0.4, 11.6 + p * 5.2, -1.8 + p * 1.2)
      const s = 0.45 + p * 0.85
      m.scale.setScalar(s)
    }
  })

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* Main A-Frame Alpine Hut */}
      <group position={[2.2, 0, 2.0]} rotation={[0, -0.45, 0]}>
        {/* Schist & stone foundation + front veranda deck */}
        <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.8, 1.6, 9.8]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
        </mesh>
        <BoardwalkDeck position={[0, 1.35, 6.2]} width={9.8} length={3.2} planks={5} />

        {/* Weathered timber lower cabin */}
        <mesh position={[0, 3.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.4, 4.0, 8.4]} />
          <meshStandardMaterial color={ice.timberWarm} roughness={0.84} />
        </mesh>

        {/* Steep A-Frame pitched roof + heavy snow eaves + hanging icicles */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 2.95, 7.3, 0]} rotation={[0, 0, -side * 0.84]} castShadow receiveShadow>
              <boxGeometry args={[8.6, 0.48, 10.6]} />
              <meshStandardMaterial color={ice.timberDark} roughness={0.86} />
            </mesh>
            <mesh position={[side * 3.0, 7.65, 0]} rotation={[0, 0, -side * 0.84]} receiveShadow>
              <boxGeometry args={[8.8, 0.4, 10.8]} />
              <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
            </mesh>
          </group>
        ))}
        <IcicleFringe width={9.6} position={[-6.0, 4.35, 0]} rotationY={Math.PI / 2} count={10} />
        <IcicleFringe width={9.6} position={[6.0, 4.35, 0]} rotationY={Math.PI / 2} count={10} />

        {/* Front gable wall + warm framed multi-pane windows */}
        <mesh position={[0, 6.9, 3.9]} rotation={[Math.PI / 4, 0, Math.PI / 4]} scale={[1, 1, 0.35]}>
          <boxGeometry args={[6.2, 6.2, 1]} />
          <meshStandardMaterial color={ice.timberWarm} roughness={0.82} />
        </mesh>
        <mesh position={[0, 5.2, 4.24]}>
          <boxGeometry args={[2.9, 2.2, 0.18]} />
          <meshStandardMaterial
            color={ice.warmHearth}
            emissive={ice.warmEmber}
            emissiveIntensity={visited ? 2.15 : 1.45}
          />
        </mesh>
        <mesh position={[0, 5.2, 4.32]}>
          <boxGeometry args={[0.14, 2.2, 0.12]} />
          <meshStandardMaterial color={ice.timberDark} />
        </mesh>
        {[-2.35, 2.35].map((wx, i) => (
          <mesh key={i} position={[wx, 2.9, 4.24]}>
            <boxGeometry args={[1.65, 1.55, 0.18]} />
            <meshStandardMaterial
              color={ice.warmHearth}
              emissive={ice.warmEmber}
              emissiveIntensity={visited ? 2.0 : 1.35}
            />
          </mesh>
        ))}

        {/* Stone chimney + firewood log pile */}
        <mesh position={[3.9, 6.5, -2.0]} castShadow>
          <boxGeometry args={[1.7, 9.8, 1.7]} />
          <meshStandardMaterial color={ice.graniteFrost} roughness={0.9} />
        </mesh>
        <SupplyGearCluster position={[5.6, 0, 2.5]} rotation={-0.3} />

        {/* Crossed backcountry skis & ice axe beside veranda */}
        {[-0.22, 0.22].map((tilt, i) => (
          <mesh key={i} position={[-3.8, 2.6, 4.55]} rotation={[0, 0, tilt]} castShadow>
            <boxGeometry args={[0.26, 3.3, 0.12]} />
            <meshStandardMaterial color={ice.scarfRed} roughness={0.5} />
          </mesh>
        ))}

        {/* Chalet Front Sign */}
        <mesh position={[0, 2.8, 7.6]} castShadow>
          <boxGeometry args={[4.5, 1.2, 0.22]} />
          <meshStandardMaterial map={signTex} roughness={0.35} />
        </mesh>

        <pointLight
          position={[0, 3.6, 6.6]}
          color={ice.warmHearth}
          intensity={visited ? 35 : 26}
          distance={40}
          decay={2}
        />
      </group>

      {SMOKE_PUFFS.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            smokeRefs.current[i] = el
          }}
        >
          <sphereGeometry args={[0.72, 8, 8]} />
          <meshBasicMaterial color="#e2e8f0" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      ))}

      {/* Belly-Slide Launch Gate & Warm Alpine Trail Lanterns */}
      <group position={[-4.5, 0, -11.0]} rotation={[0, -2.55, 0]}>
        {[-3.6, 3.6].map((px, idx) => (
          <group key={idx} position={[px, 0, 0]}>
            <mesh position={[0, 2.5, 0]} castShadow>
              <cylinderGeometry args={[0.34, 0.44, 5.0, 8]} />
              <meshStandardMaterial color={ice.timberDark} roughness={0.82} />
            </mesh>
            <mesh position={[0, 5.12, 0]}>
              <cylinderGeometry args={[0.26, 0.3, 0.42, 8]} />
              <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.4} />
            </mesh>
            <mesh position={[0, 5.42, 0]}>
              <coneGeometry args={[0.38, 0.24, 8]} />
              <meshStandardMaterial color={ice.copper} metalness={0.65} roughness={0.35} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 4.6, 0]} castShadow>
          <boxGeometry args={[7.8, 1.35, 0.36]} />
          <meshStandardMaterial map={chuteTex} roughness={0.35} />
        </mesh>
        <ExpeditionPennants from={[-3.6, 4.0, 0]} to={[3.6, 4.0, 0]} count={7} sag={0.45} />
        <pointLight position={[0, 4.2, 0.8]} color={ice.warmHearth} intensity={16} distance={26} decay={2} />
      </group>

      <WarmLanternPost position={[-4.2, 0, 7.6]} rotation={0.4} />
      <BoulderCluster position={[-6.8, 0, 4.5]} scale={1.2} seed={19} />
      <TussockClump position={[7.4, 0, -3.5]} scale={1.25} />
    </group>
  )
}
