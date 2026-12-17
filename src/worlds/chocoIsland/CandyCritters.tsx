import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, type Group } from 'three'
import { getTerrainHeight } from './terrainHeight'
import { characterState } from './characterState'
import { SUMMIT_OVERLOOK } from './mountainTrailLayout'
import { candy, candyShellMaterialProps, icingMaterialProps } from './materials/candyPalette'

interface ButterflySpec {
  cx: number
  cz: number
  baseY: number
  radiusX: number
  radiusZ: number
  speed: number
  phase: number
  color: string
  scale: number
}

interface GummySpec {
  cx: number
  cz: number
  baseY: number
  hopHeight: number
  hopSpeed: number
  orbitRadius: number
  phase: number
  color: string
}

const BUTTERFLY_CENTERS: [number, number][] = [
  [90, 135],
  [94, 128],
  [84, 140],
  [-10, 60],
  [-4, 54],
  [-16, 65],
  [152, 86],
  [158, 96],
  [22, -16],
  [14, -24],
  [156, -8],
  [162, -24],
  [-46, -42],
  [92, 12],
]

const BUTTERFLY_COLORS = [
  candy.candyPink,
  candy.candyLavender,
  candy.mintDeep,
  candy.candyYellow,
  candy.skyPink,
]

const GUMMY_LOCATIONS: [number, number][] = [
  [-128, -124], // Gingerbread Village
  [-86, 18],    // Candy Castle forecourt
  [154, -28],   // Arrival Station lawn
  [52, 90],     // Toffee Beanstalk
  [92, 6],      // East Picnic grove
  [-34, -40],   // Wishing Well
]

const GUMMY_COLORS = [
  candy.strawberryDeep,
  candy.mintRich,
  candy.candyLavender,
  candy.candyOrange,
  candy.candyYellow,
  candy.candyPink,
]

function SugarButterfly({ spec }: { spec: ButterflySpec }) {
  const rootRef = useRef<Group>(null)
  const leftWingRef = useRef<Group>(null)
  const rightWingRef = useRef<Group>(null)
  const scareRef = useRef({ ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, panic: 0 })

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime * spec.speed + spec.phase
    const bx = spec.cx + Math.sin(t) * spec.radiusX
    const bz = spec.cz + Math.sin(t * 2) * spec.radiusZ * 0.6
    const by = spec.baseY + Math.sin(t * 3.1) * 0.85

    const sc = scareRef.current
    const px = characterState.position.x
    const py = characterState.position.y + 1.4
    const pz = characterState.position.z
    const wx = bx + sc.ox
    const wy = by + sc.oy
    const wz = bz + sc.oz
    const rx = wx - px
    const ry = wy - py
    const rz = wz - pz
    const dist = Math.hypot(rx, ry, rz)
    const playerSpd = Math.abs(characterState.speed)
    if (dist < 8.5 && dist > 0.05 && (playerSpd > 3.5 || dist < 4.5)) {
      const push = ((8.5 - dist) / 8.5) * (18 + Math.min(20, playerSpd * 0.6))
      sc.vx += (rx / dist) * push * dt
      sc.vz += (rz / dist) * push * dt
      sc.vy += (9 + (8.5 - dist) * 1.4) * dt
      sc.panic = Math.min(1, sc.panic + dt * 5.5)
    } else {
      sc.panic = Math.max(0, sc.panic - dt * 1.4)
    }

    // Softly spring back toward natural orbit once clear
    sc.vx += -sc.ox * 2.2 * dt
    sc.vy += -sc.oy * 2.4 * dt
    sc.vz += -sc.oz * 2.2 * dt
    const damp = Math.exp(-3.1 * dt)
    sc.vx *= damp
    sc.vy *= damp
    sc.vz *= damp
    sc.ox += sc.vx * dt
    sc.oy = Math.max(-0.5, Math.min(11, sc.oy + sc.vy * dt))
    sc.oz += sc.vz * dt

    const dx = Math.cos(t) * spec.radiusX * spec.speed + sc.vx
    const dz = Math.cos(t * 2) * spec.radiusZ * 1.2 * spec.speed + sc.vz

    if (rootRef.current) {
      rootRef.current.position.set(bx + sc.ox, by + sc.oy, bz + sc.oz)
      rootRef.current.rotation.y = Math.atan2(dx, dz)
    }

    const flapRate = 15 + sc.panic * 14
    const flap = Math.sin(clock.elapsedTime * flapRate + spec.phase * 4) * 0.72 + 0.15
    if (leftWingRef.current) leftWingRef.current.rotation.z = flap
    if (rightWingRef.current) rightWingRef.current.rotation.z = -flap
  })

  return (
    <group ref={rootRef} scale={spec.scale}>
      {/* Cream sugar body */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.07, 0.36, 4, 8]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      {/* Left wing */}
      <group ref={leftWingRef} position={[-0.04, 0.02, 0]}>
        <mesh position={[-0.32, 0, 0.08]} rotation={[-Math.PI / 2, 0, 0.25]} scale={[1.2, 0.85, 1]}>
          <circleGeometry args={[0.28, 12]} />
          <meshStandardMaterial
            color={spec.color}
            emissive={spec.color}
            emissiveIntensity={0.35}
            transparent
            opacity={0.86}
            side={DoubleSide}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[-0.24, 0, -0.14]} rotation={[-Math.PI / 2, 0, -0.25]} scale={[0.9, 0.7, 1]}>
          <circleGeometry args={[0.22, 10]} />
          <meshStandardMaterial
            color={candy.cream}
            emissive={spec.color}
            emissiveIntensity={0.25}
            transparent
            opacity={0.82}
            side={DoubleSide}
            roughness={0.35}
          />
        </mesh>
      </group>
      {/* Right wing */}
      <group ref={rightWingRef} position={[0.04, 0.02, 0]}>
        <mesh position={[0.32, 0, 0.08]} rotation={[-Math.PI / 2, 0, -0.25]} scale={[1.2, 0.85, 1]}>
          <circleGeometry args={[0.28, 12]} />
          <meshStandardMaterial
            color={spec.color}
            emissive={spec.color}
            emissiveIntensity={0.35}
            transparent
            opacity={0.86}
            side={DoubleSide}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[0.24, 0, -0.14]} rotation={[-Math.PI / 2, 0, 0.25]} scale={[0.9, 0.7, 1]}>
          <circleGeometry args={[0.22, 10]} />
          <meshStandardMaterial
            color={candy.cream}
            emissive={spec.color}
            emissiveIntensity={0.25}
            transparent
            opacity={0.82}
            side={DoubleSide}
            roughness={0.35}
          />
        </mesh>
      </group>
    </group>
  )
}

function GummyCritter({ spec }: { spec: GummySpec }) {
  const rootRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + spec.phase
    const orbitAngle = t * 0.42
    const x = spec.cx + Math.cos(orbitAngle) * spec.orbitRadius
    const z = spec.cz + Math.sin(orbitAngle) * spec.orbitRadius
    const hopSin = Math.abs(Math.sin(t * spec.hopSpeed))
    const hopY = hopSin * spec.hopHeight
    const y = getTerrainHeight(x, z) + 0.55 + hopY

    if (rootRef.current) {
      rootRef.current.position.set(x, y, z)
      rootRef.current.rotation.y = -orbitAngle
    }
    if (bodyRef.current) {
      const stretch = 0.88 + hopSin * 0.24
      const squash = 1 / Math.sqrt(stretch)
      bodyRef.current.scale.set(squash, stretch, squash)
    }
  })

  return (
    <group ref={rootRef} position={[spec.cx, spec.baseY + 0.55, spec.cz]}>
      <group ref={bodyRef}>
        {/* Glossy gummy dome body */}
        <mesh castShadow>
          <sphereGeometry args={[0.68, 16, 14]} />
          <meshStandardMaterial {...candyShellMaterialProps(spec.color)} />
        </mesh>
        {/* Cream belly frosting dot */}
        <mesh position={[0, -0.08, 0.52]} scale={[0.72, 0.65, 0.4]}>
          <sphereGeometry args={[0.45, 12, 10]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
        {/* Cute round gummy ears */}
        {[-0.36, 0.36].map((ex, i) => (
          <mesh key={i} position={[ex, 0.58, 0.05]} castShadow>
            <sphereGeometry args={[0.22, 10, 8]} />
            <meshStandardMaterial {...candyShellMaterialProps(spec.color)} />
          </mesh>
        ))}
        {/* Tiny licorice eyes */}
        {[-0.22, 0.22].map((ex, i) => (
          <mesh key={i} position={[ex, 0.18, 0.58]}>
            <sphereGeometry args={[0.085, 8, 8]} />
            <meshStandardMaterial color={candy.licorice} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Animated sugar-butterflies fluttering over flower groves and cute bouncing
 *  gummy-puff critters adding cheerful life around the island landmarks. */
export function CandyCritters() {
  const butterflies = useMemo<ButterflySpec[]>(
    () => [
      ...BUTTERFLY_CENTERS.map(([cx, cz], i) => ({
        cx,
        cz,
        baseY: getTerrainHeight(cx, cz) + 3.4 + (i % 3) * 0.9,
        radiusX: 4.5 + (i % 4) * 1.4,
        radiusZ: 3.8 + ((i + 1) % 3) * 1.3,
        speed: 0.65 + (i % 5) * 0.12,
        phase: i * 1.13,
        color: BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length],
        scale: 1.35 + (i % 3) * 0.22,
      })),
      // 3 extra Sugar Butterflies fluttering near the Cherry Summit railing
      ...[0, 1, 2].map((i) => ({
        cx: SUMMIT_OVERLOOK.x + Math.cos(i * 2.1 + 0.6) * 5.2,
        cz: SUMMIT_OVERLOOK.z + Math.sin(i * 2.1 + 0.6) * 5.2,
        baseY: SUMMIT_OVERLOOK.y + 3.1 + i * 0.55,
        radiusX: 3.6 + i * 0.8,
        radiusZ: 3.2 + i * 0.7,
        speed: 0.72 + i * 0.14,
        phase: 20 + i * 1.9,
        color: BUTTERFLY_COLORS[(i + 1) % BUTTERFLY_COLORS.length],
        scale: 1.45,
      })),
    ],
    [],
  )

  const gummies = useMemo<GummySpec[]>(
    () =>
      GUMMY_LOCATIONS.map(([cx, cz], i) => ({
        cx,
        cz,
        baseY: getTerrainHeight(cx, cz),
        hopHeight: 1.25 + (i % 2) * 0.35,
        hopSpeed: 2.7 + (i % 3) * 0.4,
        orbitRadius: 2.4 + (i % 2) * 0.8,
        phase: i * 1.4,
        color: GUMMY_COLORS[i % GUMMY_COLORS.length],
      })),
    [],
  )

  return (
    <group>
      {butterflies.map((spec, i) => (
        <SugarButterfly key={`bf-${i}`} spec={spec} />
      ))}
      {gummies.map((spec, i) => (
        <GummyCritter key={`gm-${i}`} spec={spec} />
      ))}
    </group>
  )
}
