import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  type Group,
  type InstancedMesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three'
import { royal } from './palette'
import { isInsideIndiaMainland } from './peninsulaShape'
import { useRoyalStore, type WeatherMood } from './royalStore'
import {
  buildContinentalLandGeometry,
  buildGhatsHillsGeometry,
  buildHimalayaLayerGeometry,
  buildTharDunesGeometry,
  getLesserRidgePoint,
  getOuterBiomeHeight,
  getShivalikPoint,
} from './terrainBiomes'

const PRAYER_FLAG_COLORS = ['#1d4ed8', '#ffffff', '#dc2626', '#15803d', '#f59e0b']

const MIST_COLORS: Record<WeatherMood, Color> = {
  morning: new Color('#f1f5f9'),
  sunset: new Color('#fcd5b5'),
  monsoon: new Color('#cbd5e1'),
  holi: new Color('#fce7f3'),
  diwali: new Color('#6366f1'),
}

/** Soft elliptical feathered cloud alpha texture so mist bands have zero rectangular edges */
function createMistTexture(): HTMLCanvasElement {
  const w = 256
  const h = 96
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, w, h)
    // Layered soft organic puffs fading smoothly to alpha 0 at all edges
    const puffs = [
      [w * 0.5, h * 0.52, w * 0.44, h * 0.42, 0.72],
      [w * 0.3, h * 0.56, w * 0.28, h * 0.34, 0.58],
      [w * 0.72, h * 0.5, w * 0.26, h * 0.36, 0.58],
      [w * 0.45, h * 0.42, w * 0.24, h * 0.3, 0.45],
    ]
    for (const [cx, cy, rx, ry, a] of puffs) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(rx, ry)
      const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1)
      g.addColorStop(0, `rgba(255,255,255,${a})`)
      g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, 1, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  return canvas
}

/** Ladakh / Sikkim white-washed cliffside monastery & stupa perched on the NW Himalayan shoulder */
function CliffsideMonastery() {
  const pos = useMemo(() => getLesserRidgePoint(-0.41, 0.36), [])
  const windowRef = useRef<MeshStandardMaterial>(null)

  useFrame(() => {
    if (!windowRef.current) return
    const mood = useRoyalStore.getState().weatherMood
    windowRef.current.emissiveIntensity =
      mood === 'diwali' ? 2.8 : mood === 'sunset' ? 1.85 : mood === 'monsoon' ? 1.2 : 0.45
  })

  return (
    <group position={[pos[0], pos[1] - 4.2, pos[2]]} rotation={[0, 0.42, 0]} name="ladakh-monastery">
      {/* Deep tapered stone retaining bastion plunging solidly into the rocky ridge */}
      <mesh receiveShadow position={[0, -11.5, -1.2]}>
        <cylinderGeometry args={[12.8, 22.0, 29.0, 9]} />
        <meshStandardMaterial color="#586170" roughness={0.95} flatShading />
      </mesh>
      {/* Secondary side rock footing supporting the chorten stupa */}
      <mesh receiveShadow position={[11.8, -8.5, -0.5]}>
        <cylinderGeometry args={[5.8, 12.5, 22.0, 7]} />
        <meshStandardMaterial color="#4e5866" roughness={0.96} flatShading />
      </mesh>
      {/* Lower white-washed gompa hall terrace */}
      <mesh receiveShadow position={[0, 3.8, 0]}>
        <boxGeometry args={[17.5, 6.4, 11.0]} />
        <meshStandardMaterial color="#f5f0e4" roughness={0.86} />
      </mesh>
      {/* Deep Tibetan maroon upper cornice frieze */}
      <mesh position={[0, 7.1, 0]}>
        <boxGeometry args={[18.2, 1.35, 11.7]} />
        <meshStandardMaterial color="#7c1d2e" roughness={0.82} />
      </mesh>
      {/* Upper golden-roofed Dukhang sanctum tier */}
      <mesh position={[0, 9.6, -0.4]}>
        <boxGeometry args={[10.8, 4.4, 8.2]} />
        <meshStandardMaterial color="#f7f2e8" roughness={0.84} />
      </mesh>
      <mesh position={[0, 12.1, -0.4]}>
        <boxGeometry args={[11.6, 0.9, 9.0]} />
        <meshStandardMaterial color="#8f1f30" roughness={0.8} />
      </mesh>
      {/* Gilded crest roof & finial */}
      <mesh position={[0, 13.0, -0.4]}>
        <boxGeometry args={[7.4, 0.9, 4.2]} />
        <meshStandardMaterial color={royal.gold} metalness={0.78} roughness={0.28} />
      </mesh>
      <mesh position={[0, 14.6, -0.4]}>
        <coneGeometry args={[0.9, 2.8, 6]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.18} />
      </mesh>
      {/* Warm glowing butter-lamp sanctuary windows */}
      {[-5.2, -1.8, 1.8, 5.2].map((wx, i) => (
        <mesh key={i} position={[wx, 4.6, 5.58]}>
          <boxGeometry args={[1.35, 1.8, 0.16]} />
          <meshStandardMaterial
            ref={i === 0 ? windowRef : undefined}
            color="#fde68a"
            emissive="#f59e0b"
            emissiveIntensity={0.45}
          />
        </mesh>
      ))}
      {[-2.8, 0, 2.8].map((wx, i) => (
        <mesh key={`u-${i}`} position={[wx, 9.8, 3.78]}>
          <boxGeometry args={[1.15, 1.5, 0.16]} />
          <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.1} />
        </mesh>
      ))}
      {/* Adjacent white Buddhist chorten / stupa */}
      <group position={[12.8, 1.8, 1.2]}>
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[4.4, 3.0, 4.4]} />
          <meshStandardMaterial color="#f5f0e4" roughness={0.86} />
        </mesh>
        <mesh position={[0, 4.4, 0]}>
          <sphereGeometry args={[2.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
          <meshStandardMaterial color="#faf6ee" roughness={0.82} />
        </mesh>
        <mesh position={[0, 6.8, 0]}>
          <boxGeometry args={[1.25, 1.0, 1.25]} />
          <meshStandardMaterial color="#7c1d2e" roughness={0.8} />
        </mesh>
        <mesh position={[0, 8.9, 0]}>
          <coneGeometry args={[0.75, 3.8, 8]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.2} />
        </mesh>
      </group>
      {/* Tiny fluttering prayer flag string stretching east from the gompa */}
      {PRAYER_FLAG_COLORS.map((fc, i) => (
        <mesh key={`mf-${i}`} position={[6.5 + i * 1.4, 7.6 - Math.sin((i / 4) * Math.PI) * 0.8, 3.5]}>
          <boxGeometry args={[0.95, 0.72, 0.08]} />
          <meshStandardMaterial color={fc} roughness={0.85} />
        </mesh>
      ))}
    </group>
  )
}

/** Glacial waterfall pouring down the low V-valley pass directly behind Brihadeeswarar */
function GlacialWaterfall({ mistTex }: { mistTex: CanvasTexture }) {
  const streakRef = useRef<MeshBasicMaterial>(null)
  const foamRef = useRef<MeshBasicMaterial>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    const boost = mood === 'monsoon' ? 0.72 : mood === 'diwali' ? 0.3 : 0.56
    if (streakRef.current) {
      streakRef.current.opacity = boost + Math.sin(t * 4.2) * 0.06
    }
    if (foamRef.current) {
      foamRef.current.opacity = (boost * 0.9) + Math.sin(t * 3.1) * 0.08
    }
  })

  return (
    <group position={[2, -1.5, -206]}>
      {/* Flanking terraced Himalayan rock crags framing the cascade */}
      <mesh position={[-11.5, 13.5, -2.0]} scale={[1.2, 1.15, 0.85]}>
        <dodecahedronGeometry args={[12.5, 0]} />
        <meshStandardMaterial color="#586475" roughness={0.96} flatShading />
      </mesh>
      <mesh position={[11.8, 12.5, -2.2]} scale={[1.15, 1.1, 0.85]}>
        <dodecahedronGeometry args={[12.0, 0]} />
        <meshStandardMaterial color="#4e5b6e" roughness={0.96} flatShading />
      </mesh>
      <mesh position={[0, 14.5, -6.2]} scale={[1.5, 1.25, 0.7]}>
        <dodecahedronGeometry args={[13.2, 0]} />
        <meshStandardMaterial color="#64748b" roughness={0.95} flatShading />
      </mesh>
      {/* Main feathered falling water veil */}
      <mesh position={[0, 17.5, 4.2]} rotation={[-0.14, 0, 0]}>
        <planeGeometry args={[18, 44]} />
        <meshBasicMaterial
          ref={streakRef}
          map={mistTex}
          color="#bae6fd"
          transparent
          opacity={0.86}
          depthWrite={false}
        />
      </mesh>
      {/* Shimmering bright glacial inner cascade stream */}
      <mesh position={[0, 17.5, 5.2]} rotation={[-0.14, 0, 0]}>
        <planeGeometry args={[10.5, 42]} />
        <meshBasicMaterial map={mistTex} color="#f8fafc" transparent opacity={0.94} depthWrite={false} />
      </mesh>
      {/* Soft feathered mist bank at plunge pool */}
      <mesh position={[0, 5.4, 9.5]}>
        <planeGeometry args={[52, 22]} />
        <meshBasicMaterial ref={foamRef} map={mistTex} color="#e0f2fe" transparent opacity={0.72} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** Soft translucent mist bands with feathered radial alpha drifting across mid-slopes */
function HimalayanMistBands({ mistTex }: { mistTex: CanvasTexture }) {
  const mistGroupRef = useRef<Group>(null)
  const matRefs = useRef<(MeshBasicMaterial | null)[]>([])

  const bands = useMemo(
    () => [
      { x: -135, y: 38, z: -232, w: 230, h: 42, ry: 0.34, speed: 0.08 },
      { x: 18, y: 30, z: -260, w: 245, h: 44, ry: -0.04, speed: -0.06 },
      { x: 145, y: 36, z: -224, w: 225, h: 38, ry: -0.38, speed: 0.07 },
      { x: -62, y: 58, z: -312, w: 280, h: 52, ry: 0.14, speed: -0.04 },
      { x: 96, y: 54, z: -306, w: 265, h: 48, ry: -0.2, speed: 0.05 },
      // Subtle low midground mist bands hugging river valley & fort skirts during Monsoon
      { x: -68, y: 12, z: -18, w: 92, h: 18, ry: 0.25, speed: 0.12 },
      { x: 8, y: 9.5, z: -64, w: 118, h: 16, ry: -0.06, speed: -0.09 },
      { x: 74, y: 14, z: -58, w: 105, h: 18, ry: -0.28, speed: 0.1 },
    ],
    [],
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const k = Math.min(1, dt * 1.8)
    const t = state.clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    const targetOp =
      mood === 'monsoon' ? 0.54 : mood === 'morning' ? 0.28 : mood === 'sunset' ? 0.22 : 0.08
    const targetColor = MIST_COLORS[mood]

    if (mistGroupRef.current) {
      mistGroupRef.current.children.forEach((child, i) => {
        const b = bands[i]
        if (!b) return
        child.position.x = b.x + Math.sin(t * b.speed + i * 1.4) * 18
      })
    }
    for (const mat of matRefs.current) {
      if (!mat) continue
      mat.opacity += (targetOp - mat.opacity) * k
      mat.color.lerp(targetColor, k)
    }
  })

  return (
    <group ref={mistGroupRef}>
      {bands.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]}>
          <planeGeometry args={[b.w, b.h]} />
          <meshBasicMaterial
            ref={(m) => {
              matRefs.current[i] = m
            }}
            map={mistTex}
            color="#f1f5f9"
            transparent
            opacity={0.34}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

const _deodarDummy = new Object3D()
const _deodarColor = new Color()

/** Instanced Himalayan deodar cedar clusters across Shivalik foothill ridges (4 draw calls total). */
function DeodarFoothills() {
  const trunkRef = useRef<InstancedMesh>(null)
  const tier1Ref = useRef<InstancedMesh>(null)
  const tier2Ref = useRef<InstancedMesh>(null)
  const tier3Ref = useRef<InstancedMesh>(null)

  const trees = useMemo(() => {
    const list: { pos: [number, number, number]; scale: number; tint: string }[] = []
    const thetas = [-0.72, -0.64, -0.56, -0.48, -0.4, -0.32, -0.23, 0.23, 0.32, 0.4, 0.49, 0.58, 0.66, 0.74]
    thetas.forEach((th, idx) => {
      const v = 0.2 + (idx % 3) * 0.14
      const p = getShivalikPoint(th, v)
      list.push({
        pos: [p[0], p[1] - 0.6, p[2]],
        scale: 0.9 + (idx % 4) * 0.2,
        tint: idx % 2 === 0 ? '#1f4d36' : '#2b6143',
      })
      const p2 = getShivalikPoint(th + 0.032, v + 0.16)
      list.push({
        pos: [p2[0], p2[1] - 0.6, p2[2]],
        scale: 0.76 + ((idx + 1) % 3) * 0.18,
        tint: '#24573c',
      })
    })
    // Dense foreground alpine valley & viaduct-flanking deodar pines (makes Himalayas feel mountainous!)
    const valleySpots: [number, number, number][] = [
      [-92, -138, 1.1], [-84, -148, 1.25], [-76, -136, 1.0], [-72, -152, 1.15],
      [-58, -142, 0.95], [-46, -150, 1.05], [-38, -172, 1.2], [-28, -178, 1.3],
      [18, -178, 1.15], [32, -172, 1.2], [54, -148, 1.0], [66, -140, 1.1],
      [78, -150, 1.25], [88, -136, 1.1], [96, -144, 1.3], [110, -126, 1.15],
      [126, -116, 1.2], [142, -112, 1.1], [-64, -168, 1.15], [-52, -164, 1.0],
      [58, -168, 1.1], [72, -166, 1.25], [-108, -124, 1.05], [-122, -136, 1.2],
      [152, -62, 1.2], [164, -46, 1.15], [178, -38, 1.25], [192, -52, 1.2],
      [168, -28, 1.05], [184, -22, 1.15],
      // Extra misty clusters softening the eastern ridge behind the right Torana pier
      [42, -134, 1.1], [48, -144, 1.25], [62, -132, 1.05], [74, -126, 1.15],
      [86, -124, 1.2], [98, -122, 1.05], [108, -140, 1.2], [118, -132, 1.1],
    ]
    valleySpots.forEach(([vx, vz, sc], vi) => {
      const vy = Math.max(0.1, getOuterBiomeHeight(vx, vz))
      list.push({
        pos: [vx, vy - 0.5, vz],
        scale: sc,
        tint: vi % 3 === 0 ? '#1b4731' : vi % 3 === 1 ? '#23553b' : '#2c6444',
      })
    })
    return list
  }, [])

  useEffect(() => {
    const refs = [
      { mesh: trunkRef.current, yOff: 2.2 },
      { mesh: tier1Ref.current, yOff: 4.3 },
      { mesh: tier2Ref.current, yOff: 6.8 },
      { mesh: tier3Ref.current, yOff: 9.0 },
    ]
    refs.forEach(({ mesh, yOff }, layerIdx) => {
      if (!mesh) return
      trees.forEach((t, i) => {
        _deodarDummy.position.set(t.pos[0], t.pos[1] + yOff * t.scale, t.pos[2])
        _deodarDummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0)
        _deodarDummy.scale.setScalar(t.scale)
        _deodarDummy.updateMatrix()
        mesh.setMatrixAt(i, _deodarDummy.matrix)
        if (layerIdx > 0) {
          _deodarColor.set(t.tint)
          mesh.setColorAt(i, _deodarColor)
        }
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [trees])

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.32, 0.46, 4.4, 6]} />
        <meshStandardMaterial color="#4b3526" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={tier1Ref} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[3.6, 3.4, 7]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={tier2Ref} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[2.75, 3.0, 7]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={tier3Ref} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[1.8, 2.7, 7]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  )
}

/** Delicate terraced cliffside chhatri pavilion perched on the eastern Shivalik foothill */
function EasternFoothillChhatri() {
  const pos = useMemo(() => getShivalikPoint(0.28, 0.34), [])
  const lanternRef = useRef<MeshStandardMaterial>(null)

  useFrame(() => {
    if (!lanternRef.current) return
    const mood = useRoyalStore.getState().weatherMood
    lanternRef.current.emissiveIntensity =
      mood === 'diwali' ? 2.6 : mood === 'sunset' ? 1.6 : mood === 'monsoon' ? 1.0 : 0.35
  })

  return (
    <group position={[pos[0], pos[1] - 1.2, pos[2]]} rotation={[0, -0.32, 0]} name="eastern-foothill-chhatri">
      <mesh receiveShadow position={[0, -2.6, 0]}>
        <cylinderGeometry args={[6.2, 8.8, 7.2, 8]} />
        <meshStandardMaterial color="#73847b" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.35, 0]}>
        <boxGeometry args={[10.4, 1.4, 8.2]} />
        <meshStandardMaterial color="#e6dac4" roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.35, 0]}>
        <boxGeometry args={[11.0, 0.55, 8.8]} />
        <meshStandardMaterial color="#a65233" roughness={0.8} />
      </mesh>
      {[-2.2, 2.2].map((cx) =>
        [-1.6, 1.6].map((cz) => (
          <mesh key={`${cx}-${cz}`} position={[cx, 3.85, cz]}>
            <cylinderGeometry args={[0.24, 0.28, 2.8, 6]} />
            <meshStandardMaterial color="#efe5d2" roughness={0.78} />
          </mesh>
        )),
      )}
      <mesh position={[0, 3.35, 0]}>
        <sphereGeometry args={[0.58, 10, 10]} />
        <meshStandardMaterial
          ref={lanternRef}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={0.45}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0, 5.4, 0]}>
        <boxGeometry args={[5.8, 0.48, 4.8]} />
        <meshStandardMaterial color="#b45309" roughness={0.72} />
      </mesh>
      <mesh position={[0, 6.45, 0]}>
        <sphereGeometry args={[2.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#f5eedc" roughness={0.62} />
      </mesh>
      <mesh position={[0, 8.75, 0]}>
        <coneGeometry args={[0.38, 1.25, 6]} />
        <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.26} />
      </mesh>
    </group>
  )
}

/** Winding Punjab five-river basin channels gleaming across NW border mustard & wheat fields */
function PunjabRiverBasins() {
  const geos = useMemo(() => {
    const rivers: (readonly (readonly [number, number])[])[] = [
      [[-58, -128], [-76, -112], [-96, -98], [-118, -82], [-142, -62]],
      [[-52, -110], [-70, -96], [-88, -82], [-108, -68], [-128, -50]],
      [[-46, -94], [-62, -80], [-82, -66], [-102, -52]],
    ]
    return rivers.map((pts) => {
      const curve = new CatmullRomCurve3(pts.map(([x, z]) => new Vector3(x, 0.26, z)))
      const segs = 24
      const positions: number[] = []
      const indices: number[] = []
      const p = new Vector3()
      const t = new Vector3()
      for (let i = 0; i <= segs; i++) {
        const u = i / segs
        curve.getPoint(u, p)
        curve.getTangent(u, t)
        const nx = -t.z
        const nz = t.x
        const len = Math.hypot(nx, nz) || 1
        const hw = 1.6 + Math.sin(u * Math.PI) * 0.85
        positions.push(p.x + (nx / len) * hw, p.y, p.z + (nz / len) * hw)
        positions.push(p.x - (nx / len) * hw, p.y, p.z - (nz / len) * hw)
        if (i < segs) {
          const a = i * 2
          indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
        }
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
      g.setIndex(indices)
      g.computeVertexNormals()
      return g
    })
  }, [])

  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos])

  return (
    <group name="punjab-five-river-basins">
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow>
          <meshStandardMaterial
            color="#1c9eb5"
            emissive="#0e7490"
            emissiveIntensity={0.08}
            roughness={0.16}
            metalness={0.38}
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}
    </group>
  )
}

export function IndianHorizon() {
  const continentGeo = useMemo(() => buildContinentalLandGeometry(isInsideIndiaMainland), [])
  const himGreater = useMemo(() => buildHimalayaLayerGeometry({ layer: 'greater' }), [])
  const himLesser = useMemo(() => buildHimalayaLayerGeometry({ layer: 'lesser' }), [])
  const himShivalik = useMemo(() => buildHimalayaLayerGeometry({ layer: 'shivalik' }), [])
  const tharDunes = useMemo(() => buildTharDunesGeometry(), [])
  const ghatsHills = useMemo(() => buildGhatsHillsGeometry(), [])
  const mistTex = useMemo(() => new CanvasTexture(createMistTexture()), [])

  useEffect(() => {
    return () => {
      continentGeo.dispose()
      himGreater.dispose()
      himLesser.dispose()
      himShivalik.dispose()
      tharDunes.dispose()
      ghatsHills.dispose()
      mistTex.dispose()
    }
  }, [continentGeo, himGreater, himLesser, himShivalik, tharDunes, ghatsHills, mistTex])

  return (
    <group name="indian-sculpted-horizon">
      {/* Seamless Eurasian / South Asian continent north of Gujarat & Sundarbans (no ocean moat!) */}
      <mesh geometry={continentGeo} receiveShadow name="continental-landmass">
        <meshStandardMaterial vertexColors roughness={0.94} flatShading />
      </mesh>
      <PunjabRiverBasins />

      {/* NORTH: 3-Layer Sculpted Ridged Himalayan Massif with V-Valley framing Kedarnath & Pangong */}
      <mesh geometry={himGreater} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.94} flatShading />
      </mesh>
      <mesh geometry={himLesser} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.94} flatShading />
      </mesh>
      <mesh geometry={himShivalik} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} flatShading />
      </mesh>

      {/* Authentic Himalayan storytelling: cliffside monastery, waterfall cascade, deodars & mist */}
      <CliffsideMonastery />
      <GlacialWaterfall mistTex={mistTex} />
      <DeodarFoothills />
      <EasternFoothillChhatri />
      <HimalayanMistBands mistTex={mistTex} />

      {/* WEST: Sculpted golden Thar Desert wind-carved barchan crescent dunes */}
      <mesh geometry={tharDunes} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} flatShading />
      </mesh>

      {/* EAST: Sculpted misty forested North-East & Eastern Ghats hills */}
      <mesh geometry={ghatsHills} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.93} flatShading />
      </mesh>

      {/* Northern Himalayan prayer flags strung along the alpine terrace */}
      {PRAYER_FLAG_COLORS.map((_, idx) => (
        <group key={idx} position={[-24 + idx * 12, 8.6, -98]}>
          <mesh position={[0, -3.5, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 9, 6]} />
            <meshStandardMaterial color={royal.woodTeak} roughness={0.85} />
          </mesh>
          {PRAYER_FLAG_COLORS.map((fc, fi) => (
            <mesh key={fi} position={[1.4 + fi * 1.9, 0.45 - Math.sin((fi / 4) * Math.PI) * 0.7, 0]}>
              <boxGeometry args={[1.35, 1.1, 0.08]} />
              <meshStandardMaterial color={fc} roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
