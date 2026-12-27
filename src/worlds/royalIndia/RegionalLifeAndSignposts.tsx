import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, type Group } from 'three'
import { royal } from './palette'
import { getTerrainHeight } from './terrainHeight'

interface CrossroadsSignSpec {
  x: number
  z: number
  yaw: number
  title: string
  lines: [string, string, string]
}

const CROSSROADS_SIGNS: readonly CrossroadsSignSpec[] = [
  {
    x: 13.8,
    z: 22,
    yaw: -0.46,
    title: 'PORTFOLIO CROSSROADS',
    lines: ['↑ Jaipur · Skills & Projects', '← Ellora · Edu  |  Konark · Exp →', '↓ Thanjavur · About & Madurai'],
  },
  {
    x: 7.4,
    z: -42,
    yaw: -0.18,
    title: 'NORTHERN FRONTIER',
    lines: ['↑ Kedarnath & Himalayas', '← Kumbhalgarh (36 km) & Thar', '→ Ganga, Sikkim & Tawang'],
  },
  {
    x: -26,
    z: -56,
    yaw: 0.42,
    title: 'RAJASTHAN & MEWAR',
    lines: ['↑ Hawa Mahal · Projects', '• Jantar Mantar · Skills', '← Kumbhalgarh Great Wall'],
  },
]

function makeSignTexture(title: string, lines: readonly string[]): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#2d1c10'
    ctx.fillRect(0, 0, 512, 192)
    ctx.strokeStyle = '#e0a534'
    ctx.lineWidth = 8
    ctx.strokeRect(8, 8, 496, 176)

    ctx.fillStyle = '#fbbf24'
    ctx.font = '700 22px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(title, 256, 46)

    ctx.strokeStyle = 'rgba(244, 199, 92, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(40, 62)
    ctx.lineTo(472, 62)
    ctx.stroke()

    ctx.fillStyle = '#fef3c7'
    ctx.font = '600 24px Georgia, serif'
    lines.forEach((line, i) => {
      ctx.fillText(line, 256, 98 + i * 32)
    })
  }
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function CrossroadsMilestone({ spec }: { spec: CrossroadsSignSpec }) {
  const y = useMemo(() => Math.max(0.02, getTerrainHeight(spec.x, spec.z)), [spec.x, spec.z])
  const tex = useMemo(() => makeSignTexture(spec.title, spec.lines), [spec.title, spec.lines])
  useEffect(() => () => tex.dispose(), [tex])

  return (
    <group position={[spec.x, y, spec.z]} rotation={[0, spec.yaw, 0]} name="crossroads-milestone">
      {/* Carved sandstone pedestal base */}
      <mesh receiveShadow position={[0, 0.35, 0]}>
        <boxGeometry args={[1.4, 0.7, 0.85]} />
        <meshStandardMaterial color="#a67c52" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <boxGeometry args={[0.32, 2.0, 0.32]} />
        <meshStandardMaterial color="#8f6338" roughness={0.88} />
      </mesh>
      {/* Double-sided carved dark teak & brass signboard */}
      <mesh position={[0, 2.58, 0]}>
        <boxGeometry args={[4.4, 1.72, 0.24]} />
        <meshStandardMaterial color="#3b2313" roughness={0.76} />
      </mesh>
      <mesh position={[0, 2.58, 0.13]}>
        <planeGeometry args={[4.16, 1.56]} />
        <meshBasicMaterial map={tex} />
      </mesh>
      <mesh position={[0, 2.58, -0.13]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[4.16, 1.56]} />
        <meshBasicMaterial map={tex} />
      </mesh>
      {/* Tiny brass finial dome cap */}
      <mesh position={[0, 3.6, 0]}>
        <coneGeometry args={[0.24, 0.42, 6]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.22} />
      </mesh>
    </group>
  )
}

type RegionalRole = 'rajasthani-man' | 'rajasthani-woman' | 'monk' | 'tea-plucker' | 'fisherman'

interface RegionalActorSpec {
  x: number
  z: number
  yaw: number
  role: RegionalRole
  phase: number
}

const REGIONAL_ACTORS: readonly RegionalActorSpec[] = [
  // Rajasthani villagers near Kumbhalgarh & Jodhpur overlook
  { x: -108, z: -74, yaw: -1.65, role: 'rajasthani-man', phase: 0.2 },
  { x: -112, z: -70, yaw: -1.25, role: 'rajasthani-woman', phase: 1.4 },
  // Maroon-robed Monpa monks near Tawang Gompa
  { x: 174.5, z: -72, yaw: -0.35, role: 'monk', phase: 0.7 },
  { x: 181.5, z: -71, yaw: -0.95, role: 'monk', phase: 2.3 },
  // Darjeeling / Sikkim tea-pluckers with woven bamboo baskets
  { x: 86, z: -51, yaw: 0.6, role: 'tea-plucker', phase: 0.4 },
  { x: 92, z: -48, yaw: 1.1, role: 'tea-plucker', phase: 1.9 },
  // Kerala coastal fishermen near Kochi fishing nets pier
  { x: -33, z: 108, yaw: -0.5, role: 'fisherman', phase: 0.9 },
  { x: -37, z: 112, yaw: -0.85, role: 'fisherman', phase: 2.8 },
]

function RegionalCharacter({ spec }: { spec: RegionalActorSpec }) {
  const armRef = useRef<Group>(null)
  const rootRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const y = useMemo(() => Math.max(0.02, getTerrainHeight(spec.x, spec.z)), [spec.x, spec.z])

  useFrame(({ clock, camera }) => {
    // Simple distance LOD: skip subtle idle sway when far away from camera
    if (Math.hypot(camera.position.x - spec.x, camera.position.z - spec.z) > 95) return
    const t = clock.elapsedTime + spec.phase
    if (armRef.current) {
      armRef.current.rotation.x =
        spec.role === 'monk' ? -0.55 + Math.sin(t * 2.8) * 0.25 : -0.18 + Math.sin(t * 1.4) * 0.14
    }
    if (rootRef.current) {
      rootRef.current.rotation.y = spec.yaw + Math.sin(t * 0.5) * 0.08
      rootRef.current.position.y = y + Math.sin(t * 1.8) * 0.014
    }
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.72) * 0.18
      headRef.current.rotation.x = Math.sin(t * 1.1) * 0.05
    }
  })

  const skin =
    spec.role === 'monk' || spec.role === 'tea-plucker'
      ? '#c18e65'
      : spec.role === 'fisherman'
        ? '#7d4d2f'
        : '#9b623b'
  const topColor =
    spec.role === 'monk'
      ? '#7f1d1d'
      : spec.role === 'rajasthani-woman'
        ? '#db2777'
        : spec.role === 'rajasthani-man'
          ? '#f8fafc'
          : spec.role === 'tea-plucker'
            ? '#0f766e'
            : '#e2e8f0'
  const bottomColor =
    spec.role === 'monk'
      ? '#991b1b'
      : spec.role === 'rajasthani-woman'
        ? '#e11d48'
        : spec.role === 'fisherman'
          ? '#fefce8'
          : spec.role === 'tea-plucker'
            ? '#334155'
            : '#e7dfd0'
  const isFemale = spec.role === 'rajasthani-woman' || spec.role === 'tea-plucker'

  return (
    <group ref={rootRef} position={[spec.x, y, spec.z]} rotation={[0, spec.yaw, 0]} scale={isFemale ? 0.94 : 1}>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 12]} />
        <meshBasicMaterial color="#1a120d" transparent opacity={0.34} depthWrite={false} />
      </mesh>
      {/* Legs / draped skirt or mundu */}
      {spec.role === 'rajasthani-woman' || spec.role === 'monk' ? (
        <mesh position={[0, 0.54, 0]}>
          <cylinderGeometry args={[0.185, 0.34, 1.06, 10]} />
          <meshStandardMaterial color={bottomColor} roughness={0.82} />
        </mesh>
      ) : (
        [-0.105, 0.105].map((lx) => (
          <group key={lx} position={[lx, 0, 0]}>
            <mesh position={[0, 0.44, 0]}>
              <cylinderGeometry args={[0.1, 0.082, 0.8, 8]} />
              <meshStandardMaterial color={bottomColor} roughness={0.84} />
            </mesh>
            <mesh position={[0, 0.05, 0.04]}>
              <boxGeometry args={[0.1, 0.07, 0.2]} />
              <meshStandardMaterial color="#4a2b18" roughness={0.85} />
            </mesh>
          </group>
        ))
      )}

      {/* Rounded shoulders & chest torso */}
      <mesh position={[0, 1.24, 0]} scale={[isFemale ? 1.04 : 1.15, 1, 0.78]}>
        <cylinderGeometry args={[isFemale ? 0.18 : 0.22, isFemale ? 0.15 : 0.19, 0.5, 10]} />
        <meshStandardMaterial color={topColor} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.48, 0]} scale={[isFemale ? 1.08 : 1.18, 0.5, 0.76]}>
        <sphereGeometry args={[isFemale ? 0.175 : 0.21, 9, 7]} />
        <meshStandardMaterial color={topColor} roughness={0.78} />
      </mesh>

      {/* Distinct regional shoulder attire / sash / woven tea basket */}
      {spec.role === 'monk' && (
        <mesh position={[0, 1.32, 0.02]} rotation={[0.08, 0, -0.58]} scale={[1.05, 1, 0.6]}>
          <torusGeometry args={[0.22, 0.06, 6, 14]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.72} />
        </mesh>
      )}
      {spec.role === 'tea-plucker' && (
        <group position={[0, 1.26, -0.34]}>
          <mesh>
            <cylinderGeometry args={[0.26, 0.18, 0.56, 9]} />
            <meshStandardMaterial color="#b4854b" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <sphereGeometry args={[0.22, 8, 6]} />
            <meshStandardMaterial color="#15803d" roughness={0.86} />
          </mesh>
        </group>
      )}

      {/* Articulated arms */}
      <group position={[-0.25, 1.44, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.056, 0.046, 0.46, 7]} />
          <meshStandardMaterial color={topColor} roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.46, 0.02]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshStandardMaterial color={skin} roughness={0.78} />
        </mesh>
      </group>
      <group ref={armRef} position={[0.25, 1.44, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.056, 0.046, 0.46, 7]} />
          <meshStandardMaterial color={topColor} roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.46, 0.04]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshStandardMaterial color={skin} roughness={0.78} />
        </mesh>
        {/* Golden hand prayer wheel for Tawang monks */}
        {spec.role === 'monk' && (
          <mesh position={[0, -0.42, 0.18]}>
            <cylinderGeometry args={[0.075, 0.075, 0.18, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
          </mesh>
        )}
      </group>

      {/* Neck, animated head & regional headwear/hair */}
      <group ref={headRef} position={[0, 1.61, 0]}>
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.068, 0.076, 0.13, 8]} />
          <meshStandardMaterial color={skin} roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.19, 0.01]} scale={[0.92, 1.06, 0.96]}>
          <sphereGeometry args={[0.175, 10, 9]} />
          <meshStandardMaterial color={skin} roughness={0.74} />
        </mesh>
        {spec.role === 'rajasthani-man' && (
          <mesh position={[0, 0.33, 0]} scale={[1.2, 0.62, 1.16]}>
            <sphereGeometry args={[0.185, 10, 8]} />
            <meshStandardMaterial color="#f97316" roughness={0.68} />
          </mesh>
        )}
        {spec.role === 'fisherman' && (
          <mesh position={[0, 0.34, 0]}>
            <coneGeometry args={[0.3, 0.16, 10]} />
            <meshStandardMaterial color="#c8a165" roughness={0.9} />
          </mesh>
        )}
        {isFemale && (
          <>
            <mesh position={[0, 0.25, -0.02]} scale={[0.98, 0.78, 1.0]}>
              <sphereGeometry args={[0.178, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
              <meshStandardMaterial color="#181210" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.21, -0.17]}>
              <sphereGeometry args={[0.088, 7, 7]} />
              <meshStandardMaterial color="#181210" roughness={0.84} />
            </mesh>
          </>
        )}
      </group>
    </group>
  )
}

const DESERT_PROPS: readonly { x: number; z: number; s: number; kind: 'rock' | 'scrub' | 'boulder' }[] = [
  // Scattered foreground weathered sandstone & arid desert scrub around Kumbhalgarh & Marwar
  { x: -101, z: -64, s: 1.05, kind: 'rock' },
  { x: -104, z: -62, s: 0.72, kind: 'scrub' },
  { x: -118, z: -66, s: 1.25, kind: 'boulder' },
  { x: -120, z: -64, s: 0.85, kind: 'scrub' },
  { x: -106, z: -58, s: 0.8, kind: 'scrub' },
  { x: -98, z: -72, s: 0.9, kind: 'scrub' },
  { x: -96, z: -69, s: 1.15, kind: 'rock' },
  { x: -115, z: -60, s: 0.95, kind: 'scrub' },
  { x: -124, z: -72, s: 1.3, kind: 'boulder' },
  { x: -126, z: -69, s: 0.78, kind: 'scrub' },
  { x: -94, z: -77, s: 0.88, kind: 'scrub' },
  { x: -90, z: -73, s: 1.12, kind: 'rock' },
  { x: -86, z: -70, s: 0.84, kind: 'scrub' },
  { x: -82, z: -76, s: 1.22, kind: 'rock' },
  { x: -112, z: -88, s: 0.9, kind: 'scrub' },
  { x: -129, z: -78, s: 1.4, kind: 'boulder' },
  { x: -102, z: -55, s: 0.92, kind: 'rock' },
  { x: -95, z: -61, s: 0.76, kind: 'scrub' },
  { x: -110, z: -62, s: 0.7, kind: 'scrub' },
  { x: -122, z: -59, s: 1.05, kind: 'rock' },
]

function TharDesertDressing() {
  const placed = useMemo(
    () =>
      DESERT_PROPS.map((p) => ({
        ...p,
        y: getTerrainHeight(p.x, p.z),
        rot: ((Math.abs(p.x * 13 + p.z * 7)) % 314) / 100,
      })),
    [],
  )
  return (
    <group name="thar-desert-ground-dressing">
      {placed.map((p, i) => {
        if (p.kind === 'scrub') {
          return (
            <group key={i} position={[p.x, p.y - 0.04, p.z]} rotation={[0, p.rot, 0]} scale={p.s}>
              {/* Arid khejri/thorny sagebrush clump breaking up bare sand triangles */}
              <mesh position={[0, 0.36, 0]} scale={[1.2, 0.72, 1.1]}>
                <dodecahedronGeometry args={[0.58, 0]} />
                <meshStandardMaterial color="#6b7a40" roughness={0.94} flatShading />
              </mesh>
              <mesh position={[0.42, 0.24, 0.22]} scale={[0.95, 0.62, 0.9]}>
                <dodecahedronGeometry args={[0.4, 0]} />
                <meshStandardMaterial color="#7d8448" roughness={0.94} flatShading />
              </mesh>
              <mesh position={[-0.36, 0.2, -0.18]} scale={[0.8, 0.55, 0.8]}>
                <dodecahedronGeometry args={[0.36, 0]} />
                <meshStandardMaterial color="#5c6835" roughness={0.95} flatShading />
              </mesh>
            </group>
          )
        }
        return (
          <group key={i} position={[p.x, p.y - 0.08, p.z]} rotation={[0.1, p.rot, 0.08]} scale={p.s}>
            <mesh receiveShadow scale={p.kind === 'boulder' ? [1.35, 0.78, 1.05] : [1.1, 0.58, 0.9]}>
              <dodecahedronGeometry args={[0.95, 0]} />
              <meshStandardMaterial color={p.kind === 'boulder' ? '#b08454' : '#be9260'} roughness={0.93} flatShading />
            </mesh>
            <mesh position={[0.68, 0.14, 0.24]} scale={[0.65, 0.42, 0.62]}>
              <dodecahedronGeometry args={[0.68, 0]} />
              <meshStandardMaterial color="#9e7244" roughness={0.94} flatShading />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

const ARRIVAL_MARIGOLD_CLUSTERS: readonly [number, number, number][] = [
  [-8.6, 54, 1.0],
  [-11.2, 46, 0.85],
  [-9.8, 36, 1.1],
  [-12.4, 28, 0.9],
  [-10.2, 62, 0.95],
  [8.6, 54, 1.0],
  [11.2, 46, 0.85],
  [9.8, 36, 1.1],
  [12.4, 28, 0.9],
  [10.2, 62, 0.95],
]

/** Lush grass tufts and golden-saffron marigold flower beds breaking up the arrival lawn. */
function ArrivalMarigoldBorders() {
  return (
    <group name="arrival-marigold-borders">
      {ARRIVAL_MARIGOLD_CLUSTERS.map(([cx, cz, s], i) => {
        const y = Math.max(0, getTerrainHeight(cx, cz))
        return (
          <group key={i} position={[cx, y, cz]} scale={s}>
            {/* Dark green ornamental foliage pad */}
            <mesh position={[0, 0.18, 0]} scale={[1.35, 0.48, 1.05]}>
              <dodecahedronGeometry args={[0.68, 0]} />
              <meshStandardMaterial color="#2f6632" roughness={0.92} flatShading />
            </mesh>
            <mesh position={[0.72, 0.14, 0.36]} scale={[0.95, 0.42, 0.88]}>
              <dodecahedronGeometry args={[0.52, 0]} />
              <meshStandardMaterial color="#3c7d3c" roughness={0.92} flatShading />
            </mesh>
            {/* Bright marigold & hibiscus blossoms */}
            {[
              [-0.36, 0.42, 0.14, '#f59e0b'],
              [0.14, 0.46, -0.18, '#f97316'],
              [0.48, 0.36, 0.28, '#facc15'],
              [-0.12, 0.38, 0.4, '#ef4444'],
              [0.82, 0.32, 0.32, '#f59e0b'],
            ].map(([bx, by, bz, col], bi) => (
              <mesh key={bi} position={[bx as number, by as number, bz as number]}>
                <sphereGeometry args={[0.14, 6, 5]} />
                <meshStandardMaterial color={col as string} roughness={0.78} />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

/** Graceful desert eagles/birds soaring lazily above Kumbhalgarh's 36 km fortress ridge. */
function KumbhalgarhBirds() {
  const refs = useRef<(Group | null)[]>([])
  useFrame(({ clock, camera }) => {
    if (Math.hypot(camera.position.x + 114, camera.position.z + 84) > 170) return
    const t = clock.elapsedTime
    refs.current.forEach((b, i) => {
      if (!b) return
      const ang = t * (0.28 + i * 0.04) + i * 1.1
      const rx = 20 + (i % 3) * 8
      const rz = 12 + (i % 2) * 7
      b.position.set(-116 + Math.cos(ang) * rx, 34 + (i % 3) * 3.5 + Math.sin(t * 1.1 + i) * 1.2, -96 + Math.sin(ang) * rz)
      b.rotation.y = -ang + Math.PI * 0.5
      const flap = Math.sin(t * 5.2 + i * 1.7) * 0.32
      if (b.children[0]) b.children[0].rotation.z = flap
      if (b.children[1]) b.children[1].rotation.z = -flap
    })
  })
  return (
    <group name="kumbhalgarh-soaring-birds">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g
          }}
        >
          <mesh position={[-0.65, 0, 0]} rotation={[0, 0.14, 0]}>
            <boxGeometry args={[1.35, 0.06, 0.32]} />
            <meshBasicMaterial color="#1e1b18" />
          </mesh>
          <mesh position={[0.65, 0, 0]} rotation={[0, -0.14, 0]}>
            <boxGeometry args={[1.35, 0.06, 0.32]} />
            <meshBasicMaterial color="#1e1b18" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Distance-gated regional drifting golden sand wisps (Thar) & gentle snow flurries (Tawang / Ladakh). */
function BiomeParticleWisps() {
  const sandRefs = useRef<(Group | null)[]>([])
  const snowRefs = useRef<(Group | null)[]>([])

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    const nearThar = Math.hypot(camera.position.x + 110, camera.position.z + 75) < 110
    sandRefs.current.forEach((g, i) => {
      if (!g) return
      g.visible = nearThar
      if (!nearThar) return
      const drift = (t * 0.22 + i * 0.14) % 1
      g.position.set(
        -132 + drift * 52,
        Math.max(1.2, getTerrainHeight(-132 + drift * 52, -82 + (i % 4) * 7)) + 1.1 + Math.sin(t + i) * 0.6,
        -84 + (i % 4) * 7.5,
      )
    })

    const nearTawang = Math.hypot(camera.position.x - 178, camera.position.z + 74) < 110
    snowRefs.current.forEach((g, i) => {
      if (!g) return
      g.visible = nearTawang
      if (!nearTawang) return
      const fall = (t * 0.18 + i * 0.09) % 1
      const baseX = 160 + (i % 6) * 7.5 + Math.sin(t * 0.8 + i) * 2.2
      const baseZ = -88 + Math.floor(i / 6) * 11
      const groundY = getTerrainHeight(baseX, baseZ)
      g.position.set(baseX, groundY + 18 - fall * 17.5, baseZ)
    })
  })

  return (
    <group name="biome-particle-wisps">
      {Array.from({ length: 10 }).map((_, i) => (
        <group
          key={`sand-${i}`}
          ref={(g) => {
            sandRefs.current[i] = g
          }}
        >
          <mesh scale={[4.2, 0.35, 0.9]}>
            <sphereGeometry args={[0.55, 6, 5]} />
            <meshBasicMaterial color="#f0cfa0" transparent opacity={0.22} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 18 }).map((_, i) => (
        <group
          key={`snow-${i}`}
          ref={(g) => {
            snowRefs.current[i] = g
          }}
        >
          <mesh>
            <sphereGeometry args={[0.18, 5, 4]} />
            <meshBasicMaterial color="#f8fafc" transparent opacity={0.78} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Biome-matched regional Indian villagers, desert scrub, arrival marigolds, birds, wisps & carved crossroads milestones. */
export function RegionalLifeAndSignposts() {
  return (
    <group name="regional-life-and-signposts">
      {CROSSROADS_SIGNS.map((s) => (
        <CrossroadsMilestone key={s.title} spec={s} />
      ))}
      {REGIONAL_ACTORS.map((a, i) => (
        <RegionalCharacter key={i} spec={a} />
      ))}
      <TharDesertDressing />
      <ArrivalMarigoldBorders />
      <KumbhalgarhBirds />
      <BiomeParticleWisps />
    </group>
  )
}
