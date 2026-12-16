import { useMemo } from 'react'
import { Sparkles } from '@react-three/drei'
import { MOUNTAIN_CENTER, MOUNTAIN_BASE_RADIUS } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { candy, frostyMaterialProps } from './materials/candyPalette'
import { Cherry, SwirlCone, Sprinkles, Pennant } from './materials/detailKit'

// Hero Mountain — the Source Mountain's summit + upper-shoulder dressing.
// The mountain body and its tiered chocolate-cake / pink-cake colour banding
// are part of the one continuous GroundMesh; the white icing drip tongues are
// in MountainIcing. Left here: the pieces that can't be a heightfield — the
// pink frosting dome, its sprinkles, the giant cherry, and the cotton-candy
// swirl side-peaks.

const [MX, MZ] = MOUNTAIN_CENTER

// Dome dimensions (also used to drape the sprinkles onto its surface).
const DOME_RX = 16
const DOME_RY = 9

// Cotton-candy soft-serve peaks on the mid-upper shoulder — all kept well
// clear of the south-east face (bearing ~5.0 rad) where the cascade pours,
// so no pink lump sits in the middle of the waterfall.
const SIDE_PEAKS: { angle: number; radiusFrac: number; color: string; scale: number }[] = [
  { angle: 2.2, radiusFrac: 0.34, color: candy.strawberry, scale: 1.0 },
  { angle: 3.5, radiusFrac: 0.42, color: candy.candyPink, scale: 0.82 },
  { angle: 0.7, radiusFrac: 0.3, color: candy.strawberryDeep, scale: 0.7 },
]

export function HeroMountain() {
  const summitY = useMemo(() => getTerrainHeight(MX, MZ), [])
  const peaks = useMemo(
    () =>
      SIDE_PEAKS.map((p) => {
        const r = MOUNTAIN_BASE_RADIUS * p.radiusFrac
        const x = Math.cos(p.angle) * r
        const z = Math.sin(p.angle) * r
        return { ...p, x, z, y: getTerrainHeight(MX + x, MZ + z) }
      }),
    [],
  )

  const domeBaseY = summitY + 1

  return (
    <group position={[MX, 0, MZ]}>
      {/* soft cream frosting dome capping the summit, with a pink blush swirl
          on top, on a thick cream collar — reads as whipped buttercream */}
      <mesh position={[0, summitY + 0.4, 0]} scale={[DOME_RX + 3, 4.2, DOME_RX + 3]} castShadow>
        <sphereGeometry args={[1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, domeBaseY, 0]} scale={[DOME_RX, DOME_RY, DOME_RX]} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.vanilla)} />
      </mesh>
      <mesh position={[0, domeBaseY + DOME_RY * 0.55, 0]} scale={[DOME_RX * 0.62, DOME_RY * 0.7, DOME_RX * 0.62]} castShadow>
        <sphereGeometry args={[1, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.strawberry)} />
      </mesh>

      {/* rainbow sprinkles dusted onto the dome's actual curved surface */}
      <Sprinkles
        count={200}
        area={DOME_RX - 3}
        y={0}
        seed={7}
        length={0.9}
        thickness={0.18}
        drape={(x, z) => {
          const r = Math.hypot(x, z) / DOME_RX
          return domeBaseY + DOME_RY * Math.sqrt(Math.max(0, 1 - r * r)) + 0.25
        }}
      />

      {/* the topper — an oversized glossy cherry with a little gold pennant & sugar shimmer */}
      <Cherry radius={8.5} position={[0, domeBaseY + DOME_RY + 3.5, 0]} />
      <Sparkles
        count={28}
        scale={[26, 18, 26]}
        position={[0, domeBaseY + DOME_RY + 5, 0]}
        size={5.5}
        speed={0.45}
        opacity={0.75}
        color={candy.goldBright}
      />
      <Pennant poleHeight={16} color={candy.gold} position={[7, domeBaseY + DOME_RY, 4]} />

      {/* cotton-candy swirl side-peaks — fat fluffy soft-serve, not spikes */}
      {peaks.map((p, i) => (
        <SwirlCone
          key={i}
          baseRadius={17 * p.scale}
          height={24 * p.scale}
          turns={3.4}
          rings={22}
          color={p.color}
          materialKind="frosty"
          position={[p.x, p.y - 2, p.z]}
        />
      ))}
    </group>
  )
}
