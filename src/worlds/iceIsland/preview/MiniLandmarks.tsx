import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, type Group, type Mesh } from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { districts } from '../districtLayout'
import {
  LAGOON_CENTER,
  LAGOON_RX,
  LAGOON_RZ,
  LAGOON_Y,
  MOUNTAIN_CENTER,
  SPAWN_POINT,
  SPAWN_YAW,
  SUMMIT_POINT,
  WORLD_PORTAL_POINT,
} from '../islandConfig'
import { SUMMIT_CHUTE_POINTS } from '../iceZones'
import { SUMMIT_TRAIL_NODES } from '../terrainHeight'
import { ice } from '../palette'
import { SCALE, Y_SCALE, terrainY } from './previewConfig'

// Bold collector-miniature scale at exact real-world district coordinates
const L_SCALE = 0.025

const [MX, MZ] = MOUNTAIN_CENTER
const [SX, SZ] = SUMMIT_POINT
const [SPX, SPZ] = SPAWN_POINT
const [PX, PZ] = WORLD_PORTAL_POINT

const MOUNTAIN_SPIRES = [
  { dx: -7, dz: 16, h: 24, r: 4.2, tiltX: 0.08, tiltZ: -0.05, col: ice.glacierIce },
  { dx: 11, dz: 14, h: 20, r: 3.6, tiltX: 0.06, tiltZ: 0.07, col: ice.auroraCyan },
  { dx: -24, dz: -2, h: 18, r: 3.5, tiltX: -0.18, tiltZ: 0.2, col: ice.auroraCyan },
  { dx: 24, dz: -4, h: 19, r: 3.7, tiltX: -0.15, tiltZ: -0.2, col: ice.glacierIce },
  { dx: -40, dz: -12, h: 16, r: 3.4, tiltX: -0.2, tiltZ: 0.22, col: ice.lagoonIce },
  { dx: 42, dz: -10, h: 15, r: 3.3, tiltX: -0.18, tiltZ: -0.2, col: ice.auroraEmerald },
]

const SCHIST_BUTTRESSES = [
  { dx: -26, dz: 14, sx: 11, sy: 17, sz: 9, rot: 0.4 },
  { dx: 28, dz: 14, sx: 10, sy: 16, sz: 9, rot: -0.5 },
  { dx: -48, dz: -18, sx: 12, sy: 13, sz: 10, rot: 1.1 },
  { dx: 52, dz: -16, sx: 11, sy: 12, sz: 9, rot: -1.0 },
]

const ICEFALL_SERACS = [
  { dx: -1.5, dz: -28, r: 4.4, h: 7.0, tiltX: 0.34, tiltZ: 0.12 },
  { dx: 3.2, dz: -36, r: 4.5, h: 6.0, tiltX: 0.34, tiltZ: -0.12 },
  { dx: -1.2, dz: -46, r: 4.8, h: 5.0, tiltX: 0.28, tiltZ: 0.08 },
  { dx: 1.2, dz: -55, r: 4.4, h: 3.8, tiltX: 0.26, tiltZ: 0.04 },
]

function MiniGlacierMountain() {
  const flagRef = useRef<Mesh>(null)
  const reducedMotion = usePrefersReducedMotion()

  const spires = useMemo(
    () =>
      MOUNTAIN_SPIRES.map((s) => ({
        ...s,
        wx: (MX + s.dx) * SCALE,
        wy: terrainY(MX + s.dx, MZ + s.dz),
        wz: (MZ + s.dz) * SCALE,
      })),
    [],
  )

  const buttresses = useMemo(
    () =>
      SCHIST_BUTTRESSES.map((b) => ({
        ...b,
        wx: (MX + b.dx) * SCALE,
        wy: terrainY(MX + b.dx, MZ + b.dz),
        wz: (MZ + b.dz) * SCALE,
      })),
    [],
  )

  const seracs = useMemo(
    () =>
      ICEFALL_SERACS.map((st) => ({
        ...st,
        wx: (MX + st.dx) * SCALE,
        wy: terrainY(MX + st.dx, MZ + st.dz),
        wz: (MZ + st.dz) * SCALE,
      })),
    [],
  )

  const ridgeLanterns = useMemo(
    () =>
      SUMMIT_TRAIL_NODES.slice(0, -1).map(([x, z], i) => ({
        x: x * SCALE,
        y: terrainY(x, z),
        z: z * SCALE,
        col: i % 2 === 0 ? ice.auroraCyan : ice.warmHearth,
      })),
    [],
  )

  const chuteFlares = useMemo(
    () =>
      SUMMIT_CHUTE_POINTS.slice(0, 4).map(([x, z]) => ({
        x: x * SCALE,
        y: terrainY(x, z),
        z: z * SCALE,
      })),
    [],
  )

  const summitY = useMemo(() => terrainY(SX, SZ), [])
  const summitYaw = useMemo(() => Math.atan2(LAGOON_CENTER[0] - SX, LAGOON_CENTER[1] - SZ), [])

  useFrame(({ clock }) => {
    if (reducedMotion || !flagRef.current) return
    flagRef.current.rotation.y = Math.sin(clock.elapsedTime * 3.8) * 0.18
  })

  return (
    <group>
      {/* Translucent glacial summit crystal spires */}
      {spires.map((s, idx) => (
        <mesh
          key={`sp-${idx}`}
          position={[s.wx, s.wy + s.h * Y_SCALE * 0.3, s.wz]}
          rotation={[s.tiltX, idx * 0.7, s.tiltZ]}
        >
          <cylinderGeometry args={[0.003, s.r * SCALE * 1.45, s.h * Y_SCALE, 6]} />
          <meshPhysicalMaterial
            color={s.col}
            emissive={s.col}
            emissiveIntensity={0.36}
            roughness={0.18}
            clearcoat={0.85}
            transparent
            opacity={0.88}
            flatShading
          />
        </mesh>
      ))}

      {/* Frosted Southern Alps schist rock buttresses with snow-dusted crests */}
      {buttresses.map((b, idx) => (
        <group
          key={`bt-${idx}`}
          position={[b.wx, b.wy + b.sy * Y_SCALE * 0.08, b.wz]}
          rotation={[0.15, b.rot, idx % 2 === 0 ? 0.14 : -0.14]}
          scale={[b.sx * SCALE * 1.25, b.sy * Y_SCALE * 0.88, b.sz * SCALE * 1.25]}
        >
          <mesh castShadow>
            <octahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color={idx % 2 === 0 ? ice.schistLight : ice.graniteFrost} roughness={0.74} flatShading />
          </mesh>
          <mesh position={[0, 0.42, 0]} scale={[0.62, 0.45, 0.62]}>
            <octahedronGeometry args={[0.82, 0]} />
            <meshStandardMaterial color={ice.snowSoft} roughness={0.8} flatShading />
          </mesh>
        </group>
      ))}

      {/* Faceted cirque icefall seracs */}
      {seracs.map((st, idx) => (
        <group
          key={`sr-${idx}`}
          position={[st.wx, st.wy + st.h * Y_SCALE * 0.15, st.wz]}
          rotation={[st.tiltX, idx * 0.65, st.tiltZ]}
        >
          <mesh scale={[1.25, 1, 0.85]}>
            <cylinderGeometry args={[st.r * SCALE * 0.9, st.r * SCALE * 1.25, st.h * Y_SCALE, 6]} />
            <meshStandardMaterial color={ice.lagoonIce} emissive={ice.auroraCyan} emissiveIntensity={0.22} roughness={0.36} />
          </mesh>
          <mesh position={[0, st.h * Y_SCALE * 0.45, 0]} scale={[1.15, 0.35, 0.8]}>
            <cylinderGeometry args={[st.r * SCALE * 0.85, st.r * SCALE * 0.95, st.h * Y_SCALE * 0.25, 6]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Summit Ridge ascent beacon lanterns */}
      {ridgeLanterns.map((m, i) => (
        <mesh key={`rl-${i}`} position={[m.x, m.y + 0.02, m.z]}>
          <octahedronGeometry args={[0.014, 0]} />
          <meshStandardMaterial color={m.col} emissive={m.col} emissiveIntensity={1.9} />
        </mesh>
      ))}

      {/* Summit Glacier Express warm-amber flare gates */}
      {chuteFlares.map((p, i) => (
        <mesh key={`cf-${i}`} position={[p.x, p.y + 0.02, p.z]}>
          <octahedronGeometry args={[0.014, 0]} />
          <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={2.0} />
        </mesh>
      ))}

      {/* Summit Overlook Platform, Space Telescope, Expedition Flag & Beacon */}
      <group position={[SX * SCALE, summitY + 0.004, SZ * SCALE]} rotation={[0, summitYaw, 0]} scale={L_SCALE}>
        <mesh position={[0, -0.3, 0]}>
          <cylinderGeometry args={[5.8, 6.8, 1.0, 10]} />
          <meshStandardMaterial color={ice.basaltDark} roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[6.8, 0.28, 6.8]} />
          <meshStandardMaterial color={ice.timberWarm} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.4, 4.0, 24]} />
          <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.35} />
        </mesh>
        {/* Subtle vertical aurora sanctuary light-pillar rising toward the night sky */}
        <mesh position={[0, 7.2, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.14, 1.3, 13.5, 12, 1, true]} />
          <meshBasicMaterial color={ice.auroraCyan} transparent opacity={0.15} depthWrite={false} side={DoubleSide} />
        </mesh>
        {/* Polar Brass Space Telescope */}
        <group position={[2.1, 0.4, 2.0]}>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.15, 0.45, 1.3, 6]} />
            <meshStandardMaterial color={ice.timberDark} roughness={0.82} />
          </mesh>
          <group position={[0, 1.35, 0]} rotation={[-0.48, 0.2, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.26, 0.18, 1.8, 10]} />
              <meshStandardMaterial color={ice.brass} metalness={0.84} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.92]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.14, 10]} />
              <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.8} />
            </mesh>
          </group>
        </group>
        {/* Tall Polar Expedition Flagpole & Beacon Orb */}
        <group position={[-2.0, 0.4, 2.1]}>
          <mesh position={[0, 4.0, 0]}>
            <cylinderGeometry args={[0.12, 0.16, 8.0, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, 8.2, 0]}>
            <sphereGeometry args={[0.52, 10, 10]} />
            <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={2.3} />
          </mesh>
          <mesh ref={flagRef} position={[1.6, 6.5, 0]}>
            <boxGeometry args={[3.2, 1.8, 0.16]} />
            <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={0.6} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

function MiniHotSpringCamp() {
  const portalRingRef = useRef<Group>(null)
  const steamRefs = useRef<(Mesh | null)[]>([])
  const reducedMotion = usePrefersReducedMotion()

  const poolX = SPX + 12
  const poolZ = SPZ - 6
  const tentX = SPX - 3
  const tentZ = SPZ + 15
  const domeX = SPX - 13
  const domeZ = SPZ + 16
  const fx = Math.sin(SPAWN_YAW)
  const fz = Math.cos(SPAWN_YAW)
  const rx = -fz
  const rz = fx
  const crestX = SPX + fx * 11.5 + rx * 7.8
  const crestZ = SPZ + fz * 11.5 + rz * 7.8
  const crestYaw = Math.atan2(SPX + 3 - crestX, SPZ - 1 - crestZ)

  useFrame(({ clock }, delta) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (portalRingRef.current) {
      portalRingRef.current.rotation.y += delta * 1.1
      portalRingRef.current.rotation.z = Math.sin(t * 1.4) * 0.2
    }
    for (let i = 0; i < steamRefs.current.length; i++) {
      const m = steamRefs.current[i]
      if (!m) continue
      const cycle = (t * 0.28 + i / 5) % 1
      m.position.set(
        Math.cos(i * 2.1) * 0.028 + Math.sin(t + i) * 0.009,
        0.008 + cycle * 0.075,
        Math.sin(i * 2.1) * 0.028,
      )
      m.scale.setScalar(Math.sin(cycle * Math.PI) * 1.1)
    }
  })

  return (
    <group>
      {/* Warm golden tent light pool onto eastern snowfield */}
      <pointLight
        position={[tentX * SCALE, terrainY(tentX, tentZ) + 0.055, tentZ * SCALE]}
        color={ice.warmHearth}
        intensity={0.9}
        distance={0.62}
        decay={2}
      />

      {/* Geothermal Volcanic Tarn + Basalt Stones + Rising Steam */}
      <group position={[poolX * SCALE, terrainY(poolX, poolZ) + 0.004, poolZ * SCALE]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.052, 0.076, 20]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <circleGeometry args={[0.054, 20]} />
          <meshStandardMaterial color="#2dd4bf" emissive="#14b8a6" emissiveIntensity={1.1} roughness={0.3} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            ref={(el) => {
              steamRefs.current[i] = el
            }}
            renderOrder={3}
          >
            <sphereGeometry args={[0.015, 8, 6]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Spawn Overlook Timber Deck + Ice Ramp */}
      <group position={[SPX * SCALE, terrainY(SPX, SPZ) - 0.002, SPZ * SCALE]} rotation={[0, SPAWN_YAW, 0]} scale={L_SCALE}>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[6.4, 0.45, 5.8]} />
          <meshStandardMaterial color={ice.timberWarm} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.1, 6.4]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[4.6, 0.35, 8.2]} />
          <meshStandardMaterial color={ice.lagoonIce} emissive="#0ea5e9" emissiveIntensity={0.3} roughness={0.3} />
        </mesh>
      </group>

      {/* Carved Ice-and-Basalt Crest Monument */}
      <group position={[crestX * SCALE, terrainY(crestX, crestZ) - 0.003, crestZ * SCALE]} rotation={[0, crestYaw, 0]} scale={L_SCALE}>
        <mesh position={[0, 1.8, 0]}>
          <boxGeometry args={[8.4, 3.8, 1.3]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.9, 0.68]}>
          <boxGeometry args={[7.2, 2.8, 0.2]} />
          <meshStandardMaterial color={ice.glacierIce} emissive="#0ea5e9" emissiveIntensity={0.65} roughness={0.3} />
        </mesh>
      </group>

      {/* Expedition Orange Ridge Tent */}
      <group position={[tentX * SCALE, terrainY(tentX, tentZ) - 0.003, tentZ * SCALE]} rotation={[0, 0.65, 0]} scale={L_SCALE}>
        <mesh position={[0, 1.9, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[3.9, 4.1, 4]} />
          <meshStandardMaterial color={ice.expeditionOrange} roughness={0.82} />
        </mesh>
        <mesh position={[0, 3.15, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.65, 1.6, 4]} />
          <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.0, 1.9]}>
          <boxGeometry args={[1.4, 1.8, 0.45]} />
          <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.8} />
        </mesh>
      </group>

      {/* Secondary Amber Dome Tent */}
      <group position={[domeX * SCALE, terrainY(domeX, domeZ) - 0.003, domeZ * SCALE]} scale={L_SCALE}>
        <mesh>
          <sphereGeometry args={[2.5, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.78} />
        </mesh>
      </group>

      {/* Basecamp Brass World Compass Portal */}
      <group position={[PX * SCALE, terrainY(PX, PZ) - 0.002, PZ * SCALE]} scale={L_SCALE}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[1.15, 1.4, 0.9, 8]} />
          <meshStandardMaterial color={ice.basaltDark} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.7, 0.95, 0.6, 8]} />
          <meshStandardMaterial color={ice.brass} metalness={0.82} roughness={0.24} />
        </mesh>
        <group ref={portalRingRef} position={[0, 2.35, 0]}>
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[0.95, 0.1, 8, 20]} />
            <meshStandardMaterial color={ice.brass} metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh rotation={[-Math.PI / 4, Math.PI / 2, 0]}>
            <torusGeometry args={[0.72, 0.08, 6, 18]} />
            <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.35} />
          </mesh>
        </group>
        <mesh position={[0, 2.35, 0]}>
          <octahedronGeometry args={[0.45, 0]} />
          <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={2.0} />
        </mesh>
      </group>
    </group>
  )
}

function MiniIglooVillage({ x, z }: { x: number; z: number }) {
  const flameRef = useRef<Mesh>(null)
  const reducedMotion = usePrefersReducedMotion()
  const y = useMemo(() => terrainY(x, z), [x, z])

  const igloos = [
    { px: 0, pz: -3.2, r: 4.5, rot: 0.15 },
    { px: -5.8, pz: 2.2, r: 3.4, rot: 1.0 },
    { px: 5.6, pz: 2.5, r: 3.2, rot: -1.0 },
  ]

  useFrame(({ clock }) => {
    if (reducedMotion || !flameRef.current) return
    flameRef.current.scale.y = 0.92 + Math.sin(clock.elapsedTime * 7.5) * 0.12
  })

  return (
    <group position={[x * SCALE, y - 0.004, z * SCALE]} scale={L_SCALE}>
      {/* Cozy amber campfire glow spilling onto SW igloos & snow */}
      <pointLight position={[0, 2.8, 3.2]} color={ice.warmEmber} intensity={1.4} distance={0.78} decay={2} />

      {igloos.map((ig, i) => (
        <group key={i} position={[ig.px, 0, ig.pz]} rotation={[0, ig.rot, 0]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[ig.r * 1.04, ig.r * 1.08, 0.7, 14]} />
            <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.45, 0]}>
            <sphereGeometry args={[ig.r, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.45 + ig.r * 0.25, ig.r * 0.9]}>
            <boxGeometry args={[ig.r * 0.65, ig.r * 0.55, ig.r * 0.7]} />
            <meshStandardMaterial color={ice.snowSoft} roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.45 + ig.r * 0.25, ig.r * 1.26]}>
            <circleGeometry args={[ig.r * 0.26, 10]} />
            <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={2.4} />
          </mesh>
        </group>
      ))}
      <mesh ref={flameRef} position={[0, 0.9, 3.2]}>
        <coneGeometry args={[0.95, 1.9, 7]} />
        <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={2.3} />
      </mesh>
      {/* Iron kettle tripod over campfire */}
      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a, i) => (
        <mesh
          key={`tr-${i}`}
          position={[Math.cos(a) * 0.7, 1.45, 3.2 + Math.sin(a) * 0.7]}
          rotation={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]}
        >
          <cylinderGeometry args={[0.1, 0.14, 3.2, 5]} />
          <meshStandardMaterial color={ice.timberDark} roughness={0.85} />
        </mesh>
      ))}
      {/* Companion penguin chicks warming by the hearth */}
      {[-2.1, 2.2].map((cx, i) => (
        <group key={`chk-${i}`} position={[cx, 0.75, 5.1]} rotation={[0, i === 0 ? 0.5 : -0.5, 0]}>
          <mesh>
            <sphereGeometry args={[0.72, 10, 8]} />
            <meshStandardMaterial color="#64748b" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <sphereGeometry args={[0.48, 8, 8]} />
            <meshStandardMaterial color={ice.penguinCoat} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.66, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.13, 0.34, 5]} />
            <meshStandardMaterial color={ice.penguinBeak} roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function MiniAuroraObservatory({ x, z }: { x: number; z: number }) {
  const outerRingRef = useRef<Group>(null)
  const coreRef = useRef<Mesh>(null)
  const reducedMotion = usePrefersReducedMotion()
  const y = useMemo(() => terrainY(x, z), [x, z])

  const crystals = [
    { px: -4.6, pz: -2.2, h: 7.8, r: 1.05, col: ice.auroraCyan },
    { px: 4.5, pz: -2.4, h: 7.2, r: 0.96, col: ice.auroraEmerald },
    { px: -3.4, pz: 3.8, h: 5.8, r: 0.88, col: ice.auroraViolet },
    { px: 3.6, pz: 3.6, h: 6.2, r: 0.9, col: ice.auroraCyan },
    { px: 0.2, pz: -5.0, h: 8.8, r: 1.18, col: ice.auroraEmerald },
    { px: -5.0, pz: 1.0, h: 4.8, r: 0.76, col: ice.auroraMagenta },
  ]

  useFrame(({ clock }, delta) => {
    if (reducedMotion) return
    if (outerRingRef.current) {
      outerRingRef.current.rotation.y += delta * 0.7
      outerRingRef.current.rotation.x += delta * 0.35
    }
    if (coreRef.current) {
      coreRef.current.rotation.y -= delta * 1.1
      coreRef.current.position.y = 5.4 + Math.sin(clock.elapsedTime * 2.0) * 0.4
    }
  })

  return (
    <group position={[x * SCALE, y - 0.004, z * SCALE]} scale={L_SCALE}>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[7.4, 8.4, 1.3, 10]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.86} />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[5.5, 6.1, 0.65, 10]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.78} />
      </mesh>
      {crystals.map((c, i) => (
        <mesh key={i} position={[c.px, 1.3 + c.h * 0.48, c.pz]}>
          <cylinderGeometry args={[0.16, c.r, c.h, 6]} />
          <meshStandardMaterial color={c.col} emissive={c.col} emissiveIntensity={1.2} roughness={0.28} />
        </mesh>
      ))}
      <group ref={outerRingRef} position={[0, 5.4, 0]}>
        <mesh rotation={[0.35, 0, 0.2]}>
          <torusGeometry args={[3.4, 0.24, 8, 28]} />
          <meshStandardMaterial color={ice.brass} metalness={0.84} roughness={0.22} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.3, 0]}>
          <torusGeometry args={[2.5, 0.18, 8, 24]} />
          <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.25} />
        </mesh>
      </group>
      <mesh ref={coreRef} position={[0, 5.4, 0]}>
        <octahedronGeometry args={[1.15, 0]} />
        <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={2.0} />
      </mesh>
    </group>
  )
}

function MiniGlacierGallery({ x, z }: { x: number; z: number }) {
  const y = useMemo(() => terrainY(x, z), [x, z])
  const monolithColors = [ice.auroraEmerald, ice.auroraCyan, ice.auroraViolet, ice.warmHearth]

  return (
    <group position={[x * SCALE, y - 0.004, z * SCALE]} scale={L_SCALE * 0.72}>
      {/* Soft aurora glow illuminating the glass gallery atrium */}
      <pointLight position={[0, 5.2, 0]} color={ice.auroraCyan} intensity={0.85} distance={0.62} decay={2} />
      <mesh position={[0, 0.35, 0]} receiveShadow>
        <cylinderGeometry args={[13.6, 14.6, 0.85, 22]} />
        <meshStandardMaterial color={ice.schistLight} roughness={0.72} metalness={0.14} />
      </mesh>
      {/* Frosted snow & ice terrace floor matching GlacierGallery.tsx */}
      <mesh position={[0, 0.79, 0]} receiveShadow>
        <cylinderGeometry args={[12.5, 12.6, 0.08, 22]} />
        <meshStandardMaterial color={ice.snowSoft} roughness={0.62} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.85, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.8, 5.8, 28]} />
        <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={1.9} />
      </mesh>
      <mesh position={[0, 0.84, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[11.6, 12.2, 28]} />
        <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.1} />
      </mesh>
      <group position={[0, 0.8, -6.2]}>
        {[-5.6, 5.6].map((rx, i) => (
          <mesh key={i} position={[rx, 4.2, 0]}>
            <boxGeometry args={[0.7, 8.4, 0.9]} />
            <meshStandardMaterial color={ice.graniteFrost} roughness={0.48} metalness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 8.2, 1.2]} rotation={[Math.PI * 0.42, 0, 0]}>
          <boxGeometry args={[12.8, 5.8, 0.45]} />
          <meshPhysicalMaterial
            color={ice.lagoonIce}
            emissive={ice.auroraCyan}
            emissiveIntensity={0.42}
            roughness={0.15}
            clearcoat={0.9}
            transparent
            opacity={0.76}
          />
        </mesh>
        <mesh position={[0, 8.5, 1.2]} rotation={[Math.PI * 0.42, 0, 0]}>
          <boxGeometry args={[13.0, 1.6, 0.5]} />
          <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
        </mesh>
      </group>
      {monolithColors.map((col, idx) => {
        const spread = (idx / 3 - 0.5) * 1.8
        const mx = Math.sin(spread) * 8.6
        const mz = -Math.cos(spread) * 8.6 + 3.8
        return (
          <group key={idx} position={[mx, 0.8, mz]}>
            <mesh position={[0, 1.1, 0]}>
              <cylinderGeometry args={[1.4, 1.8, 2.2, 6]} />
              <meshStandardMaterial color={ice.schistLight} roughness={0.68} />
            </mesh>
            <mesh position={[0, 3.6, 0]}>
              <icosahedronGeometry args={[1.22, 0]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={2.2} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function MiniAlpineChalet({ x, z }: { x: number; z: number }) {
  const smokeRefs = useRef<(Mesh | null)[]>([])
  const reducedMotion = usePrefersReducedMotion()
  const y = useMemo(() => terrainY(x, z), [x, z])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    for (let i = 0; i < smokeRefs.current.length; i++) {
      const m = smokeRefs.current[i]
      if (!m) continue
      const p = (t * 0.25 + i / 3) % 1
      m.position.set(4.0 + Math.sin(t + i) * 0.35, 10.6 + p * 4.5, -1.8 + p * 1.0)
      m.scale.setScalar(Math.sin(p * Math.PI) * 1.15)
    }
  })

  return (
    <group position={[x * SCALE, y - 0.004, z * SCALE]} scale={L_SCALE}>
      {/* Warm golden chalet porch & hearth light spilling onto surrounding snow */}
      <pointLight position={[1.4, 3.8, 5.2]} color={ice.warmHearth} intensity={1.55} distance={0.86} decay={2} />

      <group position={[1.4, 0, 1.4]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 0.7, 0]}>
          <boxGeometry args={[10.4, 1.6, 9.4]} />
          <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.2, 0]}>
          <boxGeometry args={[9.0, 3.8, 8.0]} />
          <meshStandardMaterial color={ice.timberWarm} roughness={0.84} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 2.8, 7.0, 0]} rotation={[0, 0, -side * 0.84]}>
              <boxGeometry args={[8.4, 0.52, 10.0]} />
              <meshStandardMaterial color={ice.timberDark} roughness={0.86} />
            </mesh>
            <mesh position={[side * 2.85, 7.38, 0]} rotation={[0, 0, -side * 0.84]}>
              <boxGeometry args={[8.6, 0.48, 10.2]} />
              <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
            </mesh>
            {/* Hanging crystalline icicles along chalet roof eaves */}
            {[-3.4, -1.1, 1.1, 3.4].map((iz, j) => (
              <mesh key={j} position={[side * 5.6, 4.2, iz]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.24, 1.0, 4]} />
                <meshStandardMaterial color={ice.lagoonIce} emissive={ice.auroraCyan} emissiveIntensity={0.28} roughness={0.24} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Glowing amber multi-pane windows + side windows */}
        <mesh position={[0, 5.0, 4.1]}>
          <boxGeometry args={[2.9, 2.2, 0.25]} />
          <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={2.45} />
        </mesh>
        {[-2.4, 2.4].map((wx, i) => (
          <mesh key={i} position={[wx, 2.8, 4.1]}>
            <boxGeometry args={[1.6, 1.5, 0.25]} />
            <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmHearth} emissiveIntensity={2.35} />
          </mesh>
        ))}
        {[-1.8, 1.8].map((wz, i) => (
          <mesh key={`sw-${i}`} position={[-4.6, 3.0, wz]}>
            <boxGeometry args={[0.25, 1.5, 1.5]} />
            <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmHearth} emissiveIntensity={2.1} />
          </mesh>
        ))}
        {/* Crossed red skis beside cabin */}
        {[-0.18, 0.18].map((rot, i) => (
          <mesh key={`sk-${i}`} position={[-3.6, 2.1, 4.35]} rotation={[0.1, 0, rot]}>
            <boxGeometry args={[0.35, 2.6, 0.16]} />
            <meshStandardMaterial color={ice.scarfRed} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[3.8, 6.2, -1.8]}>
          <boxGeometry args={[1.6, 8.8, 1.6]} />
          <meshStandardMaterial color={ice.graniteFrost} roughness={0.9} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            ref={(el) => {
              smokeRefs.current[i] = el
            }}
          >
            <sphereGeometry args={[0.75, 8, 6]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
          </mesh>
        ))}
      </group>
      <group position={[-3.2, 0, -8.5]} rotation={[0, -2.55, 0]}>
        {[-2.8, 2.8].map((px, i) => (
          <mesh key={i} position={[px, 2.2, 0]}>
            <cylinderGeometry args={[0.35, 0.42, 4.4, 6]} />
            <meshStandardMaterial color={ice.timberDark} roughness={0.84} />
          </mesh>
        ))}
        <mesh position={[0, 4.2, 0]}>
          <boxGeometry args={[6.4, 1.0, 0.4]} />
          <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={1.35} />
        </mesh>
      </group>
    </group>
  )
}

function MiniStoneCircle({ x, z }: { x: number; z: number }) {
  const y = useMemo(() => terrainY(x, z), [x, z])
  const stones = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + 0.25
    const r = 7.4
    return {
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      yaw: -a + Math.PI / 2,
      h: 5.8 + (i % 3) * 1.1,
    }
  })

  return (
    <group position={[x * SCALE, y - 0.004, z * SCALE]} scale={L_SCALE * 0.85}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[9.4, 10.0, 0.5, 16]} />
        <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.0, 0]}>
        <cylinderGeometry args={[0.45, 1.0, 5.2, 4]} />
        <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[0, 5.9, 0]}>
        <coneGeometry args={[0.45, 0.85, 4]} />
        <meshStandardMaterial color="#e0f2fe" emissive={ice.auroraViolet} emissiveIntensity={1.2} />
      </mesh>
      {stones.map((s, i) => (
        <group key={i} position={[s.x, 0.2, s.z]} rotation={[0, s.yaw, 0]}>
          <mesh position={[0, s.h / 2, 0]}>
            <boxGeometry args={[2.0, s.h, 1.2]} />
            <meshStandardMaterial color={i % 2 === 0 ? ice.schistLight : ice.basaltMid} roughness={0.9} />
          </mesh>
          <mesh position={[0, s.h + 0.15, 0]}>
            <boxGeometry args={[2.08, 0.4, 1.26]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
          </mesh>
          <mesh position={[0, s.h * 0.55, 0.64]}>
            <boxGeometry args={[0.38, s.h * 0.45, 0.12]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? ice.auroraEmerald : ice.auroraCyan}
              emissive={i % 2 === 0 ? ice.auroraEmerald : ice.auroraCyan}
              emissiveIntensity={1.7}
            />
          </mesh>
        </group>
      ))}
      {[
        [stones[0], stones[1]],
        [stones[3], stones[4]],
      ].map(([a, b], i) => {
        const mx = (a.x + b.x) / 2
        const mz = (a.z + b.z) / 2
        const span = Math.hypot(b.x - a.x, b.z - a.z) + 1.6
        const yaw = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2
        const h = Math.min(a.h, b.h)
        return (
          <mesh key={i} position={[mx, h + 0.55, mz]} rotation={[0, yaw, 0]}>
            <boxGeometry args={[span, 1.0, 1.4]} />
            <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
          </mesh>
        )
      })}
    </group>
  )
}

function MiniPolarRadioOutpost({ x, z }: { x: number; z: number }) {
  const dishRef = useRef<Group>(null)
  const beaconRef = useRef<Mesh>(null)
  const reducedMotion = usePrefersReducedMotion()
  const y = useMemo(() => terrainY(x, z), [x, z])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (dishRef.current) {
      dishRef.current.rotation.y = Math.sin(t * 0.55) * 0.55
    }
    if (beaconRef.current) {
      const mat = beaconRef.current.material as { emissiveIntensity?: number }
      if (mat) mat.emissiveIntensity = 1.2 + Math.sin(t * 4.2) * 0.9
    }
  })

  return (
    <group position={[x * SCALE, y - 0.004, z * SCALE]} rotation={[0, 0.35, 0]} scale={L_SCALE}>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[10.4, 0.5, 8.2]} />
        <meshStandardMaterial color={ice.timberWarm} roughness={0.85} />
      </mesh>
      <mesh position={[-1.6, 3.0, -0.3]}>
        <boxGeometry args={[6.0, 3.6, 5.2]} />
        <meshStandardMaterial color={ice.timberWarm} roughness={0.82} />
      </mesh>
      <mesh position={[-1.6, 5.2, -0.3]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[6.8, 0.55, 6.2]} />
        <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
      </mesh>
      <mesh position={[-2.1, 3.1, 2.38]}>
        <boxGeometry args={[2.1, 1.3, 0.2]} />
        <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.7} />
      </mesh>
      <mesh position={[2.2, 2.2, 2.6]}>
        <boxGeometry args={[1.0, 1.4, 1.2]} />
        <meshStandardMaterial color={ice.scarfRed} roughness={0.45} />
      </mesh>
      <mesh position={[-3.8, 6.8, -1.4]}>
        <cylinderGeometry args={[0.1, 0.14, 3.0, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh ref={beaconRef} position={[-3.8, 8.4, -1.4]}>
        <sphereGeometry args={[0.35, 8, 8]} />
        <meshStandardMaterial color={ice.beaconRed} emissive={ice.beaconRed} emissiveIntensity={1.8} />
      </mesh>
      <group position={[3.2, 1.2, -1.0]}>
        <mesh position={[0, 1.8, 0]}>
          <cylinderGeometry args={[0.4, 0.6, 3.6, 8]} />
          <meshStandardMaterial color={ice.graniteFrost} metalness={0.45} roughness={0.5} />
        </mesh>
        <group ref={dishRef} position={[0, 3.8, 0]}>
          <group rotation={[-0.75, 0, 0]}>
            <mesh>
              <sphereGeometry args={[2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.32} metalness={0.45} side={DoubleSide} />
            </mesh>
            <mesh position={[0, 2.6, 0]}>
              <sphereGeometry args={[0.32, 8, 8]} />
              <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.9} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}

/**
 * Our Emperor Penguin + red-scarfed Explorer gliding boldly around the real Frozen Lagoon,
 * plus a companion waddling penguin on the snow shore so the theme reads immediately!
 */
function MiniPenguin() {
  const ref = useRef<Group>(null)
  const buddyRef = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()
  const buddyBaseY = useMemo(() => terrainY(34, -36), [])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (ref.current) {
      const a = t * 0.54
      const rx = LAGOON_RX * SCALE * 0.56
      const rz = LAGOON_RZ * SCALE * 0.56
      const px = LAGOON_CENTER[0] * SCALE + Math.cos(a) * rx
      const pz = LAGOON_CENTER[1] * SCALE + Math.sin(a) * rz
      const dx = -Math.sin(a) * rx
      const dz = Math.cos(a) * rz
      ref.current.position.set(px, LAGOON_Y * Y_SCALE + 0.036, pz)
      ref.current.rotation.y = Math.atan2(dx, dz)
    }
    if (buddyRef.current) {
      buddyRef.current.rotation.z = Math.sin(t * 4.5) * 0.14
      buddyRef.current.position.y = buddyBaseY + 0.036 + Math.abs(Math.sin(t * 4.5)) * 0.008
    }
  })

  return (
    <group>
      {/* Hero Belly-Sliding Emperor Penguin + Explorer */}
      <group ref={ref} position={[LAGOON_CENTER[0] * SCALE, LAGOON_Y * Y_SCALE + 0.036, LAGOON_CENTER[1] * SCALE]} scale={0.072}>
        <group rotation={[1.25, 0, 0]}>
          <mesh position={[0, 0.25, 0]} scale={[1.05, 1.32, 0.98]}>
            <sphereGeometry args={[0.92, 12, 10]} />
            <meshStandardMaterial color="#273a56" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.2, 0.24]} scale={[0.88, 1.15, 0.84]}>
            <sphereGeometry args={[0.88, 10, 8]} />
            <meshStandardMaterial color={ice.penguinBelly} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.32, 0.08]}>
            <sphereGeometry args={[0.64, 10, 8]} />
            <meshStandardMaterial color="#273a56" roughness={0.46} />
          </mesh>
          <mesh position={[0, 1.3, 0.7]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.18, 0.44, 6]} />
            <meshStandardMaterial color={ice.penguinBeak} roughness={0.4} />
          </mesh>
          <group position={[0, 1.0, -0.45]} rotation={[-0.75, 0, 0]}>
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.28, 0.38, 0.62, 8]} />
              <meshStandardMaterial color={ice.parkaTeal} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.82, 0]}>
              <sphereGeometry args={[0.28, 8, 8]} />
              <meshStandardMaterial color={ice.scarfRed} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.56, -0.2]} rotation={[0.5, 0, 0]}>
              <boxGeometry args={[0.18, 0.65, 0.08]} />
              <meshStandardMaterial color={ice.scarfRed} roughness={0.85} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Companion standing/waddling Emperor Penguin on the southern lagoon shore */}
      <group ref={buddyRef} position={[34 * SCALE, buddyBaseY + 0.036, -36 * SCALE]} rotation={[0, 2.7, 0]} scale={0.056}>
        <mesh position={[0, 0.25, 0]} scale={[1.0, 1.35, 0.92]}>
          <sphereGeometry args={[0.82, 12, 10]} />
          <meshStandardMaterial color={ice.penguinCoat} roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.2, 0.22]} scale={[0.85, 1.15, 0.8]}>
          <sphereGeometry args={[0.78, 10, 8]} />
          <meshStandardMaterial color={ice.penguinBelly} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.25, 0.06]}>
          <sphereGeometry args={[0.58, 10, 8]} />
          <meshStandardMaterial color={ice.penguinCoat} roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.22, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.16, 0.4, 6]} />
          <meshStandardMaterial color={ice.penguinBeak} roughness={0.4} />
        </mesh>
      </group>
    </group>
  )
}

export function MiniLandmarks() {
  const byId = useMemo(() => Object.fromEntries(districts.map((d) => [d.id, d.position])), [])

  return (
    <group>
      <MiniGlacierMountain />
      <MiniHotSpringCamp />
      <MiniIglooVillage x={byId.about[0]} z={byId.about[1]} />
      <MiniAuroraObservatory x={byId.skills[0]} z={byId.skills[1]} />
      <MiniGlacierGallery x={byId.project[0]} z={byId.project[1]} />
      <MiniAlpineChalet x={byId.experience[0]} z={byId.experience[1]} />
      <MiniStoneCircle x={byId.education[0]} z={byId.education[1]} />
      <MiniPolarRadioOutpost x={byId.contact[0]} z={byId.contact[1]} />
      <MiniPenguin />
    </group>
  )
}
