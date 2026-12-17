import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { PointLight } from 'three'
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

const D = districts.find((d) => d.id === 'about')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)

function IglooDome({
  position,
  rotation,
  radius,
  visited,
}: {
  position: [number, number, number]
  rotation: number
  radius: number
  visited: boolean
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Dark basalt foundation ring */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 1.03, radius * 1.07, 0.6, 18]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
      </mesh>
      {/* Main snow-brick hemisphere */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <sphereGeometry args={[radius, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial color={ice.snowBright} roughness={0.82} />
      </mesh>
      {/* Carved snow-block seam courses */}
      {[0.28, 0.54, 0.78].map((hFrac, idx) => (
        <mesh key={idx} position={[0, 0.35 + radius * hFrac, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius * Math.cos(Math.asin(hFrac)), 0.075, 6, 22]} />
          <meshStandardMaterial color={ice.snowShadow} roughness={0.78} />
        </mesh>
      ))}
      {/* Glowing side ice-crystal windows */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * radius * 0.78, 0.35 + radius * 0.36, radius * 0.42]}
          rotation={[0, side * 1.05, 0]}
        >
          <boxGeometry args={[radius * 0.26, radius * 0.22, 0.14]} />
          <meshStandardMaterial
            color={ice.warmHearth}
            emissive={ice.warmEmber}
            emissiveIntensity={visited ? 2.05 : 1.3}
          />
        </mesh>
      ))}
      {/* Arched snow & timber entrance tunnel */}
      <mesh position={[0, 0.35 + radius * 0.24, radius * 0.88]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.34, radius * 0.38, radius * 0.72, 12, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={ice.snowSoft} roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.35 + radius * 0.25, radius * 1.2]} rotation={[0, 0, 0]}>
        <torusGeometry args={[radius * 0.32, 0.09, 6, 12, Math.PI]} />
        <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.35 + radius * 0.24, radius * 0.9]}>
        <circleGeometry args={[radius * 0.27, 12]} />
        <meshStandardMaterial
          color={ice.warmHearth}
          emissive={ice.warmEmber}
          emissiveIntensity={visited ? 2.25 : 1.65}
        />
      </mesh>
    </group>
  )
}

/**
 * About Landmark: Hearthfire Igloo Village — three snow-block igloos with
 * basalt plinths and glowing ice windows, linked by timber boardwalks around
 * a crackling campfire with iron kettle tripod and overhead pennants.
 */
export function IglooVillage() {
  const fireLightRef = useRef<PointLight>(null)
  const visited = useGameStore((s) => s.visitedSectionIds.includes('about'))

  const signTex = useMemo(() => createArcticSignTexture('ABOUT ME', { accent: ice.warmHearth }), [])

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, 8.2)
    return () => unregisterStructureCollider(id)
  }, [])

  useFrame(({ clock }) => {
    if (fireLightRef.current) {
      fireLightRef.current.intensity = (visited ? 32 : 24) + Math.sin(clock.elapsedTime * 7.5) * 4.0
    }
  })

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* Connecting driftwood boardwalk deck across the village plaza */}
      <BoardwalkDeck position={[0, 0.05, 3.8]} rotation={Math.PI / 2} width={3.2} length={11.5} planks={13} />

      <IglooDome position={[0, -0.1, -3.8]} rotation={0.15} radius={4.8} visited={visited} />
      <IglooDome position={[-6.4, -0.1, 2.2]} rotation={1.1} radius={3.6} visited={visited} />
      <IglooDome position={[6.2, -0.1, 2.6]} rotation={-1.0} radius={3.3} visited={visited} />

      {/* Central outdoor hearthfire ring with iron kettle tripod */}
      <group position={[0, 0.35, 3.8]}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 1.45, 0.22, Math.sin(a) * 1.45]} castShadow>
              <dodecahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
            </mesh>
          )
        })}
        {/* Tripod poles + hanging copper pot */}
        {[0, 2.1, 4.2].map((a, idx) => (
          <mesh key={idx} position={[Math.cos(a) * 0.7, 1.15, Math.sin(a) * 0.7]} rotation={[Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36]} castShadow>
            <cylinderGeometry args={[0.05, 0.07, 2.6, 6]} />
            <meshStandardMaterial color={ice.timberDark} roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 1.35, 0]} castShadow>
          <sphereGeometry args={[0.38, 12, 10]} />
          <meshStandardMaterial color={ice.copper} metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <coneGeometry args={[0.68, 1.35, 7]} />
          <meshStandardMaterial
            color={ice.warmHearth}
            emissive={ice.warmEmber}
            emissiveIntensity={visited ? 2.55 : 2.0}
          />
        </mesh>
        <pointLight
          ref={fireLightRef}
          position={[0, 2.4, 0]}
          color={ice.warmHearth}
          intensity={visited ? 32 : 24}
          distance={38}
          decay={2}
        />
      </group>

      {/* Lantern posts + expedition pennants strung overhead */}
      <WarmLanternPost position={[-4.5, 0, 6.2]} rotation={0.5} />
      <WarmLanternPost position={[4.5, 0, 6.4]} rotation={2.6} />
      <ExpeditionPennants from={[-4.5, 2.8, 6.2]} to={[4.5, 2.8, 6.4]} count={10} />

      <SupplyGearCluster position={[7.4, 0, -2.5]} rotation={-0.6} />
      <BoulderCluster position={[-7.6, 0, -3.5]} scale={1.1} seed={7} />
      <TussockClump position={[-5.2, 0, 7.6]} scale={1.15} />

      {/* Village Plaque facing trail */}
      <group position={[0, 0, 9.4]} rotation={[0, 0.3, 0]}>
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.18, 3.0, 8]} />
          <meshStandardMaterial color={ice.timberWarm} roughness={0.82} />
        </mesh>
        <mesh position={[0, 2.7, 0.1]} castShadow>
          <boxGeometry args={[4.4, 1.25, 0.24]} />
          <meshStandardMaterial map={signTex} roughness={0.35} />
        </mesh>
      </group>
    </group>
  )
}
