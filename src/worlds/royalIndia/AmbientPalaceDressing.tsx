import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CanvasTexture, type Group, type MeshStandardMaterial } from 'three'
import { POOL_CENTER, POOL_HALF_L, POOL_HALF_W, POOL_WATER_Y, PORTAL_GATE_POINT } from './islandConfig'
import { royal } from './palette'
import { getRoyalTextures } from './proceduralTextures'
import { playBrassBellRing } from './royalAudio'
import { useRoyalStore } from './royalStore'
import { getTerrainHeight } from './terrainHeight'

/** Interactive swinging brass temple bells framing the Brihadeeswarar axial court. */
function SwingingBellArch() {
  const bellLRef = useRef<Group>(null)
  const bellRRef = useRef<Group>(null)
  const lastTriggerRef = useRef(0)
  const swingAmpRef = useRef(0)
  const swingTimeRef = useRef(0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const trig = useRoyalStore.getState().bellSwingTrigger
    if (trig > 0 && trig !== lastTriggerRef.current) {
      lastTriggerRef.current = trig
      swingAmpRef.current = 0.58
      swingTimeRef.current = 0
    }
    if (swingAmpRef.current > 0.004) {
      swingTimeRef.current += dt
      swingAmpRef.current *= Math.exp(-dt * 1.15)
      const angle = Math.sin(swingTimeRef.current * 8.5) * swingAmpRef.current
      if (bellLRef.current) bellLRef.current.rotation.x = angle
      if (bellRRef.current) bellRRef.current.rotation.x = -angle
    } else {
      if (bellLRef.current) bellLRef.current.rotation.x = 0
      if (bellRRef.current) bellRRef.current.rotation.x = 0
    }
  })

  const onRing = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    useRoyalStore.getState().triggerBellRing()
    playBrassBellRing()
  }

  return (
    <group position={[0, 0, -46]} onClick={onRing} name="temple-bell-arch">
      {[-6.2, 6.2].map((px, idx) => (
        <group key={`bellp-${px}`} position={[px, 0, 0]}>
          <mesh position={[0, 2.5, 0]}>
            <cylinderGeometry args={[0.26, 0.36, 5.0, 8]} />
            <meshStandardMaterial color={royal.kalingaOchre} roughness={0.72} />
          </mesh>
          <mesh position={[px > 0 ? -0.9 : 0.9, 4.75, 0]}>
            <boxGeometry args={[2.0, 0.24, 0.36]} />
            <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.28} />
          </mesh>
          <group
            ref={idx === 0 ? bellLRef : bellRRef}
            position={[px > 0 ? -1.4 : 1.4, 4.65, 0]}
          >
            <mesh position={[0, -0.5, 0]}>
              <coneGeometry args={[0.42, 0.72, 10]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh position={[0, -0.92, 0]}>
              <sphereGeometry args={[0.11, 8, 8]} />
              <meshStandardMaterial color={royal.gold} metalness={0.9} roughness={0.22} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

// --- UNMISTAKABLY INDIAN FLORA ---

// 1. Sacred Banyan (Bargad) trees with gnarled trunks & hanging aerial prop roots
const BANYAN_COORDS: [number, number][] = [
  [84, -44],
  [92, -16],
  [86, 22],
  [78, 54],
  [72, -62],
  [-86, 48],
]

// 2. Flaming Gulmohar trees (vivid crimson-scarlet-orange umbrella canopies)
const GULMOHAR_COORDS: [number, number][] = [
  [-28, -46],
  [28, -46],
  [-36, -68],
  [38, -68],
  [-48, 66],
  [54, 64],
  [34, 16],
  [-34, 16],
]

// 3. Golden Amaltas (Indian Laburnum) shower trees (cascading yellow blossoms)
const AMALTAS_COORDS: [number, number][] = [
  [-24, -28],
  [24, -28],
  [-34, -2],
  [34, -2],
  [44, 58],
  [-44, 18],
]

// 4. Curved Swaying Coconut & Toddy Palms (Thar West & South Tropical Coast)
const PALM_COORDS: [number, number][] = [
  [-74, -46],
  [-86, 16],
  [-88, -22],
  [-72, 74],
  [72, 74],
  [-48, 86],
  [48, 86],
  [-16, 94],
  [16, 94],
  [84, 62],
  [-84, 62],
]

// 5. Dense Emerald Bamboo Groves flanking the Rani ki Vav stepwell & forest
const BAMBOO_COORDS: [number, number][] = [
  [-74, 34],
  [-68, 58],
  [72, 10],
  [76, -28],
  [-56, -78],
  [56, -78],
]

// Vibrant Bandhani Silk Bazaar Stalls flanking the Pushkarani plaza
const BAZAAR_STALLS: { x: number; z: number; rot: number; spiceA: string; spiceB: string }[] = [
  { x: -24, z: -12, rot: Math.PI / 2, spiceA: '#f59e0b', spiceB: '#dc2626' },
  { x: -24, z: 22, rot: Math.PI / 2, spiceA: '#ea580c', spiceB: '#16a34a' },
  { x: 24, z: -12, rot: -Math.PI / 2, spiceA: '#be185d', spiceB: '#eab308' },
  { x: 24, z: 22, rot: -Math.PI / 2, spiceA: '#0d9488', spiceB: '#f97316' },
  { x: -24, z: 48, rot: Math.PI / 2, spiceA: '#e11d48', spiceB: '#facc15' },
  { x: 24, z: 48, rot: -Math.PI / 2, spiceA: '#2563eb', spiceB: '#f59e0b' },
]

// --- UNMISTAKABLY INDIAN FAUNA ---

const PEACOCK_HOMES = [
  { x: -34, z: -44, r: 6.5, speed: 0.42, phase: 0 },
  { x: 34, z: -44, r: 6.5, speed: 0.36, phase: 2.1 },
  { x: -36, z: 18, r: 5.5, speed: 0.38, phase: 4.0 },
  { x: 36, z: 18, r: 5.5, speed: 0.4, phase: 1.4 },
  { x: 46, z: 62, r: 5.2, speed: 0.34, phase: 3.1 },
  { x: -44, z: -64, r: 5.8, speed: 0.37, phase: 5.0 },
]

const CROWD_ACTORS = [
  { x: -18, z: -12, r: 3.2, s: 0.52, p: 0.2, col: '#be185d' },
  { x: -19, z: 22, r: 2.8, s: 0.46, p: 1.5, col: '#f59e0b' },
  { x: 18, z: -10, r: 3.0, s: 0.48, p: 2.4, col: '#0d9488' },
  { x: 19, z: 24, r: 2.6, s: 0.55, p: 3.7, col: '#e11d48' },
  { x: -14, z: 48, r: 3.5, s: 0.42, p: 0.9, col: '#1d4ed8' },
  { x: 14, z: 48, r: 3.5, s: 0.45, p: 2.1, col: '#ea580c' },
  { x: -12, z: -38, r: 4.0, s: 0.38, p: 4.2, col: '#15803d' },
  { x: 12, z: -38, r: 4.0, s: 0.41, p: 5.1, col: '#9333ea' },
  { x: -20, z: 5, r: 2.4, s: 0.5, p: 1.2, col: '#f97316' },
  { x: 20, z: 5, r: 2.4, s: 0.5, p: 3.4, col: '#ec4899' },
  { x: -32, z: -12, r: 3.4, s: 0.44, p: 2.9, col: '#0284c7' },
  { x: 32, z: -12, r: 3.4, s: 0.44, p: 0.6, col: '#ca8a04' },
  { x: 0, z: 54, r: 4.8, s: 0.36, p: 1.9, col: '#dc2626' },
  { x: -28, z: 42, r: 3.1, s: 0.47, p: 4.7, col: '#0f766e' },
]

const KITE_COLORS = ['#e11d48', '#f59e0b', '#0d9488', '#2563eb', '#a21caf', '#ea580c']

/** Sacred Banyan Tree with spreading horizontal branches, hanging aerial prop roots & organic 7-cluster crown */
function BanyanTree({ x, z, i, shadowTex }: { x: number; z: number; i: number; shadowTex: CanvasTexture }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY - 0.1, z]} rotation={[0, i * 0.9, 0]}>
      {/* Soft grounded canopy contact shadow */}
      <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14.5, 14.5]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {/* Massive gnarled primary trunk */}
      <mesh position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.95, 1.55, 6.4, 8]} />
        <meshStandardMaterial color="#59402e" roughness={0.94} />
      </mesh>
      {/* 7 Hanging aerial prop roots dropping from wide canopy to ground */}
      {[0, 1, 2, 3, 4, 5, 6].map((r) => {
        const a = (r / 7) * Math.PI * 2 + 0.3
        const rad = 2.6 + (r % 2) * 1.4
        return (
          <mesh key={r} position={[Math.cos(a) * rad, 3.0, Math.sin(a) * rad]}>
            <cylinderGeometry args={[0.14, 0.22, 6.0, 5]} />
            <meshStandardMaterial color="#684a36" roughness={0.95} />
          </mesh>
        )
      })}
      {/* Sculpted 7-cluster organic banyan foliage crown (deep shade base → sunlit upper tufts) */}
      <mesh position={[-3.2, 6.0, -1.6]} scale={[1.18, 0.62, 1.12]}>
        <sphereGeometry args={[2.9, 13, 10]} />
        <meshStandardMaterial color="#1d4928" roughness={0.9} />
      </mesh>
      <mesh position={[3.0, 5.9, -2.0]} scale={[1.12, 0.58, 1.08]}>
        <sphereGeometry args={[2.75, 13, 10]} />
        <meshStandardMaterial color="#21522e" roughness={0.9} />
      </mesh>
      <mesh position={[0.4, 6.3, 3.1]} scale={[1.22, 0.58, 1.05]}>
        <sphereGeometry args={[2.8, 13, 10]} />
        <meshStandardMaterial color="#255c31" roughness={0.88} />
      </mesh>
      <mesh position={[0, 7.1, 0]} scale={[1.25, 0.64, 1.18]}>
        <sphereGeometry args={[3.4, 14, 10]} />
        <meshStandardMaterial color={i % 2 === 0 ? '#2b6635' : '#316f39'} roughness={0.87} />
      </mesh>
      <mesh position={[3.2, 6.9, 1.5]} scale={[1.05, 0.6, 0.98]}>
        <sphereGeometry args={[2.6, 12, 9]} />
        <meshStandardMaterial color="#3c7d3f" roughness={0.85} />
      </mesh>
      <mesh position={[-2.6, 7.3, 1.2]} scale={[1.02, 0.58, 1.04]}>
        <sphereGeometry args={[2.55, 12, 9]} />
        <meshStandardMaterial color="#36753b" roughness={0.86} />
      </mesh>
      <mesh position={[0.8, 8.35, -0.5]} scale={[1.1, 0.55, 1.02]}>
        <sphereGeometry args={[2.35, 12, 9]} />
        <meshStandardMaterial color="#4b8f44" roughness={0.84} />
      </mesh>
    </group>
  )
}

/** Fiery crimson-orange Gulmohar tree with forked boughs & smooth layered flowering canopy */
function GulmoharTree({ x, z, i, shadowTex }: { x: number; z: number; i: number; shadowTex: CanvasTexture }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  const c1 = i % 2 === 0 ? '#d93226' : '#e0531c'
  const c2 = i % 2 === 0 ? '#ef6c24' : '#dc2626'
  return (
    <group position={[x, groundY - 0.08, z]} rotation={[0, i * 1.15, 0]}>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.5, 8.5]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.24} depthWrite={false} />
      </mesh>
      <mesh position={[0, 2.2, 0]} rotation={[0.04, 0, 0.05]}>
        <cylinderGeometry args={[0.3, 0.56, 4.4, 8]} />
        <meshStandardMaterial color="#593f2e" roughness={0.93} />
      </mesh>
      <mesh position={[-0.95, 4.35, 0.35]} rotation={[0.12, 0, 0.58]}>
        <cylinderGeometry args={[0.14, 0.24, 2.8, 7]} />
        <meshStandardMaterial color="#593f2e" roughness={0.93} />
      </mesh>
      <mesh position={[1.0, 4.5, -0.3]} rotation={[-0.1, 0, -0.52]}>
        <cylinderGeometry args={[0.14, 0.24, 2.9, 7]} />
        <meshStandardMaterial color="#593f2e" roughness={0.93} />
      </mesh>
      <mesh position={[0, 6.0, 0]} scale={[1.15, 0.72, 1.05]}>
        <sphereGeometry args={[2.05, 14, 10]} />
        <meshStandardMaterial color={c1} roughness={0.82} />
      </mesh>
      <mesh position={[-1.95, 5.45, 0.85]} scale={[1.08, 0.62, 0.96]}>
        <sphereGeometry args={[1.6, 12, 10]} />
        <meshStandardMaterial color={c2} roughness={0.8} />
      </mesh>
      <mesh position={[1.85, 5.65, -0.65]} scale={[1.0, 0.58, 1.06]}>
        <sphereGeometry args={[1.65, 12, 10]} />
        <meshStandardMaterial color="#c92d22" roughness={0.82} />
      </mesh>
      <mesh position={[0.45, 6.75, 1.05]} scale={[0.92, 0.56, 0.88]}>
        <sphereGeometry args={[1.3, 12, 8]} />
        <meshStandardMaterial color="#f97316" roughness={0.78} />
      </mesh>
      <mesh position={[-0.5, 5.35, -1.25]} scale={[0.96, 0.45, 0.9]}>
        <sphereGeometry args={[1.4, 12, 8]} />
        <meshStandardMaterial color="#2f6638" roughness={0.88} />
      </mesh>
    </group>
  )
}

/** Golden Amaltas (Indian Laburnum) shower tree with soft organic blossom clusters & beaded drooping racemes */
function AmaltasTree({ x, z, i, shadowTex }: { x: number; z: number; i: number; shadowTex: CanvasTexture }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY - 0.08, z]} rotation={[0, i * 0.82, 0]}>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.0, 7.0]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh position={[0, 2.0, 0]} rotation={[-0.03, 0, -0.04]}>
        <cylinderGeometry args={[0.25, 0.46, 4.0, 8]} />
        <meshStandardMaterial color="#614632" roughness={0.93} />
      </mesh>
      <mesh position={[0.7, 3.85, 0.25]} rotation={[0.15, 0, -0.45]}>
        <cylinderGeometry args={[0.12, 0.2, 2.3, 6]} />
        <meshStandardMaterial color="#614632" roughness={0.93} />
      </mesh>
      <mesh position={[-0.65, 3.7, -0.25]} rotation={[-0.12, 0, 0.42]}>
        <cylinderGeometry args={[0.12, 0.2, 2.1, 6]} />
        <meshStandardMaterial color="#614632" roughness={0.93} />
      </mesh>
      {/* Soft layered emerald & cascading golden blossom tufts */}
      <mesh position={[0, 5.15, 0]} scale={[1.1, 0.68, 1.05]}>
        <sphereGeometry args={[1.72, 14, 10]} />
        <meshStandardMaterial color="#eab308" roughness={0.78} />
      </mesh>
      <mesh position={[1.38, 4.7, 0.62]} scale={[0.96, 0.6, 0.9]}>
        <sphereGeometry args={[1.36, 12, 10]} />
        <meshStandardMaterial color="#facc15" roughness={0.76} />
      </mesh>
      <mesh position={[-1.32, 4.55, -0.52]} scale={[0.94, 0.56, 0.94]}>
        <sphereGeometry args={[1.32, 12, 10]} />
        <meshStandardMaterial color="#3c733d" roughness={0.86} />
      </mesh>
      <mesh position={[-0.45, 5.8, 0.48]} scale={[0.82, 0.5, 0.8]}>
        <sphereGeometry args={[1.05, 10, 8]} />
        <meshStandardMaterial color="#fde047" roughness={0.74} />
      </mesh>
      {/* Soft beaded drooping Laburnum flower sprays (racemes) */}
      {[
        [-1.12, 3.95, 0.68],
        [0.12, 4.1, 1.24],
        [1.22, 3.88, -0.44],
        [-0.4, 3.85, -1.04],
        [0.92, 3.76, 0.88],
      ].map(([tx, ty, tz], ti) => (
        <group key={ti} position={[tx, ty, tz]}>
          {[0, 1, 2, 3].map((bi) => (
            <mesh key={bi} position={[0, -bi * 0.34, 0]}>
              <sphereGeometry args={[0.24 - bi * 0.038, 8, 6]} />
              <meshStandardMaterial color={bi % 2 === 0 ? '#facc15' : '#fde047'} roughness={0.72} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** Curved Swaying Coconut / Toddy Palm with drooping feathery frond ribbons */
function CurvedIndianPalm({ x, z, i, shadowTex }: { x: number; z: number; i: number; shadowTex: CanvasTexture }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  const crownRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (crownRef.current) {
      const t = clock.elapsedTime
      crownRef.current.rotation.z = Math.sin(t * 1.35 + i) * 0.08
      crownRef.current.rotation.x = Math.cos(t * 0.95 + i * 0.7) * 0.04
    }
  })

  return (
    <group position={[x, groundY - 0.08, z]} rotation={[0, i * 1.35, 0]}>
      <mesh position={[0.2, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.4, 4.4]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {/* Curved segmented trunk */}
      <mesh position={[0.15, 2.2, 0]} rotation={[0, 0, -0.09]}>
        <cylinderGeometry args={[0.36, 0.56, 4.4, 7]} />
        <meshStandardMaterial color="#73513a" roughness={0.92} />
      </mesh>
      <mesh position={[0.65, 6.2, 0]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.26, 0.36, 4.4, 7]} />
        <meshStandardMaterial color="#7c573f" roughness={0.92} />
      </mesh>
      <mesh position={[1.45, 9.6, 0]} rotation={[0, 0, -0.26]}>
        <cylinderGeometry args={[0.2, 0.26, 3.2, 7]} />
        <meshStandardMaterial color="#875e44" roughness={0.92} />
      </mesh>
      <group ref={crownRef} position={[1.85, 11.0, 0]}>
        {[0, 1, 2, 3, 4, 5, 6].map((f) => (
          <group key={f} rotation={[0, (f / 7) * Math.PI * 2, 0]}>
            <mesh position={[1.85, 0.35, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[3.9, 0.08, 0.85]} />
              <meshStandardMaterial color={royal.palmGreen} roughness={0.78} />
            </mesh>
            <mesh position={[3.9, -0.45, 0]} rotation={[0, 0, -0.82]}>
              <boxGeometry args={[1.6, 0.06, 0.52]} />
              <meshStandardMaterial color="#3c733d" roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** Dense emerald bamboo clump grounded on terrain with segmented nodes & soft layered foliage */
function BambooGrove({ x, z, i }: { x: number; z: number; i: number }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY - 0.1, z]} rotation={[0, i, 0]}>
      {[
        [-0.85, 0.35, 8.8, 0.055],
        [0.42, -0.52, 10.2, -0.04],
        [1.1, 0.58, 7.6, 0.065],
        [-0.32, -1.08, 9.4, -0.05],
        [0.14, 0.92, 8.2, 0.035],
        [-0.55, 0.85, 6.8, -0.06],
      ].map(([bx, bz, bh, tilt], bi) => (
        <group key={bi} position={[bx, 0, bz]} rotation={[tilt, bi * 0.4, (bi - 2.5) * 0.025]}>
          {/* Slender tapering segmented bamboo culm */}
          <mesh position={[0, bh / 2, 0]}>
            <cylinderGeometry args={[0.1, 0.18, bh, 8]} />
            <meshStandardMaterial color={bi % 2 === 0 ? '#5c9a3d' : '#4a8532'} roughness={0.68} />
          </mesh>
          {/* Distinct bamboo node rings */}
          {[0.22, 0.44, 0.66, 0.86].map((nf) => (
            <mesh key={nf} position={[0, bh * nf, 0]}>
              <torusGeometry args={[0.145 - nf * 0.045, 0.024, 5, 8]} />
              <meshStandardMaterial color="#3c6e27" roughness={0.74} />
            </mesh>
          ))}
          {/* Soft layered bamboo leaf tufts instead of angular dodecahedrons */}
          {[
            [0, bh, 0, 0.92, 0.48],
            [0.48, bh - 0.8, 0.25, 0.72, 0.38],
            [-0.44, bh - 1.35, -0.22, 0.68, 0.36],
            [0.24, bh - 2.05, -0.3, 0.58, 0.32],
          ].map(([lx, ly, lz, lr, sy], li) => (
            <mesh key={li} position={[lx, ly, lz]} scale={[1.25, sy, 1.0]}>
              <sphereGeometry args={[lr, 9, 7]} />
              <meshStandardMaterial color={li % 2 === 0 ? '#3f7c33' : '#4f913d'} roughness={0.84} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** Graceful Spotted Chital Deer grazing smoothly on live terrain height */
function ChitalDeer({ x, z, phase }: { x: number; z: number; phase: number }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.35 + phase
    if (ref.current) {
      const nx = x + Math.cos(t) * 4.5
      const nz = z + Math.sin(t) * 3.2
      const ny = Math.max(0, getTerrainHeight(nx, nz))
      ref.current.position.set(nx, ny, nz)
      ref.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t))
    }
  })

  return (
    <group ref={ref}>
      <mesh position={[0, 1.05, 0]} scale={[0.68, 0.72, 1.38]}>
        <sphereGeometry args={[0.58, 10, 8]} />
        <meshStandardMaterial color="#b7723e" roughness={0.82} />
      </mesh>
      {/* Richer cream spots on flanks & short white-tipped tail */}
      {[-0.36, 0.36].map((sx) => (
        <group key={sx}>
          <mesh position={[sx, 1.18, 0.14]}>
            <sphereGeometry args={[0.085, 6, 6]} />
            <meshBasicMaterial color="#fef3c7" />
          </mesh>
          <mesh position={[sx, 1.06, -0.18]}>
            <sphereGeometry args={[0.075, 6, 6]} />
            <meshBasicMaterial color="#fef3c7" />
          </mesh>
          <mesh position={[sx * 0.9, 1.22, -0.4]}>
            <sphereGeometry args={[0.068, 6, 6]} />
            <meshBasicMaterial color="#fef3c7" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.12, -0.82]} rotation={[0.45, 0, 0]}>
        <coneGeometry args={[0.09, 0.34, 5]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.55, 0.72]} rotation={[0.35, 0, 0]}>
        <cylinderGeometry args={[0.14, 0.2, 0.78, 8]} />
        <meshStandardMaterial color="#b7723e" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.88, 0.96]} scale={[0.6, 0.65, 1.15]}>
        <sphereGeometry args={[0.2, 8, 8]} />
        <meshStandardMaterial color="#a36231" roughness={0.84} />
      </mesh>
      {/* Ears + delicate antlers */}
      {[-0.16, 0.16].map((ex) => (
        <mesh key={`e-${ex}`} position={[ex, 1.98, 0.85]} rotation={[0, 0, ex > 0 ? -0.9 : 0.9]}>
          <coneGeometry args={[0.06, 0.22, 5]} />
          <meshStandardMaterial color="#a36231" roughness={0.85} />
        </mesh>
      ))}
      {[-0.1, 0.1].map((ax) => (
        <mesh key={ax} position={[ax, 2.22, 0.88]} rotation={[-0.2, 0, ax * 1.4]}>
          <cylinderGeometry args={[0.02, 0.04, 0.56, 5]} />
          <meshStandardMaterial color="#59402e" />
        </mesh>
      ))}
      {[
        [-0.24, 0.45],
        [0.24, 0.45],
        [-0.24, -0.45],
        [0.24, -0.45],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.45, lz]}>
          <cylinderGeometry args={[0.06, 0.08, 0.9, 6]} />
          <meshStandardMaterial color="#8f5529" roughness={0.86} />
        </mesh>
      ))}
    </group>
  )
}

/** Peaceful adorned white Kamdhenu Temple Cow with horns, ears, tail & marigold garland */
function TempleCow({ x, z, rot }: { x: number; z: number; rot: number }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 1.18, 0]} scale={[0.85, 0.86, 1.45]}>
        <sphereGeometry args={[0.78, 12, 10]} />
        <meshStandardMaterial color="#f9f5ee" roughness={0.82} />
      </mesh>
      {/* Iconic Indian Zebu shoulder hump */}
      <mesh position={[0, 1.72, 0.42]}>
        <sphereGeometry args={[0.38, 10, 8]} />
        <meshStandardMaterial color="#f3ece0" roughness={0.82} />
      </mesh>
      {/* Vibrant marigold neck garland */}
      <mesh position={[0, 1.38, 0.98]} rotation={[0.45, 0, 0]}>
        <torusGeometry args={[0.44, 0.09, 6, 14]} />
        <meshStandardMaterial color={royal.marigold} roughness={0.68} />
      </mesh>
      {/* Head, muzzle, ears & curved gold-tipped horns */}
      <mesh position={[0, 1.56, 1.24]} scale={[0.75, 0.78, 1.15]}>
        <sphereGeometry args={[0.34, 10, 8]} />
        <meshStandardMaterial color="#f9f5ee" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.46, 1.56]} scale={[0.82, 0.65, 0.72]}>
        <sphereGeometry args={[0.18, 8, 8]} />
        <meshStandardMaterial color="#d8c3b8" roughness={0.78} />
      </mesh>
      {[-0.28, 0.28].map((ex) => (
        <mesh key={`ce-${ex}`} position={[ex, 1.62, 1.18]} rotation={[0.15, 0, ex > 0 ? -1.1 : 1.1]}>
          <boxGeometry args={[0.28, 0.08, 0.14]} />
          <meshStandardMaterial color="#efe6d8" roughness={0.84} />
        </mesh>
      ))}
      {[-0.16, 0.16].map((hx) => (
        <mesh key={`ch-${hx}`} position={[hx, 1.9, 1.14]} rotation={[-0.28, 0, hx > 0 ? -0.42 : 0.42]}>
          <coneGeometry args={[0.05, 0.36, 6]} />
          <meshStandardMaterial color={royal.gold} metalness={0.65} roughness={0.35} />
        </mesh>
      ))}
      {/* Hanging tail */}
      <mesh position={[0, 0.98, -1.12]} rotation={[0.25, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.06, 0.72, 5]} />
        <meshStandardMaterial color="#e8dfd1" roughness={0.88} />
      </mesh>
      {[
        [-0.36, 0.56],
        [0.36, 0.56],
        [-0.36, -0.56],
        [0.36, -0.56],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.52, lz]}>
          <cylinderGeometry args={[0.1, 0.12, 1.04, 7]} />
          <meshStandardMaterial color="#e8dfd1" roughness={0.86} />
        </mesh>
      ))}
    </group>
  )
}

/** Graceful wading pink-white Sarus Cranes standing in shallow Pushkarani / coastal cove */
function SarusCrane({ x, z, rot }: { x: number; z: number; rot: number }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY, z]} rotation={[0, rot, 0]}>
      <mesh position={[-0.12, 0.58, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.16, 6]} />
        <meshStandardMaterial color="#be185d" />
      </mesh>
      <mesh position={[0.12, 0.58, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.16, 6]} />
        <meshStandardMaterial color="#be185d" />
      </mesh>
      <mesh position={[0, 1.22, 0]} scale={[0.72, 0.65, 1.25]}>
        <sphereGeometry args={[0.36, 10, 8]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.78, 0.34]} rotation={[0.25, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 0.9, 6]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, 2.22, 0.44]}>
        <sphereGeometry args={[0.11, 8, 8]} />
        <meshStandardMaterial color="#dc2626" />
      </mesh>
    </group>
  )
}

/** Golden Koi/Carp fish leaping gracefully out of the Pushkarani water */
function LeapingKoi() {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!ref.current) return
    ref.current.children.forEach((f, i) => {
      const cyc = (t * 0.55 + i * 0.33) % 1
      const jump = cyc < 0.42 ? Math.sin((cyc / 0.42) * Math.PI) : -1.5
      f.position.y = POOL_WATER_Y + jump * 1.9
      f.visible = cyc < 0.42
      f.rotation.z = Math.cos((cyc / 0.42) * Math.PI) * 1.1
    })
  })
  return (
    <group ref={ref}>
      {[
        [-7.2, -10],
        [7.4, 12],
        [-8.2, 19],
      ].map(([kx, kz], i) => (
        <mesh key={i} position={[kx, POOL_WATER_Y, kz]} scale={[1.8, 0.55, 0.45]}>
          <sphereGeometry args={[0.32, 8, 8]} />
          <meshStandardMaterial color={i === 1 ? '#f97316' : '#facc15'} roughness={0.35} />
        </mesh>
      ))}
    </group>
  )
}

function AnimatedPeacock({
  homeX,
  homeZ,
  radius,
  speed,
  phase,
}: {
  homeX: number
  homeZ: number
  radius: number
  speed: number
  phase: number
}) {
  const ref = useRef<Group>(null)
  const fanRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase
    if (ref.current) {
      ref.current.position.set(homeX + Math.cos(t) * radius, 0, homeZ + Math.sin(t) * radius)
      ref.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t))
    }
    if (fanRef.current) {
      const pulse = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 1.1 + phase))
      fanRef.current.scale.set(pulse, pulse, 1)
    }
  })

  return (
    <group ref={ref}>
      <mesh position={[0, 0.72, 0]} scale={[0.72, 0.78, 1.15]}>
        <sphereGeometry args={[0.42, 10, 8]} />
        <meshStandardMaterial color={royal.peacockTeal} roughness={0.28} metalness={0.55} />
      </mesh>
      <mesh position={[0, 1.25, 0.35]}>
        <cylinderGeometry args={[0.1, 0.14, 0.72, 8]} />
        <meshStandardMaterial color={royal.peacockBlue} roughness={0.25} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.62, 0.42]}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color={royal.peacockBlue} roughness={0.25} metalness={0.6} />
      </mesh>
      <group ref={fanRef} position={[0, 1.18, -0.45]} rotation={[-0.22, 0, 0]}>
        <mesh>
          <circleGeometry args={[1.25, 14, 0, Math.PI]} />
          <meshStandardMaterial color="#0f766e" roughness={0.34} metalness={0.48} side={2} />
        </mesh>
        {[-0.65, -0.32, 0, 0.32, 0.65].map((ang, i) => (
          <mesh key={i} position={[Math.sin(ang) * 0.9, Math.cos(ang) * 0.85, 0.03]}>
            <circleGeometry args={[0.12, 8]} />
            <meshBasicMaterial color={i % 2 === 0 ? royal.goldBright : '#38bdf8'} side={2} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const SKIN_TONES = ['#6f4227', '#8d5524', '#a66b3f', '#be8455'] as const
const TURBAN_TONES = ['#c2410c', '#b91c1c', '#d97706', '#0f766e', '#1d4ed8'] as const
const VEST_TONES = ['#1e293b', '#7c2d12', '#14532d', '#4c1d95', '#881337'] as const

function FestivalCrowdActor({
  x,
  z,
  r,
  s,
  p,
  col,
  idx,
}: {
  x: number
  z: number
  r: number
  s: number
  p: number
  col: string
  idx: number
}) {
  const ref = useRef<Group>(null)
  const legLRef = useRef<Group>(null)
  const legRRef = useRef<Group>(null)
  const armLRef = useRef<Group>(null)
  const armRRef = useRef<Group>(null)
  const archetype = idx % 4 // 0: Male Kurta-Pyjama + Vest, 1: Female Saree, 2: Male Dhoti-Kurta, 3: Female Salwar-Kameez
  const isMale = archetype === 0 || archetype === 2
  const hasTurban = archetype === 0 && idx % 8 === 0
  const skin = SKIN_TONES[idx % SKIN_TONES.length]
  const vestCol = VEST_TONES[(idx + 1) % VEST_TONES.length]
  const turbanCol = TURBAN_TONES[idx % TURBAN_TONES.length]
  const heightScale = isMale ? 1.0 + (idx % 3) * 0.035 : 0.92 + (idx % 3) * 0.028

  useFrame(({ clock, camera }) => {
    if (Math.hypot(camera.position.x - x, camera.position.z - z) > 105) return
    const t = clock.elapsedTime * s + p
    const walkPhase = t * 5.2
    if (ref.current) {
      // Soft meandering figure-8 stroll grounded accurately onto terrain height
      const px = x + Math.sin(t) * r * 1.15
      const pz = z + Math.sin(t * 2) * r * 0.62
      const vx = Math.cos(t) * r * 1.15
      const vz = Math.cos(t * 2) * r * 1.24
      const gy = Math.max(0, getTerrainHeight(px, pz))
      ref.current.position.set(px, gy + Math.abs(Math.sin(walkPhase)) * 0.045, pz)
      ref.current.rotation.y = Math.atan2(vx, vz)
    }
    const stride = Math.sin(walkPhase) * 0.36
    if (legLRef.current) legLRef.current.rotation.x = stride
    if (legRRef.current) legRRef.current.rotation.x = -stride
    if (armLRef.current) armLRef.current.rotation.x = -stride * 0.85
    if (armRRef.current) armRRef.current.rotation.x = stride * 0.85
  })

  return (
    <group ref={ref} scale={[heightScale, heightScale, heightScale]}>
      {/* === LEGS & FOOTWEAR === */}
      {archetype === 1 ? (
        // Female Saree: gracefully pleated ankle-length drape with tiny visible sandals
        <group>
          <mesh receiveShadow position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.175, 0.33, 1.06, 12]} />
            <meshStandardMaterial color={col} roughness={0.78} />
          </mesh>
          {/* Decorative gold silk border at bottom hem */}
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.315, 0.338, 0.09, 12]} />
            <meshStandardMaterial color={royal.goldBright} roughness={0.48} metalness={0.35} />
          </mesh>
          <group ref={legLRef} position={[-0.085, 0.14, 0]}>
            <mesh position={[0, -0.09, 0.05]}>
              <boxGeometry args={[0.09, 0.06, 0.17]} />
              <meshStandardMaterial color="#5c341e" roughness={0.85} />
            </mesh>
          </group>
          <group ref={legRRef} position={[0.085, 0.14, 0]}>
            <mesh position={[0, -0.09, 0.05]}>
              <boxGeometry args={[0.09, 0.06, 0.17]} />
              <meshStandardMaterial color="#5c341e" roughness={0.85} />
            </mesh>
          </group>
        </group>
      ) : (
        // Male Pyjama / Dhoti or Female Salwar: two distinct articulated walking legs & shoes
        <group>
          {[
            { side: -1, ref: legLRef },
            { side: 1, ref: legRRef },
          ].map(({ side, ref: lRef }) => {
            const legCol =
              archetype === 0
                ? '#e7dfd0'
                : archetype === 2
                  ? '#f5efe2'
                  : '#f3e8d8'
            const legTop = archetype === 2 ? 0.125 : 0.1
            const legBot = archetype === 2 ? 0.095 : 0.078
            return (
              <group key={side} ref={lRef} position={[side * 0.115, 0.86, 0]}>
                <mesh position={[0, -0.38, 0]}>
                  <cylinderGeometry args={[legTop, legBot, 0.78, 8]} />
                  <meshStandardMaterial color={legCol} roughness={0.84} />
                </mesh>
                {/* Gold dhoti hem band */}
                {archetype === 2 && (
                  <mesh position={[0, -0.71, 0]}>
                    <cylinderGeometry args={[0.098, 0.098, 0.07, 8]} />
                    <meshStandardMaterial color={royal.gold} roughness={0.55} />
                  </mesh>
                )}
                {/* Sculpted shoe / leather mojari */}
                <mesh position={[0, -0.81, 0.045]}>
                  <boxGeometry args={[0.105, 0.075, 0.21]} />
                  <meshStandardMaterial color={archetype === 0 ? '#4a2511' : '#5c3820'} roughness={0.82} />
                </mesh>
              </group>
            )
          })}
        </group>
      )}

      {/* === TORSO & REGIONAL INDIAN ATTIRE === */}
      {archetype === 0 && (
        // Male Kurta + tailored Nehru waistcoat (broad shoulders, tapered waist, shirt hem)
        <group>
          {/* Lower kurta skirt tail over pyjama */}
          <mesh position={[0, 0.94, 0]}>
            <cylinderGeometry args={[0.21, 0.255, 0.42, 10]} />
            <meshStandardMaterial color={col} roughness={0.8} />
          </mesh>
          {/* Upper chest torso & Nehru vest (bundi) */}
          <mesh position={[0, 1.32, 0]} scale={[1.16, 1.0, 0.78]}>
            <cylinderGeometry args={[0.23, 0.19, 0.48, 10]} />
            <meshStandardMaterial color={vestCol} roughness={0.74} />
          </mesh>
          {/* Rounded shoulder cap for natural human silhouette */}
          <mesh position={[0, 1.54, 0]} scale={[1.22, 0.52, 0.78]}>
            <sphereGeometry args={[0.22, 10, 7]} />
            <meshStandardMaterial color={vestCol} roughness={0.76} />
          </mesh>
          {/* Crisp kurta mandarin collar */}
          <mesh position={[0, 1.62, 0]}>
            <cylinderGeometry args={[0.095, 0.115, 0.08, 10]} />
            <meshStandardMaterial color={col} roughness={0.76} />
          </mesh>
          {/* Subtle brass buttons down front of Nehru vest */}
          {[1.44, 1.31, 1.18].map((by) => (
            <mesh key={by} position={[0, by, 0.165]}>
              <sphereGeometry args={[0.022, 6, 6]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.22} />
            </mesh>
          ))}
        </group>
      )}

      {archetype === 1 && (
        // Female Saree: fitted choli blouse, narrow waist, draped silk pallu sash across chest & shoulder
        <group>
          <mesh position={[0, 1.24, 0]} scale={[1.05, 1.0, 0.78]}>
            <cylinderGeometry args={[0.17, 0.145, 0.34, 10]} />
            <meshStandardMaterial color={col} roughness={0.72} />
          </mesh>
          <mesh position={[0, 1.44, 0]} scale={[1.1, 0.52, 0.74]}>
            <sphereGeometry args={[0.175, 10, 7]} />
            <meshStandardMaterial color={col} roughness={0.72} />
          </mesh>
          {/* Subtle bare midriff band */}
          <mesh position={[0, 1.1, 0]} scale={[1.02, 1.0, 0.75]}>
            <cylinderGeometry args={[0.145, 0.165, 0.09, 10]} />
            <meshStandardMaterial color={skin} roughness={0.76} />
          </mesh>
          {/* Diagonal draped saree pallu ribbon wrapping gracefully over left shoulder */}
          <mesh position={[0, 1.32, 0.02]} rotation={[0.08, 0.08, -0.58]} scale={[1.05, 1.0, 0.56]}>
            <torusGeometry args={[0.215, 0.055, 6, 16]} />
            <meshStandardMaterial color={royal.goldBright} roughness={0.58} metalness={0.25} />
          </mesh>
        </group>
      )}

      {archetype === 2 && (
        // Male Dhoti-Kurta Pilgrim: cotton kurta + folded saffron angavastram stole
        <group>
          <mesh position={[0, 0.96, 0]}>
            <cylinderGeometry args={[0.205, 0.245, 0.4, 10]} />
            <meshStandardMaterial color={col} roughness={0.84} />
          </mesh>
          <mesh position={[0, 1.32, 0]} scale={[1.14, 1.0, 0.76]}>
            <cylinderGeometry args={[0.225, 0.188, 0.46, 10]} />
            <meshStandardMaterial color={col} roughness={0.82} />
          </mesh>
          <mesh position={[0, 1.54, 0]} scale={[1.2, 0.5, 0.76]}>
            <sphereGeometry args={[0.215, 10, 7]} />
            <meshStandardMaterial color={col} roughness={0.82} />
          </mesh>
          {/* Angavastram draped softly across chest */}
          <mesh position={[0, 1.36, 0.02]} rotation={[0.1, 0, 0.56]} scale={[1.0, 1.0, 0.58]}>
            <torusGeometry args={[0.22, 0.048, 6, 14]} />
            <meshStandardMaterial color={royal.saffronSilk} roughness={0.78} />
          </mesh>
        </group>
      )}

      {archetype === 3 && (
        // Female Salwar-Kameez + curved dupatta scarf
        <group>
          <mesh position={[0, 0.88, 0]} scale={[1.06, 1.0, 0.8]}>
            <cylinderGeometry args={[0.155, 0.235, 0.56, 10]} />
            <meshStandardMaterial color={col} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.62, 0]} scale={[1.06, 1.0, 0.8]}>
            <cylinderGeometry args={[0.228, 0.238, 0.06, 10]} />
            <meshStandardMaterial color={royal.gold} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.32, 0]} scale={[1.06, 1.0, 0.76]}>
            <cylinderGeometry args={[0.185, 0.15, 0.42, 10]} />
            <meshStandardMaterial color={col} roughness={0.76} />
          </mesh>
          <mesh position={[0, 1.52, 0]} scale={[1.12, 0.48, 0.74]}>
            <sphereGeometry args={[0.185, 10, 7]} />
            <meshStandardMaterial color={col} roughness={0.76} />
          </mesh>
          {/* Graceful U-draped dupatta collar across shoulders */}
          <mesh position={[0, 1.46, 0.06]} rotation={[0.68, 0, 0]}>
            <torusGeometry args={[0.215, 0.044, 6, 16, Math.PI]} />
            <meshStandardMaterial color={royal.goldBright} roughness={0.62} />
          </mesh>
        </group>
      )}

      {/* === ARTICULATED ARMS (SLEEVE + FOREARM + HAND) === */}
      {[
        { side: -1, ref: armLRef },
        { side: 1, ref: armRRef },
      ].map(({ side, ref: aRef }) => {
        const shoulderX = side * (isMale ? 0.295 : 0.235)
        const sleeveCol = archetype === 0 ? col : col
        return (
          <group key={side} ref={aRef} position={[shoulderX, 1.49, 0]}>
            {/* Shoulder cap & upper sleeve */}
            <mesh position={[0, -0.14, 0]}>
              <cylinderGeometry args={[isMale ? 0.072 : 0.056, isMale ? 0.062 : 0.048, 0.3, 7]} />
              <meshStandardMaterial color={sleeveCol} roughness={0.78} />
            </mesh>
            {/* Forearm */}
            <mesh position={[0, -0.37, 0.03]} rotation={[-0.22, 0, 0]}>
              <cylinderGeometry args={[isMale ? 0.054 : 0.042, isMale ? 0.044 : 0.035, 0.28, 7]} />
              <meshStandardMaterial color={archetype === 0 ? sleeveCol : skin} roughness={0.76} />
            </mesh>
            {/* Gold bangle on female wrists */}
            {!isMale && (
              <mesh position={[0, -0.45, 0.05]} rotation={[Math.PI / 2 - 0.22, 0, 0]}>
                <torusGeometry args={[0.04, 0.01, 5, 10]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.22} />
              </mesh>
            )}
            {/* Hand */}
            <mesh position={[0, -0.52, 0.065]}>
              <sphereGeometry args={[isMale ? 0.048 : 0.038, 7, 6]} />
              <meshStandardMaterial color={skin} roughness={0.76} />
            </mesh>
          </group>
        )
      })}

      {/* === NECK, HEAD, HAIR / TURBAN / BRAID === */}
      <mesh position={[0, 1.66, 0]}>
        <cylinderGeometry args={[0.068, 0.078, 0.14, 8]} />
        <meshStandardMaterial color={skin} roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.84, 0.01]} scale={[0.92, 1.06, 0.96]}>
        <sphereGeometry args={[0.175, 12, 10]} />
        <meshStandardMaterial color={skin} roughness={0.72} />
      </mesh>
      {/* Subtle expressive dark eyes */}
      {[-0.055, 0.055].map((ex) => (
        <mesh key={ex} position={[ex, 1.855, 0.162]}>
          <sphereGeometry args={[0.018, 6, 5]} />
          <meshStandardMaterial color="#181210" roughness={0.4} />
        </mesh>
      ))}
      {isMale ? (
        hasTurban ? (
          // Sculpted layered Rajasthani safa / turban
          <group position={[0, 1.98, -0.01]}>
            <mesh scale={[1.18, 0.62, 1.15]}>
              <sphereGeometry args={[0.185, 12, 8]} />
              <meshStandardMaterial color={turbanCol} roughness={0.72} />
            </mesh>
            <mesh rotation={[0.18, 0, 0.1]} position={[0, -0.03, 0]}>
              <torusGeometry args={[0.172, 0.048, 6, 14]} />
              <meshStandardMaterial color={turbanCol} roughness={0.7} />
            </mesh>
          </group>
        ) : (
          // Clean cropped short dark hair cap + neat mustache
          <group>
            <mesh position={[0, 1.91, -0.025]} scale={[0.98, 0.72, 1.0]}>
              <sphereGeometry args={[0.175, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
              <meshStandardMaterial color="#1c1512" roughness={0.86} />
            </mesh>
            {archetype === 0 && (
              <mesh position={[0, 1.79, 0.165]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.015, 0.015, 0.095, 5]} />
                <meshStandardMaterial color="#1c1512" roughness={0.88} />
              </mesh>
            )}
          </group>
        )
      ) : (
        // Female dark hair crown + sleek bun with jasmine gajra (or braid)
        <group>
          <mesh position={[0, 1.905, -0.02]} scale={[0.98, 0.78, 1.02]}>
            <sphereGeometry args={[0.178, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
            <meshStandardMaterial color="#181210" roughness={0.82} />
          </mesh>
          {/* Traditional tiny bindi */}
          <mesh position={[0, 1.895, 0.17]}>
            <sphereGeometry args={[0.014, 5, 5]} />
            <meshStandardMaterial color="#be123c" roughness={0.5} />
          </mesh>
          {archetype === 1 ? (
            // Bun + jasmine floral gajra wreath
            <group position={[0, 1.86, -0.17]}>
              <mesh>
                <sphereGeometry args={[0.092, 8, 8]} />
                <meshStandardMaterial color="#181210" roughness={0.84} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.088, 0.022, 6, 12]} />
                <meshStandardMaterial color="#fefce8" roughness={0.7} />
              </mesh>
            </group>
          ) : (
            // Long dark braided ponytail trailing naturally down the back
            <mesh position={[0, 1.62, -0.165]} rotation={[0.18, 0, 0]}>
              <cylinderGeometry args={[0.045, 0.024, 0.48, 7]} />
              <meshStandardMaterial color="#181210" roughness={0.84} />
            </mesh>
          )}
        </group>
      )}
    </group>
  )
}

function RooftopKites() {
  const groupRef = useRef<Group>(null)
  const kiteSpecs = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const side = i % 2 === 0 ? -1 : 1
        // Place kites cleanly along the outer sky flanks so the top-center region pill,
        // top-left overview button & central Torana arch remain completely unobstructed
        const bandOffset = (Math.floor(i / 2) % 3) * 10
        const x = side * (42 + bandOffset + ((i * 7) % 8))
        const z = -42 + ((i * 19) % 48)
        return {
          x,
          y: 24 + (i % 4) * 5.2,
          z,
          phase: i * 1.15,
          col: KITE_COLORS[i % KITE_COLORS.length],
        }
      }),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    if (!groupRef.current) return
    groupRef.current.visible = mood !== 'monsoon' && mood !== 'diwali'
    groupRef.current.children.forEach((k, i) => {
      const s = kiteSpecs[i]
      k.position.x = s.x + Math.sin(t * 0.65 + s.phase) * 4.5
      k.position.y = s.y + Math.cos(t * 0.95 + s.phase) * 1.8
      k.rotation.z = Math.sin(t * 1.4 + s.phase) * 0.24
      k.rotation.y = Math.cos(t * 0.5 + s.phase) * 0.32
    })
  })

  return (
    <group ref={groupRef}>
      {kiteSpecs.map((k, i) => (
        <group key={i} position={[k.x, k.y, k.z]}>
          {/* Paper diamond kite */}
          <mesh rotation={[0.4, 0, Math.PI / 4]}>
            <boxGeometry args={[1.65, 1.65, 0.05]} />
            <meshStandardMaterial color={k.col} emissive={k.col} emissiveIntensity={0.22} roughness={0.55} />
          </mesh>
          {/* Bamboo spine rib */}
          <mesh position={[0, 0, 0.04]} rotation={[0.4, 0, 0]}>
            <boxGeometry args={[0.06, 2.2, 0.03]} />
            <meshStandardMaterial color="#d6c29b" roughness={0.85} />
          </mesh>
          {/* Fluttering 2-part ribbon tail */}
          <mesh position={[0, -1.55, 0.1]} rotation={[0.25, 0, 0]}>
            <coneGeometry args={[0.28, 1.35, 3]} />
            <meshStandardMaterial color={royal.goldBright} roughness={0.6} />
          </mesh>
          <mesh position={[0.14, -2.55, 0.28]} rotation={[0.35, 0, -0.2]}>
            <boxGeometry args={[0.14, 1.1, 0.03]} />
            <meshStandardMaterial color={k.col} roughness={0.7} />
          </mesh>
          {/* Delicate taut kite string reaching down toward the bazaar courtyard */}
          <mesh position={[0, -12.5, 4.2]} rotation={[0.32, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.02, 26, 4]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.34} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function CirclingBirds() {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!ref.current) return
    ref.current.children.forEach((b, i) => {
      const a = t * (0.28 + (i % 3) * 0.06) + (i * Math.PI * 2) / 10
      const rad = 28 + (i % 4) * 12
      b.position.set(Math.cos(a) * rad, 32 + Math.sin(t * 1.5 + i) * 2.5, -24 + Math.sin(a) * rad * 0.7)
      b.rotation.y = -a
    })
  })

  return (
    <group ref={ref}>
      {Array.from({ length: 10 }, (_, i) => (
        <group key={i}>
          <mesh position={[-0.45, 0, 0]} rotation={[0, 0, 0.25]}>
            <boxGeometry args={[0.9, 0.06, 0.35]} />
            <meshBasicMaterial color="#fffaf0" />
          </mesh>
          <mesh position={[0.45, 0, 0]} rotation={[0, 0, -0.25]}>
            <boxGeometry args={[0.9, 0.06, 0.35]} />
            <meshBasicMaterial color="#fffaf0" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function GoldenDustMotes() {
  const ref = useRef<Group>(null)
  const geo = useMemo(() => {
    const count = 85
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453
      const frac = a - Math.floor(a)
      const angle = frac * Math.PI * 2
      const rad = 14 + ((i * 7.3) % 72)
      positions[i * 3] = Math.cos(angle) * rad
      positions[i * 3 + 1] = 2.4 + ((i * 3.17) % 16)
      positions[i * 3 + 2] = Math.sin(angle) * rad
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    return g
  }, [])

  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.025
  })

  return (
    <group ref={ref}>
      <points geometry={geo}>
        <pointsMaterial color="#fde68a" size={0.48} transparent opacity={0.6} depthWrite={false} />
      </points>
    </group>
  )
}

const WILDFLOWER_PALETTE = ['#f59e0b', '#e11d48', '#fef3c7', '#fb923c', '#f472b6'] as const

/** Lush low meadow shrubs & wildflower accents grounded across the Sikkim & eastern foothills */
function EasternMeadowWildflowers() {
  const patches = useMemo(() => {
    const list: { x: number; y: number; z: number; scale: number; col: string; rot: number }[] = []
    for (let i = 0; i < 28; i++) {
      const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453
      const r1 = s1 - Math.floor(s1)
      const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453
      const r2 = s2 - Math.floor(s2)
      const x = 52 + r1 * 38
      const z = -72 + r2 * 44
      const y = getTerrainHeight(x, z)
      if (y < 0.35 || y > 18) continue
      list.push({
        x,
        y,
        z,
        scale: 0.72 + (i % 4) * 0.2,
        col: WILDFLOWER_PALETTE[i % WILDFLOWER_PALETTE.length],
        rot: (i * 1.7) % (Math.PI * 2),
      })
    }
    return list
  }, [])

  return (
    <group name="eastern-meadow-wildflowers">
      {patches.map((p, idx) => (
        <group key={idx} position={[p.x, p.y - 0.06, p.z]} rotation={[0, p.rot, 0]} scale={[p.scale, p.scale, p.scale]}>
          <mesh position={[0, 0.24, 0]} scale={[1.38, 0.52, 1.22]}>
            <sphereGeometry args={[0.72, 9, 7]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#2e6b37' : '#3d7d3f'} roughness={0.9} />
          </mesh>
          <mesh position={[0.48, 0.44, 0.22]}>
            <sphereGeometry args={[0.26, 7, 6]} />
            <meshStandardMaterial color={p.col} roughness={0.76} />
          </mesh>
          <mesh position={[-0.42, 0.42, -0.22]}>
            <sphereGeometry args={[0.24, 7, 6]} />
            <meshStandardMaterial color={WILDFLOWER_PALETTE[(idx + 2) % WILDFLOWER_PALETTE.length]} roughness={0.76} />
          </mesh>
          <mesh position={[0.04, 0.56, -0.34]}>
            <sphereGeometry args={[0.22, 7, 6]} />
            <meshStandardMaterial color="#fef08a" roughness={0.78} />
          </mesh>
          <mesh position={[-0.1, 0.52, 0.36]}>
            <sphereGeometry args={[0.2, 7, 6]} />
            <meshStandardMaterial color={WILDFLOWER_PALETTE[(idx + 4) % WILDFLOWER_PALETTE.length]} roughness={0.76} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function AmbientPalaceDressing({ isEco = false }: { isEco?: boolean }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const treeShadowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const ctx = c.getContext('2d')!
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    grad.addColorStop(0.0, 'rgba(15, 23, 18, 0.8)')
    grad.addColorStop(0.55, 'rgba(15, 23, 18, 0.36)')
    grad.addColorStop(1.0, 'rgba(15, 23, 18, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    const tex = new CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => { treeShadowTex.dispose() }, [treeShadowTex])

  const portalGlowRef = useRef<Group>(null)
  const stallLampRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const footpathMatRefs = useRef<(MeshStandardMaterial | null)[]>([])

  useFrame(({ clock }) => {
    const mood = useRoyalStore.getState().weatherMood
    if (portalGlowRef.current) {
      portalGlowRef.current.rotation.z = clock.elapsedTime * 0.3
    }
    const targetLamp =
      mood === 'diwali' ? 3.6 : mood === 'sunset' ? 2.2 : mood === 'monsoon' ? 1.7 : 0.9
    stallLampRefs.current.forEach((m) => {
      if (m) m.emissiveIntensity = targetLamp
    })
    const wetRough = mood === 'monsoon' ? 0.34 : 0.9
    const wetMetal = mood === 'monsoon' ? 0.14 : 0.0
    footpathMatRefs.current.forEach((m) => {
      if (m) {
        m.roughness = wetRough
        m.metalness = wetMetal
      }
    })
  })

  return (
    <group>
      {/* Painted Dravidian/Torana World Portal Gate (NO boxing circular rampart wall!) */}
      <group position={[PORTAL_GATE_POINT[0], 0, PORTAL_GATE_POINT[1]]} rotation={[0, 0.25, 0]} name="world-portal-torana">
        <mesh receiveShadow position={[0, 0.25, 0]}>
          <boxGeometry args={[12.5, 0.5, 5.2]} />
          <meshStandardMaterial map={textures.marble} roughness={0.44} />
        </mesh>
        {[-4.6, 4.6].map((px) => (
          <group key={px} position={[px, 0.5, 0]}>
            <mesh position={[0, 4.8, 0]}>
              <boxGeometry args={[1.75, 9.6, 1.75]} />
              <meshStandardMaterial map={textures.gopuramStripes} roughness={0.62} />
            </mesh>
            <mesh position={[0, 10.1, 0]}>
              <sphereGeometry args={[0.98, 12, 10]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 9.6, 0]}>
          <boxGeometry args={[12.2, 1.5, 2.0]} />
          <meshStandardMaterial map={textures.gopuramStripes} roughness={0.58} />
        </mesh>
        <mesh position={[0, 10.65, 0]}>
          <boxGeometry args={[12.6, 0.38, 2.2]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
        </mesh>
        {[-3.2, -2.1, -1.05, 0, 1.05, 2.1, 3.2].map((gx, i) => (
          <mesh key={i} position={[gx, 8.5 - Math.abs(gx) * 0.06, 0.9]}>
            <sphereGeometry args={[0.34, 8, 8]} />
            <meshStandardMaterial color={i % 2 === 0 ? royal.marigold : royal.marigoldDeep} roughness={0.62} />
          </mesh>
        ))}
        <group ref={portalGlowRef} position={[0, 4.8, 0]}>
          <mesh>
            <torusGeometry args={[3.15, 0.16, 10, 40]} />
            <meshStandardMaterial
              color={royal.goldBright}
              emissive={royal.gold}
              emissiveIntensity={0.85}
              metalness={0.8}
              roughness={0.2}
            />
          </mesh>
          <mesh>
            <circleGeometry args={[3.0, 32]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.18} side={2} depthWrite={false} />
          </mesh>
        </group>
      </group>

      {/* Soft earthen-sandstone footpaths linking central courtyard to both flanking bazaar stall rows */}
      <group name="bazaar-courtyard-footpaths">
        {[-12, 22, 48].map((fz) =>
          [-1, 1].map((side) => {
            const innerX = side === -1 ? -6.2 : 6.2
            const outerX = side * 22.8
            const midX = (innerX + outerX) * 0.5
            const len = Math.abs(outerX - innerX)
            return (
              <group key={`fp-${fz}-${side}`}>
                {/* Soft outer compacted earth shoulder */}
                <mesh position={[midX, 0.022, fz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                  <planeGeometry args={[len + 1.2, 3.6]} />
                  <meshStandardMaterial
                    color="#c8a87e"
                    roughness={0.96}
                    transparent
                    opacity={0.72}
                    polygonOffset
                    polygonOffsetFactor={-1}
                  />
                </mesh>
                {/* Warm swept sandstone inner runner (picks up subtle rain sheen during Monsoon) */}
                <mesh position={[midX, 0.03, fz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                  <planeGeometry args={[len, 2.35]} />
                  <meshStandardMaterial
                    ref={(m) => {
                      footpathMatRefs.current[(fz === -12 ? 0 : fz === 22 ? 2 : 4) + (side > 0 ? 1 : 0)] = m
                    }}
                    color="#d8be98"
                    roughness={0.9}
                    transparent
                    opacity={0.86}
                    polygonOffset
                    polygonOffsetFactor={-2}
                  />
                </mesh>
                {/* Quiet stepping stones breaking the rhythm organically */}
                {[0.2, 0.5, 0.8].map((u) => (
                  <mesh
                    key={u}
                    position={[innerX + (outerX - innerX) * u, 0.036, fz + (u === 0.5 ? 0.14 : -0.1) * side]}
                    rotation={[-Math.PI / 2, 0, u * 0.4]}
                  >
                    <circleGeometry args={[0.52, 7]} />
                    <meshStandardMaterial color="#cbb089" roughness={0.92} transparent opacity={0.62} />
                  </mesh>
                ))}
              </group>
            )
          }),
        )}
        {/* Narrow longitudinal market lanes linking the three stalls on each flank */}
        {[-21.2, 21.2].map((lx) => (
          <mesh key={`lane-${lx}`} position={[lx, 0.024, 18]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[2.8, 63]} />
            <meshStandardMaterial
              color="#c8a87e"
              roughness={0.96}
              transparent
              opacity={0.66}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        ))}
        {/* Soft earthen riverside border path easing the transition toward the Ghat bank */}
        {[-1, 1].map((side) => (
          <mesh
            key={`bank-edge-${side}`}
            position={[side * 12.6, 0.022, 62.5]}
            rotation={[-Math.PI / 2, 0, side * 0.14]}
            receiveShadow
          >
            <planeGeometry args={[10.5, 2.2]} />
            <meshStandardMaterial
              color="#c4a67f"
              roughness={0.96}
              transparent
              opacity={0.58}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        ))}
      </group>

      {/* Vibrant Bandhani Silk Bazaar Stalls */}
      {BAZAAR_STALLS.map((s, i) => (
        <group key={`stall-${i}`} position={[s.x, 0, s.z]} rotation={[0, s.rot, 0]}>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[7.4, 4.4]} />
            <meshBasicMaterial map={treeShadowTex} transparent opacity={0.34} depthWrite={false} />
          </mesh>
          <mesh receiveShadow position={[0, 0.85, 0]}>
            <boxGeometry args={[5.4, 1.1, 2.3]} />
            <meshStandardMaterial color={royal.woodTeak} roughness={0.85} />
          </mesh>
          {[
            [-2.4, -0.9],
            [2.4, -0.9],
            [-2.4, 0.9],
            [2.4, 0.9],
          ].map(([px, pz], pi) => (
            <mesh key={pi} position={[px, 2.2, pz]}>
              <cylinderGeometry args={[0.09, 0.11, 3.8, 6]} />
              <meshStandardMaterial color={royal.woodTeak} roughness={0.88} />
            </mesh>
          ))}
          <mesh position={[0, 4.15, 0.1]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[6.0, 0.18, 3.1]} />
            <meshStandardMaterial map={textures.bandhaniAwning} roughness={0.82} />
          </mesh>
          <mesh position={[-1.5, 1.72, 0.1]}>
            <coneGeometry args={[0.55, 0.68, 10]} />
            <meshStandardMaterial color={s.spiceA} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.72, 0.1]}>
            <coneGeometry args={[0.55, 0.72, 10]} />
            <meshStandardMaterial color={s.spiceB} roughness={0.9} />
          </mesh>
          <mesh position={[1.4, 1.54, 0.1]}>
            <cylinderGeometry args={[0.42, 0.28, 0.34, 10]} />
            <meshStandardMaterial color={royal.copper} metalness={0.84} roughness={0.24} />
          </mesh>
          <mesh position={[1.4, 1.72, 0.1]}>
            <sphereGeometry args={[0.32, 9, 7]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.88} />
          </mesh>
          {/* Draped Bandhani side fabric valances & front counter runner */}
          <mesh position={[0, 0.92, 1.18]}>
            <boxGeometry args={[4.4, 0.62, 0.06]} />
            <meshStandardMaterial color={i % 2 === 0 ? s.spiceA : s.spiceB} roughness={0.84} />
          </mesh>
          {[-2.48, 2.48].map((dx) => (
            <mesh key={dx} position={[dx, 3.2, 0.05]}>
              <boxGeometry args={[0.08, 1.6, 2.0]} />
              <meshStandardMaterial color={dx < 0 ? s.spiceA : s.spiceB} roughness={0.86} />
            </mesh>
          ))}
          {/* Hanging brass lanterns under both front eaves */}
          {[-1.55, 1.55].map((lx, li) => (
            <group key={lx} position={[lx, 3.55, 1.05]}>
              <mesh position={[0, 0.32, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.56, 5]} />
                <meshStandardMaterial color="#5c4328" metalness={0.65} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <coneGeometry args={[0.24, 0.18, 6]} />
                <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.26} />
              </mesh>
              <mesh position={[0, -0.06, 0]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshStandardMaterial
                  ref={(m) => {
                    stallLampRefs.current[i * 2 + li] = m
                  }}
                  color="#fef08a"
                  emissive="#f59e0b"
                  emissiveIntensity={1.0}
                />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <coneGeometry args={[0.14, 0.14, 6]} />
                <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.26} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Overhead Marigold Toran Garland strings draped across Pushkarani */}
      {[-POOL_HALF_L - 0.8, POOL_HALF_L + 0.8].map((gz, gi) => (
        <group key={`toran-${gi}`} position={[0, 5.4, POOL_CENTER[1] + gz]}>
          {Array.from({ length: 17 }, (_, bi) => {
            const x = -POOL_HALF_W + (bi / 16) * POOL_HALF_W * 2
            const sag = Math.sin((bi / 16) * Math.PI) * 1.35
            return (
              <mesh key={bi} position={[x, -sag, 0]}>
                <sphereGeometry args={[0.28, 7, 7]} />
                <meshStandardMaterial
                  color={bi % 3 === 0 ? '#f59e0b' : bi % 3 === 1 ? '#ea580c' : '#be185d'}
                  roughness={0.7}
                />
              </mesh>
            )
          })}
        </group>
      ))}

      {/* --- AUTHENTIC INDIAN FLORA --- */}
      {BANYAN_COORDS.map(([x, z], i) => (
        <BanyanTree key={`banyan-${i}`} x={x} z={z} i={i} shadowTex={treeShadowTex} />
      ))}
      {GULMOHAR_COORDS.map(([x, z], i) => (
        <GulmoharTree key={`gul-${i}`} x={x} z={z} i={i} shadowTex={treeShadowTex} />
      ))}
      {AMALTAS_COORDS.map(([x, z], i) => (
        <AmaltasTree key={`amaltas-${i}`} x={x} z={z} i={i} shadowTex={treeShadowTex} />
      ))}
      {PALM_COORDS.map(([x, z], i) => (
        <CurvedIndianPalm key={`palm-${i}`} x={x} z={z} i={i} shadowTex={treeShadowTex} />
      ))}
      {BAMBOO_COORDS.map(([x, z], i) => (
        <BambooGrove key={`bamboo-${i}`} x={x} z={z} i={i} />
      ))}
      <EasternMeadowWildflowers />

      {/* Sacred Tulsi Vrindavan planters flanking the axial approach to Kedarnath North Crown */}
      {[-12, 12].map((tx) => (
        <group key={`tulsi-${tx}`} position={[tx, 0, -40]}>
          <mesh receiveShadow position={[0, 0.55, 0]}>
            <boxGeometry args={[1.7, 1.1, 1.7]} />
            <meshStandardMaterial color={royal.sandstone} roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <boxGeometry args={[2.0, 0.22, 2.0]} />
            <meshStandardMaterial color={royal.marbleWarm} roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.56, 0]} scale={[1.05, 0.88, 1.05]}>
            <sphereGeometry args={[0.52, 12, 10]} />
            <meshStandardMaterial color="#2f7d3d" roughness={0.82} />
          </mesh>
          {/* Tiny oil lamp tucked inside the carved Vrindavan niche */}
          <mesh position={[0, 0.65, 0.9]}>
            <sphereGeometry args={[0.13, 8, 8]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* Interactive swinging brass temple bell arch framing Brihadeeswarar approach */}
      <SwingingBellArch />

      {/* --- AUTHENTIC INDIAN FAUNA --- */}
      <ChitalDeer x={68} z={-42} phase={0} />
      <ChitalDeer x={74} z={-36} phase={2.1} />
      <ChitalDeer x={64} z={16} phase={4.0} />

      <TempleCow x={-32} z={56} rot={0.7} />
      <TempleCow x={32} z={54} rot={-0.65} />

      <SarusCrane x={-12} z={88} rot={0.5} />
      <SarusCrane x={14} z={90} rot={-0.4} />

      <LeapingKoi />

      {(isEco ? CROWD_ACTORS.slice(0, 8) : CROWD_ACTORS).map((a, i) => (
        <FestivalCrowdActor key={i} idx={i} x={a.x} z={a.z} r={a.r} s={a.s} p={a.p} col={a.col} />
      ))}
      {PEACOCK_HOMES.map((p, i) => (
        <AnimatedPeacock key={i} homeX={p.x} homeZ={p.z} radius={p.r} speed={p.speed} phase={p.phase} />
      ))}

      <RooftopKites />
      {!isEco && <CirclingBirds />}
      {!isEco && <GoldenDustMotes />}
      <LivingIndiaMicroScenes isEco={isEco} />
    </group>
  )
}

/** Living India micro-scenes: chai steam at stalls, dusk fireflies, Kerala snake boat & Himalayan shikara */
function LivingIndiaMicroScenes({ isEco }: { isEco: boolean }) {
  const steamRefs = useRef<(Group | null)[]>([])
  const fireflyRef = useRef<Group>(null)
  const snakeBoatRef = useRef<Group>(null)
  const shikaraRef = useRef<Group>(null)
  const mood = useRoyalStore((s) => s.weatherMood)

  const fireflies = useMemo(
    () =>
      Array.from({ length: isEco ? 14 : 26 }, (_, i) => ({
        x: i % 2 === 0 ? 48 + ((i * 7.3) % 34) : -52 + ((i * 5.9) % 28),
        y: 1.6 + ((i * 2.1) % 3.6),
        z: i % 2 === 0 ? -24 + ((i * 9.7) % 58) : 64 + ((i * 6.3) % 44),
        phase: i * 0.9,
      })),
    [isEco],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    steamRefs.current.forEach((g, idx) => {
      if (!g) return
      const phase = (t * 0.55 + idx * 0.37) % 1
      g.position.y = 1.85 + phase * 1.65
      g.position.x = Math.sin(t * 1.4 + idx) * 0.16
      const s = 0.45 + phase * 0.72
      g.scale.set(s, s, s)
    })
    if (fireflyRef.current) {
      fireflyRef.current.children.forEach((c, i) => {
        const f = fireflies[i]
        c.position.y = f.y + Math.sin(t * 1.6 + f.phase) * 0.45
        c.position.x = f.x + Math.cos(t * 0.8 + f.phase) * 0.7
      })
    }
    if (snakeBoatRef.current) {
      const a = t * 0.24
      snakeBoatRef.current.position.set(-46 + Math.cos(a) * 14, -0.58, 128 + Math.sin(a) * 7.5)
      snakeBoatRef.current.rotation.y = -a + Math.PI / 2
    }
    if (shikaraRef.current) {
      shikaraRef.current.position.set(22 + Math.sin(t * 0.2) * 8, -0.52, -108 + Math.cos(t * 0.18) * 3.5)
      shikaraRef.current.rotation.y = Math.cos(t * 0.2) * 0.28 + Math.PI / 2
    }
  })

  return (
    <group name="living-india-micro-scenes">
      {/* Drifting kullad chai steam wisps above bazaar stalls */}
      {BAZAAR_STALLS.slice(0, isEco ? 2 : 6).map((s, i) => (
        <group key={`steam-${i}`} position={[s.x, 0, s.z]}>
          <group
            ref={(g) => {
              steamRefs.current[i] = g
            }}
          >
            <mesh>
              <sphereGeometry args={[0.38, 8, 8]} />
              <meshBasicMaterial color="#fff8eb" transparent opacity={0.28} depthWrite={false} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Golden fireflies glowing across greenery during Sunset & Diwali Night */}
      {(mood === 'sunset' || mood === 'diwali') && (
        <group ref={fireflyRef} name="india-fireflies">
          {fireflies.map((f, i) => (
            <mesh key={i} position={[f.x, f.y, f.z]}>
              <sphereGeometry args={[0.14, 6, 6]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          ))}
        </group>
      )}

      {/* Kerala Chundan Vallam (snake boat) gliding calmly off Kochi */}
      <group ref={snakeBoatRef} position={[-36, -0.58, 128]} name="kerala-snake-boat">
        <mesh scale={[1.0, 0.36, 4.6]}>
          <sphereGeometry args={[0.72, 12, 8]} />
          <meshStandardMaterial color="#5c3317" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.9, -2.95]} rotation={[-0.38, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.28, 2.2, 8]} />
          <meshStandardMaterial color="#d97706" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.85, -3.3]}>
          <sphereGeometry args={[0.2, 8, 8]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.2} />
        </mesh>
        {[-1.6, -0.6, 0.4, 1.4].map((rz, ri) => (
          <mesh key={ri} position={[0, 0.42, rz]}>
            <cylinderGeometry args={[0.16, 0.2, 0.56, 6]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.65} />
          </mesh>
        ))}
      </group>

      {/* Peaceful northern lotus Shikara boat gently drifting below Kedarnath */}
      <group ref={shikaraRef} position={[22, -0.52, -108]} name="himalayan-shikara-boat">
        <mesh scale={[0.92, 0.32, 3.0]}>
          <sphereGeometry args={[0.8, 12, 8]} />
          <meshStandardMaterial color="#6e3f23" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.96, 0]}>
          <boxGeometry args={[1.35, 0.14, 2.1]} />
          <meshStandardMaterial color="#be123c" roughness={0.6} />
        </mesh>
        {[-0.58, 0.58].map((px) =>
          [-0.85, 0.85].map((pz) => (
            <mesh key={`${px}-${pz}`} position={[px, 0.52, pz]}>
              <cylinderGeometry args={[0.04, 0.04, 0.82, 5]} />
              <meshStandardMaterial color={royal.gold} metalness={0.7} roughness={0.3} />
            </mesh>
          )),
        )}
      </group>
    </group>
  )
}
