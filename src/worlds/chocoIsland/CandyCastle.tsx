import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { interactionPulseState } from './navigation'
import { playFountainSplashSound } from './chocoAudio'
import { useChocoStore } from './chocoStore'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerSolidCircles, registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { CandyEntranceSign } from './CandyEntranceSign'
import {
  candy,
  frostyMaterialProps,
  icingMaterialProps,
  candyShellMaterialProps,
  caramelMaterialProps,
} from './materials/candyPalette'
import {
  ArchWindow,
  Bunting,
  Cherry,
  GumdropRow,
  IcingDripTrim,
  Pennant,
  ScallopEdge,
  Sprinkles,
  SwirlCone,
} from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'

// Candy Castle — the Contact landmark and the island's grand far-east
// anchor. Cream soft-serve walls, five candy-topped towers rising to a
// central keep, a gold-lattice gate, gumdrop trim, pennants, and a forecourt
// chocolate fountain. Built entirely from detailKit parts + bespoke
// geometry — no bare primitive left as a finished surface.

const D = getDistrict('contact')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)
const GATE_YAW = 0.6 // gate faces roughly toward the south-west approach path
const COLLIDER_RADIUS = 27

const PLATFORM_R = 31
const KEEP_H = 30 // fluted keep drums; the roof adds much more on top
const CORNER_H = 31
const WALL_H = 20
const WALL_T = 3.6
const RING = 19 // corner-tower ring radius
const BASE_Y = 1.7 // platform top surface, local

const ROOF_COLORS = [candy.candyBlue, candy.strawberryDeep, candy.candyPurple, candy.candyOrange]

function Tower({
  position,
  height,
  radius,
  roofColor,
  keep = false,
}: {
  position: [number, number, number]
  height: number
  radius: number
  roofColor: string
  keep?: boolean
}) {
  const roofH = radius * (keep ? 4 : 3.4)
  const rimHigh = useMemo(() => circleRimPoints(radius + 0.15, 14), [radius])
  const pilasters = 16
  return (
    <group position={position}>
      {/* fluted shaft: a core cylinder plus a ring of half-round pilasters */}
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.1, height, 32]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      {Array.from({ length: pilasters }, (_, i) => {
        const a = (i / pilasters) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * radius, height / 2, Math.sin(a) * radius]} castShadow>
            <capsuleGeometry args={[radius * 0.11, height * 0.9, 4, 8]} />
            <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
          </mesh>
        )
      })}
      {/* gold belt course */}
      <mesh position={[0, height * 0.44, 0]} castShadow>
        <cylinderGeometry args={[radius * 1.16, radius * 1.16, 0.9, 32]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.gold)} />
      </mesh>
      {/* flared corbel ring under the roof */}
      <mesh position={[0, height + 0.4, 0]} castShadow>
        <cylinderGeometry args={[radius * 1.34, radius * 1.06, 1.8, 32]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <IcingDripTrim points={rimHigh} y={height} beadRadius={0.4} droop={0.7} />
      {/* swirled candy roof + gumdrop rings + cherry + pennant */}
      <SwirlCone position={[0, height + 1.2, 0]} baseRadius={radius * 1.32} height={roofH} color={roofColor} turns={3} rings={keep ? 22 : 17} />
      {[0.2, 0.46, 0.72].map((f) => (
        <GumdropRow key={f} points={circleRimPoints(radius * 1.32 * (1 - f) ** 0.85 + 0.25, 9)} y={height + 1.2 + f * roofH} radius={0.34} />
      ))}
      <Cherry radius={0.75} position={[0, height + 1.2 + roofH + 0.5, 0]} />
      <Pennant poleHeight={keep ? 5.5 : 3.8} color={roofColor} position={[0, height + 1.2 + roofH + 1.1, 0]} />
      {/* glowing arched windows, mounted BETWEEN pilasters and pushed proud */}
      {[0.62, 0.34].map((f, i) => (
        <ArchWindow key={i} position={[0, height * f, radius + 0.42]} axis="z" dir={1} width={1.5} height={2.6 - i * 0.4} />
      ))}
      {[0.62, 0.34].map((f, i) => (
        <ArchWindow key={`b${i}`} position={[0, height * f, -radius - 0.42]} axis="z" dir={-1} width={1.5} height={2.6 - i * 0.4} />
      ))}
    </group>
  )
}

/** A fluted drum section — the reusable body unit for both the corner
 * towers (via Tower) and the central keep. */
function Drum({
  y,
  height,
  radius,
  pilasters = 18,
  color = candy.cream,
}: {
  y: number
  height: number
  radius: number
  pilasters?: number
  color?: string
}) {
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.06, height, 40]} />
        <meshStandardMaterial {...frostyMaterialProps(color)} />
      </mesh>
      {Array.from({ length: pilasters }, (_, i) => {
        const a = (i / pilasters) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * radius, height / 2, Math.sin(a) * radius]} castShadow>
            <capsuleGeometry args={[radius * 0.075, height * 0.92, 4, 8]} />
            <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
          </mesh>
        )
      })}
      <mesh position={[0, height * 0.5, 0]} castShadow>
        <cylinderGeometry args={[radius * 1.12, radius * 1.12, 0.9, 40]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.gold)} />
      </mesh>
    </group>
  )
}

/** The central keep — two stacked fluted drums, ringed with glowing arch
 * windows, capped by the tallest candy roof. */
function Keep() {
  const lowerR = RING * 0.72
  const upperR = RING * 0.5
  const lowerH = KEEP_H
  const upperH = KEEP_H * 0.62
  const roofH = upperR * 3.6
  const topY = BASE_Y + lowerH + upperH
  return (
    <group position={[0, 0, 2]}>
      <Drum y={BASE_Y} height={lowerH} radius={lowerR} pilasters={22} />
      <mesh position={[0, BASE_Y + lowerH + 0.3, 0]} castShadow>
        <cylinderGeometry args={[lowerR * 1.2, lowerR * 0.9, 2, 40]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <IcingDripTrim points={circleRimPoints(lowerR + 0.2, 26)} y={BASE_Y + lowerH} beadRadius={0.5} droop={1} />
      <Drum y={BASE_Y + lowerH + 1} height={upperH} radius={upperR} pilasters={16} />
      <mesh position={[0, topY + 0.4, 0]} castShadow>
        <cylinderGeometry args={[upperR * 1.3, upperR * 0.95, 1.8, 40]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <IcingDripTrim points={circleRimPoints(upperR + 0.2, 20)} y={topY} beadRadius={0.42} droop={0.8} />
      <SwirlCone position={[0, topY + 1, 0]} baseRadius={upperR * 1.3} height={roofH} color={candy.strawberryDeep} turns={3.2} rings={26} />
      {[0.16, 0.4, 0.64, 0.85].map((f) => (
        <GumdropRow key={f} points={circleRimPoints(upperR * 1.3 * (1 - f) ** 0.85 + 0.2, 10)} y={topY + 1 + f * roofH} radius={0.36} />
      ))}
      <Cherry radius={1} position={[0, topY + 1 + roofH + 0.6, 0]} />
      <Pennant poleHeight={7} color={candy.strawberryDeep} position={[0, topY + 1 + roofH + 1.4, 0]} />
      {/* ring of glowing arch windows around both drums */}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.3
        return (
          <group key={i} rotation={[0, -a + Math.PI / 2, 0]}>
            <ArchWindow position={[0, BASE_Y + lowerH * 0.6, lowerR + 0.4]} axis="z" dir={1} width={1.8} height={3.4} />
            <ArchWindow position={[0, BASE_Y + lowerH * 0.28, lowerR + 0.4]} axis="z" dir={1} width={1.6} height={2.8} />
          </group>
        )
      })}
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={`u${i}`} rotation={[0, -a + Math.PI / 2, 0]}>
            <ArchWindow position={[0, BASE_Y + lowerH + 1 + upperH * 0.5, upperR + 0.4]} axis="z" dir={1} width={1.4} height={2.6} />
          </group>
        )
      })}
    </group>
  )
}

function CurtainWall({ from, to }: { from: [number, number]; to: [number, number] }) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const len = Math.hypot(dx, dz)
  const angle = Math.atan2(dz, dx)
  const mid: [number, number, number] = [(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]
  const merlons = Math.max(5, Math.round(len / 2.6))
  return (
    <group position={mid} rotation={[0, -angle, 0]}>
      <mesh position={[0, WALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, WALL_H, WALL_T]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, WALL_H * 0.66, 0]} castShadow>
        <boxGeometry args={[len, 0.5, WALL_T + 0.3]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.gold)} />
      </mesh>
      <ScallopEdge length={len - 1} count={merlons} radius={0.95} position={[0, WALL_H, 0]} color={candy.marshmallow} />
      <IcingDripTrim
        points={Array.from({ length: merlons }, (_, i) => [-len / 2 + 0.5 + (i / (merlons - 1)) * (len - 1), WALL_T / 2 + 0.05])}
        y={WALL_H - 0.5}
        beadRadius={0.34}
        droop={0.6}
      />
      {len > 12 && (
        <>
          <ArchWindow position={[0, WALL_H * 0.4, WALL_T / 2 + 0.4]} axis="z" dir={1} width={1.6} height={3} />
          <ArchWindow position={[0, WALL_H * 0.4, -WALL_T / 2 - 0.4]} axis="z" dir={-1} width={1.6} height={3} />
        </>
      )}
    </group>
  )
}

function GatePylon({ x }: { x: number }) {
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, WALL_H * 0.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3, 3.4, WALL_H * 1.3, 24]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 3, WALL_H * 0.65, Math.sin(a) * 3]} castShadow>
            <capsuleGeometry args={[0.28, WALL_H * 1.1, 4, 8]} />
            <meshStandardMaterial {...frostyMaterialProps(candy.marshmallow)} />
          </mesh>
        )
      })}
      <mesh position={[0, WALL_H * 1.32, 0]} castShadow>
        <cylinderGeometry args={[3.7, 3.1, 1.6, 24]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.gold)} />
      </mesh>
      <SwirlCone position={[0, WALL_H * 1.4, 0]} baseRadius={3.6} height={11} color={candy.candyRed} turns={2.8} rings={14} />
      <Cherry radius={0.6} position={[0, WALL_H * 1.4 + 11.6, 0]} />
      <Pennant poleHeight={3.4} color={candy.candyRed} position={[0, WALL_H * 1.4 + 12, 0]} />
    </group>
  )
}

function Gate() {
  const half = 4.5
  return (
    <group position={[0, 0, -RING - WALL_T / 2 - 1.5]}>
      <GatePylon x={-half - 3} />
      <GatePylon x={half + 3} />
      {/* arch lintel spanning the pylons */}
      <mesh position={[0, WALL_H - 1, 0]} castShadow receiveShadow>
        <boxGeometry args={[half * 2 + 8, 5, WALL_T + 3]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, WALL_H - 3.5, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[half + 1.4, half + 1.4, WALL_T + 3, 24, 1, false, Math.PI, Math.PI]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <ScallopEdge length={half * 2 + 7} count={11} radius={0.9} position={[0, WALL_H + 1.5, 0]} color={candy.marshmallow} />
      {/* shallow milk-chocolate recess */}
      <mesh position={[0, 6.5, 0.4]}>
        <boxGeometry args={[half * 2, 13, WALL_T]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} roughness={0.5} />
      </mesh>
      <mesh position={[0, 13, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[half, half, WALL_T, 22, 1, false, Math.PI, Math.PI]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} roughness={0.5} />
      </mesh>
      {/* bold gold lattice grille, proud of the recess */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={`v${i}`} position={[-half + (i * half * 2) / 6, 6.5, WALL_T / 2 + 0.6]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 13, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={`h${i}`} position={[0, 0.6 + i * 1.85, WALL_T / 2 + 0.6]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, half * 2, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </mesh>
      ))}
      <GumdropRow points={[[-half - 0.5, WALL_T / 2 + 0.7], [half + 0.5, WALL_T / 2 + 0.7]]} y={12.5} radius={0.7} />
    </group>
  )
}

function Fountain() {
  const wellRef = useRef<Group>(null)
  const dropRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const elapsed = (performance.now() - interactionPulseState.fountainPulseAt) / 1000
    const burst = elapsed >= 0 && elapsed < 2.2 ? Math.sin(((2.2 - elapsed) / 2.2) * (Math.PI / 2)) : 0
    if (wellRef.current) wellRef.current.scale.setScalar(1 + Math.sin(t * 3) * 0.06 + burst * 0.36)
    dropRefs.current.forEach((drop, i) => {
      if (!drop) return
      const phase = (t * (0.85 + burst * 0.9) + i / 6) % 1
      const angle = (i / 6) * Math.PI * 2 + t * 0.25
      const radial = 0.35 + phase * (1.65 + burst * 0.85)
      const height = 3.7 + Math.sin(phase * Math.PI) * (1.9 + burst * 1.9) - phase * 1.8
      const s = Math.sin(phase * Math.PI) * (0.95 + burst * 0.4)
      drop.position.set(Math.cos(angle) * radial, height, Math.sin(angle) * radial)
      drop.scale.setScalar(Math.max(0.05, s))
    })
  })
  return (
    <group
      position={[0, BASE_Y - 0.4, -PLATFORM_R - 5]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 5) return
        e.stopPropagation()
        interactionPulseState.fountainPulseAt = performance.now()
        playFountainSplashSound()
        useChocoStore.getState().showToast('Chocolate fountain splash!')
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {/* wide shallow basin filled with chocolate */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[4.6, 5.2, 1.2, 30]} />
        <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[4, 4, 0.5, 30]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} roughness={0.1} metalness={0.2} />
      </mesh>
      {/* pedestal + upper bowl */}
      <mesh position={[0, 2, 0]} castShadow>
        <cylinderGeometry args={[0.9, 1.3, 2, 18]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 3.05, 0]} castShadow>
        <cylinderGeometry args={[2.1, 0.6, 0.7, 24]} />
        <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
      </mesh>
      <mesh position={[0, 3.45, 0]}>
        <cylinderGeometry args={[1.75, 1.75, 0.35, 24]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} roughness={0.1} metalness={0.2} />
      </mesh>
      {/* soft chocolate welling over the lip — a dome + overflow torus */}
      <group ref={wellRef} position={[0, 3.55, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[1.15, 18, 14]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
        </mesh>
        <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.75, 0.4, 12, 24]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
        </mesh>
      </group>
      {/* arcing chocolate droplet splashes */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            dropRefs.current[i] = el
          }}
        >
          <sphereGeometry args={[0.24, 10, 8]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.caramel)} />
        </mesh>
      ))}
      <Cherry radius={0.5} position={[0, 5, 0]} />
      <GumdropRow points={[[-4, 0], [4, 0], [0, -4], [0, 4]]} y={1.4} radius={0.55} />
    </group>
  )
}

export function CandyCastle() {
  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS, { solidRadius: 19.5 })
    const cosG = Math.cos(GATE_YAW)
    const sinG = Math.sin(GATE_YAW)
    const towerCorners: [number, number][] = [
      [-RING, -RING],
      [RING, -RING],
      [RING, RING],
      [-RING, RING],
    ]
    const clearTowers = registerSolidCircles(
      towerCorners.map(([lx, lz]) => ({
        x: CX + lx * cosG + lz * sinG,
        z: CZ - lx * sinG + lz * cosG,
        radius: 4.2,
      })),
    )
    return () => {
      unregisterStructureCollider(id)
      clearTowers()
    }
  }, [])

  const corners = useMemo<[number, number][]>(
    () => [
      [-RING, -RING],
      [RING, -RING],
      [RING, RING],
      [-RING, RING],
    ],
    [],
  )
  const platformRim = useMemo(() => circleRimPoints(PLATFORM_R - 0.4, 54), [])

  return (
    <group position={[CX, GROUND - 2, CZ]} rotation={[0, GATE_YAW, 0]}>
      {/* raised platform — sunk into the terrain; its drip trim hides the
          seam (terrain overlap is expected, not fought) */}
      <mesh position={[0, -1.4, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[PLATFORM_R, PLATFORM_R + 4, 9, 54]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanillaDeep)} />
      </mesh>
      <mesh position={[0, BASE_Y - 0.3, 0]} receiveShadow>
        <cylinderGeometry args={[PLATFORM_R - 0.5, PLATFORM_R - 0.2, 0.7, 54]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <IcingDripTrim points={platformRim} y={BASE_Y - 0.1} beadRadius={0.75} droop={1.4} color={candy.cream} />
      {/* forecourt apron in front of the gate, holding the fountain */}
      <mesh position={[0, BASE_Y - 1, -PLATFORM_R - 7]} receiveShadow castShadow>
        <cylinderGeometry args={[15, 16.5, 3, 40]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanillaDeep)} />
      </mesh>
      <mesh position={[0, BASE_Y - 0.45, -PLATFORM_R - 7]} receiveShadow>
        <cylinderGeometry args={[14.4, 14.6, 0.5, 40]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      {/* short flight linking apron to the main platform */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, BASE_Y - 0.3 - i * 0.45, -PLATFORM_R + 1 - i * 2]} receiveShadow castShadow>
          <boxGeometry args={[13 - i, 0.7, 2.4]} />
          <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
        </mesh>
      ))}

      {/* curtain walls between the four corners; gate side has flanking stubs */}
      <CurtainWall from={corners[0]} to={corners[1]} />
      <CurtainWall from={corners[1]} to={corners[2]} />
      <CurtainWall from={corners[3]} to={corners[2]} />
      <mesh position={[-RING / 2 - 3, WALL_H / 2, -RING]} castShadow receiveShadow>
        <boxGeometry args={[RING - 7, WALL_H, WALL_T]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[RING / 2 + 3, WALL_H / 2, -RING]} castShadow receiveShadow>
        <boxGeometry args={[RING - 7, WALL_H, WALL_T]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>

      <Gate />

      <Keep />

      {/* four corner towers */}
      {corners.map((c, i) => (
        <Tower key={i} position={[c[0], BASE_Y, c[1]]} height={CORNER_H} radius={3.8} roofColor={ROOF_COLORS[i]} />
      ))}
      {/* two shorter mid-wall towers on the long sides for a fuller skyline */}
      <Tower position={[-RING, BASE_Y, 0]} height={CORNER_H * 0.8} radius={3} roofColor={candy.candyYellow} />
      <Tower position={[RING, BASE_Y, 0]} height={CORNER_H * 0.8} radius={3} roofColor={candy.candyTeal} />

      <Fountain />
      <CandyEntranceSign label="CONTACT · CASTLE" position={[8.2, BASE_Y - 0.45, -PLATFORM_R - 14.5]} rotationY={Math.PI - 0.25} postColor={candy.strawberryDeep} />

      <Sprinkles count={140} area={PLATFORM_R - 5} y={BASE_Y + 0.15} seed={7} length={0.5} thickness={0.11} />
      <Bunting from={[-RING, CORNER_H + 2, -RING]} to={[RING, CORNER_H + 2, -RING]} count={16} sag={3} />
    </group>
  )
}

