import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  type Group,
  InstancedMesh,
  Object3D,
  TubeGeometry,
  Vector3,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { districts } from '../districtLayout'
import { LAGOON_CENTER, LAGOON_RX, LAGOON_RZ, LAGOON_Y, SPAWN_POINT } from '../islandConfig'
import { SUMMIT_CHUTE_POINTS, getIceChuteDistance, getLagoonMask, getSummitChuteProgress } from '../iceZones'
import { MELTWATER_CURVE, getGroundColor, getMeltwaterDistance, getTerrainHeight, getTrailDistance } from '../terrainHeight'
import { ice } from '../palette'
import { BASE_RADIUS, OCEAN_RADIUS, OCEAN_Y, SCALE, Y_SCALE, miniToWorldCoords, terrainY } from './previewConfig'

const _dummy = new Object3D()
const _color = new Color()

function hash(n: number): number {
  return ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1
}

const MINI_ICEBERGS: { x: number; z: number; rx: number; rz: number; h: number; rot: number; phase: number }[] = [
  { x: -1.24, z: 0.56, rx: 0.082, rz: 0.064, h: 0.056, rot: 0.4, phase: 0.2 },
  { x: 1.24, z: -0.58, rx: 0.088, rz: 0.068, h: 0.06, rot: 1.3, phase: 1.7 },
  { x: -0.84, z: -1.06, rx: 0.074, rz: 0.058, h: 0.05, rot: 2.1, phase: 3.1 },
  { x: 0.92, z: 0.98, rx: 0.072, rz: 0.054, h: 0.05, rot: -0.7, phase: 4.5 },
]

const CHUTE_PATH: [number, number][] = [
  [54, 72],
  [44, 48],
  [30, 26],
  [18, 8],
]

function buildTubeAlongTerrain(points: [number, number][], radius: number, extraY = 0.01): TubeGeometry {
  const vecs = points.map(([wx, wz]) => new Vector3(wx * SCALE, terrainY(wx, wz) + extraY, wz * SCALE))
  const curve = new CatmullRomCurve3(vecs)
  const geo = new TubeGeometry(curve, 24, radius, 6, false)
  geo.scale(1, 0.28, 1)
  return geo
}

/**
 * Beveled obsidian-basalt & brushed-brass collector pedestal + real Southern Ocean
 * outer ring, drifting tabular icebergs, and breaching humpback whale.
 */
function CollectorOceanAndIcebergs() {
  const bergRefs = useRef<(Group | null)[]>([])
  const whaleRef = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    for (let i = 0; i < MINI_ICEBERGS.length; i++) {
      const g = bergRefs.current[i]
      const b = MINI_ICEBERGS[i]
      if (!g) continue
      g.position.y = OCEAN_Y + Math.sin(t * 1.1 + b.phase) * 0.004
      g.rotation.z = Math.sin(t * 0.7 + b.phase) * 0.04
    }
    if (whaleRef.current) {
      const angle = t * 0.24
      const rx = 1.34
      const rz = 1.26
      const arc = Math.max(0, Math.sin(t * 0.75))
      whaleRef.current.position.set(Math.cos(angle) * rx, OCEAN_Y - 0.004 + arc * 0.036, Math.sin(angle) * rz)
      whaleRef.current.rotation.y = -angle
      whaleRef.current.rotation.x = -Math.cos(t * 0.75) * 0.35
    }
  })

  return (
    <group>
      {/* Heavy beveled obsidian-basalt snow-globe pedestal base */}
      <mesh position={[0, -0.072, 0]}>
        <cylinderGeometry args={[BASE_RADIUS * 0.99, BASE_RADIUS * 1.03, 0.13, 72]} />
        <meshStandardMaterial color="#111827" roughness={0.58} metalness={0.28} />
      </mesh>
      {/* Brushed-brass collector trim ring at the rim */}
      <mesh position={[0, -0.008, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BASE_RADIUS * 0.985, 0.02, 12, 72]} />
        <meshStandardMaterial color={ice.brass} metalness={0.85} roughness={0.24} />
      </mesh>
      <mesh position={[0, -0.112, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BASE_RADIUS * 1.015, 0.009, 10, 72]} />
        <meshStandardMaterial color="#9a7230" metalness={0.8} roughness={0.32} />
      </mesh>

      {/* Rich polar cobalt ocean surface (high roughness prevents studio glare blobs) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, OCEAN_Y, 0]}>
        <circleGeometry args={[OCEAN_RADIUS, 64]} />
        <meshStandardMaterial color="#134578" roughness={0.92} metalness={0} />
      </mesh>

      {/* Tabular Antarctic icebergs */}
      {MINI_ICEBERGS.map((b, i) => (
        <group
          key={i}
          ref={(el) => {
            bergRefs.current[i] = el
          }}
          position={[b.x, OCEAN_Y, b.z]}
          rotation={[0, b.rot, 0]}
        >
          <mesh scale={[b.rx, b.h, b.rz]}>
            <cylinderGeometry args={[0.85, 1.05, 1, 6]} />
            <meshStandardMaterial color={ice.lagoonIce} roughness={0.48} />
          </mesh>
          <mesh position={[0, b.h * 0.45, 0]} scale={[b.rx * 0.92, b.h * 0.28, b.rz * 0.92]}>
            <cylinderGeometry args={[0.82, 0.9, 1, 6]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Breaching Polar Humpback Whale */}
      <group ref={whaleRef} position={[1.28, OCEAN_Y, 0]}>
        <mesh scale={[0.024, 0.017, 0.058]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color="#2a5182" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.005, -0.055]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.048, 0.006, 0.02]} />
          <meshStandardMaterial color="#3b689e" roughness={0.48} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Exact Ice Island heightfield & Fiordland vertex colors mapped cleanly into the snow-globe
 * with strictly counter-clockwise (+Y normals) radial mesh winding.
 */
function SculptedTerrainMesh() {
  const geometry = useMemo(() => {
    const rings = 56
    const segs = 96
    const maxR = OCEAN_RADIUS * 0.985
    const vertexCount = (rings + 1) * (segs + 1)
    const positions = new Float32Array(vertexCount * 3)
    const colors = new Float32Array(vertexCount * 3)
    const indices: number[] = []
    const col = new Color()
    const snowLift = new Color('#eef6ff')
    const frostRim = new Color('#5eead4')

    for (let ir = 0; ir <= rings; ir++) {
      const rFrac = Math.pow(ir / rings, 0.92)
      const r = rFrac * maxR
      for (let is = 0; is <= segs; is++) {
        const angle = (is / segs) * Math.PI * 2
        const px = Math.cos(angle) * r
        const pz = Math.sin(angle) * r
        const [wx, wz] = miniToWorldCoords(px, pz)
        const rawH = getTerrainHeight(wx, wz)

        const rimTaper = r > 1.35 ? Math.max(0, 1 - (r - 1.35) / (maxR - 1.35)) : 1
        const effectiveH = rawH * rimTaper
        const y = effectiveH <= 0.14 ? -0.012 : Math.max(-0.003, effectiveH * Y_SCALE)

        const idx = ir * (segs + 1) + is
        positions[idx * 3] = px
        positions[idx * 3 + 1] = y
        positions[idx * 3 + 2] = pz

        col.copy(getGroundColor(wx, wz, rawH))
        if (rawH > 1.8) {
          const ridgeLift = Math.min(0.32, (rawH - 1.8) * 0.01)
          col.lerp(snowLift, 0.24 + ridgeLift)
        } else if (rawH > 0.2 && rawH <= 1.8) {
          col.lerp(frostRim, 0.28)
        }
        colors[idx * 3] = col.r
        colors[idx * 3 + 1] = col.g
        colors[idx * 3 + 2] = col.b
      }
    }

    // Counter-clockwise winding from +Y: (a, d, b) and (d, c, b)
    for (let ir = 0; ir < rings; ir++) {
      for (let is = 0; is < segs; is++) {
        const a = ir * (segs + 1) + is
        const b = (ir + 1) * (segs + 1) + is
        const c = (ir + 1) * (segs + 1) + is + 1
        const d = ir * (segs + 1) + is + 1
        indices.push(a, d, b, d, c, b)
      }
    }

    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
  }, [])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors roughness={0.72} metalness={0.04} />
    </mesh>
  )
}

/**
 * Real Frozen Lagoon, Meltwater stream + timber bridge, Chalet Belly-Slide chute,
 * Summit Glacier Express chute, and slalom markers at exact world positions.
 */
function WaterAndIceFeatures() {
  const meltGeo = useMemo(() => {
    const pts = MELTWATER_CURVE.getSpacedPoints(22).map((p) => [p.x, p.z] as [number, number])
    return buildTubeAlongTerrain(pts, 0.017, 0.008)
  }, [])

  const chaletChuteGeo = useMemo(() => buildTubeAlongTerrain(CHUTE_PATH, 0.02, 0.008), [])
  const summitChuteGeo = useMemo(() => buildTubeAlongTerrain(SUMMIT_CHUTE_POINTS, 0.022, 0.008), [])

  useEffect(() => {
    return () => {
      meltGeo.dispose()
      chaletChuteGeo.dispose()
      summitChuteGeo.dispose()
    }
  }, [meltGeo, chaletChuteGeo, summitChuteGeo])

  const bridgeMid = useMemo(() => MELTWATER_CURVE.getPoint(0.56), [])
  const bridgeY = terrainY(bridgeMid.x, bridgeMid.z) + 0.014

  const slalomGates = useMemo(() => {
    const gates: { x: number; z: number; rot: number; col: string }[] = []
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 1.4 - 0.5
      const gx = LAGOON_CENTER[0] + Math.cos(a) * (LAGOON_RX * 0.54)
      const gz = LAGOON_CENTER[1] + Math.sin(a) * (LAGOON_RZ * 0.54)
      gates.push({
        x: gx * SCALE,
        z: gz * SCALE,
        rot: -a + Math.PI / 2,
        col: i % 2 === 0 ? ice.auroraCyan : ice.warmHearth,
      })
    }
    return gates
  }, [])

  return (
    <group>
      {/* Frozen Lagoon cyan mirror-ice sheet */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[LAGOON_CENTER[0] * SCALE, LAGOON_Y * Y_SCALE + 0.006, LAGOON_CENTER[1] * SCALE]}
        scale={[LAGOON_RX * SCALE * 0.96, LAGOON_RZ * SCALE * 0.96, 1]}
      >
        <circleGeometry args={[1, 40]} />
        <meshStandardMaterial
          color="#7dd3fc"
          emissive="#14b8a6"
          emissiveIntensity={0.36}
          roughness={0.36}
          metalness={0.14}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[LAGOON_CENTER[0] * SCALE, LAGOON_Y * Y_SCALE + 0.015, LAGOON_CENTER[1] * SCALE]}
        scale={[LAGOON_RX * SCALE * 0.85, LAGOON_RZ * SCALE * 0.85, 1]}
        renderOrder={3}
      >
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#5eead4" transparent opacity={0.16} depthWrite={false} />
      </mesh>

      {/* Meltwater stream ribbon + timber boardwalk bridge */}
      <mesh geometry={meltGeo}>
        <meshStandardMaterial color={ice.meltwater} emissive={ice.meltwaterEdge} emissiveIntensity={0.44} roughness={0.35} />
      </mesh>
      <mesh position={[bridgeMid.x * SCALE, bridgeY, bridgeMid.z * SCALE]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.064, 0.014, 0.034]} />
        <meshStandardMaterial color={ice.timberWarm} roughness={0.85} />
      </mesh>

      {/* Chalet Belly-Slide & Summit Glacier Express chutes */}
      <mesh geometry={chaletChuteGeo}>
        <meshStandardMaterial color={ice.lagoonIce} emissive={ice.auroraEmerald} emissiveIntensity={0.34} roughness={0.35} />
      </mesh>
      <mesh geometry={summitChuteGeo}>
        <meshStandardMaterial color={ice.glacierIce} emissive={ice.auroraCyan} emissiveIntensity={0.38} roughness={0.35} />
      </mesh>

      {/* Glowing lagoon slalom markers */}
      {slalomGates.map((g, i) => (
        <mesh key={i} position={[g.x, LAGOON_Y * Y_SCALE + 0.018, g.z]} rotation={[0, g.rot, 0]}>
          <torusGeometry args={[0.034, 0.006, 6, 14, Math.PI]} />
          <meshStandardMaterial color={g.col} emissive={g.col} emissiveIntensity={1.6} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Multi-tiered snow-flocked sub-alpine pines, silver snow beeches, golden tussocks,
 * and basalt moraine boulders scattered authentically across the real biomes.
 */
function MiniArcticFoliage() {
  const trunkRef = useRef<InstancedMesh>(null)
  const tier1Ref = useRef<InstancedMesh>(null)
  const tier2Ref = useRef<InstancedMesh>(null)
  const snow1Ref = useRef<InstancedMesh>(null)
  const snow2Ref = useRef<InstancedMesh>(null)
  const beechRef = useRef<InstancedMesh>(null)
  const tussockRef = useRef<InstancedMesh>(null)
  const boulderRef = useRef<InstancedMesh>(null)

  const { pines, beeches, tussocks, boulders } = useMemo(() => {
    const pinePts: { x: number; y: number; z: number; s: number; rot: number }[] = []
    const beechPts: { x: number; y: number; z: number; s: number; tint: string }[] = []
    const tussockPts: { x: number; y: number; z: number; s: number; tint: string }[] = []
    const boulderPts: { x: number; y: number; z: number; s: number; rot: number }[] = []

    const landmarkPads: [number, number][] = [
      ...districts.map((d) => d.position),
      SPAWN_POINT,
    ]

    for (let i = 0; i < 460; i++) {
      const angle = hash(i * 3 + 1) * Math.PI * 2
      const rad = 42 + hash(i * 3 + 2) * 116 // Keep flora inside the 1:1 scaled interior
      const wx = Math.cos(angle) * rad
      const wz = Math.sin(angle) * rad
      const h = getTerrainHeight(wx, wz)
      if (h < 2.2) continue
      if (getLagoonMask(wx, wz) > 0.04) continue
      if (getTrailDistance(wx, wz) < 8) continue
      if (getIceChuteDistance(wx, wz) < 9) continue
      if (getSummitChuteProgress(wx, wz).dist < 10) continue
      if (getMeltwaterDistance(wx, wz) < 7) continue
      if (landmarkPads.some(([lx, lz]) => Math.hypot(wx - lx, wz - lz) < 22)) continue

      const px = wx * SCALE
      const py = h * Y_SCALE
      const pz = wz * SCALE

      if (h >= 3.0 && h <= 16 && pinePts.length < 36) {
        pinePts.push({ x: px, y: py, z: pz, s: 0.9 + hash(i * 7 + 3) * 0.7, rot: hash(i * 7 + 4) * Math.PI })
      } else if (h > 9 && h < 26 && beechPts.length < 22) {
        beechPts.push({
          x: px,
          y: py,
          z: pz,
          s: 0.9 + hash(i * 9 + 2) * 0.6,
          tint: i % 2 === 0 ? '#4d7c43' : '#658c4d',
        })
      } else if (h >= 2.4 && h <= 14 && tussockPts.length < 38) {
        tussockPts.push({
          x: px,
          y: py,
          z: pz,
          s: 0.9 + hash(i * 11 + 5) * 0.65,
          tint: i % 3 === 0 ? ice.tussockOlive : ice.tussockGold,
        })
      } else if (boulderPts.length < 24) {
        boulderPts.push({ x: px, y: py, z: pz, s: 0.8 + hash(i * 13 + 7) * 0.8, rot: hash(i * 13 + 9) * Math.PI })
      }
    }

    return { pines: pinePts, beeches: beechPts, tussocks: tussockPts, boulders: boulderPts }
  }, [])

  const trunkGeo = useMemo(() => new CylinderGeometry(0.008, 0.011, 0.032, 6), [])
  const tier1Geo = useMemo(() => new ConeGeometry(0.044, 0.068, 7), [])
  const tier2Geo = useMemo(() => new ConeGeometry(0.033, 0.058, 7), [])
  const snow1Geo = useMemo(() => new ConeGeometry(0.038, 0.034, 7), [])
  const snow2Geo = useMemo(() => new ConeGeometry(0.028, 0.034, 7), [])
  const beechGeo = useMemo(() => new DodecahedronGeometry(0.03, 0), [])
  const tussockGeo = useMemo(() => new ConeGeometry(0.018, 0.032, 5), [])
  const boulderGeo = useMemo(() => new DodecahedronGeometry(0.024, 0), [])

  useEffect(() => {
    return () => {
      trunkGeo.dispose()
      tier1Geo.dispose()
      tier2Geo.dispose()
      snow1Geo.dispose()
      snow2Geo.dispose()
      beechGeo.dispose()
      tussockGeo.dispose()
      boulderGeo.dispose()
    }
  }, [trunkGeo, tier1Geo, tier2Geo, snow1Geo, snow2Geo, beechGeo, tussockGeo, boulderGeo])

  useEffect(() => {
    const pineRefs = [trunkRef.current, tier1Ref.current, tier2Ref.current, snow1Ref.current, snow2Ref.current]
    if (pineRefs.every(Boolean)) {
      pines.forEach((p, idx) => {
        const s = p.s
        const setPart = (mesh: InstancedMesh, dy: number) => {
          _dummy.position.set(p.x, p.y + dy * s, p.z)
          _dummy.rotation.set(0, p.rot, 0)
          _dummy.scale.setScalar(s)
          _dummy.updateMatrix()
          mesh.setMatrixAt(idx, _dummy.matrix)
        }
        setPart(trunkRef.current!, 0.014)
        setPart(tier1Ref.current!, 0.05)
        setPart(snow1Ref.current!, 0.072)
        setPart(tier2Ref.current!, 0.088)
        setPart(snow2Ref.current!, 0.106)
      })
      pineRefs.forEach((m) => {
        m!.instanceMatrix.needsUpdate = true
        m!.computeBoundingSphere()
      })
    }

    if (beechRef.current) {
      beeches.forEach((b, idx) => {
        _dummy.position.set(b.x, b.y + 0.02 * b.s, b.z)
        _dummy.rotation.set(0.15, idx * 0.9, 0.1)
        _dummy.scale.set(1.25 * b.s, 0.72 * b.s, 1.15 * b.s)
        _dummy.updateMatrix()
        beechRef.current!.setMatrixAt(idx, _dummy.matrix)
        _color.set(b.tint)
        beechRef.current!.setColorAt(idx, _color)
      })
      beechRef.current.instanceMatrix.needsUpdate = true
      if (beechRef.current.instanceColor) beechRef.current.instanceColor.needsUpdate = true
      beechRef.current.computeBoundingSphere()
    }

    if (tussockRef.current) {
      tussocks.forEach((t, idx) => {
        _dummy.position.set(t.x, t.y + 0.012 * t.s, t.z)
        _dummy.rotation.set(0.08, idx * 1.1, 0)
        _dummy.scale.setScalar(t.s)
        _dummy.updateMatrix()
        tussockRef.current!.setMatrixAt(idx, _dummy.matrix)
        _color.set(t.tint)
        tussockRef.current!.setColorAt(idx, _color)
      })
      tussockRef.current.instanceMatrix.needsUpdate = true
      if (tussockRef.current.instanceColor) tussockRef.current.instanceColor.needsUpdate = true
      tussockRef.current.computeBoundingSphere()
    }

    if (boulderRef.current) {
      boulders.forEach((b, idx) => {
        _dummy.position.set(b.x, b.y + 0.009 * b.s, b.z)
        _dummy.rotation.set(0.2, b.rot, 0.15)
        _dummy.scale.set(1.2 * b.s, 0.8 * b.s, 1.0 * b.s)
        _dummy.updateMatrix()
        boulderRef.current!.setMatrixAt(idx, _dummy.matrix)
      })
      boulderRef.current.instanceMatrix.needsUpdate = true
      boulderRef.current.computeBoundingSphere()
    }
  }, [pines, beeches, tussocks, boulders])

  return (
    <group>
      {pines.length > 0 && (
        <>
          <instancedMesh ref={trunkRef} args={[trunkGeo, undefined, pines.length]}>
            <meshStandardMaterial color={ice.timberDark} roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={tier1Ref} args={[tier1Geo, undefined, pines.length]}>
            <meshStandardMaterial color="#134e4a" roughness={0.85} />
          </instancedMesh>
          <instancedMesh ref={tier2Ref} args={[tier2Geo, undefined, pines.length]}>
            <meshStandardMaterial color="#16655c" roughness={0.84} />
          </instancedMesh>
          <instancedMesh ref={snow1Ref} args={[snow1Geo, undefined, pines.length]}>
            <meshStandardMaterial color={ice.snowBright} roughness={0.82} />
          </instancedMesh>
          <instancedMesh ref={snow2Ref} args={[snow2Geo, undefined, pines.length]}>
            <meshStandardMaterial color={ice.snowBright} roughness={0.82} />
          </instancedMesh>
        </>
      )}
      {beeches.length > 0 && (
        <instancedMesh ref={beechRef} args={[beechGeo, undefined, beeches.length]}>
          <meshStandardMaterial color="#ffffff" roughness={0.84} />
        </instancedMesh>
      )}
      {tussocks.length > 0 && (
        <instancedMesh ref={tussockRef} args={[tussockGeo, undefined, tussocks.length]}>
          <meshStandardMaterial color="#ffffff" roughness={0.88} />
        </instancedMesh>
      )}
      {boulders.length > 0 && (
        <instancedMesh ref={boulderRef} args={[boulderGeo, undefined, boulders.length]}>
          <meshStandardMaterial color={ice.basaltMid} roughness={0.9} />
        </instancedMesh>
      )}
    </group>
  )
}

export function MiniTerrain() {
  return (
    <group>
      <CollectorOceanAndIcebergs />
      <SculptedTerrainMesh />
      <WaterAndIceFeatures />
      <MiniArcticFoliage />
    </group>
  )
}
