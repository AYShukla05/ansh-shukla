import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Object3D, RepeatWrapping, Vector3, type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial } from 'three'
import { setWalkTarget } from './elephantState'
import { getKalashaFinialGeometry, getSamvaranaRoofGeometry } from './indianShapes'
import { royal } from './palette'
import { useRoyalStore } from './royalStore'
import { getTharPoint } from './terrainBiomes'
import { getTerrainHeight, SUMMIT_PEAK, SUMMIT_TRAIL } from './terrainHeight'

const PRAYER_COLORS = ['#1d4ed8', '#ffffff', '#dc2626', '#15803d', '#f59e0b']

/** Live Toy Train world position & heading read by CameraRig when Follow Train mode is active. */
export const toyTrainState = {
  position: new Vector3(92, 16.8, -78),
  yaw: Math.PI / 2,
}

/** Procedural weathered Rajput sandstone ashlar masonry courses for Kumbhalgarh Wall. */
function makeFortSandstoneTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#c89250'
    ctx.fillRect(0, 0, 256, 256)
    const rows = 8
    const rowH = 256 / rows
    for (let r = 0; r < rows; r++) {
      const y = r * rowH
      const offset = (r % 2) * 32
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + offset
        const shade = ((r * 17 + c * 31) % 28) - 14
        ctx.fillStyle = `rgb(${200 + shade}, ${146 + Math.round(shade * 0.72)}, ${80 + Math.round(shade * 0.45)})`
        ctx.fillRect(x + 1, y + 1, 62, rowH - 2)
      }
      ctx.fillStyle = 'rgba(78, 48, 22, 0.34)'
      ctx.fillRect(0, y, 256, 2)
    }
    // Subtle weathering patina near base
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, 'rgba(255, 240, 200, 0.08)')
    grad.addColorStop(0.7, 'rgba(0, 0, 0, 0)')
    grad.addColorStop(1, 'rgba(62, 38, 18, 0.32)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(2, 2)
  tex.needsUpdate = true
  return tex
}

/** Kumbhalgarh Fort — "The Great Wall of India" (36 km, 2nd largest wall in the world) crowning the Aravalli Hills of Mewar */
function KumbhalgarhWall() {
  const bannerRefs = useRef<(Mesh | null)[]>([])
  const stoneTex = useMemo(() => makeFortSandstoneTexture(), [])
  useEffect(() => () => stoneTex.dispose(), [stoneTex])
  const nodes = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      const u = 0.06 + t * 0.88
      // Sweeping serpentine double-S curve hugging the Aravalli crest like the real 36 km Mewar fortress
      const v = 0.33 + Math.sin(t * Math.PI * 2.15 + 0.2) * 0.105
      pts.push(getTharPoint(u, v))
    }
    return pts
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    bannerRefs.current.forEach((b, i) => {
      if (!b) return
      b.rotation.y = Math.sin(t * 2.4 + i * 0.9) * 0.28
    })
  })

  return (
    <group name="kumbhalgarh-great-wall">
      {nodes.map((p, i) => {
        const next = nodes[i + 1]
        const isHeroGate = i === 7
        const hasChhatri = i % 2 === 0 || isHeroGate
        return (
          <group key={i}>
            {/* Massive battered Rajput bastion watchtower plunging deeply into the Aravalli ridge */}
            <group position={[p[0], p[1] - 3.2, p[2]]}>
              {/* Wide sloped stone foundation apron */}
              <mesh castShadow receiveShadow position={[0, 1.8, 0]}>
                <cylinderGeometry args={[isHeroGate ? 5.8 : 4.2, isHeroGate ? 7.2 : 5.4, 7.6, 12]} />
                <meshStandardMaterial color="#8c5c2e" roughness={0.92} />
              </mesh>
              {/* Main dressed-sandstone drum tower */}
              <mesh castShadow receiveShadow position={[0, 9.2, 0]}>
                <cylinderGeometry args={[isHeroGate ? 5.0 : 3.7, isHeroGate ? 5.7 : 4.3, 13.8, 12]} />
                <meshStandardMaterial map={stoneTex} color="#dfb074" roughness={0.86} />
              </mesh>
              {/* Dark corbelled machicolation band & overhanging parapet collar */}
              <mesh position={[0, 16.0, 0]}>
                <cylinderGeometry args={[isHeroGate ? 5.6 : 4.3, isHeroGate ? 5.1 : 3.8, 1.1, 12]} />
                <meshStandardMaterial color="#8f5d2c" roughness={0.84} />
              </mesh>
              {/* Individual crenellated rounded Rajput kangura merlons crowning the bastion rim */}
              {Array.from({ length: 10 }).map((_, mi) => {
                const ang = (mi / 10) * Math.PI * 2
                const rr = isHeroGate ? 5.25 : 3.95
                return (
                  <mesh key={mi} position={[Math.cos(ang) * rr, 17.05, Math.sin(ang) * rr]} rotation={[0, -ang, 0]}>
                    <boxGeometry args={[0.9, 1.35, 1.15]} />
                    <meshStandardMaterial color="#b37a3e" roughness={0.86} />
                  </mesh>
                )
              })}
              {/* Glowing brass parapet brazier on alternating bastions */}
              {i % 2 === 1 && (
                <group position={[0, 17.2, 0]}>
                  <mesh>
                    <cylinderGeometry args={[0.68, 0.44, 0.72, 8]} />
                    <meshStandardMaterial color="#3b2616" roughness={0.62} metalness={0.55} />
                  </mesh>
                  <mesh position={[0, 0.65, 0]}>
                    <sphereGeometry args={[0.52, 8, 7]} />
                    <meshStandardMaterial color="#fde047" emissive="#ea580c" emissiveIntensity={1.9} />
                  </mesh>
                </group>
              )}
              {/* Stepped sandstone Rajput-Nagara chhatri dome turret */}
              {hasChhatri && (
                <group position={[0, 16.6, 0]} scale={isHeroGate ? 1.48 : 1.05}>
                  {[0, 1, 2, 3, 4, 5].map((pi) => {
                    const a = (pi / 6) * Math.PI * 2
                    return (
                      <mesh key={pi} position={[Math.cos(a) * 1.45, 1.45, Math.sin(a) * 1.45]}>
                        <cylinderGeometry args={[0.14, 0.17, 2.8, 6]} />
                        <meshStandardMaterial color="#dfb074" roughness={0.76} />
                      </mesh>
                    )
                  })}
                  <mesh position={[0, 2.85, 0]}>
                    <cylinderGeometry args={[1.9, 1.72, 0.45, 8]} />
                    <meshStandardMaterial color="#a67238" roughness={0.78} />
                  </mesh>
                  <mesh geometry={getSamvaranaRoofGeometry()} position={[0, 3.05, 0]} rotation={[0, Math.PI / 4, 0]} scale={[2.35, 1.9, 2.35]}>
                    <meshStandardMaterial color="#c98240" roughness={0.7} />
                  </mesh>
                  <mesh geometry={getKalashaFinialGeometry()} position={[0, 5.55, 0]} scale={[0.55, 0.68, 0.55]}>
                    <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
                  </mesh>
                </group>
              )}
              {/* Fluttering Mewar saffron banner flag flying proudly above bastions */}
              {(i % 3 === 1 || isHeroGate) && (
                <group position={[isHeroGate ? 2.6 : 1.8, 17.1, 0]}>
                  <mesh position={[0, 3.4, 0]}>
                    <cylinderGeometry args={[0.08, 0.12, 6.8, 6]} />
                    <meshStandardMaterial color="#422006" roughness={0.8} />
                  </mesh>
                  <mesh
                    ref={(m) => {
                      bannerRefs.current[i] = m
                    }}
                    position={[1.9, 5.8, 0]}
                  >
                    <boxGeometry args={[3.8, 1.5, 0.08]} />
                    <meshStandardMaterial color={isHeroGate ? '#dc2626' : '#f97316'} emissive={isHeroGate ? '#991b1b' : '#c2410c'} emissiveIntensity={0.28} roughness={0.62} />
                  </mesh>
                </group>
              )}
              {/* Grand Ram Pol arched palace gateway crown anchoring center of the Great Wall */}
              {isHeroGate && (
                <group position={[0, 7.6, 5.4]} rotation={[0, 0.3, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[10.4, 13.4, 3.2]} />
                    <meshStandardMaterial color="#d99f58" roughness={0.82} />
                  </mesh>
                  <mesh position={[0, -2.0, 1.66]}>
                    <circleGeometry args={[3.4, 16, 0, Math.PI]} />
                    <meshBasicMaterial color="#181210" />
                  </mesh>
                  <mesh position={[0, -4.3, 1.66]}>
                    <boxGeometry args={[6.8, 4.6, 0.1]} />
                    <meshBasicMaterial color="#181210" />
                  </mesh>
                  {/* Carved golden arch rim */}
                  <mesh position={[0, -2.0, 1.68]}>
                    <torusGeometry args={[3.5, 0.32, 6, 18, Math.PI]} />
                    <meshStandardMaterial color={royal.gold} metalness={0.78} roughness={0.32} />
                  </mesh>
                </group>
              )}
            </group>

            {/* Connecting thick battered curtain wall with wide rampart & individual merlon battlements */}
            {next && (() => {
              const mx = (p[0] + next[0]) * 0.5
              const my = (p[1] + next[1]) * 0.5 - 3.2
              const mz = (p[2] + next[2]) * 0.5
              const dx = next[0] - p[0]
              const dy = next[1] - p[1]
              const dz = next[2] - p[2]
              const horiz = Math.hypot(dx, dz)
              const len = Math.hypot(horiz, dy) + 1.8
              const yaw = Math.atan2(dx, dz)
              const pitch = -Math.atan2(dy, horiz)
              const merlonCount = Math.max(4, Math.floor(len / 3.1))
              return (
                <group position={[mx, my + 8.6, mz]} rotation={[0, yaw, 0]}>
                  <group rotation={[pitch, 0, 0]}>
                    {/* Deep battered stone base apron plunging into steep ridge */}
                    <mesh castShadow receiveShadow position={[0, -6.2, 0]}>
                      <boxGeometry args={[4.8, 8.8, len]} />
                      <meshStandardMaterial color="#8f5d2c" roughness={0.92} />
                    </mesh>
                    {/* Massive wide curtain wall (real wall is wide enough for 8 horses abreast!) */}
                    <mesh castShadow receiveShadow position={[0, 1.2, 0]}>
                      <boxGeometry args={[3.6, 11.4, len]} />
                      <meshStandardMaterial map={stoneTex} color="#e2b372" roughness={0.87} />
                    </mesh>
                    {/* Stone cornice string-course & wide parapet walkway slab */}
                    <mesh position={[0, 7.05, 0]}>
                      <boxGeometry args={[4.5, 0.9, len]} />
                      <meshStandardMaterial color="#a67238" roughness={0.84} />
                    </mesh>
                    {/* Individual crenellated battlements flanking both sides of the rampart road */}
                    {[-1.85, 1.85].map((sx) =>
                      Array.from({ length: merlonCount }).map((_, mi) => {
                        const zOff = -len * 0.44 + (mi / Math.max(1, merlonCount - 1)) * (len * 0.88)
                        return (
                          <mesh key={`${sx}-${mi}`} castShadow position={[sx, 8.15, zOff]}>
                            <boxGeometry args={[0.72, 1.45, 1.55]} />
                            <meshStandardMaterial color="#b98346" roughness={0.86} />
                          </mesh>
                        )
                      }),
                    )}
                  </group>
                </group>
              )
            })()}
          </group>
        )
      })}
    </group>
  )
}

/** Jodhpur "Blue City" terraced indigo & azure stucco homes hugging the slope below Kumbhalgarh */
function JodhpurBlueTerraces() {
  const houses = useMemo(() => {
    const blues = ['#2563eb', '#3b82f6', '#1d4ed8', '#60a5fa', '#0284c7', '#38bdf8']
    return Array.from({ length: 16 }, (_, i) => {
      const row = i % 3
      const u = 0.28 + (i / 15) * 0.38
      const v = 0.16 + row * 0.06
      const p = getTharPoint(u, v)
      const w = 3.6 + (i % 3) * 1.0
      const d = 3.4 + ((i + 1) % 3) * 0.7
      const hw = w * 0.52
      const hd = d * 0.52
      // Sample center + 4 corners so steep Aravalli/dune slopes never slice through blue walls
      const maxCornerY = Math.max(
        p[1],
        getTerrainHeight(p[0] - hw, p[2] - hd),
        getTerrainHeight(p[0] + hw, p[2] - hd),
        getTerrainHeight(p[0] - hw, p[2] + hd),
        getTerrainHeight(p[0] + hw, p[2] + hd),
      )
      return {
        pos: [p[0], maxCornerY + 0.45, p[2]] as [number, number, number],
        w,
        h: 3.1 + (i % 4) * 0.85,
        d,
        col: blues[i % blues.length],
        rot: (i % 5) * 0.16 - 0.32,
      }
    })
  }, [])

  return (
    <group name="jodhpur-blue-terraces">
      {houses.map((h, i) => (
        <group key={i} position={h.pos} rotation={[0, h.rot, 0]}>
          {/* Deep stepped sandstone retaining terrace plinth plunging cleanly into the steep Aravalli slope */}
          <mesh receiveShadow position={[0, -7.5, 0]}>
            <boxGeometry args={[h.w + 1.2, 15.0, h.d + 1.2]} />
            <meshStandardMaterial color="#b98952" roughness={0.9} />
          </mesh>
          <mesh receiveShadow position={[0, -0.1, 0]}>
            <boxGeometry args={[h.w + 1.5, 0.38, h.d + 1.5]} />
            <meshStandardMaterial color="#9c6c39" roughness={0.86} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, h.h * 0.5 + 0.08, 0]}>
            <boxGeometry args={[h.w, h.h, h.d]} />
            <meshStandardMaterial color={h.col} roughness={0.74} />
          </mesh>
          {/* Lime-washed roof terrace cornice */}
          <mesh position={[0, h.h + 0.18, 0]}>
            <boxGeometry args={[h.w + 0.36, 0.36, h.d + 0.36]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.62} />
          </mesh>
          {/* Rooftop water tank & terracotta pot details */}
          {i % 2 === 0 && (
            <mesh position={[h.w * 0.24, h.h + 0.68, -h.d * 0.18]}>
              <cylinderGeometry args={[0.38, 0.42, 0.72, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
          )}
          <mesh position={[-h.w * 0.26, h.h + 0.56, h.d * 0.22]}>
            <cylinderGeometry args={[0.24, 0.16, 0.44, 7]} />
            <meshStandardMaterial color="#b45309" roughness={0.85} />
          </mesh>
          {/* Recessed dark doorway arch niche + ochre sandstone overhang */}
          <mesh position={[0, 0.9, h.d * 0.51]}>
            <boxGeometry args={[0.85, 1.55, 0.08]} />
            <meshStandardMaterial color="#1e293b" roughness={0.82} />
          </mesh>
          <mesh position={[0, 1.76, h.d * 0.55]}>
            <boxGeometry args={[1.25, 0.14, 0.34]} />
            <meshStandardMaterial color="#a67238" roughness={0.85} />
          </mesh>
          {/* Stepped sandstone staircase connecting terrace houses downward to the slope */}
          {i % 2 === 0 && (
            <group position={[h.w * 0.28, -0.35, h.d * 0.65]}>
              {[0, 1, 2, 3].map((si) => (
                <mesh key={si} receiveShadow position={[0, -si * 0.58, si * 0.58]}>
                  <boxGeometry args={[1.15, 0.56, 0.68]} />
                  <meshStandardMaterial color={si % 2 === 0 ? '#b98952' : '#a87641'} roughness={0.9} />
                </mesh>
              ))}
            </group>
          )}
          {/* Colorful laundry pennant line strung between rooftops on select houses */}
          {i % 3 === 1 && (
            <group position={[h.w * 0.72, h.h + 0.65, 0]}>
              <mesh position={[0, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.02, 0.02, 2.2, 4]} />
                <meshBasicMaterial color="#cbd5e1" />
              </mesh>
              {['#ef4444', '#facc15', '#ec4899'].map((lc, li) => (
                <mesh key={li} position={[-0.65 + li * 0.65, -0.08, 0]}>
                  <boxGeometry args={[0.42, 0.48, 0.04]} />
                  <meshStandardMaterial color={lc} roughness={0.85} />
                </mesh>
              ))}
            </group>
          )}
          {/* Tiny warm evening window glow with carved dark frame */}
          <mesh position={[h.w * 0.52, h.h * 0.55, 0]}>
            <boxGeometry args={[0.1, 0.8, 0.65]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={0.65} />
          </mesh>
          <mesh position={[h.w * 0.51, h.h * 0.55, 0]}>
            <boxGeometry args={[0.08, 0.96, 0.82]} />
            <meshStandardMaterial color="#1e293b" roughness={0.84} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Graceful Rajasthani desert camel caravan drifting quietly beneath Kumbhalgarh Wall */
function DesertCamelCaravan() {
  const caravanRef = useRef<Group>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (!caravanRef.current) return
    const u = 0.22 + ((Math.sin(t * 0.08) * 0.5 + 0.5) * 0.46)
    const dir = Math.cos(t * 0.08) >= 0 ? 1 : -1
    const base = getTharPoint(u, 0.23)
    const ahead = getTharPoint(u + 0.02 * dir, 0.23)
    caravanRef.current.position.set(base[0], base[1] + 0.2, base[2])
    caravanRef.current.rotation.y = Math.atan2(ahead[0] - base[0], ahead[2] - base[2])
  })

  return (
    <group ref={caravanRef} name="thar-camel-caravan">
      {[0, -5.2, -10.4].map((cz, i) => (
        <group key={i} position={[0, 0, cz]}>
          <mesh castShadow position={[0, 1.5, 0]} scale={[0.75, 0.72, 1.4]}>
            <sphereGeometry args={[0.78, 8, 8]} />
            <meshStandardMaterial color="#c4874d" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.2, 0]}>
            <sphereGeometry args={[0.45, 7, 7]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#a6143b' : '#0d9488'} roughness={0.76} />
          </mesh>
          <mesh position={[0, 2.15, 1.1]} rotation={[0.42, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.28, 1.5, 6]} />
            <meshStandardMaterial color="#c4874d" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.85, 1.5]}>
            <sphereGeometry args={[0.26, 6, 6]} />
            <meshStandardMaterial color="#b37842" roughness={0.88} />
          </mesh>
          {[-0.36, 0.36].map((lx) => (
            <group key={lx}>
              <mesh position={[lx, 0.72, 0.55]}>
                <cylinderGeometry args={[0.09, 0.11, 1.45, 5]} />
                <meshStandardMaterial color="#a86d3b" roughness={0.9} />
              </mesh>
              <mesh position={[lx, 0.72, -0.55]}>
                <cylinderGeometry args={[0.09, 0.11, 1.45, 5]} />
                <meshStandardMaterial color="#a86d3b" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

/** Kallanai Dam (Grand Anicut — 2nd century CE Chola Tamil Nadu granite water weir) */
function KallanaiDam() {
  const foamRefs = useRef<(MeshBasicMaterial | null)[]>([])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    const boost = mood === 'monsoon' ? 0.78 : 0.52
    foamRefs.current.forEach((m, i) => {
      if (m) m.opacity = boost + Math.sin(t * 4.5 + i * 1.1) * 0.12
    })
  })

  return (
    <group position={[42, -0.7, -118]} rotation={[0, -0.45, 0]} name="kallanai-ancient-dam">
      {/* Curved ancient Chola granite main dam body (built in 5 stepped arc segments) */}
      {[-2, -1, 0, 1, 2].map((k) => {
        const angle = k * 0.16
        const x = Math.sin(angle) * 32
        const z = (1 - Math.cos(angle)) * 18
        return (
          <group key={k} position={[x, 0, z]} rotation={[0, angle * 0.9, 0]}>
            {/* Massive dressed dark Chola granite block */}
            <mesh castShadow receiveShadow position={[0, 2.2, 0]}>
              <boxGeometry args={[7.8, 5.4, 5.8]} />
              <meshStandardMaterial color="#665d55" roughness={0.88} />
            </mesh>
            {/* Upper walkway slab & parapet */}
            <mesh castShadow position={[0, 5.1, 0]}>
              <boxGeometry args={[8.1, 0.7, 4.8]} />
              <meshStandardMaterial color="#87796b" roughness={0.82} />
            </mesh>
            {/* Heavy buttress pier facing downstream */}
            <mesh castShadow position={[0, 1.8, 3.6]}>
              <boxGeometry args={[2.1, 4.6, 2.4]} />
              <meshStandardMaterial color="#524a43" roughness={0.9} />
            </mesh>
            {/* Foaming white sluice spill water plunging into emerald basin */}
            <mesh position={[0, 1.6, 3.1]} rotation={[0.32, 0, 0]}>
              <planeGeometry args={[4.4, 4.8]} />
              <meshBasicMaterial
                ref={(m) => {
                  foamRefs.current[k + 2] = m
                }}
                color="#e0f7fa"
                transparent
                opacity={0.55}
                depthWrite={false}
              />
            </mesh>
          </group>
        )
      })}
      {/* Turquoise tranquil reservoir behind the ancient weir */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, -14]}>
        <circleGeometry args={[22, 24]} />
        <meshStandardMaterial color="#189ab4" roughness={0.14} metalness={0.28} />
      </mesh>
    </group>
  )
}

/** Colorful Sikkim Hilltop Pagoda, blooming Rhododendrons & Meghalaya Living-Root Bridge */
function NorthEastShowcase() {
  const bannerRefs = useRef<(Mesh | null)[]>([])
  const sikkimPos = useMemo<[number, number, number]>(() => {
    const sx = 74
    const sz = -56
    return [sx, Math.max(0.2, getTerrainHeight(sx, sz)), sz]
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    bannerRefs.current.forEach((b, i) => {
      if (!b) return
      b.rotation.x = Math.sin(t * 2.4 + i * 0.9) * 0.14
      b.rotation.z = Math.cos(t * 1.9 + i * 1.1) * 0.08
    })
  })

  return (
    <group name="northeast-sikkim-showcase">
      {/* Vibrant Sikkim multi-tiered hillside pagoda perched cleanly on the lush eastern hills */}
      <group position={[sikkimPos[0], sikkimPos[1] - 0.6, sikkimPos[2]]} rotation={[0, -0.7, 0]}>
        <mesh castShadow position={[0, -2.5, 0]}>
          <cylinderGeometry args={[9.5, 13.5, 11.0, 8]} />
          <meshStandardMaterial color="#3c6642" roughness={0.94} flatShading />
        </mesh>
        {/* Carved stone podium & crimson lower veranda deck */}
        <mesh castShadow receiveShadow position={[0, 2.55, 0]}>
          <boxGeometry args={[12.8, 0.9, 11.2]} />
          <meshStandardMaterial color="#64748b" roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.12, 0]}>
          <boxGeometry args={[12.2, 0.24, 10.6]} />
          <meshStandardMaterial color="#9f1239" roughness={0.72} />
        </mesh>
        {/* Layered crimson, ivory, emerald & golden pagoda roofs with carved windows, pillars & gold eave brackets */}
        {[
          { y: 4.8, w: 10.6, h: 3.3, c: '#f7f1e3', r: '#b91c1c', winCount: 3 },
          { y: 8.35, w: 8.0, h: 2.75, c: '#f9f3e8', r: '#0d9488', winCount: 2 },
          { y: 11.45, w: 5.6, h: 2.4, c: '#f7f1e3', r: '#e5ab35', winCount: 1 },
        ].map((tier, i) => {
          const d = tier.w * 0.85
          const halfW = tier.w * 0.5
          const halfD = d * 0.5
          return (
            <group key={i} position={[0, tier.y, 0]}>
              <mesh castShadow>
                <boxGeometry args={[tier.w, tier.h, d]} />
                <meshStandardMaterial color={tier.c} roughness={0.8} />
              </mesh>
              {/* Crimson & gold veranda corner pillars */}
              {[
                [-halfW - 0.14, -halfD - 0.14],
                [halfW + 0.14, -halfD - 0.14],
                [-halfW - 0.14, halfD + 0.14],
                [halfW + 0.14, halfD + 0.14],
              ].map(([px, pz], pi) => (
                <group key={`pp-${pi}`} position={[px, 0, pz]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.16, 0.18, tier.h + 0.08, 8]} />
                    <meshStandardMaterial color="#9f1239" roughness={0.68} />
                  </mesh>
                  <mesh position={[0, tier.h * 0.45, 0]}>
                    <boxGeometry args={[0.42, 0.24, 0.42]} />
                    <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.28} />
                  </mesh>
                </group>
              ))}
              {/* Carved timber window frames with warm glowing amber interiors on front & back */}
              {Array.from({ length: tier.winCount }, (_, wi) => {
                const wx = tier.winCount === 1 ? 0 : (wi - (tier.winCount - 1) / 2) * (tier.w * 0.3)
                return (
                  <group key={`win-${wi}`}>
                    {[halfD + 0.04, -halfD - 0.04].map((wz, side) => (
                      <group key={side} position={[wx, 0.05, wz]}>
                        <mesh>
                          <boxGeometry args={[1.05, 1.32, 0.08]} />
                          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.1} />
                        </mesh>
                        <mesh position={[0, 0.72, side === 0 ? 0.06 : -0.06]}>
                          <boxGeometry args={[1.38, 0.2, 0.16]} />
                          <meshStandardMaterial color="#4a2b18" roughness={0.84} />
                        </mesh>
                        <mesh position={[0, -0.7, side === 0 ? 0.06 : -0.06]}>
                          <boxGeometry args={[1.28, 0.14, 0.18]} />
                          <meshStandardMaterial color="#7f1d1d" roughness={0.78} />
                        </mesh>
                      </group>
                    ))}
                  </group>
                )
              })}
              {/* Painted dark-timber eave collar & golden trim */}
              <mesh position={[0, tier.h * 0.46, 0]}>
                <boxGeometry args={[tier.w + 0.7, 0.24, d + 0.7]} />
                <meshStandardMaterial color="#4a2b18" roughness={0.82} />
              </mesh>
              <mesh position={[0, tier.h * 0.56, 0]}>
                <boxGeometry args={[tier.w + 1.05, 0.14, d + 1.05]} />
                <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.24} />
              </mesh>
              {/* Layered Pagoda Roof + upturned gilded corner eaves */}
              <mesh castShadow position={[0, tier.h * 0.56 + 1.05, 0]} rotation={[0, Math.PI / 4, 0]}>
                <coneGeometry args={[tier.w * 0.94, 2.45, 4]} />
                <meshStandardMaterial color={tier.r} roughness={0.62} flatShading />
              </mesh>
              {[
                [-halfW - 0.55, -halfD - 0.55],
                [halfW + 0.55, -halfD - 0.55],
                [-halfW - 0.55, halfD + 0.55],
                [halfW + 0.55, halfD + 0.55],
              ].map(([ex, ez], ei) => (
                <mesh
                  key={`ev-${ei}`}
                  position={[ex, tier.h * 0.56 + 0.18, ez]}
                  rotation={[ez > 0 ? 0.42 : -0.42, 0, ex > 0 ? -0.42 : 0.42]}
                >
                  <coneGeometry args={[0.2, 0.88, 6]} />
                  <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
                </mesh>
              ))}
            </group>
          )
        })}
        {/* Fluttering vertical crimson/gold/saffron temple banners hanging from lower veranda */}
        {[-3.6, 3.6].map((bx, bi) => (
          <mesh
            key={`ban-${bi}`}
            ref={(m) => {
              bannerRefs.current[bi] = m
            }}
            position={[bx, 4.9, 4.95]}
          >
            <boxGeometry args={[0.62, 1.95, 0.05]} />
            <meshStandardMaterial color={bi === 0 ? '#dc2626' : '#f59e0b'} roughness={0.78} />
          </mesh>
        ))}
        {/* Ornate golden pinnacle finial */}
        <mesh position={[0, 14.3, 0]}>
          <sphereGeometry args={[0.52, 10, 8]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh position={[0, 15.6, 0]}>
          <coneGeometry args={[0.55, 2.7, 8]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.16} />
        </mesh>

        {/* Blooming Sikkim Rhododendron shrubs: dark-wood branches, green foliage & small crimson/magenta blossom clusters */}
        {[
          [-11, 2.0, 4, '#e11d48'],
          [-8, 3.2, 8, '#db2777'],
          [10, 2.2, 5, '#be123c'],
          [13, 1.0, -2, '#f43f5e'],
          [-13, 0.8, -4, '#9d174d'],
          [7, 3.6, 9, '#ea580c'],
        ].map(([rx, ry, rz, rc], ri) => (
          <group key={ri} position={[rx as number, ry as number, rz as number]} rotation={[0, ri * 1.1, 0]}>
            <mesh position={[0, 1.05, 0]} rotation={[0.08, 0, 0.1]}>
              <cylinderGeometry args={[0.16, 0.3, 2.2, 7]} />
              <meshStandardMaterial color="#422a1d" roughness={0.92} />
            </mesh>
            <mesh position={[-0.55, 1.9, 0.25]} rotation={[0.25, 0, 0.65]}>
              <cylinderGeometry args={[0.1, 0.16, 1.5, 6]} />
              <meshStandardMaterial color="#4a3122" roughness={0.92} />
            </mesh>
            <mesh position={[0.55, 1.85, -0.22]} rotation={[-0.2, 0, -0.62]}>
              <cylinderGeometry args={[0.1, 0.15, 1.45, 6]} />
              <meshStandardMaterial color="#4a3122" roughness={0.92} />
            </mesh>
            {/* Layered deep-green rhododendron foliage pillows */}
            {[
              [0, 2.6, 0, 1.55],
              [-1.05, 2.25, 0.45, 1.18],
              [1.05, 2.2, -0.35, 1.22],
              [0.1, 2.3, -0.95, 1.08],
            ].map(([fx, fy, fz, fr], fi) => (
              <mesh key={fi} castShadow position={[fx, fy, fz]} scale={[1.18, 0.72, 1.1]}>
                <sphereGeometry args={[fr, 10, 8]} />
                <meshStandardMaterial color={fi % 2 === 0 ? '#1e522e' : '#28643a'} roughness={0.86} />
              </mesh>
            ))}
            {/* Clusters of small delicate blossoms nestled naturally atop the shrub */}
            {[
              [0, 3.28, 0.25],
              [-0.95, 2.85, 0.68],
              [0.92, 2.82, -0.18],
              [-0.38, 3.05, -0.62],
              [0.52, 2.95, 0.72],
            ].map(([bx, by, bz], bi) => (
              <mesh key={bi} position={[bx, by, bz]}>
                <sphereGeometry args={[0.42 - (bi % 2) * 0.08, 8, 7]} />
                <meshStandardMaterial color={rc as string} roughness={0.76} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Miniature Meghalaya Living-Root Bridge curving gently across the emerald eastern edge */}
      <group position={[92, -0.4, -36]} rotation={[0, -0.35, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.6, 1.6, 20, 12, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#4e3927" roughness={0.94} />
        </mesh>
        {[-7, -3.5, 0, 3.5, 7].map((bx, i) => (
          <mesh key={i} position={[bx, 2.1 - Math.abs(bx) * 0.14, 0.9]}>
            <cylinderGeometry args={[0.14, 0.24, 3.4, 5]} />
            <meshStandardMaterial color="#3c6638" roughness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Darjeeling Himalayan Mountain Toy Train chugging across the Eastern Himalayan foothills near Sikkim */
function HimalayanToyTrain() {
  const trainRef = useRef<Group>(null)
  const steamRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const headlightRef = useRef<MeshBasicMaterial>(null)
  const cx = 96
  const cz = -72

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    const u = Math.sin(t * 0.16)
    const x = cx + u * 29
    const z = cz - Math.cos(u * 1.1) * 6.5
    const dx = Math.cos(t * 0.16) * 29
    const dz = Math.sin(u * 1.1) * 6.5 * Math.cos(t * 0.16) * 1.1
    const yaw = Math.atan2(dx, dz)
    toyTrainState.position.set(x, 16.8, z)
    toyTrainState.yaw = yaw
    if (trainRef.current) {
      trainRef.current.position.set(x, 16.8, z)
      trainRef.current.rotation.y = yaw
    }
    steamRefs.current.forEach((m, i) => {
      if (m) m.opacity = (mood === 'diwali' ? 0.42 : 0.72) * (0.65 + Math.sin(t * 3.5 + i) * 0.25)
    })
    if (headlightRef.current) {
      headlightRef.current.opacity = mood === 'diwali' ? 0.36 : mood === 'sunset' || mood === 'monsoon' ? 0.22 : 0.0
    }
  })

  return (
    <group name="darjeeling-toy-train-viaduct">
      {/* 7-arch classical heritage masonry stone viaduct curving across Darjeeling–Sikkim tea hills */}
      {Array.from({ length: 7 }).map((_, i) => {
        const u = (i - 3) / 3
        const px = cx + u * 32
        const pz = cz - Math.cos(u * 1.1) * 6.5
        return (
          <group key={i} position={[px, 0, pz]} rotation={[0, -u * 0.25, 0]}>
            <mesh castShadow receiveShadow position={[0, 4.2, 0]}>
              <boxGeometry args={[2.6, 22.8, 4.4]} />
              <meshStandardMaterial color="#8f8377" roughness={0.88} />
            </mesh>
            <mesh receiveShadow position={[0, -1.2, 0]}>
              <boxGeometry args={[3.8, 6.2, 5.4]} />
              <meshStandardMaterial color="#70665c" roughness={0.92} />
            </mesh>
            <mesh position={[0, 14.9, 0]}>
              <boxGeometry args={[3.3, 0.6, 4.9]} />
              <meshStandardMaterial color="#b3a799" roughness={0.82} />
            </mesh>
            {i < 6 && (
              <>
                <mesh castShadow receiveShadow position={[5.4, 15.6, 0]}>
                  <boxGeometry args={[11.4, 1.8, 4.6]} />
                  <meshStandardMaterial color="#a69a8d" roughness={0.84} />
                </mesh>
                {/* Steel railway rails & wooden sleepers along the viaduct deck */}
                {[-0.85, 0.85].map((rz) => (
                  <mesh key={rz} position={[5.4, 16.58, rz]}>
                    <boxGeometry args={[11.4, 0.14, 0.16]} />
                    <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.35} />
                  </mesh>
                ))}
                {[1.5, 4.0, 6.5, 9.0].map((sx) => (
                  <mesh key={sx} position={[sx, 16.53, 0]}>
                    <boxGeometry args={[0.42, 0.08, 2.5]} />
                    <meshStandardMaterial color="#451a03" roughness={0.92} />
                  </mesh>
                ))}
                {/* Masonry arch ring spanning solidly between flanking piers */}
                <mesh position={[5.4, 10.2, 0]} rotation={[0, 0, 0]}>
                  <torusGeometry args={[4.6, 0.78, 6, 16, Math.PI]} />
                  <meshStandardMaterial color="#7f7368" roughness={0.9} />
                </mesh>
              </>
            )}
          </group>
        )
      })}

      {/* Sculpted granite mountain tunnel portals anchoring both ends of the Darjeeling viaduct */}
      {[-1, 1].map((side) => {
        const isWest = side === -1
        return (
          <group
            key={`portal-${side}`}
            position={[cx + side * 35.5, 0, cz - Math.cos(1.1) * 6.5]}
            rotation={[0, side * -0.25, 0]}
          >
            {isWest ? (
              /* Compact sculpted granite abutment anchoring the west tunnel bore without blocking the Kedarnath–Sikkim valley */
              <>
                <mesh receiveShadow castShadow position={[0.4, 7.6, -1.0]} scale={[0.92, 1.05, 0.85]}>
                  <dodecahedronGeometry args={[7.8, 2]} />
                  <meshStandardMaterial color="#688276" roughness={0.94} />
                </mesh>
                <mesh receiveShadow position={[-1.4, 14.2, -1.2]} scale={[0.95, 0.72, 0.82]}>
                  <dodecahedronGeometry args={[6.4, 2]} />
                  <meshStandardMaterial color="#5c7d66" roughness={0.92} />
                </mesh>
                <mesh receiveShadow position={[2.2, 11.4, -3.4]} scale={[0.78, 0.82, 0.72]}>
                  <dodecahedronGeometry args={[5.8, 1]} />
                  <meshStandardMaterial color="#7a909b" roughness={0.93} />
                </mesh>
              </>
            ) : (
              /* Broad eastern Himalayan foothill ridge anchoring the tunnel cleanly toward Tawang */
              <>
                <mesh receiveShadow position={[side * 14, 4.6, -2.5]} scale={[1.85, 0.62, 1.22]}>
                  <dodecahedronGeometry args={[17, 2]} />
                  <meshStandardMaterial color="#688276" roughness={0.94} />
                </mesh>
                <mesh receiveShadow position={[side * 26, 7.6, -5.5]} scale={[1.78, 0.72, 1.26]}>
                  <dodecahedronGeometry args={[15, 2]} />
                  <meshStandardMaterial color="#7a909b" roughness={0.93} />
                </mesh>
                <mesh receiveShadow position={[side * 18, 12.0, -3.5]} scale={[1.35, 0.45, 0.95]}>
                  <dodecahedronGeometry args={[13, 2]} />
                  <meshStandardMaterial color="#5c7d66" roughness={0.92} />
                </mesh>
              </>
            )}
            {/* Dressed stone masonry tunnel arch portal */}
            <mesh castShadow position={[side * -1.2, 18.2, 0]}>
              <boxGeometry args={[4.4, 8.6, 7.6]} />
              <meshStandardMaterial color="#7d7267" roughness={0.88} />
            </mesh>
            {/* Dark recessed tunnel bore opening */}
            <mesh position={[side * -3.5, 17.6, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[2.55, 12, 0, Math.PI]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            {/* Watch chhatri seated solidly atop the west tunnel masonry abutment */}
            {isWest && (
              <group position={[1.2, 22.45, 0.0]}>
                <mesh position={[0, 0.35, 0]}>
                  <cylinderGeometry args={[2.4, 2.8, 0.7, 8]} />
                  <meshStandardMaterial color="#d8c3a2" roughness={0.86} />
                </mesh>
                {[0, 1, 2, 3].map((pi) => {
                  const pa = (pi / 4) * Math.PI * 2 + Math.PI / 4
                  return (
                    <mesh key={pi} position={[Math.cos(pa) * 1.45, 1.75, Math.sin(pa) * 1.45]}>
                      <cylinderGeometry args={[0.14, 0.16, 2.2, 6]} />
                      <meshStandardMaterial color="#e5d5bc" roughness={0.78} />
                    </mesh>
                  )
                })}
                <mesh position={[0, 2.95, 0]}>
                  <cylinderGeometry args={[2.0, 2.2, 0.32, 8]} />
                  <meshStandardMaterial color="#b45309" roughness={0.72} />
                </mesh>
                <mesh position={[0, 3.65, 0]}>
                  <sphereGeometry args={[1.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                  <meshStandardMaterial color="#f5eedc" roughness={0.65} />
                </mesh>
                <mesh position={[0, 5.1, 0]}>
                  <coneGeometry args={[0.24, 0.7, 6]} />
                  <meshStandardMaterial color="#d4a24c" metalness={0.82} roughness={0.28} />
                </mesh>
              </group>
            )}
            {/* Layered misty deodar pines hugging each respective hillside */}
            {(isWest
              ? ([
                  [-2.8, 15.2, -3.2, 0.92],
                  [1.8, 14.4, -4.4, 1.0],
                  [3.2, 12.6, 2.8, 0.88],
                ] as const)
              : ([
                  [-6, 12.6, -1.6, 1.05],
                  [2, 14.0, 1.8, 1.15],
                  [9, 15.2, -2.4, 1.25],
                  [16, 16.0, -3.0, 1.1],
                  [22, 15.4, 0.5, 1.0],
                ] as const)
            ).map(([px, py, pz, sc], pi) => (
              <group key={pi} position={[side * px, py, pz]} scale={sc}>
                <mesh position={[0, 1.4, 0]}>
                  <cylinderGeometry args={[0.28, 0.38, 2.8, 6]} />
                  <meshStandardMaterial color="#4b3526" roughness={0.92} />
                </mesh>
                <mesh position={[0, 3.6, 0]}>
                  <coneGeometry args={[2.8, 3.5, 7]} />
                  <meshStandardMaterial color={pi % 2 === 0 ? '#275940' : '#2f684a'} roughness={0.9} flatShading />
                </mesh>
                <mesh position={[0, 5.7, 0]}>
                  <coneGeometry args={[2.0, 2.9, 7]} />
                  <meshStandardMaterial color={pi % 2 === 0 ? '#337050' : '#3d7c5b'} roughness={0.88} flatShading />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}

      {/* Darjeeling Blue-and-Cream Steam Engine & 3 Passenger Carriages */}
      <group ref={trainRef} position={[cx, 16.8, cz - 6.5]}>
        <mesh castShadow position={[0, 1.15, 3.8]}>
          <boxGeometry args={[2.1, 1.9, 3.8]} />
          <meshStandardMaterial color="#1d4ed8" roughness={0.5} />
        </mesh>
        <mesh castShadow position={[0, 1.75, 4.4]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.85, 0.85, 2.4, 10]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.9, 5.1]}>
          <cylinderGeometry args={[0.3, 0.42, 1.5, 8]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        {/* Soft warm volumetric headlight beam visible at Sunset/Monsoon/Diwali */}
        <mesh position={[0, 1.85, 10.6]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[2.6, 10.5, 12, 1, true]} />
          <meshBasicMaterial
            ref={headlightRef}
            color="#fef08a"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        {[0, 1, 2, 3].map((si) => (
          <mesh key={si} position={[0, 4.2 + si * 1.15, 4.8 - si * 1.9]}>
            <sphereGeometry args={[0.85 + si * 0.42, 8, 8]} />
            <meshBasicMaterial
              ref={(m) => {
                steamRefs.current[si] = m
              }}
              color="#f8fafc"
              transparent
              opacity={0.55}
              depthWrite={false}
            />
          </mesh>
        ))}
        {/* 3 bright blue-and-cream Himalayan Railway coaches */}
        {[-0.2, -4.6, -9.0].map((cz, ci) => (
          <group key={ci} position={[0, 1.35, cz]}>
            <mesh castShadow>
              <boxGeometry args={[2.0, 1.6, 3.7]} />
              <meshStandardMaterial color="#1d4ed8" roughness={0.52} />
            </mesh>
            <mesh position={[0, 0.9, 0]}>
              <boxGeometry args={[2.1, 0.55, 3.85]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.58} />
            </mesh>
            {/* Tiny warm glowing passenger windows */}
            <mesh position={[1.03, 0.25, 0]}>
              <boxGeometry args={[0.06, 0.5, 2.8]} />
              <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.1} />
            </mesh>
            <mesh position={[-1.03, 0.25, 0]}>
              <boxGeometry args={[0.06, 0.5, 2.8]} />
              <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.1} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** Walkable Himachali Suspension Rope Bridge & Panoramic Snow-Edge Lookout Deck (north behind Brihadeeswarar) */
function HimachaliRopeBridge() {
  const onDeckClick = (x: number, z: number) => {
    setWalkTarget(x, z)
  }

  return (
    <group name="himachali-rope-bridge">
      {/* Timber plank suspension deck stretching from z=-102 (y=0) to z=-138 (y=4.4) */}
      {Array.from({ length: 18 }).map((_, i) => {
        const t = i / 17
        const z = -102 - t * 36
        const y = t * 4.4 - Math.sin(t * Math.PI) * 0.55
        return (
          <mesh
            key={i}
            castShadow
            receiveShadow
            position={[0, y - 0.18, z]}
            onClick={(e) => {
              if (e.delta > 6) return
              onDeckClick(0, z)
            }}
          >
            <boxGeometry args={[6.6, 0.36, 1.85]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#7a4d2c' : '#653e22'} roughness={0.88} />
          </mesh>
        )
      })}

      {/* Timber pylon towers at bridge entry & lookout end + inviting golden lanterns */}
      {[-102, -138].map((pz, pi) => {
        const baseY = pi === 0 ? 0 : 4.4
        return (
          <group key={pz} position={[0, baseY, pz]}>
            {[-3.4, 3.4].map((px) => (
              <group key={px} position={[px, 0, 0]}>
                <mesh castShadow position={[0, 4.2, 0]}>
                  <boxGeometry args={[0.72, 8.8, 0.72]} />
                  <meshStandardMaterial color="#59351e" roughness={0.88} />
                </mesh>
                {/* Warm brass trailhead lanterns inviting players across the bridge */}
                <mesh position={[0, 3.1, pi === 0 ? 0.65 : -0.65]}>
                  <sphereGeometry args={[0.38, 8, 8]} />
                  <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.9} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 8.3, 0]}>
              <boxGeometry args={[7.8, 0.65, 0.65]} />
              <meshStandardMaterial color="#7a4d2c" roughness={0.84} />
            </mesh>
          </group>
        )
      })}

      {/* Swaying continuous catenary suspension cables, handrail posts & colorful prayer flags */}
      {[-3.3, 3.3].map((rx) => (
        <group key={rx}>
          {Array.from({ length: 12 }).map((_, fi) => {
            const t0 = fi / 12
            const t1 = (fi + 1) / 12
            const z0 = -102 - t0 * 36
            const z1 = -102 - t1 * 36
            const y0 = t0 * 4.4 - Math.sin(t0 * Math.PI) * 0.55
            const y1 = t1 * 4.4 - Math.sin(t1 * Math.PI) * 0.55
            const mz = (z0 + z1) * 0.5
            const my = (y0 + y1) * 0.5
            const dz = z1 - z0
            const dy = y1 - y0
            const segLen = Math.hypot(dz, dy) + 0.08
            const pitch = Math.atan2(dy, dz)
            const t = (fi + 0.5) / 12
            const z = -102 - t * 36
            const y = t * 4.4 - Math.sin(t * Math.PI) * 0.55
            return (
              <group key={fi}>
                {/* Upper handrail suspension rope segment */}
                <mesh position={[rx, my + 2.75, mz]} rotation={[-pitch, 0, 0]}>
                  <cylinderGeometry args={[0.09, 0.09, segLen, 5]} />
                  <meshStandardMaterial color="#a17b4e" roughness={0.92} />
                </mesh>
                {/* Lower deck-side safety rope segment */}
                <mesh position={[rx, my + 1.15, mz]} rotation={[-pitch, 0, 0]}>
                  <cylinderGeometry args={[0.07, 0.07, segLen, 5]} />
                  <meshStandardMaterial color="#8c673e" roughness={0.94} />
                </mesh>
                {/* Vertical side stanchion cord */}
                <mesh position={[rx, y + 1.4, z]}>
                  <cylinderGeometry args={[0.05, 0.05, 2.7, 4]} />
                  <meshStandardMaterial color="#73512f" roughness={0.94} />
                </mesh>
                {/* Colorful Himalayan prayer flag */}
                <mesh position={[rx, y + 2.25, z]}>
                  <boxGeometry args={[0.12, 0.88, 1.12]} />
                  <meshStandardMaterial color={PRAYER_COLORS[fi % PRAYER_COLORS.length]} roughness={0.85} />
                </mesh>
              </group>
            )
          })}
        </group>
      ))}

      {/* Circular stone-rimmed Mountain Lookout Terrace (walkable end overlooking glacial waterfall!) */}
      <group
        position={[0, 4.4, -146]}
        onClick={(e) => {
          if (e.delta > 6) return
          onDeckClick(0, -146)
        }}
      >
        <mesh castShadow receiveShadow position={[0, -2.8, 0]}>
          <cylinderGeometry args={[9.0, 10.6, 5.6, 12]} />
          <meshStandardMaterial color="#606b7c" roughness={0.92} flatShading />
        </mesh>
        <mesh receiveShadow position={[0, -0.05, 0]}>
          <cylinderGeometry args={[8.6, 8.8, 0.35, 16]} />
          <meshStandardMaterial color="#efe3cc" roughness={0.62} />
        </mesh>
        {/* Warm glowing brass mountain lookout braziers */}
        {[-6.8, 6.8].map((bx) => (
          <group key={bx} position={[bx, 0.2, -3.5]}>
            <mesh position={[0, 1.2, 0]}>
              <cylinderGeometry args={[0.45, 0.65, 2.4, 8]} />
              <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.28} />
            </mesh>
            <mesh position={[0, 2.7, 0]}>
              <sphereGeometry args={[0.46, 8, 8]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.8} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** Living Sky Spectacles: High V-formation migratory crane flock + golden eagles circling snow peaks */
function LivingSkyBirds() {
  const cranesRef = useRef<Group>(null)
  const eaglesRef = useRef<Group>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (cranesRef.current) {
      const a = t * 0.11
      cranesRef.current.position.set(Math.sin(a) * 165, 76 + Math.sin(t * 0.6) * 4, -145 + Math.cos(a) * 55)
      cranesRef.current.rotation.y = Math.atan2(Math.cos(a) * 165, -Math.sin(a) * 55)
      cranesRef.current.children.forEach((bird, idx) => {
        const wing = Math.sin(t * 5.2 + idx * 0.45) * 0.42
        if (bird.children[0]) bird.children[0].rotation.z = wing
        if (bird.children[1]) bird.children[1].rotation.z = -wing
      })
    }
    if (eaglesRef.current) {
      eaglesRef.current.children.forEach((eagle, idx) => {
        const radius = 58 + idx * 18
        const a = t * (0.14 + idx * 0.03) + idx * 2.1
        const cx = idx === 0 ? -115 : idx === 1 ? 112 : 0
        eagle.position.set(cx + Math.cos(a) * radius, 118 + idx * 16 + Math.sin(t * 0.9 + idx) * 6, -245 + Math.sin(a) * radius * 0.6)
        eagle.rotation.y = -a
        const glide = Math.sin(t * 1.4 + idx) * 0.14 + 0.1
        if (eagle.children[0]) eagle.children[0].rotation.z = glide
        if (eagle.children[1]) eagle.children[1].rotation.z = -glide
      })
    }
  })

  return (
    <group name="living-sky-birds">
      {/* V-formation migratory crane flock with articulated two-wing flapping */}
      <group ref={cranesRef}>
        {Array.from({ length: 9 }).map((_, i) => {
          const rank = Math.ceil(i / 2)
          const side = i === 0 ? 0 : i % 2 === 1 ? -1 : 1
          return (
            <group key={i} position={[side * rank * 4.2, 0, -rank * 3.8]}>
              <group>
                <mesh position={[-1.05, 0, 0]} rotation={[0, 0.22, 0]}>
                  <boxGeometry args={[2.1, 0.18, 0.72]} />
                  <meshBasicMaterial color="#f8fafc" />
                </mesh>
              </group>
              <group>
                <mesh position={[1.05, 0, 0]} rotation={[0, -0.22, 0]}>
                  <boxGeometry args={[2.1, 0.18, 0.72]} />
                  <meshBasicMaterial color="#f8fafc" />
                </mesh>
              </group>
              <mesh scale={[0.42, 0.28, 1.8]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshBasicMaterial color="#e2e8f0" />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* 3 soaring golden Himalayan eagles with broad articulated wings riding snow-peak thermals */}
      <group ref={eaglesRef}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <group>
              <mesh position={[-1.95, 0, 0]} rotation={[0, 0.18, 0]}>
                <boxGeometry args={[3.9, 0.24, 1.15]} />
                <meshBasicMaterial color="#451a03" />
              </mesh>
            </group>
            <group>
              <mesh position={[1.95, 0, 0]} rotation={[0, -0.18, 0]}>
                <boxGeometry args={[3.9, 0.24, 1.15]} />
                <meshBasicMaterial color="#451a03" />
              </mesh>
            </group>
            <mesh scale={[0.75, 0.42, 2.5]}>
              <boxGeometry args={[1, 1, 1]} />
              <meshBasicMaterial color="#2b1102" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

const summitSnowDummy = new Object3D()

/** Playable Indira Col Summit Viewpoint Terrace (y = 24.5m) with worn rocky trail ribbon, rippling prayer flags & drifting snow flurries */
function HimalayanSummitOverlook() {
  const flagRefs = useRef<(Mesh | null)[]>([])
  const snowRef = useRef<InstancedMesh>(null)
  const snowCount = 54

  const snowSeeds = useMemo(
    () =>
      Array.from({ length: snowCount }, (_, i) => ({
        angle: (i * 2.3999) % (Math.PI * 2),
        radius: 1.5 + (i % 13) * 1.15,
        yOff: (i * 1.7) % 16,
        speed: 0.9 + (i % 5) * 0.25,
        phase: i * 0.65,
      })),
    [],
  )

  useEffect(() => {
    snowRef.current?.computeBoundingSphere()
  }, [])

  const { trailCairns, trailSteps } = useMemo(() => {
    const markers: { x: number; y: number; z: number }[] = []
    const stones: { x: number; y: number; z: number; yaw: number; w: number; l: number }[] = []
    for (let i = 0; i < SUMMIT_TRAIL.length - 1; i++) {
      const [ax, az] = SUMMIT_TRAIL[i]
      const [bx, bz] = SUMMIT_TRAIL[i + 1]
      const segLen = Math.hypot(bx - ax, bz - az)
      const yaw = Math.atan2(bx - ax, bz - az)
      const steps = i === 0 ? 2 : 3
      for (let s = 0; s < steps; s++) {
        const t = s / steps
        const x = ax + (bx - ax) * t
        const z = az + (bz - az) * t
        markers.push({ x, y: Math.max(0, getTerrainHeight(x, z)), z })
      }
      const ribbonCount = Math.max(5, Math.ceil(segLen / 1.9))
      for (let r = 0; r <= ribbonCount; r++) {
        const t = r / ribbonCount
        const x = ax + (bx - ax) * t
        const z = az + (bz - az) * t
        // Stop footpath stones cleanly outside the circular summit medallion deck
        if (Math.hypot(x - SUMMIT_PEAK.x, z - SUMMIT_PEAK.z) < SUMMIT_PEAK.radius + 0.35) continue
        const y = Math.max(0.06, getTerrainHeight(x, z) + 0.08)
        stones.push({
          x,
          y,
          z,
          yaw: yaw + Math.sin(r * 1.7 + i) * 0.14,
          w: 3.1 - (i / SUMMIT_TRAIL.length) * 0.35 + (r % 2) * 0.28,
          l: 2.35,
        })
      }
    }
    return { trailCairns: markers, trailSteps: stones }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flagRefs.current.forEach((m, idx) => {
      if (!m) return
      m.rotation.x = Math.sin(t * 3.8 + idx * 0.55) * 0.22
      m.rotation.z = Math.cos(t * 2.9 + idx * 0.72) * 0.09
    })
    if (snowRef.current) {
      for (let i = 0; i < snowCount; i++) {
        const s = snowSeeds[i]
        const y = SUMMIT_PEAK.height - 2 + (((s.yOff - t * s.speed) % 16) + 16) % 16
        const drift = t * 0.22 + s.phase
        const x = SUMMIT_PEAK.x + Math.cos(s.angle + drift * 0.25) * s.radius + Math.sin(drift * 1.4) * 0.65
        const z = SUMMIT_PEAK.z + Math.sin(s.angle + drift * 0.25) * s.radius + Math.cos(drift * 1.1) * 0.65
        summitSnowDummy.position.set(x, y, z)
        summitSnowDummy.scale.setScalar(0.045 + (i % 3) * 0.015)
        summitSnowDummy.updateMatrix()
        snowRef.current.setMatrixAt(i, summitSnowDummy.matrix)
      }
      snowRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group name="himalayan-summit-overlook">
      {/* Subtle drifting high-altitude snow flurries kissing Indira Col Summit */}
      <instancedMesh ref={snowRef} args={[undefined, undefined, snowCount]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshBasicMaterial color="#f1f5f9" transparent opacity={0.72} depthWrite={false} />
      </instancedMesh>

      {/* Worn rocky alpine footpath ribbon guiding climbers cleanly up the switchback ridge */}
      <group name="summit-trail-ribbon">
        {trailSteps.map((st, si) => (
          <mesh
            key={si}
            position={[st.x, st.y, st.z]}
            rotation={[0, st.yaw, 0]}
            receiveShadow
            onClick={(e) => {
              if (e.delta > 6) return
              setWalkTarget(st.x, st.z)
            }}
          >
            <boxGeometry args={[st.w, 0.22, st.l]} />
            <meshStandardMaterial color={si % 2 === 0 ? '#9c8f7d' : '#857b6f'} roughness={0.94} />
          </mesh>
        ))}
      </group>

      {/* Inviting lantern cairn trail markers guiding climbers straight up the switchback ridge */}
      {trailCairns.map((c, i) => (
        <group
          key={i}
          position={[c.x + (i % 2 === 0 ? 2.6 : -2.6), c.y, c.z]}
          onClick={(e) => {
            if (e.delta > 6) return
            setWalkTarget(c.x, c.z)
          }}
        >
          <mesh castShadow position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.38, 0.62, 1.0, 7]} />
            <meshStandardMaterial color="#64748b" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.26, 0.34, 0.55, 7]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <sphereGeometry args={[0.24, 8, 8]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* Broad panoramic Summit Viewpoint Terrace atop Indira Col Peak */}
      <group
        position={[SUMMIT_PEAK.x, SUMMIT_PEAK.height, SUMMIT_PEAK.z]}
        onClick={(e) => {
          if (e.delta > 6) return
          setWalkTarget(SUMMIT_PEAK.x, SUMMIT_PEAK.z)
        }}
      >
        {/* Deep chiseled granite drum anchoring solidly into the summit slope */}
        <mesh castShadow receiveShadow position={[0, -4.4, 0]}>
          <cylinderGeometry args={[SUMMIT_PEAK.radius + 0.5, SUMMIT_PEAK.radius + 4.4, 8.8, 16]} />
          <meshStandardMaterial color="#586375" roughness={0.94} flatShading />
        </mesh>
        {/* Paved slate & warm sandstone summit medallion deck */}
        <mesh receiveShadow position={[0, -0.06, 0]}>
          <cylinderGeometry args={[SUMMIT_PEAK.radius, SUMMIT_PEAK.radius + 0.25, 0.38, 24]} />
          <meshStandardMaterial color="#e7dfd1" roughness={0.72} />
        </mesh>
        <mesh receiveShadow position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.2, 2.55, 32]} />
          <meshStandardMaterial color="#b45309" roughness={0.62} />
        </mesh>
        {/* Low perimeter safety cairn stones leaving sweeping 360° sightlines open */}
        {Array.from({ length: 12 }).map((_, bi) => {
          const ang = (bi / 12) * Math.PI * 2
          // Leave opening on SE side where switchback trail arrives
          if (ang > 0.7 && ang < 1.9) return null
          return (
            <mesh
              key={bi}
              position={[Math.cos(ang) * (SUMMIT_PEAK.radius - 0.55), 0.42, Math.sin(ang) * (SUMMIT_PEAK.radius - 0.55)]}
            >
              <dodecahedronGeometry args={[0.52, 0]} />
              <meshStandardMaterial color="#64748b" roughness={0.92} flatShading />
            </mesh>
          )
        })}

        {/* Sacred Mani Stone Stupa Cairn crowned with gilded spire & rippling radiating prayer flags */}
        <group position={[-4.2, 0.1, -3.6]}>
          <mesh castShadow position={[0, 0.65, 0]}>
            <cylinderGeometry args={[1.05, 1.4, 1.3, 8]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.86} />
          </mesh>
          <mesh castShadow position={[0, 1.75, 0]}>
            <sphereGeometry args={[0.88, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.82} />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <cylinderGeometry args={[0.08, 0.12, 2.8, 6]} />
            <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 4.45, 0]}>
            <sphereGeometry args={[0.24, 8, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.16} />
          </mesh>
          {/* Radiating colorful Himalayan prayer flags gently rippling in the summit breeze */}
          {[0.4, 1.9, 3.6, 5.1].map((fa, fi) => (
            <group key={fi} position={[0, 3.65, 0]} rotation={[0, fa, 0]}>
              {PRAYER_COLORS.map((fc, ci) => (
                <mesh
                  key={ci}
                  ref={(m) => {
                    flagRefs.current[fi * PRAYER_COLORS.length + ci] = m
                  }}
                  position={[1.1 + ci * 0.92, -ci * 0.18, 0]}
                >
                  <boxGeometry args={[0.68, 0.56, 0.05]} />
                  <meshStandardMaterial color={fc} roughness={0.82} />
                </mesh>
              ))}
            </group>
          ))}
        </group>

        {/* Twin glowing brass summit beacon braziers visible from across northern India */}
        {[
          [4.6, -2.2],
          [-5.2, 2.6],
        ].map(([bx, bz], bi) => (
          <group key={bi} position={[bx, 0.15, bz]}>
            <mesh castShadow position={[0, 1.1, 0]}>
              <cylinderGeometry args={[0.36, 0.56, 2.2, 8]} />
              <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.24} />
            </mesh>
            <mesh position={[0, 2.55, 0]}>
              <sphereGeometry args={[0.42, 8, 8]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.0} />
            </mesh>
          </group>
        ))}

        {/* Wooden mountain compass & summit marker post */}
        <group position={[3.2, 0.15, 2.8]} rotation={[0, -0.5, 0]}>
          <mesh castShadow position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 2.3, 6]} />
            <meshStandardMaterial color="#5c3620" roughness={0.9} />
          </mesh>
          <mesh position={[0.4, 2.0, 0]}>
            <boxGeometry args={[1.4, 0.36, 0.12]} />
            <meshStandardMaterial color="#8c5a34" roughness={0.82} />
          </mesh>
          <mesh position={[-0.36, 1.56, 0]} rotation={[0, 0.6, 0]}>
            <boxGeometry args={[1.2, 0.32, 0.12]} />
            <meshStandardMaterial color="#734827" roughness={0.82} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function GrandIndiaWonders() {
  return (
    <group name="grand-india-wonders">
      <KumbhalgarhWall />
      <JodhpurBlueTerraces />
      <DesertCamelCaravan />
      <KallanaiDam />
      <NorthEastShowcase />
      <HimalayanToyTrain />
      <HimachaliRopeBridge />
      <HimalayanSummitOverlook />
      <LivingSkyBirds />
    </group>
  )
}
