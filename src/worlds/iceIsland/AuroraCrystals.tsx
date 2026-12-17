import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { getTerrainHeight } from './terrainHeight'
import { penguinState } from './penguinState'
import { useIceShowcaseStore } from './iceShowcaseState'
import { playCrystalCollectSound } from './polarAudio'
import { ice } from './palette'

export interface AuroraShardDef {
  id: string
  label: string
  clue: string
  x: number
  z: number
  color: string
}

export const AURORA_SHARDS: AuroraShardDef[] = [
  {
    id: 'rookery-bluff',
    label: 'South Rookery Bluff',
    clue: 'Between Hearthfire Igloos & Glacier Gallery',
    x: -44,
    z: -86,
    color: ice.auroraEmerald,
  },
  {
    id: 'eastern-fjord',
    label: 'Eastern Drift Cove',
    clue: 'South of Basecamp above the coastal ice shelf',
    x: 92,
    z: -74,
    color: ice.auroraCyan,
  },
  {
    id: 'west-ridge',
    label: 'Western Drift Pass',
    clue: 'Below the Prism Observatory snowfields',
    x: -96,
    z: -36,
    color: ice.auroraViolet,
  },
  {
    id: 'boreal-col',
    label: 'Boreal Timber Col',
    clue: 'High valley between Alpine Chalet & Stone Circle',
    x: 98,
    z: 42,
    color: '#5eead4',
  },
  {
    id: 'meltwater-delta',
    label: 'Meltwater Delta',
    clue: 'Where the glacial creek enters Frozen Lagoon',
    x: -14,
    z: 44,
    color: ice.auroraMagenta,
  },
]

const PICKUP_RADIUS = 5.6

function AuroraShardItem({ shard, collected }: { shard: AuroraShardDef; collected: boolean }) {
  const rootRef = useRef<Group>(null)
  const coreRef = useRef<Group>(null)

  const baseY = useMemo(() => getTerrainHeight(shard.x, shard.z) + 2.4, [shard.x, shard.z])

  useFrame(({ clock }) => {
    if (collected) return
    const t = clock.elapsedTime
    if (coreRef.current) {
      coreRef.current.position.y = baseY + Math.sin(t * 2.4 + shard.x * 0.05) * 0.45
      coreRef.current.rotation.y = t * 1.35
    }
    const d = Math.hypot(penguinState.position.x - shard.x, penguinState.position.z - shard.z)
    const dy = Math.abs(penguinState.position.y + 1.1 - baseY)
    if (d < PICKUP_RADIUS && dy < 6.5) {
      const store = useIceShowcaseStore.getState()
      const willComplete = store.collectedCrystals.length + 1 >= store.totalCrystals
      store.collectCrystal(shard.id)
      playCrystalCollectSound(willComplete)
    }
  })

  if (collected) return null

  return (
    <group ref={rootRef}>
      {/* Ground frost ring beneath the floating crystal */}
      <mesh position={[shard.x, baseY - 2.15, shard.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.35, 1.95, 24]} />
        <meshBasicMaterial color={shard.color} transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <group ref={coreRef} position={[shard.x, baseY, shard.z]}>
        {/* Outer translucent crystal halo */}
        <mesh rotation={[0.45, 0.25, 0]}>
          <octahedronGeometry args={[1.25, 0]} />
          <meshStandardMaterial
            color={shard.color}
            emissive={shard.color}
            emissiveIntensity={1.65}
            roughness={0.14}
            metalness={0.15}
          />
        </mesh>
        {/* Orbiting frost ring */}
        <mesh rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[1.65, 0.07, 8, 28]} />
          <meshBasicMaterial color="#f0f9ff" transparent opacity={0.78} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Five collectible Aurora Shards placed in open backcountry overlooks between landmarks.
 * Collecting all 5 unlocks Aurora Dash (+20% speed + orbiting Aurora Crown).
 */
export function AuroraCrystals() {
  const collected = useIceShowcaseStore((s) => s.collectedCrystals)

  return (
    <group>
      {AURORA_SHARDS.map((shard) => (
        <AuroraShardItem
          key={shard.id}
          shard={shard}
          collected={collected.includes(shard.id)}
        />
      ))}
    </group>
  )
}
