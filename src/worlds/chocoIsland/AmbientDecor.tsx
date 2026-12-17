import { useEffect, useMemo } from 'react'
import { mainPathCurve, getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { getTerrainHeight, getMountainHeight } from './terrainHeight'
import { getRiverChannelInfo } from './riverPath'
import { dressingAnchors } from './districtLayout'
import { registerSolidCircles } from './structureColliders'
import { candy, candyShellMaterialProps, caramelMaterialProps, frostyMaterialProps, icingMaterialProps } from './materials/candyPalette'
import { BlobCluster, Bunting, CandyStripePost, Cherry } from './materials/detailKit'
import { createSwirlTexture } from './materials/proceduralTextures'

// Ambient decor — hand-placed hero midground formations + scenic candy-cane
// trail arches spanning the main loop, keeping paths, river, and landmarks
// clear while filling open meadows with layered silhouettes.

function FeatureTree({ pos, scale = 1, tint = candy.strawberryDeep }: { pos: [number, number, number]; scale?: number; tint?: string }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.8, 5, 10]} />
        <meshStandardMaterial color={candy.gingerbread} roughness={0.85} />
      </mesh>
      <BlobCluster position={[0, 6.5, 0]} baseRadius={3} satelliteCount={7} spread={1.05} colors={[tint, candy.strawberry, candy.candyPink, candy.mintDeep]} materialKind="frosty" seed={pos[0] + pos[2]} />
      <Cherry radius={0.7} position={[0, 9.5, 0]} />
    </group>
  )
}

function GiantLollipopTree({
  pos,
  scale = 1,
  tint = candy.candyPink,
  rotY = 0,
}: {
  pos: [number, number, number]
  scale?: number
  tint?: string
  rotY?: number
}) {
  const swirlTex = useMemo(() => createSwirlTexture(tint), [tint])
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.3, 7.6, 12]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 8.8, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[2.5, 2.5, 0.8, 28]} />
        <meshStandardMaterial map={swirlTex} roughness={0.22} metalness={0.04} />
      </mesh>
      <mesh position={[0, 8.8, 0]} castShadow>
        <torusGeometry args={[2.5, 0.22, 10, 28]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.cream)} />
      </mesh>
    </group>
  )
}

function MacaronStackTower({
  pos,
  scale = 1,
  colors = [candy.strawberry, candy.mintDeep, candy.candyLavender],
}: {
  pos: [number, number, number]
  scale?: number
  colors?: [string, string, string]
}) {
  return (
    <group position={pos} scale={scale}>
      {colors.map((col, idx) => {
        const y = 0.8 + idx * 1.9
        const xOff = idx === 1 ? 0.25 : idx === 2 ? -0.18 : 0
        const r = 2.1 - idx * 0.22
        return (
          <group key={idx} position={[xOff, y, 0]} rotation={[0, idx * 0.7, idx === 1 ? 0.05 : -0.04]}>
            <mesh position={[0, -0.42, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[r, r * 0.96, 0.55, 24]} />
              <meshStandardMaterial {...frostyMaterialProps(col)} />
            </mesh>
            <mesh position={[0, 0, 0]} castShadow>
              <cylinderGeometry args={[r * 0.96, r * 0.96, 0.44, 24]} />
              <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
            </mesh>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[r * 0.94, r, 0.55, 24]} />
              <meshStandardMaterial {...frostyMaterialProps(col)} />
            </mesh>
          </group>
        )
      })}
      <Cherry radius={0.55} position={[-0.18, 6.0, 0]} />
    </group>
  )
}

function GlazedBoulderCluster({ pos, scale = 1 }: { pos: [number, number, number]; scale?: number }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 1.1, 0]} scale={[1.3, 0.95, 1.15]} castShadow receiveShadow>
        <sphereGeometry args={[1.6, 18, 14]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      <mesh position={[1.7, 0.75, 0.9]} scale={[1.1, 0.85, 1.0]} castShadow receiveShadow>
        <sphereGeometry args={[1.05, 16, 12]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.strawberryDeep)} />
      </mesh>
      <mesh position={[-1.4, 0.65, -0.7]} scale={[1.05, 0.8, 1.1]} castShadow receiveShadow>
        <sphereGeometry args={[0.95, 16, 12]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.caramel)} />
      </mesh>
    </group>
  )
}

interface ArchPlacement {
  pos: [number, number, number]
  yaw: number
  colorB: string
}

const ARCH_TS = [0.04, 0.14, 0.37, 0.56, 0.74, 0.9]
const ARCH_COLORS = [
  candy.candyRed,
  candy.candyTeal,
  candy.strawberryRich,
  candy.candyPurple,
  candy.candyBlue,
  candy.candyOrange,
]

function TrailArch({ pos, yaw, colorB }: ArchPlacement) {
  const span = PATH_HALF_WIDTH + 1.1
  return (
    <group position={pos} rotation={[0, yaw, 0]}>
      <CandyStripePost height={8.4} radius={0.34} position={[-span, 0, 0]} colorB={colorB} ball ballColor={colorB} />
      <CandyStripePost height={8.4} radius={0.34} position={[span, 0, 0]} colorB={colorB} ball ballColor={colorB} />
      <Bunting from={[-span, 7.9, 0]} to={[span, 7.9, 0]} count={11} sag={1.4} />
    </group>
  )
}

// Landscaped feature clusters filling open meadows between landmarks
const JUNCTIONS: [number, number][] = [
  [45, 40],
  [0, 10],
  [-40, -25],
  [55, -55],
  [90, -25],
  [-25, 48],
  [25, -88],
  [-58, 18],
  [-160, -55],
  [182, 58],
  [-72, -172],
  // additional midground clusters so wide meadows never read empty
  [18, -32],
  [-72, -32],
  [-78, 72],
  [118, -72],
  [105, 58],
  [-145, -18],
  [35, 118],
  [-18, -108],
]

/** A big hero prop must not stand on the trail, in the chocolate river, up
 * the mountain, in water, or inside a filler structure. */
function treeSiteClear(x: number, z: number): boolean {
  if (getTerrainHeight(x, z) < 0.65) return false
  if (getPathDistance(x, z) < PATH_HALF_WIDTH + 14) return false
  const river = getRiverChannelInfo(x, z)
  if (river.distance < river.halfWidth + 10) return false
  if (getMountainHeight(x, z) > 2) return false
  for (const a of dressingAnchors) if (Math.hypot(x - a.x, z - a.z) < a.r + 6) return false
  return true
}

export function AmbientDecor() {
  const arches = useMemo<ArchPlacement[]>(() => {
    const out: ArchPlacement[] = []
    ARCH_TS.forEach((t, idx) => {
      const p = mainPathCurve.getPointAt(t)
      const tan = mainPathCurve.getTangentAt(t)
      const river = getRiverChannelInfo(p.x, p.z)
      if (river.distance < river.halfWidth + 8) return
      const y = getTerrainHeight(p.x, p.z)
      if (y < 0.8) return
      out.push({
        pos: [p.x, y, p.z],
        yaw: Math.atan2(tan.x, tan.z),
        colorB: ARCH_COLORS[idx % ARCH_COLORS.length],
      })
    })
    return out
  }, [])

  const decorSpots = useMemo(() => {
    const list: {
      key: string
      pos: [number, number, number]
      scale: number
      tint?: string
      kind: 'tree' | 'lolli' | 'macaron' | 'boulder'
      rotY: number
    }[] = []
    JUNCTIONS.forEach(([x, z], i) => {
      const spots: { d: [number, number]; scale: number; tint?: string; kind: 'tree' | 'lolli' | 'macaron' | 'boulder' }[] = [
        {
          d: [0, 0],
          scale: 0.88 + (i % 3) * 0.16,
          tint: [candy.strawberryDeep, candy.candyPurple, candy.mintDeep][i % 3],
          kind: i % 4 === 1 ? 'macaron' : 'tree',
        },
        {
          d: [6.5, -4.5],
          scale: 0.85,
          tint: [candy.candyRed, candy.candyTeal, candy.candyBlue, candy.candyPink][i % 4],
          kind: i % 2 === 0 ? 'lolli' : 'tree',
        },
        {
          d: [-5.5, 5.5],
          scale: 0.82,
          tint: candy.candyPink,
          kind: i % 3 === 0 ? 'boulder' : 'tree',
        },
      ]
      spots.forEach((s, k) => {
        const tx = x + s.d[0]
        const tz = z + s.d[1]
        if (!treeSiteClear(tx, tz)) return
        list.push({
          key: `${i}-${k}`,
          pos: [tx, getTerrainHeight(tx, tz), tz],
          scale: s.scale,
          tint: s.tint,
          kind: s.kind,
          rotY: i * 0.7,
        })
      })
    })
    return list
  }, [])

  useEffect(() => {
    const span = PATH_HALF_WIDTH + 1.1
    const circles = decorSpots.map((s) => ({
      x: s.pos[0],
      z: s.pos[2],
      radius:
        s.kind === 'macaron'
          ? 2.0 * s.scale
          : s.kind === 'boulder'
            ? 2.1 * s.scale
            : s.kind === 'lolli'
              ? 0.45 * s.scale
              : 0.85 * s.scale,
    }))
    for (const a of arches) {
      const cosY = Math.cos(a.yaw)
      const sinY = Math.sin(a.yaw)
      circles.push(
        { x: a.pos[0] - span * cosY, z: a.pos[2] + span * sinY, radius: 0.45 },
        { x: a.pos[0] + span * cosY, z: a.pos[2] - span * sinY, radius: 0.45 },
      )
    }
    return registerSolidCircles(circles)
  }, [arches, decorSpots])

  return (
    <group>
      {arches.map((a, i) => (
        <TrailArch key={`arch-${i}`} {...a} />
      ))}

      {decorSpots.map((s) => {
        if (s.kind === 'lolli') {
          return <GiantLollipopTree key={s.key} pos={s.pos} scale={s.scale} tint={s.tint} rotY={s.rotY} />
        }
        if (s.kind === 'macaron') {
          return <MacaronStackTower key={s.key} pos={s.pos} scale={s.scale} />
        }
        if (s.kind === 'boulder') {
          return <GlazedBoulderCluster key={s.key} pos={s.pos} scale={s.scale} />
        }
        return <FeatureTree key={s.key} pos={s.pos} scale={s.scale} tint={s.tint} />
      })}
    </group>
  )
}

