import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { districts } from '../districtLayout'
import { getTerrainHeight } from '../terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from '../structureColliders'
import { createArcticSignTexture } from '../proceduralTextures'
import { BoulderCluster, SupplyGearCluster, TussockClump, WarmLanternPost } from '../arcticKit'
import { useGameStore } from '../../../store/useGameStore'
import { ice } from '../palette'

const D = districts.find((d) => d.id === 'skills')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)

const CRYSTALS = [
  { x: -4.8, z: -2.2, h: 8.2, r: 1.08, tilt: [0.18, 0.4, -0.22] as [number, number, number], col: ice.auroraCyan },
  { x: 4.7, z: -2.5, h: 7.4, r: 0.98, tilt: [-0.15, -0.3, 0.25] as [number, number, number], col: ice.auroraEmerald },
  { x: -3.4, z: 4.0, h: 5.8, r: 0.88, tilt: [0.22, 0.2, 0.18] as [number, number, number], col: ice.auroraViolet },
  { x: 3.8, z: 3.8, h: 6.2, r: 0.9, tilt: [-0.2, -0.25, -0.15] as [number, number, number], col: ice.auroraCyan },
  { x: 0.2, z: -5.4, h: 9.2, r: 1.2, tilt: [-0.22, 0.1, 0.06] as [number, number, number], col: ice.auroraEmerald },
  { x: -5.2, z: 1.2, h: 4.6, r: 0.72, tilt: [0.12, 0.5, 0.2] as [number, number, number], col: ice.auroraMagenta },
  { x: 5.2, z: 1.0, h: 4.8, r: 0.74, tilt: [-0.12, -0.4, -0.2] as [number, number, number], col: ice.auroraCyan },
]

/**
 * Skills Landmark: Mount John / Aoraki Aurora Observatory — stepped dark schist
 * plinth with stairs, brass balustrade bollards, 7 aurora prism spires in brass
 * collars, rotating copper armillary astrolabe, and a polar optical telescope.
 */
export function AuroraObservatory() {
  const outerRingRef = useRef<Group>(null)
  const innerRingRef = useRef<Group>(null)
  const coreRef = useRef<Mesh>(null)
  const vaneRef = useRef<Group>(null)
  const visited = useGameStore((s) => s.visitedSectionIds.includes('skills'))

  const signTex = useMemo(() => createArcticSignTexture('SKILLS & STACK', { accent: ice.auroraCyan }), [])

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, 7.6)
    return () => unregisterStructureCollider(id)
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const spinBoost = visited ? 1.45 : 1.0
    if (outerRingRef.current) outerRingRef.current.rotation.y += delta * 0.45 * spinBoost
    if (innerRingRef.current) {
      innerRingRef.current.rotation.x += delta * 0.6 * spinBoost
      innerRingRef.current.rotation.z += delta * 0.35 * spinBoost
    }
    if (coreRef.current) {
      coreRef.current.rotation.y -= delta * 0.85 * spinBoost
      coreRef.current.position.y = 5.6 + Math.sin(t * 1.8) * 0.35
    }
    if (vaneRef.current) {
      vaneRef.current.rotation.y += delta * 2.4
    }
  })

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* Stepped schist stone observatory plinth */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[7.8, 8.8, 1.15, 10]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.86} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[5.8, 6.4, 0.65, 10]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.78} />
      </mesh>
      {/* Stone entry stairs facing east toward the lagoon */}
      {[0, 1, 2].map((s) => (
        <mesh key={s} position={[7.4 + s * 0.7, 0.9 - s * 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.0, 0.35, 3.2]} />
          <meshStandardMaterial color={ice.schistLight} roughness={0.85} />
        </mesh>
      ))}

      {/* Copper-capped balustrade bollards around terrace rim */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.3
        if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) return null
        return (
          <group key={i} position={[Math.cos(a) * 7.2, 1.4, Math.sin(a) * 7.2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.2, 1.1, 8]} />
              <meshStandardMaterial color={ice.basaltDark} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.6, 0]}>
              <sphereGeometry args={[0.2, 8, 8]} />
              <meshStandardMaterial color={ice.brass} metalness={0.75} roughness={0.3} />
            </mesh>
          </group>
        )
      })}

      {/* 7 Aurora prism spires seated in brass socket collars */}
      {CRYSTALS.map((c, i) => (
        <group key={i} position={[c.x, 0.9, c.z]} rotation={c.tilt}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[c.r * 1.15, c.r * 1.25, 0.7, 6]} />
            <meshStandardMaterial color={ice.brass} metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, c.h * 0.48, 0]} castShadow>
            <cylinderGeometry args={[0.14, c.r, c.h, 6]} />
            <meshPhysicalMaterial
              color={c.col}
              emissive={c.col}
              emissiveIntensity={visited ? 1.05 : 0.68}
              roughness={0.12}
              metalness={0.06}
              clearcoat={1}
              transparent
              opacity={0.88}
            />
          </mesh>
        </group>
      ))}

      {/* Central Brass & Copper Armillary Astrolabe */}
      <mesh position={[0, 2.4, 0]} castShadow>
        <cylinderGeometry args={[0.68, 1.35, 2.1, 8]} />
        <meshStandardMaterial color={ice.brass} metalness={0.78} roughness={0.3} />
      </mesh>
      <group position={[0, 5.6, 0]}>
        <group ref={outerRingRef} rotation={[0.35, 0, 0.2]}>
          <mesh castShadow>
            <torusGeometry args={[3.5, 0.19, 12, 42]} />
            <meshStandardMaterial color={ice.brass} metalness={0.82} roughness={0.25} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[3.05, 0.14, 10, 36]} />
            <meshStandardMaterial color={ice.copper} metalness={0.78} roughness={0.28} />
          </mesh>
        </group>
        <group ref={innerRingRef} rotation={[0.8, 0.4, 0]}>
          <mesh castShadow>
            <torusGeometry args={[2.3, 0.14, 10, 32]} />
            <meshStandardMaterial
              color={ice.auroraCyan}
              emissive={ice.auroraCyan}
              emissiveIntensity={visited ? 1.45 : 0.75}
              roughness={0.2}
            />
          </mesh>
        </group>
      </group>
      <mesh ref={coreRef} position={[0, 5.6, 0]}>
        <octahedronGeometry args={[1.1, 0]} />
        <meshStandardMaterial
          color={ice.auroraEmerald}
          emissive={ice.auroraEmerald}
          emissiveIntensity={visited ? 2.3 : 1.65}
          roughness={0.14}
        />
      </mesh>

      {/* Brass Polar Refractor Telescope aimed up at the Aurora Australis */}
      <group position={[2.8, 1.5, 2.2]} rotation={[0, 0.65, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.45, 1.8, 8]} />
          <meshStandardMaterial color={ice.timberDark} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.9, 0.4]} rotation={[-0.65, 0, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.2, 2.4, 12]} />
          <meshStandardMaterial color={ice.brass} metalness={0.8} roughness={0.26} />
        </mesh>
        <mesh position={[0, 2.6, 1.3]} rotation={[-0.65, 0, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.12, 12]} />
          <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={0.9} />
        </mesh>
      </group>

      {/* Spinning Anemometer Mast */}
      <group position={[-4.8, 1.5, 4.4]}>
        <mesh position={[0, 1.8, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.1, 3.6, 8]} />
          <meshStandardMaterial color={ice.schistLight} metalness={0.5} roughness={0.45} />
        </mesh>
        <group ref={vaneRef} position={[0, 3.6, 0]}>
          {[0, 1, 2].map((k) => {
            const a = (k / 3) * Math.PI * 2
            return (
              <mesh key={k} position={[Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55]}>
                <sphereGeometry args={[0.14, 8, 8]} />
                <meshStandardMaterial color={ice.copper} metalness={0.65} roughness={0.35} />
              </mesh>
            )
          })}
        </group>
      </group>

      <pointLight
        position={[0, 6.2, 0]}
        color={ice.auroraEmerald}
        intensity={visited ? 36 : 26}
        distance={44}
        decay={2}
      />

      <WarmLanternPost position={[7.6, 0, -2.5]} rotation={-0.6} />
      <SupplyGearCluster position={[-6.8, 0, 5.2]} rotation={0.5} />
      <BoulderCluster position={[-8.6, 0, -2.0]} scale={1.3} seed={11} />
      <TussockClump position={[8.2, 0, -3.8]} scale={1.2} />

      {/* Observatory Plaque */}
      <group position={[8.6, 0, 3.2]} rotation={[0, 1.15, 0]}>
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.18, 3.0, 8]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.7, 0.12]} castShadow>
          <boxGeometry args={[4.6, 1.25, 0.22]} />
          <meshStandardMaterial map={signTex} roughness={0.35} />
        </mesh>
      </group>
    </group>
  )
}
