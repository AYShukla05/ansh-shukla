import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import { AdditiveBlending, DoubleSide, ExtrudeGeometry, Shape, type Group, type Mesh } from 'three'
import { districts } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { BOUNCE_PADS, SUGAR_STARS, bouncePadPulse, type BouncePadSpec } from './sugarPropsLayout'
import { characterState } from './characterState'
import { useChocoStore } from './chocoStore'
import { useGameStore } from '../../store/useGameStore'
import { candy, candyShellMaterialProps, cookieMaterialProps, icingMaterialProps } from './materials/candyPalette'

function seededUnit(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7 + 42) * 43758.5453
  return n - Math.floor(n)
}

const CONFETTI_COLORS = [
  candy.candyPink,
  candy.goldBright,
  candy.candyTeal,
  candy.candyPurple,
  candy.candyRed,
  candy.candyYellow,
  candy.candyBlue,
]

interface ConfettiPiece {
  vx: number
  vy: number
  vz: number
  spinX: number
  spinY: number
  spinZ: number
  scale: number
  color: string
}

function SugarConfettiBurst({ celebrationAt }: { celebrationAt: number }) {
  const groupRef = useRef<Group>(null)
  const originRef = useRef<{ x: number; y: number; z: number } | null>(null)
  const pieceRefs = useRef<(Mesh | null)[]>([])

  const pieces = useMemo<ConfettiPiece[]>(() => {
    const out: ConfettiPiece[] = []
    for (let i = 0; i < 46; i++) {
      const angle = seededUnit(i, 1) * Math.PI * 2
      const horiz = 3.5 + seededUnit(i, 2) * 9.5
      out.push({
        vx: Math.cos(angle) * horiz,
        vy: 8.5 + seededUnit(i, 3) * 9.5,
        vz: Math.sin(angle) * horiz,
        spinX: (seededUnit(i, 4) - 0.5) * 12,
        spinY: (seededUnit(i, 5) - 0.5) * 12,
        spinZ: (seededUnit(i, 6) - 0.5) * 12,
        scale: 0.7 + seededUnit(i, 7) * 0.75,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      })
    }
    return out
  }, [])

  useFrame(() => {
    if (!originRef.current) {
      originRef.current = {
        x: characterState.position.x,
        y: characterState.position.y + 1.8,
        z: characterState.position.z,
      }
      if (groupRef.current) {
        groupRef.current.position.set(originRef.current.x, originRef.current.y, originRef.current.z)
      }
    }
    const elapsed = Math.max(0, (performance.now() - celebrationAt) / 1000)
    const gravity = 11.5
    const drag = Math.exp(-elapsed * 0.55)
    const fade = elapsed > 3.2 ? Math.max(0, 1 - (elapsed - 3.2) / 1.1) : 1

    pieces.forEach((p, i) => {
      const mesh = pieceRefs.current[i]
      if (!mesh) return
      if (fade <= 0) {
        mesh.scale.setScalar(0)
        return
      }
      const x = p.vx * elapsed * drag
      const z = p.vz * elapsed * drag
      const y = Math.max(-1.2, p.vy * elapsed - 0.5 * gravity * elapsed * elapsed)
      mesh.position.set(x, y, z)
      mesh.rotation.set(p.spinX * elapsed, p.spinY * elapsed, p.spinZ * elapsed)
      mesh.scale.setScalar(p.scale * fade)
    })
  })

  return (
    <group ref={groupRef}>
      {pieces.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            pieceRefs.current[i] = el
          }}
        >
          <boxGeometry args={[0.38, 0.22, 0.08]} />
          <meshStandardMaterial
            color={p.color}
            emissive={p.color}
            emissiveIntensity={0.45}
            roughness={0.28}
            side={DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

function CharacterSparkleTrail() {
  const trailRef = useRef<Group>(null)

  useFrame(() => {
    if (!trailRef.current) return
    trailRef.current.position.set(
      characterState.position.x,
      characterState.position.y + 0.9,
      characterState.position.z,
    )
  })

  return (
    <group ref={trailRef}>
      <Sparkles
        count={24}
        scale={[3.4, 2.2, 3.4]}
        size={4.2}
        speed={1.0}
        opacity={0.85}
        color={candy.goldBright}
      />
    </group>
  )
}

function BouncePad({ pad }: { pad: BouncePadSpec }) {
  const cushionRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (!cushionRef.current) return
    const pulseAt = bouncePadPulse[pad.id]
    const elapsed = pulseAt ? (performance.now() - pulseAt) / 1000 : 10
    if (elapsed < 0.45) {
      const squash = Math.sin((elapsed / 0.45) * Math.PI * 2) * Math.exp(-elapsed * 5)
      cushionRef.current.scale.set(1 + squash * 0.22, 1 - squash * 0.35, 1 + squash * 0.22)
    } else {
      const idle = 1 + Math.sin(clock.elapsedTime * 2.2 + pad.id) * 0.03
      cushionRef.current.scale.set(1, idle, 1)
    }
  })

  return (
    <group position={[pad.x, pad.y, pad.z]}>
      {/* Wafer rim */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[pad.radius, pad.radius + 0.35, 0.45, 24]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      {/* Squishy frosted marshmallow cushion */}
      <group ref={cushionRef} position={[0, 0.42, 0]}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[pad.radius - 0.35, pad.radius - 0.15, 0.96, 24]} />
          <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
        </mesh>
        <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[pad.radius - 0.55, 0.22, 10, 24]} />
          <meshStandardMaterial {...candyShellMaterialProps(pad.color)} />
        </mesh>
        <mesh position={[0, 1.0, 0]}>
          <cylinderGeometry args={[1.1, 1.1, 0.12, 16]} />
          <meshStandardMaterial color={pad.color} emissive={pad.color} emissiveIntensity={0.45} roughness={0.3} />
        </mesh>
      </group>
    </group>
  )
}

const STAR_GEO = (() => {
  const shape = new Shape()
  const points = 5
  const outerR = 1.35
  const innerR = 0.58
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    const px = Math.cos(a) * r
    const py = Math.sin(a) * r
    if (i === 0) shape.moveTo(px, py)
    else shape.lineTo(px, py)
  }
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
  })
  geo.center()
  return geo
})()

function SugarStar({ x, y, z, index }: { x: number; y: number; z: number; index: number }) {
  const starRef = useRef<Group>(null)
  const orbitRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + index * 0.7
    if (starRef.current) {
      starRef.current.rotation.y = t * 1.45
      starRef.current.position.y = Math.sin(t * 2.4) * 0.4
    }
    if (orbitRef.current) {
      orbitRef.current.rotation.y = -t * 1.9
      orbitRef.current.rotation.z = Math.sin(t * 1.2) * 0.25
    }
  })

  return (
    <group position={[x, y, z]}>
      {/* Warm golden sky beam rising above foliage so stars gleam from afar */}
      <mesh position={[0, 17, 0]}>
        <cylinderGeometry args={[0.32, 1.45, 36, 14, 1, true]} />
        <meshBasicMaterial
          color={candy.goldBright}
          transparent
          opacity={0.18}
          blending={AdditiveBlending}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Luminous starburst pad beneath the floating star */}
      <group position={[0, -2.25, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.15, 1.65, 24]} />
          <meshBasicMaterial color={candy.goldBright} transparent opacity={0.62} side={DoubleSide} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.95, 20]} />
          <meshBasicMaterial color={candy.cream} transparent opacity={0.28} side={DoubleSide} depthWrite={false} />
        </mesh>
      </group>

      {/* Bobbing, spinning 5-pointed beveled gold star + halos + orbiting motes */}
      <group ref={starRef}>
        <mesh geometry={STAR_GEO} castShadow>
          <meshStandardMaterial
            color={candy.goldBright}
            emissive={candy.gold}
            emissiveIntensity={0.75}
            roughness={0.18}
            metalness={0.22}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.65, 0.08, 8, 28]} />
          <meshStandardMaterial
            color={candy.cream}
            emissive={candy.candyYellow}
            emissiveIntensity={0.55}
            transparent
            opacity={0.78}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.1, 0.05, 8, 28]} />
          <meshStandardMaterial
            color={candy.goldBright}
            emissive={candy.gold}
            emissiveIntensity={0.4}
            transparent
            opacity={0.5}
          />
        </mesh>
        <group ref={orbitRef}>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 1.95, Math.sin(a * 2) * 0.45, Math.sin(a) * 1.95]}>
                <octahedronGeometry args={[0.24, 0]} />
                <meshStandardMaterial
                  color={candy.cream}
                  emissive={candy.goldBright}
                  emissiveIntensity={0.85}
                />
              </mesh>
            )
          })}
        </group>
      </group>
    </group>
  )
}

function WaypointBeacon({ x, z }: { x: number; z: number }) {
  const diamondRef = useRef<Group>(null)
  const y = getTerrainHeight(x, z)

  useFrame(({ clock }) => {
    if (!diamondRef.current) return
    const t = clock.elapsedTime
    diamondRef.current.rotation.y = t * 1.8
    diamondRef.current.position.y = y + 32 + Math.sin(t * 2.6) * 1.8
  })

  return (
    <group>
      <mesh position={[x, y + 38, z]}>
        <cylinderGeometry args={[0.45, 2.8, 76, 16, 1, true]} />
        <meshBasicMaterial
          color={candy.candyPink}
          transparent
          opacity={0.22}
          blending={AdditiveBlending}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <group ref={diamondRef} position={[x, y + 32, z]}>
        <mesh>
          <octahedronGeometry args={[2.2, 0]} />
          <meshStandardMaterial
            color={candy.candyPink}
            emissive={candy.strawberryDeep}
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  )
}

function UnvisitedLandmarkBeacon({ x, z, index }: { x: number; z: number; index: number }) {
  const ringRef = useRef<Group>(null)
  const y = getTerrainHeight(x, z) + 22

  useFrame(({ clock }) => {
    if (!ringRef.current) return
    const t = clock.elapsedTime + index * 0.9
    ringRef.current.rotation.y = t * 0.7
    ringRef.current.position.y = y + Math.sin(t * 1.4) * 1.2
  })

  return (
    <group ref={ringRef} position={[x, y, z]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.4, 0.22, 8, 24]} />
        <meshStandardMaterial
          color={candy.goldBright}
          emissive={candy.candyYellow}
          emissiveIntensity={0.55}
          transparent
          opacity={0.75}
        />
      </mesh>
    </group>
  )
}

/** Interactive toys & dreamy atmospheric motion across Bonbon Isle:
 *  - 6 squishy marshmallow bounce pads
 *  - 5 collectible golden sugar stars + confetti burst & sparkle glide boost
 *  - Subtle floating halos over unvisited landmarks + active map waypoint beam
 *  - Drifting valley sugar-dust sparkles */
export function SugarRushProps() {
  const collectedStars = useChocoStore((s) => s.collectedStars)
  const starCelebrationAt = useChocoStore((s) => s.starCelebrationAt)
  const sugarRushUnlocked = useChocoStore((s) => s.sugarRushUnlocked)
  const waypointId = useChocoStore((s) => s.waypointId)
  const visited = useGameStore((s) => s.visitedSectionIds)

  const activeWaypoint = waypointId ? districts.find((d) => d.id === waypointId) : undefined

  return (
    <group>
      <Sparkles
        count={90}
        scale={[360, 48, 320]}
        position={[0, 18, 0]}
        size={4.5}
        speed={0.35}
        opacity={0.48}
        color={candy.skyPink}
      />

      {BOUNCE_PADS.map((pad) => (
        <BouncePad key={pad.id} pad={pad} />
      ))}

      {SUGAR_STARS.map(
        (star) =>
          !collectedStars.includes(star.id) && (
            <SugarStar key={star.id} x={star.x} y={star.y} z={star.z} index={star.id} />
          ),
      )}

      {starCelebrationAt !== null && <SugarConfettiBurst key={starCelebrationAt} celebrationAt={starCelebrationAt} />}

      {sugarRushUnlocked && <CharacterSparkleTrail />}

      {districts.map((d, i) =>
        !visited.includes(d.id) ? (
          <UnvisitedLandmarkBeacon key={d.id} x={d.position[0]} z={d.position[1]} index={i} />
        ) : null,
      )}

      {activeWaypoint && (
        <WaypointBeacon x={activeWaypoint.position[0]} z={activeWaypoint.position[1]} />
      )}
    </group>
  )
}

