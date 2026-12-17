import { useEffect, useMemo } from 'react'
import { districts } from '../districtLayout'
import { getTerrainHeight } from '../terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from '../structureColliders'
import { createArcticSignTexture } from '../proceduralTextures'
import { BoulderCluster, TussockClump, WarmLanternPost } from '../arcticKit'
import { useGameStore } from '../../../store/useGameStore'
import { ice } from '../palette'

const D = districts.find((d) => d.id === 'education')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)

const STONES = Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI * 2 + 0.25
  const r = 9.4
  return {
    x: Math.cos(a) * r,
    z: Math.sin(a) * r,
    yaw: -a + Math.PI / 2,
    h: 6.8 + (i % 3) * 1.4,
    tilt: (i % 2 === 0 ? 1 : -1) * 0.05,
  }
})

/**
 * Education & Achievements Landmark: Southern Cross Megalithic Ring —
 * flagstone henge with copper solstice dial inlay, 7 snow-capped schist monoliths,
 * two bridged stone lintel archways, and a central upright Glacial Ice Obelisk.
 */
export function StoneCircle() {
  const visited = useGameStore((s) => s.visitedSectionIds.includes('education'))
  const signTex = useMemo(() => createArcticSignTexture('EDUCATION', { accent: ice.auroraViolet }), [])

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, 3.8)
    return () => unregisterStructureCollider(id)
  }, [])

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* Raised circular schist flagstone terrace */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[11.2, 11.8, 0.36, 20]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.31, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.4, 5.7, 28]} />
        <meshStandardMaterial color={ice.copper} metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Central stepped basalt & copper solstice sundial altar */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.8, 3.5, 1.35, 8]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.86} />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <cylinderGeometry args={[2.15, 2.3, 0.22, 8]} />
        <meshStandardMaterial color={ice.copper} metalness={0.72} roughness={0.32} />
      </mesh>

      {/* Upright Carved Blue-Ice Obelisk & Copper Collar */}
      <group position={[0, 1.56, 0]}>
        <mesh position={[0, 2.35, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.92, 4.7, 4]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            emissive="#38bdf8"
            emissiveIntensity={visited ? 0.85 : 0.28}
            roughness={0.14}
            clearcoat={1}
            transparent
            opacity={0.9}
          />
        </mesh>
        <mesh position={[0, 4.95, 0]} castShadow>
          <coneGeometry args={[0.38, 0.72, 4]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            emissive="#c084fc"
            emissiveIntensity={visited ? 1.25 : 0.45}
            roughness={0.12}
            clearcoat={1}
          />
        </mesh>
        {/* Flanking warm torch braziers around altar */}
        {[0, Math.PI * 0.66, Math.PI * 1.33].map((a, idx) => (
          <group key={idx} position={[Math.cos(a) * 2.1, 0.05, Math.sin(a) * 2.1]}>
            <mesh position={[0, 0.32, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.14, 0.55, 8]} />
              <meshStandardMaterial color={ice.basaltMid} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <coneGeometry args={[0.2, 0.44, 6]} />
              <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.65} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 7 Rugged Snow-Capped Schist Monolith Stones */}
      {STONES.map((s, i) => (
        <group key={i} position={[s.x, 0.2, s.z]} rotation={[s.tilt, s.yaw, 0]}>
          <mesh position={[0, s.h / 2 - 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, s.h, 1.25]} />
            <meshStandardMaterial color={i % 2 === 0 ? ice.schistLight : ice.basaltMid} roughness={0.9} />
          </mesh>
          {/* Snow crown on monolith top */}
          <mesh position={[0, s.h - 0.1, 0]} receiveShadow>
            <boxGeometry args={[2.26, 0.36, 1.3]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
          </mesh>
          {/* Glowing carved rune band facing inward */}
          <mesh position={[0, s.h * 0.56, 0.65]}>
            <boxGeometry args={[0.34, s.h * 0.48, 0.1]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? ice.auroraEmerald : ice.auroraCyan}
              emissive={i % 2 === 0 ? ice.auroraEmerald : ice.auroraCyan}
              emissiveIntensity={visited ? 2.2 : 1.45}
            />
          </mesh>
        </group>
      ))}

      {/* Stonehenge-style Horizontal Lintel Archways bridging two pillar pairs */}
      {[
        [STONES[0], STONES[1]],
        [STONES[3], STONES[4]],
      ].map(([a, b], idx) => {
        const mx = (a.x + b.x) / 2
        const mz = (a.z + b.z) / 2
        const span = Math.hypot(b.x - a.x, b.z - a.z) + 1.8
        const yaw = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2
        const h = Math.min(a.h, b.h)
        return (
          <group key={idx} position={[mx, h + 0.35, mz]} rotation={[0, yaw, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[span, 1.1, 1.5]} />
              <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.62, 0]}>
              <boxGeometry args={[span * 0.96, 0.3, 1.54]} />
              <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
            </mesh>
          </group>
        )
      })}

      {/* Tussock tufts & perimeter boulders */}
      <TussockClump position={[6.8, 0.25, 6.2]} scale={1.25} />
      <TussockClump position={[-7.5, 0.25, 4.5]} scale={1.15} />
      <BoulderCluster position={[11.2, 0, -4.5]} scale={1.15} seed={23} />
      <WarmLanternPost position={[-4.5, 0.25, -8.8]} rotation={-0.6} />

      {/* Signpost facing southwest snow trail */}
      <group position={[-6.8, 0, -8.2]} rotation={[0, -2.4, 0]}>
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 3.0, 8]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.7, 0.1]} castShadow>
          <boxGeometry args={[4.4, 1.15, 0.22]} />
          <meshStandardMaterial map={signTex} roughness={0.35} />
        </mesh>
      </group>

      <pointLight
        position={[0, 5.2, 0]}
        color={visited ? ice.auroraViolet : ice.auroraEmerald}
        intensity={visited ? 32 : 24}
        distance={42}
        decay={2}
      />
    </group>
  )
}
