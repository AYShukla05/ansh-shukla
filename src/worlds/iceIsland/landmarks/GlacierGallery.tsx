import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { projects } from '../../../content/projects'
import { GALLERY_CENTER } from '../islandConfig'
import { getTerrainHeight } from '../terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from '../structureColliders'
import { createArcticSignTexture } from '../proceduralTextures'
import { BoardwalkDeck, BoulderCluster, IcicleFringe, SupplyGearCluster, WarmLanternPost } from '../arcticKit'
import { useGameStore } from '../../../store/useGameStore'
import { penguinState } from '../penguinState'
import { useIceShowcaseStore } from '../iceShowcaseState'
import { ice } from '../palette'

const [GX, GZ] = GALLERY_CENTER
const GROUND = getTerrainHeight(GX, GZ)

const MONOLITH_COLORS = [ice.auroraEmerald, ice.auroraCyan, ice.auroraViolet, ice.warmHearth]

function ProjectMonolith({
  title,
  position,
  yaw,
  accent,
  focused,
  onInspect,
}: {
  title: string
  position: [number, number, number]
  yaw: number
  accent: string
  focused: boolean
  onInspect: () => void
}) {
  const coreRef = useRef<Mesh>(null)
  const ringRef = useRef<Group>(null)
  const plaqueTex = useMemo(() => createArcticSignTexture(title, { accent }), [title, accent])

  useFrame(({ clock }, delta) => {
    const boost = focused ? 1.85 : 1.0
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.65 * boost
      coreRef.current.position.y = (focused ? 4.85 : 4.65) + Math.sin(clock.elapsedTime * 1.9 + yaw) * 0.24
    }
    if (ringRef.current) {
      ringRef.current.rotation.y -= delta * 0.5 * boost
      ringRef.current.rotation.z = Math.sin(clock.elapsedTime * 0.8) * 0.18
    }
  })

  return (
    <group
      position={position}
      rotation={[0, yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onInspect()
      }}
    >
      {focused && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.75, 3.15, 28]} />
          <meshBasicMaterial color={accent} transparent opacity={0.78} />
        </mesh>
      )}
      {/* Two-step basalt & brass pedestal */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.35, 2.6, 0.7, 8]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 2.05, 1.7, 6]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.8} />
      </mesh>
      {/* Glowing showcase collar */}
      <mesh position={[0, 2.28, 0]}>
        <cylinderGeometry args={[1.55, 1.65, 0.24, 6]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.15} roughness={0.25} />
      </mesh>
      {/* Brass display corner ribs */}
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 1.38, 4.4, Math.sin(a) * 1.38]} castShadow>
            <boxGeometry args={[0.16, 4.1, 0.16]} />
            <meshStandardMaterial color={ice.brass} metalness={0.75} roughness={0.32} />
          </mesh>
        )
      })}
      {/* Orbiting brass halo + rotating project crystal core */}
      <group ref={ringRef} position={[0, 4.65, 0]}>
        <mesh rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[1.65, 0.08, 8, 28]} />
          <meshStandardMaterial color={ice.brass} metalness={0.82} roughness={0.26} />
        </mesh>
      </group>
      <mesh ref={coreRef} position={[0, 4.65, 0]}>
        <icosahedronGeometry args={[1.08, 0]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.55} roughness={0.14} metalness={0.15} />
      </mesh>
      {/* Front frost-etched nameplate */}
      <mesh position={[0, 1.4, 1.92]} castShadow>
        <boxGeometry args={[3.5, 1.05, 0.18]} />
        <meshStandardMaterial map={plaqueTex} roughness={0.35} />
      </mesh>
    </group>
  )
}

/**
 * Projects Landmark: Glacier Monolith Gallery — an Antarctic steel-and-frosted-glass
 * barrel-vault atrium on a basalt terrace with hanging icicle eaves, timber boardwalk
 * approach, and one illuminated Crystal Core Monolith per project in `projects.ts`.
 */
export function GlacierGallery() {
  const visited = useGameStore((s) => s.visitedSectionIds.includes('project'))
  const nearProjectTitle = useIceShowcaseStore((s) => s.nearProjectTitle)
  const headerTex = useMemo(() => createArcticSignTexture('PROJECTS GALLERY', { accent: ice.auroraEmerald }), [])

  const monolithSlots = useMemo(() => {
    const count = projects.length
    const arcRadius = 10.5
    return projects.map((proj, idx) => {
      const spread = count <= 1 ? 0 : (idx / (count - 1) - 0.5) * Math.min(Math.PI * 0.75, count * 0.52)
      const x = Math.sin(spread) * arcRadius
      const z = -Math.cos(spread) * arcRadius + 4.5
      return {
        idx,
        proj,
        x,
        z,
        yaw: -spread,
        accent: MONOLITH_COLORS[idx % MONOLITH_COLORS.length],
      }
    })
  }, [])

  useEffect(() => {
    const id = registerStructureCollider(GX, GZ - 9, 5.4)
    return () => unregisterStructureCollider(id)
  }, [])

  useFrame(() => {
    const px = penguinState.position.x
    const pz = penguinState.position.z
    if (Math.hypot(px - GX, pz - GZ) > 25) {
      useIceShowcaseStore.getState().setNearProject(null, null)
      return
    }
    let bestIdx: number | null = null
    let bestTitle: string | null = null
    let bestDist = 5.4
    for (const slot of monolithSlots) {
      const d = Math.hypot(px - (GX + slot.x), pz - (GZ + slot.z))
      if (d < bestDist) {
        bestDist = d
        bestIdx = slot.idx
        bestTitle = slot.proj.title
      }
    }
    useIceShowcaseStore.getState().setNearProject(bestIdx, bestTitle)
  })

  return (
    <group position={[GX, GROUND, GZ]}>
      {/* Basalt & frosted slate terrace */}
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <cylinderGeometry args={[16.2, 17.2, 0.7, 24]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.64, 0]} receiveShadow>
        <cylinderGeometry args={[14.2, 14.4, 0.16, 24]} />
        <meshStandardMaterial color={ice.snowSoft} roughness={0.48} />
      </mesh>
      {/* Glowing aurora compass ring inlaid in the floor */}
      <mesh position={[0, 0.73, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.8, 6.2, 32]} />
        <meshStandardMaterial
          color={ice.auroraEmerald}
          emissive={ice.auroraEmerald}
          emissiveIntensity={visited ? 1.6 : 0.85}
        />
      </mesh>

      {/* Approach boardwalk welcoming explorers from the north */}
      <BoardwalkDeck position={[0, 0.25, 16.5]} rotation={0} width={4.8} length={7.5} planks={9} />

      {/* Ribbed Frosted-Glass Arctic Atrium Canopy */}
      <group position={[0, 0.65, -7.8]}>
        {[-6.8, -2.3, 2.3, 6.8].map((rx, idx) => (
          <group key={idx} position={[rx, 4.5, 0]}>
            <mesh rotation={[0.12, 0, 0]} castShadow>
              <boxGeometry args={[0.42, 9.0, 0.6]} />
              <meshStandardMaterial color={ice.basaltDark} roughness={0.48} metalness={0.45} />
            </mesh>
            <mesh position={[0, -4.1, 0.2]} castShadow>
              <boxGeometry args={[0.9, 0.9, 1.0]} />
              <meshStandardMaterial color={ice.schistLight} roughness={0.8} />
            </mesh>
          </group>
        ))}
        {/* Curved glazed canopy roof + cross purlins + hanging icicles */}
        <mesh position={[0, 8.75, 1.4]} rotation={[Math.PI * 0.42, 0, 0]}>
          <boxGeometry args={[15.0, 6.4, 0.26]} />
          <meshPhysicalMaterial
            color={ice.lagoonIce}
            roughness={0.12}
            metalness={0.08}
            clearcoat={1}
            transparent
            opacity={0.62}
          />
        </mesh>
        <mesh position={[0, 8.95, 1.4]} rotation={[Math.PI * 0.42, 0, 0]}>
          <boxGeometry args={[15.2, 1.6, 0.3]} />
          <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
        </mesh>
        <IcicleFringe width={13.6} position={[0, 7.85, 4.35]} count={14} />

        {/* Header Sign */}
        <mesh position={[0, 7.6, 3.1]} castShadow>
          <boxGeometry args={[8.6, 2.0, 0.32]} />
          <meshStandardMaterial map={headerTex} roughness={0.3} />
        </mesh>
      </group>

      {monolithSlots.map((slot) => (
        <ProjectMonolith
          key={slot.proj.title}
          title={slot.proj.title}
          position={[slot.x, 0.65, slot.z]}
          yaw={slot.yaw}
          accent={slot.accent}
          focused={nearProjectTitle === slot.proj.title}
          onInspect={() => {
            useIceShowcaseStore.getState().setNearProject(slot.idx, slot.proj.title)
            useGameStore.getState().openPanel('project')
          }}
        />
      ))}

      <WarmLanternPost position={[-4.5, 0.25, 13.8]} rotation={0.3} />
      <WarmLanternPost position={[4.5, 0.25, 13.8]} rotation={-0.3} />
      <SupplyGearCluster position={[-13.0, 0, 6.0]} rotation={0.7} />
      <BoulderCluster position={[14.5, 0, -4.0]} scale={1.35} seed={15} />

      <pointLight
        position={[0, 7.0, 0]}
        color={visited ? ice.auroraEmerald : ice.auroraCyan}
        intensity={visited ? 36 : 26}
        distance={46}
        decay={2}
      />
    </group>
  )
}
