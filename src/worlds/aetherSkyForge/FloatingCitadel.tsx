import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  Euler,
  ExtrudeGeometry,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  SpriteMaterial,
  Vector3,
  type Group,
  type Mesh,
} from 'three'
import {
  ARCHED_FOOTBRIDGES,
  CENTRAL_ROCK_DEPTH,
  CENTRAL_ROCK_RADIUS,
  SKY_DISTRICTS,
  SOUTH_PLAZA_DECK_Y,
  SOUTH_PLAZA_POS,
  SOUTH_PLAZA_RADIUS,
  VIADUCT_RING_RADIUS,
  type ArchedFootbridge,
} from './islandLayout'
import { MOOD_CONFIG, skyPalette } from './palette'
import {
  getCobbleTexture,
  getGlowSpriteTexture,
  getLimestoneTexture,
  getWaterfallTexture,
} from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'

const _hazeTarget = new Color()
const _rockBase = new Color('#5c6375')
const _rockDarkBase = new Color('#464d60')
const _grassBase = new Color('#4f6c5a')
const _towerBase = new Color('#8c92a0')
const _blendColor = new Color()

/** Detailed spoked toothed brass gear using ExtrudeGeometry */
function createGearGeometry(outerR: number, toothCount: number, depth: number): ExtrudeGeometry {
  const innerR = outerR * 0.84
  const toothR = outerR
  const shape = new Shape()
  const step = (Math.PI * 2) / toothCount

  for (let i = 0; i < toothCount; i++) {
    const a0 = i * step
    const a1 = a0 + step * 0.22
    const a2 = a0 + step * 0.36
    const a3 = a0 + step * 0.64
    const a4 = a0 + step * 0.78
    const pts: [number, number][] = [
      [Math.cos(a0) * innerR, Math.sin(a0) * innerR],
      [Math.cos(a1) * innerR, Math.sin(a1) * innerR],
      [Math.cos(a2) * toothR, Math.sin(a2) * toothR],
      [Math.cos(a3) * toothR, Math.sin(a3) * toothR],
      [Math.cos(a4) * innerR, Math.sin(a4) * innerR],
    ]
    pts.forEach(([px, py], j) => {
      if (i === 0 && j === 0) shape.moveTo(px, py)
      else shape.lineTo(px, py)
    })
  }
  shape.closePath()

  const holeR = innerR * 0.42
  const ringR = innerR * 0.54
  for (let h = 0; h < 6; h++) {
    const ah0 = (h / 6) * Math.PI * 2 + 0.14
    const ah1 = ((h + 1) / 6) * Math.PI * 2 - 0.14
    const hole = new Path()
    hole.moveTo(Math.cos(ah0) * (holeR * 0.5), Math.sin(ah0) * (holeR * 0.5))
    hole.lineTo(Math.cos(ah0) * (ringR + 0.48), Math.sin(ah0) * (ringR + 0.48))
    hole.absarc(0, 0, ringR + 0.48, ah0, ah1, false)
    hole.lineTo(Math.cos(ah1) * (holeR * 0.5), Math.sin(ah1) * (holeR * 0.5))
    hole.absarc(0, 0, holeR * 0.5, ah1, ah0, true)
    shape.holes.push(hole)
  }

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.16,
    bevelSize: outerR * 0.018,
    bevelSegments: 2,
    curveSegments: 6,
  })
  geo.center()
  return geo
}

/** Hanging glowing ornate lantern suspended beneath floating rocks */
function HangingLantern({
  pos,
  chainLen,
  color,
  haloMat,
}: {
  pos: [number, number, number]
  chainLen: number
  color: string
  haloMat: SpriteMaterial
}) {
  return (
    <group position={pos}>
      <mesh position={[0, -chainLen / 2, 0]}>
        <cylinderGeometry args={[0.055, 0.055, chainLen, 5]} />
        <meshStandardMaterial color="#3c2f24" metalness={0.75} roughness={0.45} />
      </mesh>
      <group position={[0, -chainLen - 0.65, 0]}>
        <mesh position={[0, 0.55, 0]}>
          <coneGeometry args={[0.62, 0.42, 6]} />
          <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.45, 0.36, 1.05, 6]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.65} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.62, 0]}>
          <coneGeometry args={[0.38, 0.32, 6]} />
          <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.28} />
        </mesh>
        <sprite scale={[4.2, 4.2, 1]} material={haloMat} />
      </group>
    </group>
  )
}

/** Sculpted stacked-stone crag island inspired by the concept art */
function CragRockIslet({
  x,
  z,
  deckY,
  radius,
  rockDepth,
  isCentral,
  cobbleMap,
  stoneMap,
  haloMat,
  crystalMatRef,
}: {
  x: number
  z: number
  deckY: number
  radius: number
  rockDepth: number
  isCentral?: boolean
  cobbleMap: ReturnType<typeof getCobbleTexture>
  stoneMap: ReturnType<typeof getLimestoneTexture>
  haloMat: SpriteMaterial
  crystalMatRef: React.MutableRefObject<MeshStandardMaterial | null>
}) {
  const gearARef = useRef<Mesh>(null)
  const gearBRef = useRef<Mesh>(null)
  const gearCRef = useRef<Mesh>(null)
  const gearBigGeo = useMemo(() => (isCentral ? createGearGeometry(10.5, 18, 1.2) : null), [isCentral])
  const gearMedGeo = useMemo(() => (isCentral ? createGearGeometry(7.2, 14, 1.0) : null), [isCentral])
  const gearSmallGeo = useMemo(() => (isCentral ? createGearGeometry(4.6, 12, 0.8) : null), [isCentral])

  useEffect(
    () => () => {
      gearBigGeo?.dispose()
      gearMedGeo?.dispose()
      gearSmallGeo?.dispose()
    },
    [gearBigGeo, gearMedGeo, gearSmallGeo],
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (gearARef.current) gearARef.current.rotation.z += dt * 0.16
    if (gearBRef.current) gearBRef.current.rotation.z -= dt * 0.24
    if (gearCRef.current) gearCRef.current.rotation.z += dt * 0.34
  })

  const wallBlockCount = Math.max(18, Math.round(radius * 1.45))

  return (
    <group position={[x, deckY, z]}>
      {/* Warm richly textured cobbled deck */}
      <mesh position={[0, -0.45, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.01, 0.9, 32]} />
        <meshStandardMaterial map={cobbleMap} color="#c9b69a" roughness={0.86} metalness={0.04} />
      </mesh>
      {/* Thick stacked-stone bastion wall ring + projecting dark stone blocks */}
      <mesh position={[0, -1.75, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 1.03, radius * 0.94, 2.2, 26]} />
        <meshStandardMaterial map={stoneMap} color="#6b6154" roughness={0.94} />
      </mesh>
      {Array.from({ length: wallBlockCount }).map((_, i) => {
        const a = (i / wallBlockCount) * Math.PI * 2
        const jitter = Math.sin(i * 4.3) * 0.22
        const bx = Math.cos(a) * (radius * 1.0 + jitter * 0.5)
        const bz = Math.sin(a) * (radius * 1.0 + jitter * 0.5)
        const by = -1.3 - (i % 3) * 0.85
        const bw = 2.0 + (i % 2) * 0.65
        const bh = 1.2 + (i % 3) * 0.45
        return (
          <mesh key={`wallb-${i}`} position={[bx, by, bz]} rotation={[0, -a, jitter * 0.08]}>
            <boxGeometry args={[bw, bh, 1.8]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#5a5248' : '#453e36'} roughness={0.95} flatShading />
          </mesh>
        )
      })}
      {/* Lush deep emerald mossy stone edge lip tufts + draping ivy curtains */}
      {Array.from({ length: Math.round(radius * 0.95) }).map((_, i) => {
        const a = (i / Math.round(radius * 0.95)) * Math.PI * 2 + 0.12
        const mr = radius * 0.96
        const vineLen = 2.8 + (i % 4) * 1.8
        return (
          <group key={`moss-${i}`}>
            <mesh
              position={[Math.cos(a) * mr, 0.05, Math.sin(a) * mr]}
              scale={[1.65 + (i % 2) * 0.6, 0.48, 1.2]}
            >
              <dodecahedronGeometry args={[0.74, 0]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#276b3b' : '#3e8c45'} roughness={0.92} flatShading />
            </mesh>
            {i % 2 === 0 && (
              <group position={[Math.cos(a) * (radius * 1.03), -0.35, Math.sin(a) * (radius * 1.03)]} rotation={[0, -a + Math.PI / 2, 0]}>
                <mesh position={[0, -vineLen * 0.5, 0]} rotation={[0.04, 0, Math.sin(i) * 0.08]}>
                  <boxGeometry args={[0.72 + (i % 3) * 0.34, vineLen, 0.12]} />
                  <meshStandardMaterial color={i % 4 === 0 ? '#2a7542' : '#43964d'} roughness={0.9} />
                </mesh>
                <mesh position={[0, -vineLen - 0.55, 0.05]} rotation={[Math.PI, 0, 0]}>
                  <coneGeometry args={[0.36 + (i % 3) * 0.12, 1.15, 4]} />
                  <meshStandardMaterial color="#236438" roughness={0.92} />
                </mesh>
              </group>
            )}
          </group>
        )
      })}
      {/* Floating satellite rock shards drifting beneath island rims */}
      {Array.from({ length: isCentral ? 8 : 4 }).map((_, i) => {
        const a = (i / (isCentral ? 8 : 4)) * Math.PI * 2 + 0.4
        const sr = radius * (1.06 + (i % 2) * 0.16)
        const sy = -rockDepth * (0.28 + (i % 3) * 0.16)
        const sz = 0.95 + (i % 3) * 0.55
        return (
          <mesh key={`shard-${i}`} position={[Math.cos(a) * sr, sy, Math.sin(a) * sr]} rotation={[i * 0.7, i * 1.2, 0.3]} scale={[sz, sz * 1.35, sz]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#5c5348' : '#4a433c'} roughness={0.96} flatShading />
          </mesh>
        )
      })}
      {/* Ornate antique brass parapet posts & rail segments */}
      <mesh position={[0, 0.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 0.97, 0.1, 6, 40]} />
        <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.28} />
      </mesh>
      {Array.from({ length: Math.round(radius * 1.1) }).map((_, i) => {
        const a = (i / Math.round(radius * 1.1)) * Math.PI * 2
        return (
          <mesh key={`post-${i}`} position={[Math.cos(a) * radius * 0.97, 0.52, Math.sin(a) * radius * 0.97]}>
            <cylinderGeometry args={[0.1, 0.14, 1.0, 6]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.8} roughness={0.34} />
          </mesh>
        )
      })}

      {/* Sculpted terraced multi-tier crag clusters & hanging basalt spurs underneath */}
      <mesh position={[0, -rockDepth * 0.22 - 1.5, 0]} scale={[radius * 0.95, rockDepth * 0.3, radius * 0.92]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#675d52" roughness={0.97} flatShading />
      </mesh>
      <mesh position={[0, -rockDepth * 0.46 - 1.5, 0]} scale={[radius * 0.68, rockDepth * 0.28, radius * 0.64]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#514940" roughness={0.97} flatShading />
      </mesh>
      <mesh position={[0, -rockDepth * 0.72 - 1.3, 0]} scale={[radius * 0.36, rockDepth * 0.25, radius * 0.34]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3f3831" roughness={0.97} flatShading />
      </mesh>
      {/* Terraced radial shelf crags + tapered rock stalactite fins */}
      {Array.from({ length: isCentral ? 8 : 5 }).map((_, i) => {
        const a = (i / (isCentral ? 8 : 5)) * Math.PI * 2 + 0.22
        const rr = radius * (0.6 + (i % 2) * 0.16)
        const h = rockDepth * (0.34 + (i % 3) * 0.14)
        return (
          <group key={`tcrag-${i}`} position={[Math.cos(a) * rr, -h * 0.38 - 1.4, Math.sin(a) * rr]} rotation={[0, -a, 0]}>
            <mesh scale={[radius * 0.24, h * 0.46, radius * 0.28]} castShadow>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#6e6356' : '#574e44'} roughness={0.97} flatShading />
            </mesh>
            <mesh position={[0, -h * 0.56, 0]} rotation={[Math.PI, i * 0.6, 0]}>
              <coneGeometry args={[radius * 0.14, h * 0.55, 6]} />
              <meshStandardMaterial color="#423b33" roughness={0.97} flatShading />
            </mesh>
          </group>
        )
      })}

      {/* Central Citadel monumental antique-brass turbine belly & huge interlocking clockwork gears */}
      {isCentral && gearBigGeo && gearMedGeo && gearSmallGeo && (
        <group position={[0, -10.5, 2.2]}>
          {/* Heavy bronze under-chassis drum & stepped turbine keel */}
          <mesh position={[0, -3.2, -2.0]} castShadow>
            <cylinderGeometry args={[radius * 0.58, radius * 0.38, 7.2, 16]} />
            <meshStandardMaterial color="#59401f" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[0, -6.9, -2.0]}>
            <cylinderGeometry args={[radius * 0.4, radius * 0.18, 3.8, 16]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.1, -2.0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius * 0.6, 0.65, 8, 28]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.24} />
          </mesh>
          {/* Massive side-mounted clockwork gear wheels matching concept art! */}
          <mesh ref={gearARef} geometry={gearBigGeo} position={[-12.8, -1.6, 5.2]} rotation={[0.08, 0.24, 0]}>
            <meshStandardMaterial color="#b07c2e" metalness={0.86} roughness={0.28} />
          </mesh>
          <mesh ref={gearBRef} geometry={gearMedGeo} position={[12.5, -2.4, 4.8]} rotation={[0.05, -0.22, 0]}>
            <meshStandardMaterial color="#c48a34" metalness={0.88} roughness={0.24} />
          </mesh>
          <mesh ref={gearCRef} geometry={gearSmallGeo} position={[8.8, -5.8, 6.2]} rotation={[0.06, -0.18, 0]}>
            <meshStandardMaterial color={skyPalette.copper} metalness={0.82} roughness={0.3} />
          </mesh>
          {/* Glowing belly clockwork medallion */}
          <mesh position={[0, -2.8, 5.5]}>
            <torusGeometry args={[3.2, 0.36, 8, 24]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, -2.8, 5.38]}>
            <circleGeometry args={[3.0, 24]} />
            <meshStandardMaterial
              color="#fff0c4"
              emissive="#ffbe4f"
              emissiveIntensity={0.85}
              roughness={0.3}
            />
          </mesh>
        </group>
      )}

      {/* Glowing dangling Arcane Crystals underneath */}
      {[
        [0, -rockDepth - 1.2, 0, 1.05, 3.6],
        [radius * 0.44, -rockDepth * 0.62 - 1.2, radius * 0.3, 0.62, 2.5],
        [-radius * 0.46, -rockDepth * 0.64 - 1.2, -radius * 0.22, 0.65, 2.6],
      ].map(([cx, cy, cz, cr, ch], idx) => (
        <mesh
          key={`crys-${idx}`}
          position={[cx, cy, cz]}
          rotation={[Math.PI, idx * 0.85, 0.1 * (idx - 1)]}
          scale={[1, ch / cr, 1]}
        >
          <octahedronGeometry args={[cr, 0]} />
          <meshStandardMaterial
            ref={idx === 0 && isCentral ? crystalMatRef : undefined}
            color={idx === 1 ? skyPalette.crystalViolet : skyPalette.crystalCyan}
            emissive={idx === 1 ? skyPalette.crystalViolet : skyPalette.crystalCyan}
            emissiveIntensity={0.95}
            roughness={0.18}
            metalness={0.22}
          />
        </mesh>
      ))}

      {/* Ornate Hanging Lantern Chains underneath flanking edges */}
      <HangingLantern
        pos={[radius * 0.56, -rockDepth * 0.42, radius * 0.5]}
        chainLen={isCentral ? 5.6 : 4.2}
        color="#a78bfa"
        haloMat={haloMat}
      />
      <HangingLantern
        pos={[-radius * 0.52, -rockDepth * 0.44, radius * 0.48]}
        chainLen={isCentral ? 6.2 : 3.8}
        color="#38bdf8"
        haloMat={haloMat}
      />
    </group>
  )
}

/** Graceful curved arched brass footbridge linking central citadel to flanking crags */
function ArchedBrassFootbridge({ bridge }: { bridge: ArchedFootbridge }) {
  const { curve, deckPts, railL, railR } = useMemo(() => {
    const a = new Vector3(...bridge.from)
    const b = new Vector3(...bridge.to)
    const mid = new Vector3().addVectors(a, b).multiplyScalar(0.5)
    mid.y += bridge.archHeight
    const c = new CatmullRomCurve3([a, mid, b])
    const pts = c.getPoints(10)
    const dir = new Vector3().subVectors(b, a).normalize()
    const perp = new Vector3(-dir.z, 0, dir.x)
    const halfW = bridge.width * 0.48
    const lPts = c.getPoints(16).map((p) => new Vector3(p.x + perp.x * halfW, p.y + 0.95, p.z + perp.z * halfW))
    const rPts = c.getPoints(16).map((p) => new Vector3(p.x - perp.x * halfW, p.y + 0.95, p.z - perp.z * halfW))
    return {
      curve: c,
      deckPts: pts,
      railL: new CatmullRomCurve3(lPts),
      railR: new CatmullRomCurve3(rPts),
    }
  }, [bridge])

  const spanRotY = Math.atan2(bridge.to[0] - bridge.from[0], bridge.to[2] - bridge.from[2])

  return (
    <group>
      {/* Curved underside brass arch truss */}
      <mesh>
        <tubeGeometry args={[curve, 20, 0.34, 8, false]} />
        <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.28} />
      </mesh>
      {/* Timber/stone arched deck slabs */}
      {deckPts.slice(0, -1).map((p, i) => {
        const next = deckPts[i + 1]
        const mid = new Vector3().addVectors(p, next).multiplyScalar(0.5)
        const segLen = p.distanceTo(next) + 0.14
        const pitch = -Math.atan2(next.y - p.y, Math.hypot(next.x - p.x, next.z - p.z))
        return (
          <group key={i} position={[mid.x, mid.y + 0.25, mid.z]} rotation={[0, spanRotY, 0]}>
            <mesh rotation={[pitch, 0, 0]} receiveShadow>
              <boxGeometry args={[bridge.width, 0.32, segLen]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#7a5436' : '#6b492e'} roughness={0.78} />
            </mesh>
          </group>
        )
      })}
      {/* Sweeping brass curved railings */}
      <mesh>
        <tubeGeometry args={[railL, 18, 0.08, 6, false]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh>
        <tubeGeometry args={[railR, 18, 0.08, 6, false]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  )
}

/** Grand sweeping curved multi-arch stone aqueduct wrapping behind the entire city! */
function GrandCurvedViaduct({
  stoneMap,
  haloMat,
  glowStripMat,
}: {
  stoneMap: ReturnType<typeof getLimestoneTexture>
  haloMat: SpriteMaterial
  glowStripMat: MeshStandardMaterial
}) {
  const segCount = 26
  const startAng = Math.PI * 0.94 // West Forge side
  const endAng = Math.PI * 2.06 // East Orrery side
  const yDeck = 3.2

  return (
    <group>
      {Array.from({ length: segCount }).map((_, i) => {
        const a0 = startAng + (i / segCount) * (endAng - startAng)
        const a1 = startAng + ((i + 1) / segCount) * (endAng - startAng)
        const aMid = (a0 + a1) * 0.5
        const r = VIADUCT_RING_RADIUS
        const px = Math.cos(aMid) * r
        const pz = Math.sin(aMid) * r
        const segLen = 2 * r * Math.sin((a1 - a0) * 0.5) + 0.55
        const rotY = -aMid + Math.PI / 2

        return (
          <group key={`vseg-${i}`} position={[px, yDeck, pz]} rotation={[0, rotY, 0]}>
            {/* Curved aqueduct stone deck */}
            <mesh position={[0, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[segLen, 0.95, 4.4]} />
              <meshStandardMaterial map={stoneMap} color="#8a7c69" roughness={0.9} />
            </mesh>
            {/* Glowing warm golden cornice rim strip along front & back edges */}
            {[-2.24, 2.24].map((ez) => (
              <mesh key={ez} position={[0, -0.02, ez]} material={glowStripMat}>
                <boxGeometry args={[segLen, 0.24, 0.16]} />
              </mesh>
            ))}
            {/* Stone parapet walls */}
            {[-2.02, 2.02].map((pzSide) => (
              <mesh key={pzSide} position={[0, 0.78, pzSide]}>
                <boxGeometry args={[segLen, 0.72, 0.34]} />
                <meshStandardMaterial color="#6f6457" roughness={0.92} />
              </mesh>
            ))}
            {/* Underside stone arch tucked cleanly beneath the flat aqueduct deck */}
            <mesh position={[0, -3.9, 0]} rotation={[0, 0, 0]}>
              <torusGeometry args={[segLen * 0.36, 0.52, 6, 12, Math.PI]} />
              <meshStandardMaterial map={stoneMap} color="#8a7f70" roughness={0.92} />
            </mesh>
            {/* Tapered masonry pier extending into clouds */}
            <mesh position={[segLen * 0.48, -6.4, 0]}>
              <boxGeometry args={[1.65, 12.2, 4.1]} />
              <meshStandardMaterial map={stoneMap} color="#766d60" roughness={0.94} />
            </mesh>
            {/* Warm vintage streetlamp every 2nd arch */}
            {i % 2 === 1 && (
              <group position={[0, 1.15, 2.0]}>
                <mesh position={[0, 1.15, 0]}>
                  <cylinderGeometry args={[0.07, 0.11, 2.3, 6]} />
                  <meshStandardMaterial color={skyPalette.brassDark} metalness={0.82} roughness={0.32} />
                </mesh>
                <mesh position={[0, 2.42, 0]}>
                  <sphereGeometry args={[0.28, 8, 8]} />
                  <meshStandardMaterial
                    color="#fff2c2"
                    emissive={skyPalette.lanternGold}
                    emissiveIntensity={1.75}
                  />
                </mesh>
                <sprite position={[0, 2.42, 0]} scale={[4.4, 4.4, 1]} material={haloMat} />
              </group>
            )}
          </group>
        )
      })}
    </group>
  )
}

/** Articulated linked iron anchor chains looping beneath the central citadel to flanking crags */
function HangingUnderChains() {
  const chainData = useMemo(() => {
    const curves = [
      new CatmullRomCurve3([new Vector3(-28.0, -6.2, 5.8), new Vector3(-36.5, -14.2, 6.4), new Vector3(-45.5, -5.2, 6.8)]),
      new CatmullRomCurve3([new Vector3(-27.2, -8.4, 2.2), new Vector3(-36.5, -17.2, 3.2), new Vector3(-46.2, -7.0, 4.4)]),
      new CatmullRomCurve3([new Vector3(28.0, -6.2, 3.8), new Vector3(36.5, -13.8, 3.9), new Vector3(45.5, -5.2, 3.6)]),
      new CatmullRomCurve3([new Vector3(27.2, -8.4, 1.2), new Vector3(36.5, -16.6, 1.6), new Vector3(46.2, -6.8, 1.9)]),
    ]
    const upAxis = new Vector3(0, 1, 0)
    const tmpQ = new Quaternion()
    const twistQ = new Quaternion()
    const tmpEuler = new Euler()
    return curves.map((c) => {
      const length = c.getLength()
      const linkCount = Math.max(26, Math.round(length / 0.68))
      const links: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = []
      for (let i = 0; i <= linkCount; i++) {
        const u = i / linkCount
        const pt = c.getPointAt(u)
        const tan = c.getTangentAt(u).normalize()
        tmpQ.setFromUnitVectors(upAxis, tan)
        twistQ.setFromAxisAngle(upAxis, i % 2 === 0 ? 0 : Math.PI / 2)
        tmpQ.multiply(twistQ)
        tmpEuler.setFromQuaternion(tmpQ)
        links.push({
          pos: [pt.x, pt.y, pt.z],
          rot: [tmpEuler.x, tmpEuler.y, tmpEuler.z],
        })
      }
      return {
        links,
        start: c.getPoint(0).toArray() as [number, number, number],
        end: c.getPoint(1).toArray() as [number, number, number],
      }
    })
  }, [])

  return (
    <group>
      {chainData.map((ch, ci) => (
        <group key={`uch-${ci}`}>
          {ch.links.map((lk, li) => (
            <mesh key={`lk-${li}`} position={lk.pos} rotation={lk.rot} scale={[0.78, 1.22, 1.0]}>
              <torusGeometry args={[0.42, 0.13, 6, 12]} />
              <meshStandardMaterial color={li % 4 === 0 ? '#574636' : '#352a22'} metalness={0.84} roughness={0.38} />
            </mesh>
          ))}
          {[ch.start, ch.end].map((ep, ei) => (
            <mesh key={`shk-${ei}`} position={ep}>
              <octahedronGeometry args={[0.62, 0]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.28} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** Distant floating sky-islets for deep horizon scale & parallax */
const DISTANT_ISLETS: Array<{
  pos: [number, number, number]
  r: number
  d: number
  spire?: boolean
  windmill?: boolean
}> = [
  { pos: [-126, 15, -92], r: 12, d: 21, spire: true, windmill: true },
  { pos: [118, 19, -86], r: 13, d: 23, spire: true },
  { pos: [-124, -2, 36], r: 10, d: 15, windmill: true },
  { pos: [122, 5, 32], r: 12, d: 19, spire: true },
  { pos: [34, 28, -128], r: 16, d: 28, spire: true, windmill: true },
]

function SkyWaterfall({
  pos,
  rotY,
  width,
  height,
  tex,
}: {
  pos: [number, number, number]
  rotY: number
  width: number
  height: number
  tex: ReturnType<typeof getWaterfallTexture>
}) {
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.15, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, 1.8]} />
        <meshBasicMaterial map={tex} color="#d6f4ff" transparent opacity={0.78} depthWrite={false} />
      </mesh>
      <mesh position={[0, -height * 0.5, 0.95]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={tex} color="#b8ebff" transparent opacity={0.6} side={2} depthWrite={false} />
      </mesh>
    </group>
  )
}

export function FloatingCitadel() {
  const cobbleMap = useMemo(() => getCobbleTexture(), [])
  const stoneMap = useMemo(() => getLimestoneTexture(), [])
  const fallTex = useMemo(() => getWaterfallTexture(), [])
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])
  const crystalMatRef = useRef<MeshStandardMaterial | null>(null)
  const bgGroupRef = useRef<Group>(null)
  const windmillRefs = useRef<(Group | null)[]>([])

  const bridgeHaloMat = useMemo(
    () =>
      new SpriteMaterial({
        map: glowTex,
        color: '#ffcb6e',
        transparent: true,
        opacity: 0.14,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [glowTex],
  )

  const glowStripMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#9e8253',
        emissive: '#ffb84d',
        emissiveIntensity: 0.08,
        roughness: 0.35,
        metalness: 0.65,
      }),
    [],
  )

  const distMats = useMemo(
    () => ({
      rock: new MeshStandardMaterial({ color: '#5c6375', roughness: 0.96, flatShading: true }),
      rockDark: new MeshStandardMaterial({ color: '#464d60', roughness: 0.96, flatShading: true }),
      grass: new MeshStandardMaterial({ color: '#4f6c5a', roughness: 0.94, flatShading: true }),
      tower: new MeshStandardMaterial({ map: stoneMap, color: '#8c92a0', roughness: 0.86 }),
    }),
    [stoneMap],
  )

  useEffect(
    () => () => {
      distMats.rock.dispose()
      distMats.rockDark.dispose()
      distMats.grass.dispose()
      distMats.tower.dispose()
      bridgeHaloMat.dispose()
      glowStripMat.dispose()
    },
    [distMats, bridgeHaloMat, glowStripMat],
  )

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const mood = useSkyForgeStore.getState().mood
    const cfg = MOOD_CONFIG[mood]
    const k = Math.min(1, dt * 3.8)
    fallTex.offset.y = (clock.elapsedTime * 0.65) % 1

    if (crystalMatRef.current) {
      crystalMatRef.current.emissiveIntensity =
        (0.55 + cfg.stardustAlpha * 1.45) * (0.9 + Math.sin(clock.elapsedTime * 2.2) * 0.1)
    }

    const hazeMix = mood === 'night' ? 0.56 : mood === 'sunset' ? 0.44 : 0.36
    _hazeTarget.set(cfg.skyHorizon)
    _blendColor.copy(_rockBase).lerp(_hazeTarget, hazeMix)
    distMats.rock.color.lerp(_blendColor, k)
    _blendColor.copy(_rockDarkBase).lerp(_hazeTarget, hazeMix + 0.06)
    distMats.rockDark.color.lerp(_blendColor, k)
    _blendColor.copy(_grassBase).lerp(_hazeTarget, hazeMix)
    distMats.grass.color.lerp(_blendColor, k)
    _blendColor.copy(_towerBase).lerp(_hazeTarget, hazeMix * 0.85)
    distMats.tower.color.lerp(_blendColor, k)

    const haloTarget = mood === 'night' ? 0.88 : mood === 'sunset' ? 0.56 : 0.12
    bridgeHaloMat.opacity += (haloTarget - bridgeHaloMat.opacity) * k

    const stripTarget = mood === 'night' ? 2.2 : mood === 'sunset' ? 1.15 : 0.05
    glowStripMat.emissiveIntensity += (stripTarget - glowStripMat.emissiveIntensity) * k

    if (bgGroupRef.current) {
      bgGroupRef.current.children.forEach((child, idx) => {
        child.position.y = DISTANT_ISLETS[idx].pos[1] + Math.sin(clock.elapsedTime * 0.28 + idx * 1.4) * 0.9
      })
    }
    windmillRefs.current.forEach((wm, i) => {
      if (wm) wm.rotation.z += dt * (0.65 + (i % 2) * 0.22)
    })
  })

  const separateIslets = SKY_DISTRICTS.filter((d) => !d.onCentral)

  return (
    <group>
      {/* Grand Central Citadel Rock holding Clocktower, Conservatory & Observatory */}
      <CragRockIslet
        x={0}
        z={0}
        deckY={0}
        radius={CENTRAL_ROCK_RADIUS}
        rockDepth={CENTRAL_ROCK_DEPTH}
        isCentral
        cobbleMap={cobbleMap}
        stoneMap={stoneMap}
        haloMat={bridgeHaloMat}
        crystalMatRef={crystalMatRef}
      />

      {/* Separate flanking crag islands: West Forge, East Orrery, South Arcade Station */}
      {separateIslets.map((d) => (
        <CragRockIslet
          key={d.id}
          x={d.position[0]}
          z={d.position[1]}
          deckY={d.deckY}
          radius={d.radius}
          rockDepth={d.rockDepth}
          cobbleMap={cobbleMap}
          stoneMap={stoneMap}
          haloMat={bridgeHaloMat}
          crystalMatRef={crystalMatRef}
        />
      ))}

      {/* Forward Gateway Balcony Apron */}
      <CragRockIslet
        x={SOUTH_PLAZA_POS[0]}
        z={SOUTH_PLAZA_POS[1]}
        deckY={SOUTH_PLAZA_DECK_Y}
        radius={SOUTH_PLAZA_RADIUS}
        rockDepth={10}
        cobbleMap={cobbleMap}
        stoneMap={stoneMap}
        haloMat={bridgeHaloMat}
        crystalMatRef={crystalMatRef}
      />

      {/* Cascading Sky-Waterfalls spilling off the crag flanks */}
      <SkyWaterfall pos={[-19.5, -0.45, 18.2]} rotY={-0.65} width={3.2} height={32} tex={fallTex} />
      <SkyWaterfall pos={[20.5, -0.45, 15.8]} rotY={0.72} width={2.8} height={30} tex={fallTex} />

      {/* Grand curved multi-arch stone aqueduct ring wrapping behind the entire city */}
      <GrandCurvedViaduct stoneMap={stoneMap} haloMat={bridgeHaloMat} glowStripMat={glowStripMat} />

      {/* Ornate arched brass truss footbridges linking the crags */}
      {ARCHED_FOOTBRIDGES.map((b, i) => (
        <ArchedBrassFootbridge key={i} bridge={b} />
      ))}

      {/* Dramatic catenary under-island iron chains */}
      <HangingUnderChains />

      {/* Distant atmospheric silhouette islets with windmills & twinkling lantern windows */}
      <group ref={bgGroupRef}>
        {DISTANT_ISLETS.map((isl, idx) => (
          <group key={idx} position={isl.pos}>
            <mesh position={[0, -isl.d * 0.24, 0]} scale={[isl.r * 0.92, isl.d * 0.42, isl.r * 0.88]} material={distMats.rock}>
              <dodecahedronGeometry args={[1, 0]} />
            </mesh>
            <mesh position={[isl.r * 0.34, -isl.d * 0.4, -isl.r * 0.16]} scale={[isl.r * 0.56, isl.d * 0.34, isl.r * 0.52]} material={distMats.rockDark}>
              <dodecahedronGeometry args={[1, 0]} />
            </mesh>
            <mesh position={[-isl.r * 0.32, -isl.d * 0.38, isl.r * 0.2]} scale={[isl.r * 0.5, isl.d * 0.32, isl.r * 0.48]} material={distMats.rock}>
              <dodecahedronGeometry args={[1, 0]} />
            </mesh>
            <mesh position={[0, -isl.d * 0.58, 0]} scale={[isl.r * 1.15, 2.2, isl.r * 1.0]}>
              <sphereGeometry args={[1, 12, 8]} />
              <meshBasicMaterial color="#d8e4f5" transparent opacity={0.14} depthWrite={false} />
            </mesh>
            <mesh position={[0, 0.35, 0]} material={distMats.grass}>
              <cylinderGeometry args={[isl.r * 0.94, isl.r * 1.02, 1.4, 9]} />
            </mesh>
            {isl.spire && (
              <>
                <mesh position={[0, 4.6, 0]} material={distMats.tower}>
                  <boxGeometry args={[isl.r * 0.38, 8.2, isl.r * 0.38]} />
                </mesh>
                <mesh position={[0, 10.6, 0]}>
                  <coneGeometry args={[isl.r * 0.32, 4.8, 6]} />
                  <meshStandardMaterial color={skyPalette.verdigrisDark} roughness={0.55} />
                </mesh>
                <mesh position={[0, 5.2, isl.r * 0.2]}>
                  <planeGeometry args={[0.9, 1.4]} />
                  <meshBasicMaterial color="#ffca70" />
                </mesh>
                <sprite position={[0, 5.2, isl.r * 0.24]} scale={[5.2, 5.2, 1]} material={bridgeHaloMat} />
              </>
            )}
            {isl.windmill && (
              <group position={[isl.r * 0.44, 2.4, isl.r * 0.28]}>
                <mesh>
                  <cylinderGeometry args={[0.55, 0.9, 3.8, 6]} />
                  <meshStandardMaterial color="#7f776c" roughness={0.86} />
                </mesh>
                <group
                  ref={(el) => {
                    windmillRefs.current[idx] = el
                  }}
                  position={[0, 1.2, 0.72]}
                >
                  {[0, Math.PI / 2].map((rz, k) => (
                    <mesh key={k} rotation={[0, 0, rz]}>
                      <boxGeometry args={[5.2, 0.48, 0.12]} />
                      <meshStandardMaterial color="#dfd4bd" roughness={0.78} />
                    </mesh>
                  ))}
                </group>
              </group>
            )}
          </group>
        ))}
      </group>
    </group>
  )
}
