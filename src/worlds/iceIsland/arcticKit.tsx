import { useMemo } from 'react'
import { ice } from './palette'

function hash(i: number, seed: number): number {
  const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
  return n - Math.floor(n)
}

/** Weathered backcountry timber boardwalk deck with plank gaps & corner posts. */
export function BoardwalkDeck({
  position = [0, 0, 0],
  rotation = 0,
  width = 6,
  length = 10,
  planks = 11,
  posts = true,
}: {
  position?: [number, number, number]
  rotation?: number
  width?: number
  length?: number
  planks?: number
  posts?: boolean
}) {
  const plankItems = useMemo(() => {
    const out: { z: number; tint: string; jitterY: number }[] = []
    for (let i = 0; i < planks; i++) {
      const t = planks <= 1 ? 0 : i / (planks - 1) - 0.5
      out.push({
        z: t * length,
        tint: i % 3 === 0 ? ice.timberDark : i % 2 === 0 ? ice.timberWarm : ice.timberWeathered,
        jitterY: (hash(i, 4) - 0.5) * 0.03,
      })
    }
    return out
  }, [length, planks])

  const plankDepth = (length / planks) * 0.84

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Twin stringer beams underneath */}
      {[-width * 0.36, width * 0.36].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.18, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.28, 0.28, length + 0.4]} />
          <meshStandardMaterial color={ice.timberDark} roughness={0.9} />
        </mesh>
      ))}
      {/* Individual planks */}
      {plankItems.map((p, i) => (
        <mesh key={i} position={[0, 0.36 + p.jitterY, p.z]} castShadow receiveShadow>
          <boxGeometry args={[width, 0.14, plankDepth]} />
          <meshStandardMaterial color={p.tint} roughness={0.86} />
        </mesh>
      ))}
      {/* Corner bollards with snow caps */}
      {posts &&
        [
          [-width / 2 + 0.2, -length / 2 + 0.3],
          [width / 2 - 0.2, -length / 2 + 0.3],
          [-width / 2 + 0.2, length / 2 - 0.3],
          [width / 2 - 0.2, length / 2 - 0.3],
        ].map(([px, pz], idx) => (
          <group key={idx} position={[px, 0.65, pz]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.14, 0.17, 1.3, 7]} />
              <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.66, 0]}>
              <sphereGeometry args={[0.17, 8, 6]} />
              <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
            </mesh>
          </group>
        ))}
    </group>
  )
}

/** Cluster of angular fractured Southern Alps schist slabs & tilted moraine stones. */
export function BoulderCluster({
  position = [0, 0, 0],
  scale = 1,
  count = 4,
  seed = 1,
}: {
  position?: [number, number, number]
  scale?: number
  count?: number
  seed?: number
}) {
  const slabs = useMemo(() => {
    const out: {
      x: number
      z: number
      sx: number
      sy: number
      sz: number
      rx: number
      ry: number
      rz: number
      hasSnow: boolean
      sharp: boolean
    }[] = []
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + hash(i, seed) * 0.95
      const d = i === 0 ? 0 : (0.65 + hash(i, seed + 1) * 0.95) * scale
      const sx = (0.78 + hash(i, seed + 2) * 0.85) * scale
      const sy = (0.38 + hash(i, seed + 3) * 0.58) * scale
      const sz = (0.55 + hash(i, seed + 4) * 0.72) * scale
      out.push({
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        sx,
        sy,
        sz,
        rx: (hash(i, seed + 5) - 0.5) * 0.55,
        ry: hash(i, seed + 6) * Math.PI * 2,
        rz: (hash(i, seed + 7) - 0.5) * 0.65,
        hasSnow: hash(i, seed + 8) > 0.25,
        sharp: i % 2 === 0,
      })
    }
    return out
  }, [count, scale, seed])

  return (
    <group position={position}>
      {slabs.map((r, i) => (
        <group key={i} position={[r.x, r.sy * 0.34, r.z]} rotation={[r.rx, r.ry, r.rz]}>
          <mesh scale={[r.sx, r.sy, r.sz]} castShadow receiveShadow>
            {r.sharp ? <octahedronGeometry args={[1, 0]} /> : <cylinderGeometry args={[0.62, 1.05, 1.35, 5]} />}
            <meshStandardMaterial
              color={i % 3 === 0 ? ice.basaltDark : i % 3 === 1 ? ice.basaltMid : ice.schistLight}
              roughness={0.92}
              flatShading
            />
          </mesh>
          {r.hasSnow && (
            <mesh position={[-r.sx * 0.08, r.sy * 0.58, r.sz * 0.05]} scale={[r.sx * 0.7, r.sy * 0.24, r.sz * 0.68]} receiveShadow>
              <dodecahedronGeometry args={[0.92, 0]} />
              <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

/** Sub-alpine NZ tussock grass clump dusted with frost. */
export function TussockClump({ position = [0, 0, 0], scale = 1 }: { position?: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {[-0.35, 0, 0.35].map((tx, idx) => (
        <mesh key={idx} position={[tx * 0.45, 0.45, (idx % 2 === 0 ? 1 : -1) * 0.14]} rotation={[tx * 0.5, idx * 0.8, tx * 0.4]} castShadow>
          <coneGeometry args={[0.24, 1.05, 5]} />
          <meshStandardMaterial color={idx === 1 ? ice.tussockGold : ice.tussockOlive} roughness={0.88} />
        </mesh>
      ))}
    </group>
  )
}

const FLAG_COLORS = [ice.auroraEmerald, ice.scarfRed, ice.warmHearth, ice.auroraCyan, ice.expeditionOrange]

/** Catenary string of colorful alpine expedition pennants between two world-local points. */
export function ExpeditionPennants({
  from,
  to,
  count = 9,
  sag = 0.65,
}: {
  from: [number, number, number]
  to: [number, number, number]
  count?: number
  sag?: number
}) {
  const flags = useMemo(() => {
    const out: { x: number; y: number; z: number; yaw: number; color: string }[] = []
    const dx = to[0] - from[0]
    const dz = to[2] - from[2]
    const yaw = Math.atan2(dx, dz)
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1)
      const drop = 4 * sag * t * (1 - t)
      out.push({
        x: from[0] + dx * t,
        y: from[1] + (to[1] - from[1]) * t - drop,
        z: from[2] + dz * t,
        yaw,
        color: FLAG_COLORS[i % FLAG_COLORS.length],
      })
    }
    return out
  }, [from, to, count, sag])

  return (
    <group>
      {flags.map((f, i) => (
        <mesh key={i} position={[f.x, f.y - 0.24, f.z]} rotation={[Math.PI, f.yaw, 0]}>
          <coneGeometry args={[0.22, 0.48, 3]} />
          <meshStandardMaterial color={f.color} roughness={0.65} />
        </mesh>
      ))}
    </group>
  )
}

/** Row of glistening hanging translucent icicles along a roof eave. */
export function IcicleFringe({
  width,
  position,
  rotationY = 0,
  count = 10,
}: {
  width: number
  position: [number, number, number]
  rotationY?: number
  count?: number
}) {
  const icicles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i / Math.max(1, count - 1)) - 0.5) * width,
        h: 0.42 + hash(i, 21) * 0.55,
      })),
    [width, count],
  )

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {icicles.map((ic, i) => (
        <mesh key={i} position={[ic.x, -ic.h * 0.5, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.09, ic.h, 5]} />
          <meshPhysicalMaterial
            color={ice.lagoonIce}
            roughness={0.1}
            clearcoat={1}
            transparent
            opacity={0.86}
          />
        </mesh>
      ))}
    </group>
  )
}

/** Expedition supply cluster: wooden crates, fuel drum, and coiled alpine rope. */
export function SupplyGearCluster({ position = [0, 0, 0], rotation = 0 }: { position?: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.9, 1.0]} />
        <meshStandardMaterial color={ice.timberWarm} roughness={0.85} />
      </mesh>
      <mesh position={[0.95, 0.55, -0.3]} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.4, 1.1, 10]} />
        <meshStandardMaterial color={ice.expeditionOrange} roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[-0.75, 0.16, 0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.32, 0.08, 8, 16]} />
        <meshStandardMaterial color="#d6b98c" roughness={0.9} />
      </mesh>
    </group>
  )
}

/** Timber trail lantern post with warm glowing bulb & snow hood. */
export function WarmLanternPost({ position = [0, 0, 0], rotation = 0 }: { position?: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.14, 3.0, 7]} />
        <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
      </mesh>
      <mesh position={[0.42, 2.9, 0]} castShadow>
        <boxGeometry args={[0.95, 0.14, 0.14]} />
        <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
      </mesh>
      <mesh position={[0.78, 2.58, 0]}>
        <octahedronGeometry args={[0.25, 0]} />
        <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={1.65} />
      </mesh>
      <mesh position={[0.78, 2.86, 0]}>
        <coneGeometry args={[0.3, 0.22, 6]} />
        <meshStandardMaterial color={ice.basaltDark} roughness={0.5} />
      </mesh>
    </group>
  )
}
