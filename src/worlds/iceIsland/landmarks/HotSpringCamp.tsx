import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { SPAWN_POINT, SPAWN_YAW, WORLD_PORTAL_POINT } from '../islandConfig'
import { getTerrainHeight } from '../terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from '../structureColliders'
import { createIceCrestTexture } from '../proceduralTextures'
import { penguinState } from '../penguinState'
import { useIceShowcaseStore } from '../iceShowcaseState'
import { siteMeta } from '../../../content/sections'
import {
  BoardwalkDeck,
  BoulderCluster,
  ExpeditionPennants,
  SupplyGearCluster,
  TussockClump,
  WarmLanternPost,
} from '../arcticKit'
import { ice } from '../palette'

const [SX, SZ] = SPAWN_POINT
const SPAWN_Y = getTerrainHeight(SX, SZ)

// Forward & right unit vectors from spawn heading (yaw = -1.28 faces WNW across the lagoon)
const FX = Math.sin(SPAWN_YAW)
const FZ = Math.cos(SPAWN_YAW)
const RX = -FZ
const RZ = FX

const POOL_X = SX + 12
const POOL_Z = SZ - 6
const POOL_Y = 1.38

const TENT_X = SX - 3
const TENT_Z = SZ + 15
const TENT_Y = getTerrainHeight(TENT_X, TENT_Z)

const DOME_TENT_X = SX - 13
const DOME_TENT_Z = SZ + 16
const DOME_TENT_Y = getTerrainHeight(DOME_TENT_X, DOME_TENT_Z)

const FIRE_X = SX - 8.5
const FIRE_Z = SZ + 12.2
const FIRE_Y = getTerrainHeight(FIRE_X, FIRE_Z)

// Monumental carved ice-and-basalt "ANSH SHUKLA" crest flanking the right side of the spawn overlook
const CREST_X = SX + FX * 11.5 + RX * 7.8
const CREST_Z = SZ + FZ * 11.5 + RZ * 7.8
const CREST_Y = getTerrainHeight(CREST_X, CREST_Z)
const CREST_YAW = Math.atan2(SX + 3 - CREST_X, SZ - 1 - CREST_Z)

// Glacial launch ramp stepping down from the spawn overlook deck toward the lagoon
const RAMP_X = SX + FX * 7.2
const RAMP_Z = SZ + FZ * 7.2
const RAMP_Y = (SPAWN_Y + getTerrainHeight(SX + FX * 13, SZ + FZ * 13)) * 0.5

const [PORTAL_X, PORTAL_Z] = WORLD_PORTAL_POINT
const PORTAL_Y = getTerrainHeight(PORTAL_X, PORTAL_Z)

// Companion penguins greeting the player beside the overlook fire
const GREETER_PENGUINS = [
  { x: SX + FX * 3.8 - RX * 3.8, z: SZ + FZ * 3.8 - RZ * 3.8, yaw: SPAWN_YAW + 2.1, scale: 0.95 },
  { x: SX + FX * 4.8 - RX * 4.5, z: SZ + FZ * 4.8 - RZ * 4.5, yaw: SPAWN_YAW + 1.75, scale: 0.72 },
]

interface SteamPuff {
  x: number
  z: number
  phase: number
  speed: number
  scale: number
}

const STEAM_PUFFS: SteamPuff[] = Array.from({ length: 16 }, (_, i) => ({
  x: Math.cos(i * 1.9) * (1.2 + (i % 4) * 1.2),
  z: Math.sin(i * 1.9) * (1.2 + (i % 4) * 1.2),
  phase: i / 16,
  speed: 0.19 + (i % 3) * 0.04,
  scale: 0.75 + (i % 4) * 0.3,
}))

const BASALT_STONES = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2
  const r = 7.2 + (i % 3) * 0.75
  return {
    x: Math.cos(a) * r,
    z: Math.sin(a) * r,
    rx: 1.35 + (i % 3) * 0.4,
    ry: 0.8 + (i % 2) * 0.48,
    rot: a * 0.7,
    snow: i % 2 === 0,
  }
})

function GreeterPenguin({ position, yaw, scale }: { position: [number, number, number]; yaw: number; scale: number }) {
  return (
    <group position={position} rotation={[0, yaw, 0]} scale={scale}>
      <mesh position={[0, 0.46, 0]} castShadow>
        <capsuleGeometry args={[0.25, 0.44, 6, 10]} />
        <meshStandardMaterial color={ice.penguinCoat} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.45, 0.14]} scale={[0.78, 0.84, 0.65]}>
        <capsuleGeometry args={[0.24, 0.38, 6, 10]} />
        <meshStandardMaterial color={ice.penguinBelly} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow>
        <sphereGeometry args={[0.21, 10, 8]} />
        <meshStandardMaterial color={ice.penguinCoat} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.9, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.06, 0.18, 6]} />
        <meshStandardMaterial color={ice.penguinBeak} roughness={0.5} />
      </mesh>
    </group>
  )
}

/**
 * Spawn Landmark: Sub-Antarctic Glacier Overlook & Geothermal Tarn Basecamp —
 * an elevated timber & basalt overlook launch pad opening onto a blue-ice slide ramp,
 * flanked by the monumental sculpted ice crest wall and a sheltered expedition crescent.
 */
export function HotSpringCamp() {
  const steamRefs = useRef<(Mesh | null)[]>([])
  const groupRef = useRef<Group>(null)
  const portalRingRef = useRef<Group>(null)
  const portalCoreRef = useRef<Mesh>(null)

  const crestTex = useMemo(
    () => createIceCrestTexture(siteMeta.name, 'ICE ISLAND · SOUTHERN ALPS'),
    [],
  )

  useEffect(() => {
    const idTent = registerStructureCollider(TENT_X, TENT_Z, 4.4)
    const idDome = registerStructureCollider(DOME_TENT_X, DOME_TENT_Z, 3.6)
    const idPool = registerStructureCollider(POOL_X, POOL_Z, 6.2)
    const idCrest = registerStructureCollider(CREST_X, CREST_Z, 3.6)
    const idPortal = registerStructureCollider(PORTAL_X, PORTAL_Z, 1.55)
    return () => {
      unregisterStructureCollider(idTent)
      unregisterStructureCollider(idDome)
      unregisterStructureCollider(idPool)
      unregisterStructureCollider(idCrest)
      unregisterStructureCollider(idPortal)
    }
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    for (let i = 0; i < STEAM_PUFFS.length; i++) {
      const mesh = steamRefs.current[i]
      if (!mesh) continue
      const p = STEAM_PUFFS[i]
      const cycle = (t * p.speed + p.phase) % 1
      mesh.position.set(
        p.x + Math.sin(t * 0.9 + i) * 0.48,
        0.3 + cycle * 5.2,
        p.z + Math.cos(t * 0.7 + i) * 0.48,
      )
      const s = p.scale * (0.65 + Math.sin(cycle * Math.PI) * 1.15)
      mesh.scale.setScalar(s)
    }

    const nearPortal = Math.hypot(penguinState.position.x - PORTAL_X, penguinState.position.z - PORTAL_Z) < 5.5
    useIceShowcaseStore.getState().setNearPortal(nearPortal)

    if (portalRingRef.current) {
      portalRingRef.current.rotation.y += dt * (nearPortal ? 1.8 : 0.75)
      portalRingRef.current.rotation.z = Math.sin(t * 1.1) * 0.22
    }
    if (portalCoreRef.current) {
      portalCoreRef.current.rotation.y -= dt * 1.2
      portalCoreRef.current.position.y = 2.05 + Math.sin(t * 2.2) * 0.14
    }
  })

  return (
    <group ref={groupRef}>
      {/* Spawn Overlook Timber Deck & Blue-Ice Launch Ramp */}
      <group position={[SX, SPAWN_Y - 0.14, SZ]} rotation={[0, SPAWN_YAW, 0]}>
        <BoardwalkDeck position={[0, -0.05, 0.4]} rotation={0} width={6.4} length={5.8} planks={7} posts={false} />
        {/* Warm deck corner bollards flanking the departure edge */}
        {[-3.0, 3.0].map((bx, idx) => (
          <group key={idx} position={[bx, 0.55, 2.9]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.14, 0.17, 1.1, 8]} />
              <meshStandardMaterial color={ice.timberDark} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.65, 0]}>
              <cylinderGeometry args={[0.13, 0.14, 0.24, 8]} />
              <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.25} />
            </mesh>
            <mesh position={[0, 0.82, 0]}>
              <coneGeometry args={[0.2, 0.12, 8]} />
              <meshStandardMaterial color={ice.basaltDark} roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Smooth Glacial Ice Launch Chute leading forward toward the Frozen Lagoon */}
      <group position={[RAMP_X, RAMP_Y - 0.12, RAMP_Z]} rotation={[0.13, SPAWN_YAW, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[4.8, 0.24, 10.8]} />
          <meshPhysicalMaterial
            color="#a5f3fc"
            emissive="#0c4a6e"
            emissiveIntensity={0.22}
            roughness={0.14}
            clearcoat={0.9}
          />
        </mesh>
        {[-2.55, 2.55].map((cx, idx) => (
          <mesh key={idx} position={[cx, 0.14, 0]} receiveShadow>
            <boxGeometry args={[0.36, 0.24, 10.8]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
          </mesh>
        ))}
      </group>

      {/* Companion penguins greeting near the overlook */}
      {GREETER_PENGUINS.map((gp, idx) => (
        <GreeterPenguin
          key={idx}
          position={[gp.x, getTerrainHeight(gp.x, gp.z), gp.z]}
          yaw={gp.yaw}
          scale={gp.scale}
        />
      ))}

      {/* Monumental Carved Ice-and-Basalt "ANSH" Name Crest (right side of launch overlook) */}
      <group position={[CREST_X, CREST_Y - 0.2, CREST_Z]} rotation={[0, CREST_YAW, 0]}>
        {/* Stepped dark basalt glacier plinth */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.8, 1.0, 2.2]} />
          <meshStandardMaterial color={ice.basaltDark} roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.6, -0.18]} castShadow receiveShadow>
          <boxGeometry args={[8.2, 3.6, 1.1]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.84} />
        </mesh>
        {/* Side glacial ice fins framing the carved crest */}
        {[-4.25, 4.25].map((fx, idx) => (
          <mesh key={idx} position={[fx, 2.5, 0]} rotation={[0, 0, idx === 0 ? 0.08 : -0.08]} castShadow>
            <boxGeometry args={[0.55, 3.9, 1.4]} />
            <meshPhysicalMaterial color={ice.lagoonIce} roughness={0.18} clearcoat={0.85} />
          </mesh>
        ))}
        {/* Snow drift crown across monolith top */}
        <mesh position={[0, 4.48, -0.1]} receiveShadow>
          <boxGeometry args={[8.5, 0.28, 1.3]} />
          <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
        </mesh>
        {/* Front frost-etched ANSH glacial display slab */}
        <mesh position={[0, 2.6, 0.42]}>
          <boxGeometry args={[7.6, 3.25, 0.14]} />
          <meshStandardMaterial
            map={crestTex}
            emissive="#0c4a6e"
            emissiveMap={crestTex}
            emissiveIntensity={0.42}
            roughness={0.32}
          />
        </mesh>
        <pointLight position={[0, 1.6, 2.2]} color="#7dd3fc" intensity={14} distance={22} decay={2} />
      </group>

      {/* Cozy Expedition Campfire Stone Ring between the two basecamp tents */}
      <group position={[FIRE_X, FIRE_Y - 0.05, FIRE_Z]}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 1.1, 0.18, Math.sin(a) * 1.1]} rotation={[0.1, a, 0.1]} castShadow>
              <dodecahedronGeometry args={[0.34, 0]} />
              <meshStandardMaterial color={i % 2 === 0 ? ice.basaltDark : ice.basaltMid} roughness={0.9} />
            </mesh>
          )
        })}
        {[0, 1.05, 2.1].map((a, idx) => (
          <mesh key={idx} position={[0, 0.22, 0]} rotation={[Math.PI / 2 - 0.22, a, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 1.25, 6]} />
            <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
          </mesh>
        ))}
        <mesh position={[0, 0.56, 0]}>
          <coneGeometry args={[0.45, 0.95, 7]} />
          <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.85} />
        </mesh>
        <pointLight position={[0, 1.4, 0]} color={ice.warmHearth} intensity={14} distance={20} decay={2} />
      </group>

      {/* Geothermal Volcanic Tarn + Driftwood Boardwalk Jetty */}
      <group position={[POOL_X, POOL_Y, POOL_Z]}>
        <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[6.9, 8.8, 32]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[7.2, 32]} />
          <meshStandardMaterial
            color="#2dd4bf"
            emissive="#14b8a6"
            emissiveIntensity={0.82}
            roughness={0.12}
            metalness={0.14}
            transparent
            opacity={0.88}
          />
        </mesh>
        {BASALT_STONES.map((b, i) => (
          <group key={i} position={[b.x, 0.16, b.z]} rotation={[0.2, b.rot, 0.1]}>
            <mesh scale={[b.rx, b.ry, b.rx * 0.85]} castShadow receiveShadow>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={i % 2 === 0 ? ice.basaltDark : ice.basaltMid} roughness={0.88} />
            </mesh>
            {b.snow && (
              <mesh position={[0, b.ry * 0.68, 0]} scale={[b.rx * 0.72, b.ry * 0.25, b.rx * 0.65]}>
                <dodecahedronGeometry args={[1, 0]} />
                <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
              </mesh>
            )}
          </group>
        ))}

        {/* Cantilevered Driftwood Jetty facing spawn */}
        <BoardwalkDeck position={[-6.8, 0.2, 3.2]} rotation={-1.15} width={2.8} length={6.2} planks={8} />

        {/* Rising translucent geothermal steam wisps */}
        {STEAM_PUFFS.map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              steamRefs.current[i] = el
            }}
          >
            <sphereGeometry args={[0.92, 10, 8]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.17} depthWrite={false} />
          </mesh>
        ))}
        <pointLight position={[0, 1.8, 0]} color="#5eead4" intensity={20} distance={30} decay={2} />
      </group>

      {/* Main Expedition Ridge Tent */}
      <group position={[TENT_X, TENT_Y - 0.1, TENT_Z]} rotation={[0, 0.65, 0]}>
        <mesh position={[0, 1.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
          <coneGeometry args={[3.9, 4.1, 4]} />
          <meshStandardMaterial color={ice.expeditionOrange} roughness={0.84} />
        </mesh>
        <mesh position={[0, 3.15, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.65, 1.6, 4]} />
          <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
        </mesh>
        <mesh position={[0, 1.0, 2.0]}>
          <boxGeometry args={[1.4, 1.9, 0.35]} />
          <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.35} />
        </mesh>
        <SupplyGearCluster position={[3.6, 0, 0.6]} rotation={0.4} />
        <group position={[-3.6, 0.25, 0.2]} rotation={[0, 0.35, 0]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[1.45, 0.16, 3.1]} />
            <meshStandardMaterial color={ice.timberWarm} roughness={0.78} />
          </mesh>
          {[-0.55, 0.55].map((rx, idx) => (
            <mesh key={idx} position={[rx, 0.08, 0]}>
              <boxGeometry args={[0.1, 0.12, 3.5]} />
              <meshStandardMaterial color={ice.brass} metalness={0.55} roughness={0.4} />
            </mesh>
          ))}
        </group>
        <pointLight position={[0, 1.6, 3.0]} color={ice.warmHearth} intensity={16} distance={24} decay={2} />
      </group>

      {/* Secondary Weather Dome Tent */}
      <group position={[DOME_TENT_X, DOME_TENT_Y - 0.08, DOME_TENT_Z]} rotation={[0, 1.2, 0]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[2.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.7, 2.1]}>
          <boxGeometry args={[1.1, 1.2, 0.3]} />
          <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.1} />
        </mesh>
      </group>

      {/* Expedition Pennants strung between tents & trail */}
      <WarmLanternPost position={[TENT_X + 2.5, TENT_Y, TENT_Z - 3.0]} rotation={0.8} />
      <WarmLanternPost position={[DOME_TENT_X + 1.5, DOME_TENT_Y, DOME_TENT_Z - 3.2]} rotation={1.1} />
      <ExpeditionPennants
        from={[TENT_X + 2.5, TENT_Y + 2.8, TENT_Z - 3.0]}
        to={[DOME_TENT_X + 1.5, DOME_TENT_Y + 2.8, DOME_TENT_Z - 3.2]}
        count={8}
      />

      {/* Sub-alpine basalt boulders & tussock tufts */}
      <BoulderCluster position={[SX + 4, getTerrainHeight(SX + 4, SZ + 8), SZ + 8]} scale={1.15} seed={3} />
      <TussockClump position={[SX + 2.2, getTerrainHeight(SX + 2.2, SZ + 6.5), SZ + 6.5]} scale={1.2} />
      <TussockClump position={[SX - 4.5, getTerrainHeight(SX - 4.5, SZ + 5.5), SZ + 5.5]} scale={1.0} />

      {/* Basecamp Brass World Compass & Island Switching Gateway */}
      <group
        position={[PORTAL_X, PORTAL_Y - 0.08, PORTAL_Z]}
        onClick={(e) => {
          if (e.delta > 5) return
          e.stopPropagation()
          useIceShowcaseStore.getState().setPortalOpen(true)
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
        }}
      >
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.15, 1.38, 0.7, 8]} />
          <meshStandardMaterial color={ice.basaltDark} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.95, 0]} castShadow>
          <cylinderGeometry args={[0.62, 0.88, 0.65, 8]} />
          <meshStandardMaterial color={ice.brass} metalness={0.68} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.45, 1.72, 28]} />
          <meshBasicMaterial color={ice.auroraEmerald} transparent opacity={0.55} />
        </mesh>
        <group ref={portalRingRef} position={[0, 2.05, 0]}>
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[0.82, 0.06, 8, 28]} />
            <meshStandardMaterial color={ice.brass} metalness={0.82} roughness={0.24} />
          </mesh>
          <mesh rotation={[-Math.PI / 4, Math.PI / 2, 0]}>
            <torusGeometry args={[0.65, 0.045, 8, 24]} />
            <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.1} />
          </mesh>
        </group>
        <mesh ref={portalCoreRef} position={[0, 2.05, 0]}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={1.7} roughness={0.15} />
        </mesh>
        <pointLight position={[0, 2.3, 0]} color={ice.auroraEmerald} intensity={14} distance={18} decay={2} />
      </group>
    </group>
  )
}
