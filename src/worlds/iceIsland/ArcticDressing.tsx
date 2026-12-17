import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { districts } from './districtLayout'
import { LAGOON_CENTER, LAGOON_RX, LAGOON_RZ, MOUNTAIN_CENTER, SPAWN_POINT } from './islandConfig'
import { getIceChuteDistance, getLagoonMask, getSummitChuteProgress, lagoonDistanceFactor } from './iceZones'
import { getMeltwaterDistance, getTerrainHeight, getTrailDistance } from './terrainHeight'
import { BoardwalkDeck, BoulderCluster, SupplyGearCluster, TussockClump } from './arcticKit'
import { penguinState } from './penguinState'
import { playPenguinChirp } from './polarAudio'
import { ice } from './palette'

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 137.3 + salt * 83.7) * 43758.5453
  return n - Math.floor(n)
}

function isClearOfLandmarks(x: number, z: number): boolean {
  if (Math.hypot(x - SPAWN_POINT[0], z - SPAWN_POINT[1]) < 22) return false
  if (Math.hypot(x - MOUNTAIN_CENTER[0], z - MOUNTAIN_CENTER[1]) < 62) return false
  for (const d of districts) {
    if (Math.hypot(x - d.position[0], z - d.position[1]) < d.triggerRadius + 8.5) return false
  }
  return true
}

// Scenic backcountry rock cairn lanterns spaced along the snow trail & ridges
const CAIRN_LANTERN_SPOTS: [number, number][] = [
  [145, 18],
  [128, 44],
  [104, 78],
  [78, 86],
  [22, 82],
  [-18, 78],
  [-96, 46],
  [-116, -24],
  [-124, -46],
  [-96, -118],
  [-42, -118],
  [8, -124],
  [76, -104],
  [102, -78],
  [124, -56],
]

// Backcountry trail marker poles (NZ Department of Conservation style orange/snow-white stakes)
const TRAIL_STAKES: [number, number][] = [
  [144, -8],
  [143, 38],
  [92, 82],
  [4, 76],
  [-88, 60],
  [-126, -16],
  [-82, -114],
  [82, -96],
  [132, -42],
]

// Guide pylons along the curved Belly-Slide Chute from AlpineChalet to the Lagoon
const CHUTE_PYLONS: { x: number; z: number; yaw: number }[] = [
  { x: 46, z: 62, yaw: -2.4 },
  { x: 35, z: 44, yaw: -2.5 },
  { x: 24, z: 26, yaw: -2.5 },
]

// Lively Sub-Antarctic penguin rookeries (adults, chicks, and basecamp spectators)
const ROOKERY_PENGUINS = [
  // South lagoon rookery colony (plus two curious chicks rendered separately that follow the player)
  { x: -34, z: -48, yaw: 0.4, phase: 0.2, chick: false },
  { x: -39, z: -46, yaw: 0.1, phase: 1.8, chick: false },
  { x: -27, z: -47, yaw: -0.8, phase: 0.5, chick: false },
  // Southeast shore huddle
  { x: 24, z: -44, yaw: 2.2, phase: 2.7, chick: false },
  { x: 27, z: -45, yaw: 1.9, phase: 0.8, chick: false },
  { x: 22, z: -47, yaw: 2.5, phase: 1.4, chick: true },
  // East shore penguins greeting visitors
  { x: 48, z: -18, yaw: -1.8, phase: 0.9, chick: false },
  { x: 51, z: -20, yaw: -1.5, phase: 2.1, chick: true },
  // Northeast shore near chute mouth
  { x: 44, z: 18, yaw: -2.4, phase: 3.1, chick: false },
  { x: 46, z: 21, yaw: -2.1, phase: 1.1, chick: true },
  { x: 41, z: 20, yaw: -2.7, phase: 0.3, chick: false },
  // Western lagoon edge
  { x: -58, z: 12, yaw: 1.4, phase: 4.2, chick: false },
  { x: -56, z: 15, yaw: 1.1, phase: 2.9, chick: true },
  { x: -54, z: -26, yaw: 1.1, phase: 5.0, chick: false },
  // Northern meltwater delta penguins
  { x: 6, z: 36, yaw: 3.0, phase: 2.1, chick: false },
  { x: 9, z: 35, yaw: 2.7, phase: 1.3, chick: false },
  { x: -12, z: 34, yaw: -2.8, phase: 3.6, chick: true },
  { x: -15, z: 36, yaw: -2.4, phase: 0.7, chick: false },
]

// Natural alpine grove focal hubs (trees cluster realistically on slopes & valleys)
const PINE_GROVE_HUBS: [number, number, number][] = [
  [104, 18, 22],
  [106, -84, 24],
  [-32, -88, 22],
  [-134, -50, 22],
  [-98, 26, 20],
  [18, 76, 18],
  [158, 20, 18],
  [-156, 62, 22],
  [92, 114, 20],
  [-84, -142, 20],
  [156, -78, 18],
  [-158, -112, 20],
]

function SubAlpineTree({
  x,
  y,
  z,
  scale,
  seed,
}: {
  x: number
  y: number
  z: number
  scale: number
  seed: number
}) {
  const rotY = hash(seed, 61) * Math.PI * 2
  const windLean = 0.04 + hash(seed, 62) * 0.07
  const branches = [
    { px: -0.24, pz: 0.16, py: 2.85, r: 1.85, h: 2.55, sx: 1.08, sz: 0.92, tilt: 0.12 },
    { px: 0.28, pz: -0.18, py: 3.45, r: 1.62, h: 2.4, sx: 0.94, sz: 1.08, tilt: -0.1 },
    { px: -0.14, pz: -0.16, py: 4.55, r: 1.38, h: 2.25, sx: 1.04, sz: 0.96, tilt: 0.09 },
    { px: 0.18, pz: 0.14, py: 5.55, r: 1.05, h: 1.95, sx: 0.96, sz: 1.06, tilt: -0.08 },
    { px: -0.05, pz: 0.04, py: 6.75, r: 0.72, h: 1.75, sx: 1.0, sz: 1.0, tilt: 0.06 },
  ]

  return (
    <group position={[x, y, z]} rotation={[windLean * 0.5, rotY, -windLean]} scale={scale}>
      {/* Slightly gnarled conifer trunk */}
      <mesh position={[0, 1.5, 0]} rotation={[0.03, 0, -0.04]} castShadow>
        <cylinderGeometry args={[0.21, 0.42, 3.2, 6]} />
        <meshStandardMaterial color={ice.timberDark} roughness={0.92} />
      </mesh>
      <mesh position={[-0.08, 4.1, 0.03]} rotation={[-0.04, 0, 0.05]} castShadow>
        <cylinderGeometry args={[0.1, 0.21, 2.5, 6]} />
        <meshStandardMaterial color={ice.timberDark} roughness={0.92} />
      </mesh>
      {/* Low bare timber limbs */}
      {[-0.45, 0.42].map((bx, i) => (
        <mesh
          key={`limb-${i}`}
          position={[bx * 0.7, 1.65 + i * 0.45, i === 0 ? 0.18 : -0.15]}
          rotation={[0, i * 1.4, bx * 1.45]}
          castShadow
        >
          <cylinderGeometry args={[0.04, 0.07, 0.95, 5]} />
          <meshStandardMaterial color={ice.timberDark} roughness={0.9} />
        </mesh>
      ))}
      {/* Asymmetric windswept foliage clusters with off-center snow shelves */}
      {branches.map((b, idx) => (
        <group key={idx} position={[b.px, b.py, b.pz]} rotation={[b.tilt * 0.6, idx * 1.15, b.tilt]}>
          <mesh scale={[b.sx, 1, b.sz]} castShadow receiveShadow>
            <coneGeometry args={[b.r, b.h, 7]} />
            <meshStandardMaterial color={idx % 2 === 0 ? ice.pineDark : ice.pineMid} roughness={0.86} />
          </mesh>
          <mesh position={[-0.08, 0.36, 0.05]} scale={[b.sx * 0.92, 1, b.sz * 0.9]} receiveShadow>
            <coneGeometry args={[b.r * 0.82, b.h * 0.54, 7]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Crooked silvery-barked Southern Alps Snow Beech / Krummholz along windswept upper slopes. */
function SilverSnowBeech({
  x,
  y,
  z,
  scale,
  seed,
}: {
  x: number
  y: number
  z: number
  scale: number
  seed: number
}) {
  const rotY = hash(seed, 71) * Math.PI * 2
  const lean = 0.16 + hash(seed, 72) * 0.14
  return (
    <group position={[x, y, z]} rotation={[0.06, rotY, -lean]} scale={scale}>
      {/* Pale silvery forked trunk */}
      <mesh position={[0, 1.05, 0]} rotation={[0.08, 0, -0.18]} castShadow>
        <cylinderGeometry args={[0.14, 0.28, 2.3, 6]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.85} />
      </mesh>
      <mesh position={[0.42, 2.05, 0.15]} rotation={[0.15, 0.2, -0.45]} castShadow>
        <cylinderGeometry args={[0.08, 0.15, 1.7, 5]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
      </mesh>
      <mesh position={[-0.36, 1.85, -0.18]} rotation={[-0.18, -0.3, 0.38]} castShadow>
        <cylinderGeometry args={[0.07, 0.13, 1.4, 5]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.86} />
      </mesh>
      {/* Flat wind-sculpted moss-olive & lichen canopy cushions with snow dust */}
      {[
        { px: 0.65, py: 2.75, pz: 0.22, sx: 1.45, sy: 0.58, sz: 1.2, col: '#4d7c0f' },
        { px: -0.58, py: 2.45, pz: -0.25, sx: 1.15, sy: 0.5, sz: 1.05, col: '#3f6212' },
        { px: 0.15, py: 3.1, pz: -0.05, sx: 1.1, sy: 0.48, sz: 0.98, col: '#65a30d' },
      ].map((pad, idx) => (
        <group key={idx} position={[pad.px, pad.py, pad.pz]} scale={[pad.sx, pad.sy, pad.sz]}>
          <mesh castShadow receiveShadow>
            <dodecahedronGeometry args={[0.92, 0]} />
            <meshStandardMaterial color={pad.col} roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, 0.36, 0]} scale={[0.82, 0.45, 0.8]}>
            <dodecahedronGeometry args={[0.86, 0]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Geothermal warm-spring fern cluster with chartreuse moss and tiny alpine blossoms. */
function GeothermalFloraCluster({
  x,
  y,
  z,
  scale,
  seed,
}: {
  x: number
  y: number
  z: number
  scale: number
  seed: number
}) {
  const rotY = hash(seed, 81) * Math.PI * 2
  const hasFlower = hash(seed, 82) > 0.35
  const flowerCol = hash(seed, 83) > 0.5 ? '#f472b6' : '#fbbf24'
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={scale}>
      {/* Radiating emerald alpine fern fronds */}
      {[0, 1.05, 2.1, 3.15, 4.2, 5.25].map((a, idx) => (
        <mesh
          key={idx}
          position={[Math.cos(a) * 0.42, 0.32, Math.sin(a) * 0.42]}
          rotation={[0.68 * Math.sin(a), -a, -0.68 * Math.cos(a)]}
          scale={[0.24, 0.85, 0.08]}
          castShadow
        >
          <coneGeometry args={[0.65, 1.25, 4]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#15803d' : '#16a34a'} roughness={0.78} />
        </mesh>
      ))}
      {/* Chartreuse moss pillow center */}
      <mesh position={[0, 0.14, 0]} scale={[0.55, 0.28, 0.55]}>
        <dodecahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#65a30d" roughness={0.85} />
      </mesh>
      {hasFlower && (
        <group position={[0.14, 0.52, -0.1]}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.42, 4]} />
            <meshStandardMaterial color="#4d7c0f" roughness={0.8} />
          </mesh>
          <mesh>
            <dodecahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color={flowerCol} emissive={flowerCol} emissiveIntensity={0.45} roughness={0.5} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** Tall bronze-amber alpine sedges lining the glacial meltwater stream banks. */
function MeltwaterSedgeCluster({
  x,
  y,
  z,
  scale,
  seed,
}: {
  x: number
  y: number
  z: number
  scale: number
  seed: number
}) {
  const rotY = hash(seed, 91) * Math.PI * 2
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={scale}>
      {[-0.28, -0.08, 0.12, 0.3].map((ox, idx) => (
        <mesh
          key={idx}
          position={[ox, 0.55, (idx % 2 === 0 ? 1 : -1) * 0.16]}
          rotation={[ox * 0.65, idx * 0.9, -ox * 0.55]}
          castShadow
        >
          <coneGeometry args={[0.12, 1.35, 4]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#a16207' : '#ca8a04'} roughness={0.84} />
        </mesh>
      ))}
    </group>
  )
}

/** Dome-shaped Raoulia cushion moss & bright mustard lichen clinging to rocky ground. */
function CushionMossMound({
  x,
  y,
  z,
  scale,
  seed,
}: {
  x: number
  y: number
  z: number
  scale: number
  seed: number
}) {
  const rotY = hash(seed, 101) * Math.PI * 2
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.22, 0]} scale={[1.25, 0.48, 1.0]} receiveShadow castShadow>
        <dodecahedronGeometry args={[0.9, 1]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.78, 0.16, 0.35]} scale={[0.78, 0.36, 0.68]} receiveShadow>
        <dodecahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#65a30d" roughness={0.88} flatShading />
      </mesh>
      {/* Crustose coastal lichen spot */}
      <mesh position={[-0.52, 0.28, -0.32]} scale={[0.42, 0.18, 0.38]}>
        <dodecahedronGeometry args={[0.7, 0]} />
        <meshStandardMaterial color="#d97706" roughness={0.85} />
      </mesh>
    </group>
  )
}

/** NZ Backcountry-style stacked rock cairn topped with an amber trail beacon. */
function RockCairnLantern({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      {[0.65, 0.5, 0.36, 0.25].map((r, i) => (
        <mesh key={i} position={[0, 0.28 + i * 0.44, 0]} rotation={[0.1 * i, i * 1.1, 0]} castShadow>
          <dodecahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color={i % 2 === 0 ? ice.basaltDark : ice.basaltMid} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 2.1, 0]}>
        <octahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.65} />
      </mesh>
    </group>
  )
}

function TrailMarkerPole({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 1.3, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 2.6, 6]} />
        <meshStandardMaterial color={ice.timberDark} roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.2, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.55, 6]} />
        <meshStandardMaterial color={ice.expeditionOrange} roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.62, 0]}>
        <octahedronGeometry args={[0.14, 0]} />
        <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={1.1} />
      </mesh>
    </group>
  )
}

function PressureIceFin({
  x,
  y,
  z,
  rotY,
  scale,
}: {
  x: number
  y: number
  z: number
  rotY: number
  scale: number
}) {
  return (
    <group position={[x, y, z]} rotation={[0.18, rotY, -0.14]} scale={scale}>
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.45, 3.2, 5]} />
        <meshPhysicalMaterial
          color={ice.glacierIce}
          emissive={ice.glacierDeep}
          emissiveIntensity={0.14}
          roughness={0.2}
          clearcoat={0.9}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh position={[0.9, 0.65, 0.3]} rotation={[0.2, 0.5, 0.3]} castShadow>
        <coneGeometry args={[0.95, 2.0, 5]} />
        <meshStandardMaterial color={ice.lagoonIce} roughness={0.28} />
      </mesh>
    </group>
  )
}

function RookeryPenguin({
  x,
  y,
  z,
  yaw,
  phase,
  chick,
}: {
  x: number
  y: number
  z: number
  yaw: number
  phase: number
  chick: boolean
}) {
  const ref = useRef<Group>(null)
  const curYaw = useRef(yaw)
  const greeted = useRef(false)

  useFrame(({ clock }, delta) => {
    if (!ref.current) return
    const dt = Math.min(delta, 0.05)
    const dx = penguinState.position.x - x
    const dz = penguinState.position.z - z
    const dist = Math.hypot(dx, dz)
    const isNear = dist < 16

    if (dist < 7.5 && !greeted.current) {
      greeted.current = true
      playPenguinChirp()
    } else if (dist > 13) {
      greeted.current = false
    }

    const desiredYaw = isNear ? Math.atan2(dx, dz) : yaw
    const diff = ((desiredYaw - curYaw.current + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    curYaw.current += diff * Math.min(1, dt * 4.5)
    ref.current.rotation.y = curYaw.current

    const t = clock.elapsedTime + phase
    const bounceSpeed = isNear ? 5.6 : 3.2
    const bounceAmp = isNear ? 0.19 : 0.08
    ref.current.rotation.z = Math.sin(t * bounceSpeed) * (isNear ? 0.16 : 0.11)
    ref.current.position.y = y + Math.abs(Math.sin(t * bounceSpeed)) * bounceAmp
  })

  return (
    <group ref={ref} position={[x, y, z]} rotation={[0, yaw, 0]} scale={chick ? 0.42 : 0.65}>
      <mesh position={[0, 0.9, 0]} scale={[1, 1.25, 0.95]} castShadow>
        <sphereGeometry args={[0.82, 12, 10]} />
        <meshStandardMaterial color={chick ? '#64748b' : ice.penguinCoat} roughness={chick ? 0.9 : 0.62} />
      </mesh>
      {!chick && (
        <mesh position={[0, 0.85, 0.22]} scale={[0.82, 1.08, 0.8]}>
          <sphereGeometry args={[0.76, 10, 10]} />
          <meshStandardMaterial color={ice.penguinBelly} roughness={0.35} />
        </mesh>
      )}
      <mesh position={[0, 1.9, 0.08]} castShadow>
        <sphereGeometry args={[0.52, 12, 10]} />
        <meshStandardMaterial color={chick ? '#475569' : ice.penguinCoat} roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.85, 0.6]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.13, 0.32, 6]} />
        <meshStandardMaterial color={ice.penguinBeak} roughness={0.4} />
      </mesh>
    </group>
  )
}

function CuriousFollowerChick({
  homeX,
  homeZ,
  followOffsetBack,
  followOffsetSide,
  phase,
}: {
  homeX: number
  homeZ: number
  followOffsetBack: number
  followOffsetSide: number
  phase: number
}) {
  const ref = useRef<Group>(null)
  const posRef = useRef({ x: homeX, z: homeZ, yaw: 0.2, following: false })

  useFrame(({ clock }, delta) => {
    if (!ref.current) return
    const dt = Math.min(delta, 0.05)
    const state = posRef.current
    const px = penguinState.position.x
    const pz = penguinState.position.z
    const distToPlayer = Math.hypot(px - state.x, pz - state.z)
    const playerValid = penguinState.surface !== 'ocean' && penguinState.position.y < 14

    if (!state.following && playerValid && distToPlayer < 16) {
      state.following = true
      playPenguinChirp()
    } else if (state.following && (!playerValid || distToPlayer > 44)) {
      state.following = false
    }

    let tx = homeX
    let tz = homeZ
    if (state.following) {
      const fx = Math.sin(penguinState.yaw)
      const fz = Math.cos(penguinState.yaw)
      tx = px - fx * followOffsetBack + fz * followOffsetSide
      tz = pz - fz * followOffsetBack - fx * followOffsetSide
    }

    const dx = tx - state.x
    const dz = tz - state.z
    const targetDist = Math.hypot(dx, dz)
    const moveSpeed = state.following ? Math.min(36, 9 + targetDist * 2.2) : 8.5

    if (targetDist > 0.65) {
      const step = Math.min(targetDist - 0.5, moveSpeed * dt)
      state.x += (dx / targetDist) * step
      state.z += (dz / targetDist) * step
      const desiredYaw = Math.atan2(dx, dz)
      const diff = ((desiredYaw - state.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      state.yaw += diff * Math.min(1, dt * 6)
    } else if (state.following) {
      const lookYaw = Math.atan2(px - state.x, pz - state.z)
      const diff = ((lookYaw - state.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      state.yaw += diff * Math.min(1, dt * 5)
    }

    const groundY = Math.max(-0.2, getTerrainHeight(state.x, state.z) - 0.04)
    const t = clock.elapsedTime + phase
    const activeBounce = targetDist > 0.8 ? 9.5 : 3.6
    const bounceAmp = targetDist > 0.8 ? 0.24 : 0.08
    ref.current.position.set(state.x, groundY + Math.abs(Math.sin(t * activeBounce)) * bounceAmp, state.z)
    ref.current.rotation.y = state.yaw
    ref.current.rotation.z = Math.sin(t * activeBounce) * (targetDist > 0.8 ? 0.2 : 0.1)
  })

  return (
    <group ref={ref} position={[homeX, getTerrainHeight(homeX, homeZ), homeZ]} scale={0.44}>
      <mesh position={[0, 0.9, 0]} scale={[1, 1.25, 0.95]} castShadow>
        <sphereGeometry args={[0.82, 12, 10]} />
        <meshStandardMaterial color="#64748b" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.85, 0.2]} scale={[0.78, 1.02, 0.78]}>
        <sphereGeometry args={[0.74, 10, 10]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.9, 0.08]} castShadow>
        <sphereGeometry args={[0.52, 12, 10]} />
        <meshStandardMaterial color="#475569" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.85, 0.6]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.13, 0.32, 6]} />
        <meshStandardMaterial color={ice.penguinBeak} roughness={0.4} />
      </mesh>
    </group>
  )
}

const SEABIRDS = [
  { cx: 12, cz: -8, rx: 86, rz: 64, y: 42, speed: 0.16, phase: 0.0, scale: 1.05 },
  { cx: -28, cz: 22, rx: 112, rz: 78, y: 50, speed: 0.13, phase: 1.4, scale: 1.25 },
  { cx: 64, cz: -46, rx: 74, rz: 58, y: 36, speed: 0.19, phase: 2.7, scale: 0.92 },
  { cx: -75, cz: -38, rx: 94, rz: 70, y: 46, speed: 0.14, phase: 3.9, scale: 1.1 },
  { cx: 8, cz: 78, rx: 105, rz: 62, y: 56, speed: 0.12, phase: 5.1, scale: 1.3 },
  { cx: 102, cz: 34, rx: 68, rz: 54, y: 38, speed: 0.17, phase: 2.1, scale: 0.95 },
  { cx: -110, cz: 46, rx: 84, rz: 66, y: 44, speed: 0.15, phase: 4.4, scale: 1.08 },
]

function SoaringSeabird({
  cx,
  cz,
  rx,
  rz,
  y,
  speed,
  phase,
  scale,
}: (typeof SEABIRDS)[number]) {
  const birdRef = useRef<Group>(null)
  const leftWingRef = useRef<Group>(null)
  const rightWingRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const ang = t * speed + phase
    if (birdRef.current) {
      const px = cx + Math.cos(ang) * rx
      const pz = cz + Math.sin(ang) * rz
      const py = y + Math.sin(t * 0.7 + phase) * 2.4
      const vx = -Math.sin(ang) * rx * speed
      const vz = Math.cos(ang) * rz * speed
      birdRef.current.position.set(px, py, pz)
      birdRef.current.rotation.y = Math.atan2(vx, vz)
      birdRef.current.rotation.z = -0.24 + Math.sin(t * 0.9 + phase) * 0.08
    }
    const flap = Math.sin(t * 2.8 + phase) * 0.18 + Math.sin(t * 0.8 + phase) * 0.08
    if (leftWingRef.current) leftWingRef.current.rotation.z = flap
    if (rightWingRef.current) rightWingRef.current.rotation.z = -flap
  })

  return (
    <group ref={birdRef} scale={scale}>
      {/* Sleek albatross body */}
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.32, 1.35, 0.28]}>
        <coneGeometry args={[0.7, 1.5, 6]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.65} />
      </mesh>
      {/* Left & Right sweeping wings */}
      <group ref={leftWingRef} position={[0.14, 0, 0.1]}>
        <mesh position={[1.15, 0, -0.1]} rotation={[0, -0.18, 0.08]}>
          <boxGeometry args={[2.3, 0.05, 0.42]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        <mesh position={[2.45, 0.08, -0.24]} rotation={[0, -0.3, 0.12]}>
          <boxGeometry args={[0.9, 0.04, 0.26]} />
          <meshStandardMaterial color="#334155" roughness={0.75} />
        </mesh>
      </group>
      <group ref={rightWingRef} position={[-0.14, 0, 0.1]}>
        <mesh position={[-1.15, 0, -0.1]} rotation={[0, 0.18, -0.08]}>
          <boxGeometry args={[2.3, 0.05, 0.42]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        <mesh position={[-2.45, 0.08, -0.24]} rotation={[0, 0.3, -0.12]}>
          <boxGeometry args={[0.9, 0.04, 0.26]} />
          <meshStandardMaterial color="#334155" roughness={0.75} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Southern Alps & Sub-Antarctic landscape dressing: clustered alpine pine groves,
 * golden-olive tussock meadows, schist moraine boulders, lagoon ice pressure ridges,
 * backcountry trail markers & rock cairn beacons, timber footbridges, and penguin rookeries.
 */
export function ArcticDressing() {
  const pines = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number; seed: number }[] = []

    const tryAddTree = (x: number, z: number, scale: number, seed: number) => {
      if (getLagoonMask(x, z) > 0.04) return
      if (getTrailDistance(x, z) < 9) return
      if (getIceChuteDistance(x, z) < 11 || getSummitChuteProgress(x, z).dist < 11 || getMeltwaterDistance(x, z) < 8) return
      if (!isClearOfLandmarks(x, z)) return
      const y = getTerrainHeight(x, z)
      if (y < 1.8 || y > 26) return
      out.push({ x, y: y - 0.15, z, scale, seed })
    }

    // Scenic clustered alpine groves across hill shoulders & ridges
    PINE_GROVE_HUBS.forEach(([hx, hz, rad], gIdx) => {
      for (let k = 0; k < 10; k++) {
        const a = hash(gIdx * 19 + k, 41) * Math.PI * 2
        const d = (0.18 + hash(gIdx * 19 + k, 42) * 0.85) * rad
        const scale = 0.78 + hash(gIdx * 19 + k, 43) * 0.82
        tryAddTree(hx + Math.cos(a) * d, hz + Math.sin(a) * d, scale, gIdx * 31 + k)
      }
    })

    // Additional scattered border pines along outer coastal bluffs & hilltops
    for (let i = 0; i < 180 && out.length < 118; i++) {
      const a = hash(i, 1) * Math.PI * 2
      const r = 74 + hash(i, 2) * 145
      const x = Math.cos(a) * r * 1.05
      const z = Math.sin(a) * r * 0.92
      tryAddTree(x, z, 0.85 + hash(i, 3) * 0.72, 400 + i)
    }
    return out
  }, [])

  // Windswept Silver Snow Beech / Krummholz along exposed upper ridges
  const silverBeeches = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number; seed: number }[] = []
    for (let i = 0; i < 240 && out.length < 34; i++) {
      const a = hash(i, 111) * Math.PI * 2
      const r = 76 + hash(i, 112) * 138
      const x = Math.cos(a) * r * 1.05
      const z = Math.sin(a) * r * 0.92
      if (getLagoonMask(x, z) > 0.04 || getTrailDistance(x, z) < 9.5) continue
      if (getIceChuteDistance(x, z) < 11 || getSummitChuteProgress(x, z).dist < 11.5 || getMeltwaterDistance(x, z) < 8) continue
      if (!isClearOfLandmarks(x, z)) continue
      const y = getTerrainHeight(x, z)
      if (y < 9.5 || y > 29) continue
      out.push({ x, y: y - 0.14, z, scale: 0.85 + hash(i, 113) * 0.65, seed: i + 700 })
    }
    return out
  }, [])

  // Geothermal ferns & alpine blossoms thriving near Basecamp hot spring & hearth shelters
  const geothermalPlants = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number; seed: number }[] = []
    const hubs: [number, number, number, number, number][] = [
      [SPAWN_POINT[0] + 12, SPAWN_POINT[1] - 6, 8.2, 13.8, 22], // Geothermal tarn rim
      [-118, -105, 11.5, 16.5, 10], // Hearthfire Igloo Village warmth
    ]
    hubs.forEach(([hx, hz, minR, maxR, count], hIdx) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + hash(i, 121 + hIdx) * 0.35
        const r = minR + hash(i, 122 + hIdx) * (maxR - minR)
        const x = hx + Math.cos(a) * r
        const z = hz + Math.sin(a) * r
        if (getTrailDistance(x, z) < 4.5) continue
        const y = getTerrainHeight(x, z)
        if (y < 1.3 || y > 22) continue
        out.push({ x, y: y - 0.06, z, scale: 0.78 + hash(i, 123 + hIdx) * 0.65, seed: i + hIdx * 100 })
      }
    })
    return out
  }, [])

  // Golden-bronze sedge tufts along the Glacial Meltwater Creek banks
  const creekSedges = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number; seed: number }[] = []
    for (let i = 0; i < 240 && out.length < 36; i++) {
      const x = -34 + hash(i, 131) * 32
      const z = 14 + hash(i, 132) * 58
      if (Math.hypot(x + 20, z - 44) < 7.5) continue // keep timber bridge approaches clear
      const meltD = getMeltwaterDistance(x, z)
      if (meltD < 3.4 || meltD > 7.6) continue
      if (getLagoonMask(x, z) > 0.35) continue
      const y = getTerrainHeight(x, z)
      if (y < 1.6 || y > 18) continue
      out.push({ x, y: y - 0.08, z, scale: 0.85 + hash(i, 133) * 0.65, seed: i + 300 })
    }
    return out
  }, [])

  // Cushion moss & crustose lichen mounds along rocky moraines and coastal fjord bluffs
  const cushionMounds = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number; seed: number }[] = []
    for (let i = 0; i < 260 && out.length < 44; i++) {
      const a = hash(i, 141) * Math.PI * 2
      const r = 70 + hash(i, 142) * 155
      const x = Math.cos(a) * r * 1.04
      const z = Math.sin(a) * r * 0.92
      if (getLagoonMask(x, z) > 0.04 || getTrailDistance(x, z) < 7.5) continue
      if (getIceChuteDistance(x, z) < 9 || getSummitChuteProgress(x, z).dist < 9.5) continue
      if (!isClearOfLandmarks(x, z)) continue
      const y = getTerrainHeight(x, z)
      if (y < 2.2 || y > 24) continue
      out.push({ x, y: y - 0.08, z, scale: 0.72 + hash(i, 143) * 0.75, seed: i + 500 })
    }
    return out
  }, [])

  const tussocks = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number }[] = []
    for (let i = 0; i < 420 && out.length < 145; i++) {
      const a = hash(i, 21) * Math.PI * 2
      const r = 56 + hash(i, 22) * 160
      const x = Math.cos(a) * r * 1.05
      const z = Math.sin(a) * r * 0.92
      if (getLagoonMask(x, z) > 0.03 || getTrailDistance(x, z) < 7) continue
      if (getIceChuteDistance(x, z) < 9 || getSummitChuteProgress(x, z).dist < 9.5 || getMeltwaterDistance(x, z) < 6.5) continue
      if (!isClearOfLandmarks(x, z)) continue
      const y = getTerrainHeight(x, z)
      if (y < 1.9 || y > 24) continue
      out.push({ x, y: y - 0.1, z, scale: 0.9 + hash(i, 23) * 0.85 })
    }
    return out
  }, [])

  const rockClusters = useMemo(() => {
    const out: { x: number; y: number; z: number; scale: number; seed: number }[] = []
    for (let i = 0; i < 240 && out.length < 52; i++) {
      const a = hash(i, 31) * Math.PI * 2
      const r = 64 + hash(i, 32) * 150
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (getLagoonMask(x, z) > 0.04 || getTrailDistance(x, z) < 10.5) continue
      if (getIceChuteDistance(x, z) < 10 || getSummitChuteProgress(x, z).dist < 10.5) continue
      if (!isClearOfLandmarks(x, z)) continue
      const y = getTerrainHeight(x, z)
      if (y < 1.6 || y > 28) continue
      out.push({ x, y: y - 0.22, z, scale: 0.95 + hash(i, 33) * 0.9, seed: i + 40 })
    }
    return out
  }, [])

  const iceFins = useMemo(() => {
    const out: { x: number; y: number; z: number; rotY: number; scale: number }[] = []
    const [lx, lz] = LAGOON_CENTER
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + hash(i, 51) * 0.18
      // Ring right outside the flat lagoon ice edge
      const px = lx + Math.cos(a) * (LAGOON_RX * 1.07)
      const pz = lz + Math.sin(a) * (LAGOON_RZ * 1.08)
      if (lagoonDistanceFactor(px, pz) < 0.98) continue
      if (getTrailDistance(px, pz) < 9 || getIceChuteDistance(px, pz) < 10 || getMeltwaterDistance(px, pz) < 7) continue
      if (!isClearOfLandmarks(px, pz)) continue
      const py = getTerrainHeight(px, pz)
      out.push({
        x: px,
        y: py - 0.2,
        z: pz,
        rotY: a + Math.PI * 0.5,
        scale: 0.8 + hash(i, 52) * 0.85,
      })
    }
    return out
  }, [])

  const cairns = useMemo(
    () => CAIRN_LANTERN_SPOTS.map(([x, z]) => ({ x, y: getTerrainHeight(x, z) - 0.1, z })),
    [],
  )

  const stakes = useMemo(
    () => TRAIL_STAKES.map(([x, z]) => ({ x, y: getTerrainHeight(x, z) - 0.08, z })),
    [],
  )

  const penguins = useMemo(
    () => ROOKERY_PENGUINS.map((p) => ({ ...p, y: getTerrainHeight(p.x, p.z) - 0.05 })),
    [],
  )

  // Meltwater creek driftwood footbridge where trail approaches from Chalet -> Radio Outpost
  const bridgeY = getTerrainHeight(-20, 44) + 0.55
  const jettyY = getTerrainHeight(52, -32) + 0.35
  const sledY = getTerrainHeight(84, -76)

  return (
    <group>
      {pines.map((p, i) => (
        <SubAlpineTree key={`p-${i}`} {...p} />
      ))}
      {silverBeeches.map((sb, i) => (
        <SilverSnowBeech key={`sb-tree-${i}`} {...sb} />
      ))}
      {geothermalPlants.map((gf, i) => (
        <GeothermalFloraCluster key={`gf-${i}`} {...gf} />
      ))}
      {creekSedges.map((cs, i) => (
        <MeltwaterSedgeCluster key={`cs-${i}`} {...cs} />
      ))}
      {cushionMounds.map((cm, i) => (
        <CushionMossMound key={`cm-${i}`} {...cm} />
      ))}
      {tussocks.map((t, i) => (
        <TussockClump key={`t-${i}`} position={[t.x, t.y, t.z]} scale={t.scale} />
      ))}
      {rockClusters.map((rc, i) => (
        <BoulderCluster key={`rc-${i}`} position={[rc.x, rc.y, rc.z]} scale={rc.scale} count={3} seed={rc.seed} />
      ))}
      {iceFins.map((fin, i) => (
        <PressureIceFin key={`fin-${i}`} {...fin} />
      ))}
      {cairns.map((c, i) => (
        <RockCairnLantern key={`c-${i}`} {...c} />
      ))}
      {stakes.map((s, i) => (
        <TrailMarkerPole key={`s-${i}`} {...s} />
      ))}
      {penguins.map((pg, i) => (
        <RookeryPenguin key={`pg-${i}`} {...pg} />
      ))}
      <CuriousFollowerChick homeX={-30} homeZ={-50} followOffsetBack={3.3} followOffsetSide={-0.3} phase={0.4} />
      <CuriousFollowerChick homeX={-36} homeZ={-51} followOffsetBack={5.4} followOffsetSide={0.5} phase={1.7} />
      {SEABIRDS.map((sb, i) => (
        <SoaringSeabird key={`sb-${i}`} {...sb} />
      ))}

      {/* Timber Boardwalk Bridge crossing the Glacial Meltwater Creek */}
      <BoardwalkDeck position={[-20, bridgeY, 44]} rotation={1.35} width={4.2} length={11.5} planks={12} />

      {/* East Lagoon Boardwalk Viewing Jetty along the approach from Basecamp */}
      <BoardwalkDeck position={[52, jettyY, -32]} rotation={1.18} width={3.6} length={9.2} planks={10} />

      {/* Backcountry supply cache beside the southern snow trail */}
      <SupplyGearCluster position={[84, sledY, -76]} rotation={0.55} />

      {/* Banked Belly-Slide Chute Emerald Guide Pylons */}
      {CHUTE_PYLONS.map((cp, idx) => {
        const cy = getTerrainHeight(cp.x, cp.z)
        return (
          <group key={idx} position={[cp.x, cy, cp.z]} rotation={[0, cp.yaw, 0]}>
            {[-5.5, 5.5].map((sx, sIdx) => (
              <group key={sIdx} position={[sx, 0, 0]}>
                <mesh position={[0, 1.1, 0]} castShadow>
                  <cylinderGeometry args={[0.14, 0.18, 2.2, 7]} />
                  <meshStandardMaterial color={ice.timberDark} roughness={0.86} />
                </mesh>
                <mesh position={[0, 2.3, 0]}>
                  <octahedronGeometry args={[0.26, 0]} />
                  <meshStandardMaterial color={ice.auroraEmerald} emissive={ice.auroraEmerald} emissiveIntensity={1.5} />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}
    </group>
  )
}
