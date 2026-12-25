import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  LatheGeometry,
  Object3D,
  TubeGeometry,
  Vector2,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three'
import {
  getAmalakaGeometry,
  getAshokaBellCapitalGeometry,
  getFlutedPillarGeometry,
  getKalashaFinialGeometry,
  getRoyalUrnGeometry,
  getSamvaranaRoofGeometry,
  getToranaBeamGeometry,
} from './indianShapes'
import { royal } from './palette'
import { getRoyalTextures } from './proceduralTextures'
import { useRoyalStore } from './royalStore'

/** Gleaming golden 24-spoke Dharmachakra / Ashoka Chakra crest wheel */
function Dharmachakra({ scale = 1, position = [0, 0, 0] as [number, number, number] }: { scale?: number; position?: [number, number, number] }) {
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh castShadow>
        <torusGeometry args={[1.28, 0.14, 10, 28]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} envMapIntensity={1.4} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.96, 0.05, 8, 24]} />
        <meshStandardMaterial color={royal.gold} metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.28, 12]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
      </mesh>
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} rotation={[0, 0, (i / 12) * Math.PI]}>
          <boxGeometry args={[0.075, 2.42, 0.1]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.16} />
        </mesh>
      ))}
    </group>
  )
}

function createContactShadowTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
  g.addColorStop(0.0, 'rgba(18, 12, 8, 0.52)')
  g.addColorStop(0.5, 'rgba(22, 14, 10, 0.28)')
  g.addColorStop(0.82, 'rgba(22, 14, 10, 0.08)')
  g.addColorStop(1.0, 'rgba(22, 14, 10, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

function createIncenseWispTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  g.addColorStop(0.0, 'rgba(255, 248, 232, 0.55)')
  g.addColorStop(0.45, 'rgba(255, 236, 200, 0.22)')
  g.addColorStop(1.0, 'rgba(255, 236, 200, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

function createFlameHaloTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 96
  c.height = 96
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(48, 48, 3, 48, 48, 46)
  g.addColorStop(0.0, 'rgba(255, 244, 196, 0.85)')
  g.addColorStop(0.32, 'rgba(251, 168, 36, 0.42)')
  g.addColorStop(0.68, 'rgba(234, 88, 12, 0.14)')
  g.addColorStop(1.0, 'rgba(234, 88, 12, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

/** Sculpted tapered teardrop diya flame with bright inner core & soft flickering additive halo */
function DiyaUrnFlame({ haloTex, phase = 0 }: { haloTex: CanvasTexture; phase?: number }) {
  const outerRef = useRef<Mesh>(null)
  const innerRef = useRef<Mesh>(null)
  const haloRef = useRef<Mesh>(null)
  const outerMatRef = useRef<MeshStandardMaterial>(null)
  const innerMatRef = useRef<MeshBasicMaterial>(null)
  const haloMatRef = useRef<MeshBasicMaterial>(null)

  const outerGeo = useMemo(() => {
    const pts = [
      new Vector2(0.001, 0.0),
      new Vector2(0.24, 0.12),
      new Vector2(0.31, 0.34),
      new Vector2(0.24, 0.62),
      new Vector2(0.11, 0.92),
      new Vector2(0.001, 1.18),
    ]
    return new LatheGeometry(pts, 18)
  }, [])

  const innerGeo = useMemo(() => {
    const pts = [
      new Vector2(0.001, 0.04),
      new Vector2(0.13, 0.16),
      new Vector2(0.15, 0.34),
      new Vector2(0.09, 0.56),
      new Vector2(0.001, 0.74),
    ]
    return new LatheGeometry(pts, 14)
  }, [])

  useEffect(
    () => () => {
      outerGeo.dispose()
      innerGeo.dispose()
    },
    [outerGeo, innerGeo],
  )

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime + phase
    const mood = useRoyalStore.getState().weatherMood
    const boost = mood === 'diwali' ? 1.38 : mood === 'sunset' ? 1.2 : mood === 'monsoon' ? 1.12 : 1.0
    const swayX = Math.sin(t * 7.2) * 0.05 + Math.sin(t * 13.7) * 0.025
    const swayZ = Math.cos(t * 6.4) * 0.045
    const stretch = 0.96 + Math.sin(t * 9.8) * 0.08 + Math.cos(t * 17.3) * 0.04
    const pulse = 0.9 + Math.sin(t * 11.5) * 0.1 + Math.cos(t * 19.1) * 0.05

    if (outerRef.current) {
      outerRef.current.rotation.set(swayZ, 0, swayX)
      outerRef.current.scale.set(1.0 + (1 - stretch) * 0.35, stretch, 1.0 + (1 - stretch) * 0.35)
    }
    if (innerRef.current) {
      innerRef.current.rotation.set(swayZ * 0.8, 0, swayX * 1.15)
      innerRef.current.scale.set(1, 0.94 + stretch * 0.12, 1)
    }
    if (outerMatRef.current) {
      outerMatRef.current.emissiveIntensity = 1.9 * boost * pulse
    }
    if (innerMatRef.current) {
      innerMatRef.current.opacity = Math.min(1, 0.92 * pulse)
    }
    if (haloRef.current) {
      haloRef.current.quaternion.copy(camera.quaternion)
      const hs = (1.55 + Math.sin(t * 6.8) * 0.12) * (mood === 'diwali' ? 1.45 : mood === 'sunset' ? 1.22 : 1.0)
      haloRef.current.scale.set(hs, hs, 1)
    }
    if (haloMatRef.current) {
      haloMatRef.current.opacity =
        (mood === 'diwali' ? 0.68 : mood === 'sunset' ? 0.52 : mood === 'monsoon' ? 0.44 : 0.34) * pulse
    }
  })

  return (
    <group position={[0, 2.74, 0]}>
      {/* Delicate additive warm halo */}
      <mesh ref={haloRef} position={[0, 0.42, 0]} renderOrder={4}>
        <planeGeometry args={[1.6, 1.6]} />
        <meshBasicMaterial
          ref={haloMatRef}
          map={haloTex}
          transparent
          opacity={0.38}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Sculpted outer warm amber-saffron teardrop flame */}
      <mesh ref={outerRef} geometry={outerGeo}>
        <meshStandardMaterial
          ref={outerMatRef}
          color="#fb923c"
          emissive="#f59e0b"
          emissiveIntensity={2.0}
          roughness={0.32}
          transparent
          opacity={0.94}
        />
      </mesh>
      {/* Bright cream-white inner flame core */}
      <mesh ref={innerRef} geometry={innerGeo} position={[0, 0.04, 0]}>
        <meshBasicMaterial ref={innerMatRef} color="#fffbeb" transparent opacity={0.94} />
      </mesh>
    </group>
  )
}

/** Gentle drifting incense/heat smoke wisps rising above the twin lit brass arrival urns */
function UrnIncenseWisps({ tex, x, z }: { tex: CanvasTexture; x: number; z: number }) {
  const groupRef = useRef<Group>(null)
  const matRefs = useRef<(MeshBasicMaterial | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    const baseOp = mood === 'diwali' ? 0.34 : mood === 'sunset' ? 0.28 : 0.2
    const grp = groupRef.current
    if (!grp) return
    grp.children.forEach((child, i) => {
      const cycle = ((t * 0.28 + i * 0.25) % 1)
      child.position.y = 3.4 + cycle * 2.8
      child.position.x = Math.sin(t * 0.9 + i * 1.9 + x) * (0.12 + cycle * 0.35)
      child.position.z = Math.cos(t * 0.75 + i * 1.3) * (0.08 + cycle * 0.22)
      const s = 0.55 + cycle * 1.15
      child.scale.set(s, s, 1)
      const m = matRefs.current[i]
      if (m) m.opacity = baseOp * Math.sin(cycle * Math.PI)
    })
  })

  return (
    <group ref={groupRef} position={[x, 0, z]}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 3.6 + i * 0.55, 0]}>
          <planeGeometry args={[1.1, 1.1]} />
          <meshBasicMaterial
            ref={(m) => {
              matRefs.current[i] = m
            }}
            map={tex}
            transparent
            opacity={0.18}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

/** Soft dark radial ground contact shadow anchoring monumental stone bases and urns */
function ContactShadowDisc({
  tex,
  rx,
  rz = rx,
  y = 0.035,
  opacity = 0.86,
}: {
  tex: CanvasTexture
  rx: number
  rz?: number
  y?: number
  opacity?: number
}) {
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[rx, rz, 1]} renderOrder={1}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

/** Sculpted concentric carved sandstone & antique brass lotus boss medallion */
function LotusMedallionBoss({
  position,
  rotation = [0, 0, 0] as [number, number, number],
  radius = 0.72,
  petals = 8,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  radius?: number
  petals?: number
}) {
  const bossMatRef = useRef<MeshStandardMaterial>(null)
  const collarMatRef = useRef<MeshStandardMaterial>(null)

  useFrame(({ clock }) => {
    const mood = useRoyalStore.getState().weatherMood
    const pulse = 0.88 + Math.sin(clock.elapsedTime * 1.9 + position[0] * 0.4) * 0.12
    const target = mood === 'diwali' ? 0.62 * pulse : mood === 'sunset' ? 0.22 * pulse : 0.04
    if (bossMatRef.current) bossMatRef.current.emissiveIntensity = target
    if (collarMatRef.current) collarMatRef.current.emissiveIntensity = target * 0.55
  })

  return (
    <group position={position} rotation={rotation}>
      {/* Carved deep bronze outer recess rim */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 0.94, radius * 0.13, 8, 18]} />
        <meshStandardMaterial color="#8f5d24" roughness={0.56} metalness={0.52} />
      </mesh>
      {/* Recessed dark carved sandstone backing plate */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.88, radius * 0.92, 0.12, 16]} />
        <meshStandardMaterial color="#c98e54" roughness={0.72} metalness={0.08} />
      </mesh>
      {/* Sculpted radiating lotus petal ring */}
      {Array.from({ length: petals }).map((_, i) => {
        const a = (i / petals) * Math.PI * 2
        const px = Math.cos(a) * radius * 0.52
        const py = Math.sin(a) * radius * 0.52
        return (
          <mesh key={i} position={[px, py, 0.06]} rotation={[0, 0, a]} scale={[1.3, 0.62, 0.45]}>
            <sphereGeometry args={[radius * 0.24, 6, 5]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#dfb36a' : '#d2954e'} roughness={0.44} metalness={0.42} />
          </mesh>
        )
      })}
      {/* Raised inner brass lotus collar */}
      <mesh position={[0, 0, 0.09]}>
        <torusGeometry args={[radius * 0.34, radius * 0.08, 7, 14]} />
        <meshStandardMaterial
          ref={collarMatRef}
          color={royal.gold}
          emissive="#f59e0b"
          emissiveIntensity={0.02}
          metalness={0.82}
          roughness={0.28}
        />
      </mesh>
      {/* Central dome cabochon boss */}
      <mesh position={[0, 0, 0.11]} scale={[1, 1, 0.65]}>
        <sphereGeometry args={[radius * 0.26, 10, 8]} />
        <meshStandardMaterial
          ref={bossMatRef}
          color={royal.goldBright}
          emissive="#fbbf24"
          emissiveIntensity={0.04}
          metalness={0.9}
          roughness={0.18}
        />
      </mesh>
    </group>
  )
}

/** Authentic Ashokan / Sarnath monolithic Stambha victory pillar with lotus bell capital & Dharmachakra */
function AshokaStambha({ x, z, shadowTex }: { x: number; z: number; shadowTex: CanvasTexture }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const bellGeo = useMemo(() => getAshokaBellCapitalGeometry(), [])

  return (
    <group position={[x, 0, z]}>
      <ContactShadowDisc tex={shadowTex} rx={3.45} rz={3.45} opacity={0.9} />
      {/* Stepped carved sandstone & granite jagati base */}
      <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[2.1, 2.45, 0.9, 8]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.15}
          color="#e8bc9f"
          roughness={0.76}
        />
      </mesh>
      <mesh receiveShadow position={[0, 1.05, 0]}>
        <cylinderGeometry args={[1.55, 1.85, 0.35, 16]} />
        <meshStandardMaterial color={royal.marbleWarm} roughness={0.4} />
      </mesh>
      {/* Towering tapered monolithic polished sandstone shaft */}
      <mesh castShadow receiveShadow position={[0, 6.2, 0]}>
        <cylinderGeometry args={[0.56, 0.88, 10.2, 20]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.08}
          color="#f2cfb0"
          roughness={0.42}
          metalness={0.08}
        />
      </mesh>
      {/* Inverted lotus bell capital & drum abacus */}
      <mesh geometry={bellGeo} castShadow position={[0, 11.2, 0]} scale={[1.38, 1.38, 1.38]}>
        <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.22} />
      </mesh>
      {/* Gleaming golden Dharmachakra crown wheel */}
      <Dharmachakra position={[0, 14.35, 0]} scale={0.96} />
    </group>
  )
}

/** Graceful ancient Indian Vedic / Nagara Mandapa corner pavilion (zero Islamic domes/arches!):
 *  Stepped plinth, fluted temple pillars, projecting stone kapota eave,
 *  stepped Samvarana pyramidal roof, fluted Amalaka cushion & golden Kalasha finial. */
function VedicMandapaPavilion({ x, z, idx }: { x: number; z: number; idx: number }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const lampRef = useRef<MeshStandardMaterial>(null)
  const pillarGeo = useMemo(() => getFlutedPillarGeometry(), [])
  const roofGeo = useMemo(() => getSamvaranaRoofGeometry(), [])
  const amalakaGeo = useMemo(() => getAmalakaGeometry(), [])
  const kalashaGeo = useMemo(() => getKalashaFinialGeometry(), [])

  useFrame(() => {
    if (!lampRef.current) return
    const mood = useRoyalStore.getState().weatherMood
    lampRef.current.emissiveIntensity =
      mood === 'diwali' ? 3.4 : mood === 'sunset' ? 2.2 : mood === 'monsoon' ? 1.5 : 0.72
  })

  return (
    <group position={[x, 0, z]} name={`vedic-mandapa-${idx}`}>
      {/* Stepped carved sandstone & granite jagati plinth */}
      <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
        <boxGeometry args={[8.4, 0.9, 8.4]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.14}
          color="#ffe2ce"
          roughness={0.74}
        />
      </mesh>
      <mesh receiveShadow position={[0, 1.0, 0]}>
        <boxGeometry args={[7.4, 0.24, 7.4]} />
        <meshStandardMaterial
          map={textures.marble}
          bumpMap={textures.marbleBump}
          bumpScale={0.04}
          color={royal.marbleWarm}
          roughness={0.36}
          metalness={0.06}
        />
      </mesh>
      {/* 8 sculpted fluted temple pillars + corbelled potika square brackets */}
      {[
        [-2.7, -2.7],
        [0, -2.7],
        [2.7, -2.7],
        [-2.7, 0],
        [2.7, 0],
        [-2.7, 2.7],
        [0, 2.7],
        [2.7, 2.7],
      ].map(([px, pz], i) => (
        <group key={i} position={[px, 1.12, pz]}>
          <mesh geometry={pillarGeo} castShadow scale={[0.88, 1.0, 0.88]}>
            <meshStandardMaterial color="#f5dec0" roughness={0.48} />
          </mesh>
          <mesh position={[0, 4.3, 0]}>
            <boxGeometry args={[1.08, 0.28, 1.08]} />
            <meshStandardMaterial color={royal.kalingaOchre} roughness={0.68} />
          </mesh>
        </group>
      ))}

      {/* Flat trabeate carved stone architrave lintel & deep overhanging kapota eave */}
      <mesh castShadow position={[0, 5.62, 0]}>
        <boxGeometry args={[7.6, 0.42, 7.6]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.12}
          color="#ffe6d4"
          roughness={0.72}
        />
      </mesh>
      <mesh castShadow position={[0, 5.95, 0]}>
        <boxGeometry args={[8.7, 0.36, 8.7]} />
        <meshStandardMaterial color="#d49354" roughness={0.66} />
      </mesh>

      {/* Stepped pyramidal Nagara / Samvarana carved stone temple roof */}
      <mesh
        geometry={roofGeo}
        castShadow
        position={[0, 6.12, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[4.85, 3.6, 4.85]}
      >
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.12}
          color="#ffe0be"
          roughness={0.66}
        />
      </mesh>
      {/* Golden frieze lip at mid-roof catching sunlight */}
      <mesh position={[0, 6.26, 0]}>
        <boxGeometry args={[8.1, 0.16, 8.1]} />
        <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.22} />
      </mesh>

      {/* Fluted cushion stone Amalaka disc & gleaming stacked golden Kalasha finial */}
      <mesh geometry={amalakaGeo} castShadow position={[0, 10.65, 0]} scale={[0.68, 0.65, 0.68]}>
        <meshStandardMaterial color={royal.jaisalmerGold} roughness={0.52} />
      </mesh>
      <mesh geometry={kalashaGeo} position={[0, 11.42, 0]} scale={[1.05, 1.15, 1.05]}>
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
      </mesh>

      {/* Hanging inner brass temple diya lamp */}
      <mesh position={[0, 4.85, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1.1, 6]} />
        <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.24} />
      </mesh>
      <mesh position={[0, 4.25, 0]}>
        <octahedronGeometry args={[0.38, 1]} />
        <meshStandardMaterial ref={lampRef} color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.72} />
      </mesh>
    </group>
  )
}

/** Monumental Great Sanchi Torana Ceremonial Gateway (3rd c. BCE Madhya Pradesh)
 *  framing the wide-open sacred sky, Pushkarani tank, golden Sun-Chariot temple,
 *  Brihadeeswarar Vimana & towering snow-capped Himalayas! */
function GrandSanchiTorana({ shadowTex }: { shadowTex: CanvasTexture }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const pennantRefs = useRef<(Group | null)[]>([])
  const torchRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const beamLowerGeo = useMemo(() => getToranaBeamGeometry(26.6, 1.35, 1.55, 2.15), [])
  const beamMidGeo = useMemo(() => getToranaBeamGeometry(27.8, 1.45, 1.55, 2.15), [])
  const beamTopGeo = useMemo(() => getToranaBeamGeometry(29.0, 1.65, 1.7, 2.2), [])
  const bellGeo = useMemo(() => getAshokaBellCapitalGeometry(), [])

  const toranPts = useMemo(() => {
    const arr: { x: number; y: number; col: string; leaf: boolean; tassel: boolean }[] = []
    const steps = 25
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1)
      const x = -8.4 + t * 16.8
      const archRise = Math.sin(t * Math.PI) * 1.05
      const scallop = Math.abs(Math.sin(t * Math.PI * 6)) * 0.34
      const y = 11.48 + archRise - scallop
      arr.push({
        x,
        y,
        col: i % 4 === 0 ? '#f59e0b' : i % 4 === 1 ? '#ea580c' : i % 4 === 2 ? '#fbbf24' : '#2f7a44',
        leaf: i % 3 === 1,
        tassel: i % 6 === 3,
      })
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const mood = useRoyalStore.getState().weatherMood
    pennantRefs.current.forEach((p, i) => {
      if (p) p.rotation.z = Math.sin(t * 2.2 + i * 1.2) * 0.1
    })
    const boost = mood === 'diwali' ? 3.8 : mood === 'sunset' ? 2.4 : mood === 'monsoon' ? 1.6 : 0.85
    torchRefs.current.forEach((m) => {
      if (m) m.emissiveIntensity = boost
    })
  })

  return (
    <group position={[0, 0, 44]} name="grand-india-triumphal-arch">
      {/* Massive square sculpted Sanchi sandstone Torana pillars framing a wide 18m open sky passage */}
      {[-10.1, 10.1].map((px, ti) => (
        <group key={ti} position={[px, 0, 0]}>
          <ContactShadowDisc tex={shadowTex} rx={3.6} rz={3.6} opacity={0.9} />
          {/* Stepped carved sandstone & dark granite foundation base */}
          <mesh castShadow receiveShadow position={[0, 0.75, 0]}>
            <boxGeometry args={[4.4, 1.5, 4.4]} />
            <meshStandardMaterial
              map={textures.sandstone}
              bumpMap={textures.sandstoneBump}
              bumpScale={0.15}
              color="#d9aa89"
              roughness={0.78}
            />
          </mesh>
          {/* Main square sculpted pillar shaft with hand-chiseled Sanchi relief carvings */}
          <mesh castShadow receiveShadow position={[0, 6.2, 0]}>
            <boxGeometry args={[2.9, 9.6, 2.9]} />
            <meshStandardMaterial
              map={textures.toranaCarving}
              bumpMap={textures.toranaCarvingBump}
              bumpScale={0.22}
              color="#ffe5ca"
              roughness={0.64}
            />
          </mesh>
          {/* Carved projecting belt mouldings dividing narrative relief panels */}
          {[3.6, 6.4, 9.2].map((my) => (
            <group key={my} position={[0, my, 0]}>
              <mesh>
                <boxGeometry args={[3.32, 0.34, 3.32]} />
                <meshStandardMaterial color="#c8864a" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.19, 0]}>
                <boxGeometry args={[3.14, 0.08, 3.14]} />
                <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.28} />
              </mesh>
            </group>
          ))}
          {/* Iconic lotus bell capital crowning each pillar */}
          <mesh geometry={bellGeo} castShadow position={[0, 10.95, 0]} scale={[2.25, 1.35, 2.25]}>
            <meshStandardMaterial color="#e6a65d" roughness={0.54} />
          </mesh>
          {/* Vertical square extension block anchoring the 3 curved crossbeams */}
          <mesh castShadow position={[0, 15.8, 0]}>
            <boxGeometry args={[2.65, 6.8, 2.55]} />
            <meshStandardMaterial
              map={textures.toranaCarving}
              bumpMap={textures.toranaCarvingBump}
              bumpScale={0.2}
              color="#ffe6cc"
              roughness={0.62}
            />
          </mesh>
          {/* Carved concentric brass & sandstone lotus boss medallions on front & back pillar extensions */}
          {[-1.34, 1.34].map((mz, mi) => (
            <group key={mi}>
              {[13.5, 16.0, 18.6].map((my) => (
                <LotusMedallionBoss
                  key={my}
                  position={[0, my, mz]}
                  rotation={[0, mz < 0 ? Math.PI : 0, 0]}
                  radius={0.78}
                  petals={8}
                />
              ))}
            </group>
          ))}
          {/* Crowning stone Triratna / lotus finial flanking the central Dharmachakra */}
          <group position={[0, 19.65, 0]}>
            <mesh castShadow position={[0, 0.65, 0]}>
              <cylinderGeometry args={[0.42, 0.78, 1.3, 8]} />
              <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.85, 0]}>
              <octahedronGeometry args={[0.68, 1]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
            </mesh>
            {/* Side curving lotus horns evocative of Sanchi's Triratna emblem */}
            {[-0.85, 0.85].map((hx) => (
              <mesh key={hx} position={[hx, 1.45, 0]} rotation={[0, 0, hx > 0 ? -0.45 : 0.45]}>
                <coneGeometry args={[0.26, 1.35, 8]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
              </mesh>
            ))}
          </group>
          {/* Glowing brass temple diya bowl lamp facing the arrival plaza */}
          <mesh position={[0, 2.25, 2.0]}>
            <octahedronGeometry args={[0.42, 1]} />
            <meshStandardMaterial
              ref={(m) => {
                torchRefs.current[ti] = m
              }}
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={0.85}
            />
          </mesh>
          {/* Fluttering saffron & crimson temple flags (dhwaja) */}
          <group
            ref={(g) => {
              pennantRefs.current[ti] = g
            }}
            position={[px > 0 ? 1.85 : -1.85, 18.8, 0]}
          >
            <mesh position={[0, 1.85, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 3.8, 6]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[px > 0 ? 1.15 : -1.15, 3.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.62, 2.35, 3]} />
              <meshStandardMaterial color={ti === 0 ? royal.saffronSilk : royal.crimsonSilk} roughness={0.62} />
            </mesh>
          </group>
        </group>
      ))}

      {/* THREE SOARING CURVED SANCHI TORANA ARCHITRAVE CROSSBEAMS with spiral volute scroll ends */}
      {[
        { geo: beamLowerGeo, y: 12.15, endX: 13.5, endY: 12.9, rise: 1.35, thick: 1.55 },
        { geo: beamMidGeo, y: 14.7, endX: 14.1, endY: 15.45, rise: 1.45, thick: 1.55 },
        { geo: beamTopGeo, y: 17.35, endX: 14.7, endY: 18.18, rise: 1.65, thick: 1.7 },
      ].map((b, bi) => (
        <group key={bi}>
          <mesh geometry={b.geo} position={[0, b.y, 0]} castShadow receiveShadow>
            <meshStandardMaterial
              map={textures.toranaBeamCarving}
              bumpMap={textures.toranaBeamCarvingBump}
              bumpScale={0.28}
              color="#ffe6c8"
              roughness={0.6}
            />
          </mesh>
          {/* Carved concentric lotus rosette bosses following the exact quadratic arch curve */}
          {[-1.24, 1.24].map((fz) => (
            <group key={fz}>
              {[-6.2, -3.1, 0, 3.1, 6.2].map((lx) => {
                const u = lx / (b.endX - 0.2)
                const archY = b.y + b.thick * 0.52 + (1 - u * u) * b.rise
                return (
                  <LotusMedallionBoss
                    key={lx}
                    position={[lx, archY, fz]}
                    rotation={[0, fz < 0 ? Math.PI : 0, 0]}
                    radius={0.44}
                    petals={6}
                  />
                )
              })}
            </group>
          ))}
          {/* Iconic Sanchi spiral volute scroll drums capped with sculpted lotus bosses */}
          {[-b.endX, b.endX].map((ex) => (
            <group key={ex} position={[ex, b.endY, 0]}>
              <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[1.0, 1.0, 2.32, 16]} />
                <meshStandardMaterial color="#c98e54" roughness={0.66} />
              </mesh>
              <LotusMedallionBoss position={[0, 0, 1.18]} radius={0.94} petals={8} />
              <LotusMedallionBoss position={[0, 0, -1.18]} rotation={[0, Math.PI, 0]} radius={0.94} petals={8} />
            </group>
          ))}
        </group>
      ))}

      {/* Vertical carved stone spacer uprights between the three arched beams */}
      {[-4.6, 0, 4.6].map((ux) => (
        <group key={ux}>
          <mesh castShadow position={[ux, 14.45 + (ux === 0 ? 0.35 : 0.1), 0]}>
            <boxGeometry args={[0.92, 1.85, 1.65]} />
            <meshStandardMaterial color="#d89756" roughness={0.68} />
          </mesh>
          <mesh castShadow position={[ux, 17.05 + (ux === 0 ? 0.42 : 0.12), 0]}>
            <boxGeometry args={[0.92, 1.9, 1.65]} />
            <meshStandardMaterial color="#d89756" roughness={0.68} />
          </mesh>
        </group>
      ))}

      {/* Crowning monumental golden 24-spoke Dharmachakra / Ashoka Chakra centerpiece! */}
      <group position={[0, 20.6, 0]}>
        <mesh position={[0, -0.4, 0]}>
          <cylinderGeometry args={[0.95, 1.35, 0.9, 10]} />
          <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.22} />
        </mesh>
        <Dharmachakra position={[0, 1.45, 0]} scale={1.52} />
      </group>

      {/* Refined scalloped mango-leaf & saffron marigold toran garland on BOTH faces of the Torana */}
      {[-1.24, 1.24].map((gz) => (
        <group key={gz} position={[0, 0, gz]}>
          {toranPts.map((pt, i) => (
            <group key={i} position={[pt.x, pt.y, 0]}>
              <mesh>
                <sphereGeometry args={[0.145, 7, 6]} />
                <meshStandardMaterial color={pt.col} roughness={0.62} />
              </mesh>
              {pt.leaf && (
                <mesh position={[0, -0.22, 0]} scale={[0.55, 1.35, 0.25]}>
                  <coneGeometry args={[0.16, 0.28, 5]} />
                  <meshStandardMaterial color="#2f7040" roughness={0.72} />
                </mesh>
              )}
              {pt.tassel && (
                <>
                  <mesh position={[0, -0.36, 0]}>
                    <cylinderGeometry args={[0.022, 0.022, 0.56, 6]} />
                    <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.22} />
                  </mesh>
                  <mesh position={[0, -0.68, 0]}>
                    <coneGeometry args={[0.1, 0.24, 7]} />
                    <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.16} />
                  </mesh>
                </>
              )}
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

/** Soft volumetric golden morning & sunset sun shafts slanting through the Sanchi Torana */
function MorningSunShafts() {
  const matRefs = useRef<(MeshBasicMaterial | null)[]>([])

  useFrame(({ clock }) => {
    const mood = useRoyalStore.getState().weatherMood
    const targetOp = mood === 'morning' ? 0.085 : mood === 'sunset' ? 0.072 : 0.0
    const colHex = mood === 'sunset' ? '#fdba74' : '#fef3c7'
    const t = clock.elapsedTime
    matRefs.current.forEach((m, i) => {
      if (!m) return
      const breath = 0.85 + Math.sin(t * 0.55 + i * 1.4) * 0.15
      m.opacity = targetOp * breath
      m.color.set(colHex)
      m.visible = m.opacity > 0.005
    })
  })

  return (
    <group position={[0, 12.2, 42]} rotation={[0.18, 0, -0.42]} name="torana-sun-shafts">
      {[-5.2, 0, 5.2].map((ox, i) => (
        <mesh key={ox} position={[ox, -1.2, i === 1 ? -1.4 : 0.6]}>
          <planeGeometry args={[4.4 + (i === 1 ? 1.8 : 0), 28]} />
          <meshBasicMaterial
            ref={(m) => {
              matRefs.current[i] = m
            }}
            color="#fef3c7"
            transparent
            opacity={0.085}
            blending={AdditiveBlending}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

/** Properly proportioned sculpted ceremonial marble temple guardian elephant (Gajathara) */
function RoyalStoneElephant({
  x,
  z,
  side,
  shadowTex,
}: {
  x: number
  z: number
  side: number
  shadowTex: CanvasTexture
}) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const trunkGeo = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(0, 2.38, -1.52),
      new Vector3(0, 2.15, -2.02),
      new Vector3(0, 2.55, -2.35),
      new Vector3(0, 3.22, -2.18),
    ])
    return new TubeGeometry(curve, 16, 0.22, 10, false)
  }, [])
  const tuskL = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(-0.34, 2.25, -1.62),
      new Vector3(-0.46, 2.18, -2.15),
      new Vector3(-0.38, 2.45, -2.52),
    ])
    return new TubeGeometry(curve, 10, 0.065, 7, false)
  }, [])
  const tuskR = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(0.34, 2.25, -1.62),
      new Vector3(0.46, 2.18, -2.15),
      new Vector3(0.38, 2.45, -2.52),
    ])
    return new TubeGeometry(curve, 10, 0.065, 7, false)
  }, [])

  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI + side * 0.42, 0]}>
      <ContactShadowDisc tex={shadowTex} rx={2.55} rz={3.15} opacity={0.95} />
      <mesh castShadow receiveShadow position={[0, 0.34, 0]}>
        <boxGeometry args={[2.95, 0.68, 4.05]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.14}
          color="#d99f7c"
          roughness={0.76}
        />
      </mesh>
      {/* Carved antique brass cornice band & stepped plinth molding */}
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[3.22, 0.24, 4.32]} />
        <meshStandardMaterial color="#b4754e" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.69, 0]}>
        <boxGeometry args={[3.04, 0.1, 4.14]} />
        <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh receiveShadow position={[0, 0.88, 0]}>
        <boxGeometry args={[2.52, 0.22, 3.62]} />
        <meshStandardMaterial color={royal.marbleWarm} roughness={0.36} />
      </mesh>
      {[
        [-0.56, -0.78],
        [0.56, -0.78],
        [-0.56, 0.78],
        [0.56, 0.78],
      ].map(([lx, lz], li) => (
        <mesh key={li} castShadow position={[lx, 1.48, lz]}>
          <cylinderGeometry args={[0.25, 0.3, 1.08, 10]} />
          <meshStandardMaterial color="#f0e7d5" roughness={0.42} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 2.15, 0.05]} scale={[0.92, 0.84, 1.38]}>
        <sphereGeometry args={[0.96, 16, 12]} />
        <meshStandardMaterial color="#f4ecdc" roughness={0.38} />
      </mesh>
      <mesh castShadow position={[0, 2.48, -1.16]}>
        <sphereGeometry args={[0.7, 14, 12]} />
        <meshStandardMaterial color="#f4ecdc" roughness={0.38} />
      </mesh>
      {[-0.78, 0.78].map((ex) => (
        <mesh key={ex} castShadow position={[ex, 2.42, -0.96]} rotation={[0, ex > 0 ? 0.35 : -0.35, 0]} scale={[0.22, 0.88, 0.68]}>
          <sphereGeometry args={[0.68, 10, 10]} />
          <meshStandardMaterial color="#e8decb" roughness={0.44} />
        </mesh>
      ))}
      <mesh geometry={trunkGeo} castShadow>
        <meshStandardMaterial color="#f4ecdc" roughness={0.38} />
      </mesh>
      <mesh geometry={tuskL}>
        <meshStandardMaterial color="#fffdf5" roughness={0.22} />
      </mesh>
      <mesh geometry={tuskR}>
        <meshStandardMaterial color="#fffdf5" roughness={0.22} />
      </mesh>
      <mesh position={[0, 2.74, 0.08]}>
        <boxGeometry args={[1.56, 0.42, 1.72]} />
        <meshStandardMaterial map={textures.brocade} roughness={0.55} />
      </mesh>
      <mesh position={[0, 3.04, -1.18]}>
        <octahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
      </mesh>
    </group>
  )
}

/** Sacred Nandavanam Temple Flower Garden featuring Tulsi planters, layered Ashoka trees,
 *  brass Kalasha flower urns, and warm terracotta oil-lamp borders. */
function NandavanamGarden({ x, z, len = 18 }: { x: number; z: number; len?: number }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const urnGeo = useMemo(() => getRoyalUrnGeometry(), [])
  const longBed = len >= 30

  return (
    <group position={[x, 0, z]}>
      <mesh receiveShadow position={[0, 0.16, 0]}>
        <boxGeometry args={[4.4, 0.32, len]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.12}
          color="#e8bc9f"
          roughness={0.76}
        />
      </mesh>
      <mesh receiveShadow position={[0, 0.24, 0]}>
        <boxGeometry args={[3.7, 0.22, len - 0.8]} />
        <meshStandardMaterial color={royal.emeraldDark} roughness={0.9} />
      </mesh>
      {/* Sculpted tall Indian Ashoka trees framing the sacred temple walk */}
      {[-len * 0.36, len * 0.36].map((cz, i) => (
        <group key={i} position={[0, 0.34, cz]}>
          <mesh castShadow position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.14, 0.22, 0.9, 7]} />
            <meshStandardMaterial color="#5c3a21" roughness={0.92} />
          </mesh>
          {[0.95, 1.9, 2.8, 3.65].map((cy, ti) => (
            <mesh key={ti} castShadow position={[0, cy, 0]} scale={[1 - ti * 0.16, 1.38, 1 - ti * 0.16]}>
              <sphereGeometry args={[0.68, 10, 8]} />
              <meshStandardMaterial color={ti % 2 === 0 ? '#235e32' : '#31763d'} roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Brass Kalasha lotus urns brimming with marigolds & crimson hibiscus */}
      {(longBed ? [-len * 0.18, 0, len * 0.18] : [0]).map((uz, ui) => (
        <group key={ui} position={[0, 0.34, uz]}>
          <mesh geometry={urnGeo} scale={[0.76, 0.76, 0.76]}>
            <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color={ui % 2 === 0 ? royal.marigold : royal.crimsonSilk} roughness={0.78} />
          </mesh>
        </group>
      ))}
      {/* Low jasmine & marigold border tufts */}
      {Array.from({ length: 6 }).map((_, i) => {
        const fz = -len * 0.42 + (i / 5) * len * 0.84
        const col = i % 3 === 0 ? royal.marigold : i % 3 === 1 ? '#f8fafc' : royal.marigoldDeep
        return (
          <mesh key={i} position={[i % 2 === 0 ? -1.32 : 1.32, 0.44, fz]}>
            <sphereGeometry args={[0.32, 8, 7]} />
            <meshStandardMaterial color={col} roughness={0.8} />
          </mesh>
        )
      })}
    </group>
  )
}

/** Sunlit drifting golden petals & marigold motes floating lazily through the Sanchi Torana */
function GoldenPetals() {
  const count = 88
  const meshRef = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])

  const seeds = useMemo(() => {
    const arr: { x: number; y: number; z: number; sp: number; ph: number; rot: number; col: Color }[] = []
    const palette = [new Color('#fde68a'), new Color('#f59e0b'), new Color('#fb923c'), new Color('#fda4af')]
    for (let i = 0; i < count; i++) {
      arr.push({
        x: ((i * 73.1) % 68) - 34,
        y: 1.4 + ((i * 19.7) % 16),
        z: 14 + ((i * 41.3) % 58),
        sp: 0.25 + ((i * 11.3) % 10) * 0.04,
        ph: i * 1.37,
        rot: i * 0.72,
        col: palette[i % palette.length],
      })
    }
    return arr
  }, [])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) return
    const t = clock.elapsedTime
    for (let i = 0; i < count; i++) {
      const s = seeds[i]
      const y = ((s.y - t * s.sp) % 16 + 16) % 16 + 1.2
      const x = s.x + Math.sin(t * 0.7 + s.ph) * 2.2
      const z = s.z + Math.cos(t * 0.55 + s.ph) * 1.8
      dummy.position.set(x, y, z)
      dummy.rotation.set(t * 0.9 + s.rot, t * 0.6 + s.ph, s.rot)
      dummy.scale.set(1.2, 0.25, 0.85)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      frustumCulled={false}
      name="golden-courtyard-petals"
    >
      <octahedronGeometry args={[0.16, 0]} />
      <meshStandardMaterial
        color="#fcd34d"
        emissive="#f59e0b"
        emissiveIntensity={0.35}
        roughness={0.55}
      />
    </instancedMesh>
  )
}

/** 100% Indigenous Ancient Indian Hero Architecture: Sanchi Torana, Vedic Mandapas,
 *  Hampi trabeate colonnades, Ashoka Stambhas, Gajathara elephants & Nandavanam flower gardens. */
export function GrandIndiaHero() {
  const urnGeo = useMemo(() => getRoyalUrnGeometry(), [])
  const shadowTex = useMemo(() => createContactShadowTexture(), [])
  const incenseTex = useMemo(() => createIncenseWispTexture(), [])
  const flameHaloTex = useMemo(() => createFlameHaloTexture(), [])

  useEffect(
    () => () => {
      shadowTex.dispose()
      incenseTex.dispose()
      flameHaloTex.dispose()
    },
    [shadowTex, incenseTex, flameHaloTex],
  )

  return (
    <group name="grand-india-hero-architecture">
      {/* Monumental Great Sanchi Torana framing the sky, Sun-Chariot & Brihadeeswarar */}
      <GrandSanchiTorana shadowTex={shadowTex} />

      {/* Keep central open park unobstructed so Kailasa Temple, Konark & Kedarnath have clear sightlines */}
      <VedicMandapaPavilion x={-26} z={-30} idx={0} />
      <VedicMandapaPavilion x={26} z={-30} idx={1} />

      {/* Twin Ashokan / Sarnath monolithic Stambha victory pillars crowning the arrival plaza */}
      <AshokaStambha x={-15.6} z={56.5} shadowTex={shadowTex} />
      <AshokaStambha x={15.6} z={56.5} shadowTex={shadowTex} />

      {/* Twin sculpted ceremonial marble temple elephants (Gajathara) welcoming visitors */}
      <RoyalStoneElephant x={-8.4} z={52.5} side={1} shadowTex={shadowTex} />
      <RoyalStoneElephant x={8.4} z={52.5} side={-1} shadowTex={shadowTex} />

      {/* Gilded brass arrival diya urn pedestals with carved stepped trim & rising incense wisps */}
      {[-10.8, 10.8].map((bx) => (
        <group key={bx} position={[bx, 0, 59]}>
          <ContactShadowDisc tex={shadowTex} rx={2.05} rz={2.05} opacity={0.92} />
          <mesh receiveShadow position={[0, 0.14, 0]}>
            <cylinderGeometry args={[1.28, 1.42, 0.28, 8]} />
            <meshStandardMaterial color="#a86442" roughness={0.82} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.9, 1.18, 0.78, 8]} />
            <meshStandardMaterial color={royal.sandstone} roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[1.06, 1.1, 0.12, 8]} />
            <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.26} />
          </mesh>
          <mesh position={[0, 1.05, 0]}>
            <cylinderGeometry args={[1.0, 0.92, 0.14, 8]} />
            <meshStandardMaterial color={royal.marbleWarm} roughness={0.4} />
          </mesh>
          <mesh geometry={urnGeo} position={[0, 1.12, 0]} scale={[1.15, 1.25, 1.15]}>
            <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.2} />
          </mesh>
          <DiyaUrnFlame haloTex={flameHaloTex} phase={bx > 0 ? 1.7 : 0} />
          <UrnIncenseWisps tex={incenseTex} x={0} z={0} />
        </group>
      ))}

      {/* Compact flanking arrival gardens keeping the heartland open and uncluttered */}
      <NandavanamGarden x={-19.5} z={58} len={14} />
      <NandavanamGarden x={19.5} z={58} len={14} />

      {/* Carved sandstone walkway curbs, scattered fallen marigold petals & courtyard grass tufts */}
      <ArrivalCourtyardDetails />
      {/* Stepped sandstone terrace outcrop, flowering shrubs & clay diyas balancing the left slope */}
      <LeftTerraceGardenDressing />

      {/* Floating sunlit marigold & golden petals gently drifting across the ceremonial court */}
      <GoldenPetals />
      {/* Soft angled golden sun rays slanting through the Sanchi Torana */}
      <MorningSunShafts />
      {/* Warm golden Diwali fairy string lights draped across Torana & Mandapas */}
      <DiwaliFairyStringLights />
    </group>
  )
}

/** Tactile arrival courtyard details: carved sandstone path curbs, scattered marigold petals & low grass tufts */
function ArrivalCourtyardDetails() {
  const petalRef = useRef<InstancedMesh>(null)
  const tuftRef = useRef<InstancedMesh>(null)

  const petals = useMemo(() => {
    const arr: { x: number; z: number; rot: number; sc: number; col: Color }[] = []
    const palette = [new Color('#f59e0b'), new Color('#ea580c'), new Color('#fbbf24'), new Color('#e11d48')]
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const zSpread = 41.5 + ((i * 17.3) % 24.5)
      const xOff = 3.8 + ((i * 9.7) % 8.4)
      arr.push({
        x: side * xOff,
        z: zSpread,
        rot: i * 1.13,
        sc: 0.75 + (i % 4) * 0.2,
        col: palette[i % palette.length],
      })
    }
    return arr
  }, [])

  const tufts = useMemo(() => {
    const anchors: [number, number][] = [
      [-10.8, 59], [10.8, 59], // urn pedestals
      [-8.4, 52.5], [8.4, 52.5], // guardian elephants
      [-15.6, 56.5], [15.6, 56.5], // Ashoka pillars
      [-10.1, 44], [10.1, 44], // Torana piers
    ]
    const arr: { x: number; z: number; rot: number; sc: number }[] = []
    anchors.forEach(([ax, az], ai) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + ai * 0.6
        const r = ai < 2 ? 1.85 : ai < 4 ? 2.55 : 2.95
        arr.push({
          x: ax + Math.cos(a) * r,
          z: az + Math.sin(a) * r,
          rot: a,
          sc: 0.72 + ((ai + k) % 3) * 0.22,
        })
      }
    })
    return arr
  }, [])

  useEffect(() => {
    const dummy = new Object3D()
    if (petalRef.current) {
      petals.forEach((p, i) => {
        dummy.position.set(p.x, 0.048, p.z)
        dummy.rotation.set(-Math.PI / 2, p.rot, 0)
        dummy.scale.set(p.sc, p.sc * 0.7, 1)
        dummy.updateMatrix()
        petalRef.current!.setMatrixAt(i, dummy.matrix)
        petalRef.current!.setColorAt(i, p.col)
      })
      petalRef.current.instanceMatrix.needsUpdate = true
      if (petalRef.current.instanceColor) petalRef.current.instanceColor.needsUpdate = true
    }
    if (tuftRef.current) {
      tufts.forEach((tf, i) => {
        dummy.position.set(tf.x, 0.14 * tf.sc, tf.z)
        dummy.rotation.set(0, tf.rot, 0)
        dummy.scale.set(tf.sc, tf.sc * 0.85, tf.sc)
        dummy.updateMatrix()
        tuftRef.current!.setMatrixAt(i, dummy.matrix)
      })
      tuftRef.current.instanceMatrix.needsUpdate = true
    }
  }, [petals, tufts])

  return (
    <group name="arrival-courtyard-details">
      {/* Carved sandstone curb edges framing the straight northern stone border clear of both rangoli medallions */}
      {[-5.45, 5.45].map((cx) => (
        <group key={cx}>
          <mesh receiveShadow position={[cx, 0.08, 44.2]}>
            <boxGeometry args={[0.36, 0.16, 5.4]} />
            <meshStandardMaterial color="#d2a376" roughness={0.78} />
          </mesh>
          <mesh position={[cx, 0.175, 44.2]}>
            <boxGeometry args={[0.24, 0.035, 5.2]} />
            <meshStandardMaterial color="#c08a52" roughness={0.62} />
          </mesh>
        </group>
      ))}
      {/* Fallen marigold & rose petals scattered softly across courtyard edges */}
      <instancedMesh ref={petalRef} args={[undefined, undefined, petals.length]}>
        <circleGeometry args={[0.16, 6]} />
        <meshStandardMaterial roughness={0.78} />
      </instancedMesh>
      {/* Low natural sage-olive grass tufts breaking up plinth edges */}
      <instancedMesh ref={tuftRef} args={[undefined, undefined, tufts.length]}>
        <coneGeometry args={[0.24, 0.36, 5]} />
        <meshStandardMaterial color="#4b6b3e" roughness={0.92} />
      </instancedMesh>
    </group>
  )
}

/** Balancing stepped sandstone retaining terrace, boulders, flowering shrubs & clay diyas along the left slope */
function LeftTerraceGardenDressing() {
  const diyaMats = useRef<(MeshStandardMaterial | null)[]>([])

  useFrame(({ clock }) => {
    const mood = useRoyalStore.getState().weatherMood
    const base = mood === 'diwali' ? 2.9 : mood === 'sunset' ? 1.9 : mood === 'monsoon' ? 1.3 : 0.42
    const flicker = 0.92 + Math.sin(clock.elapsedTime * 8.4) * 0.08
    diyaMats.current.forEach((m) => {
      if (m) m.emissiveIntensity = base * flicker
    })
  })

  return (
    <group position={[-24.2, 0, 56.8]} rotation={[0, 0.24, 0]} name="left-foreground-terrace">
      {/* Low stepped sandstone retaining wall hugging the green slope */}
      <mesh receiveShadow position={[0, 0.65, 0]}>
        <boxGeometry args={[4.4, 1.3, 12.2]} />
        <meshStandardMaterial color={royal.sandstone} roughness={0.86} />
      </mesh>
      <mesh receiveShadow position={[-1.4, 1.45, -0.4]}>
        <boxGeometry args={[3.2, 1.1, 9.6]} />
        <meshStandardMaterial color="#b46c48" roughness={0.88} />
      </mesh>
      {/* Carved sandstone cornice lip */}
      <mesh position={[2.22, 1.28, 0]}>
        <boxGeometry args={[0.36, 0.2, 12.5]} />
        <meshStandardMaterial color="#e0c39a" roughness={0.76} />
      </mesh>
      {/* Natural weathered sandstone boulders softening the mound transition */}
      {[
        [-2.2, 2.35, -3.8, 1.35, 0.9, 1.1, '#7c6f63'],
        [-0.8, 1.8, 4.4, 1.05, 0.72, 0.95, '#8a7a69'],
        [-3.4, 3.0, 1.6, 1.55, 1.0, 1.25, '#6e645b'],
      ].map(([x, y, z, sx, sy, sz, col], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]} scale={[sx as number, sy as number, sz as number]}>
          <dodecahedronGeometry args={[1.0, 1]} />
          <meshStandardMaterial color={col as string} roughness={0.94} />
        </mesh>
      ))}
      {/* Layered flowering marigold & bougainvillea shrubs */}
      {[
        [1.1, 1.5, -4.2, '#2d5a35', '#f59e0b'],
        [0.4, 1.58, -1.6, '#36683c', '#e11d48'],
        [1.2, 1.5, 1.4, '#295432', '#ea580c'],
        [-0.4, 2.22, 2.2, '#3a6e42', '#fbbf24'],
        [-1.1, 2.26, -2.5, '#2f5d38', '#db2777'],
        [0.8, 1.45, 4.6, '#33643b', '#f97316'],
      ].map(([x, y, z, leaf, flower], i) => (
        <group key={i} position={[x as number, y as number, z as number]}>
          <mesh scale={[1.1, 0.72, 1.05]}>
            <sphereGeometry args={[0.92, 10, 8]} />
            <meshStandardMaterial color={leaf as string} roughness={0.9} />
          </mesh>
          <mesh position={[0.38, 0.42, 0.25]}>
            <sphereGeometry args={[0.22, 7, 6]} />
            <meshStandardMaterial color={flower as string} roughness={0.7} />
          </mesh>
          <mesh position={[-0.32, 0.48, -0.18]}>
            <sphereGeometry args={[0.19, 7, 6]} />
            <meshStandardMaterial color={flower as string} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {/* Two potted clay diyas crowning the front parapet corners */}
      {[-5.2, 5.2].map((dz, i) => (
        <group key={dz} position={[1.9, 1.38, dz]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.42, 0.28, 0.44, 10]} />
            <meshStandardMaterial color="#a85532" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <coneGeometry args={[0.16, 0.36, 8]} />
            <meshStandardMaterial
              ref={(m) => {
                diyaMats.current[i] = m
              }}
              color="#fde68a"
              emissive="#f59e0b"
              emissiveIntensity={0.45}
              roughness={0.35}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function DiwaliFairyStringLights() {
  const mood = useRoyalStore((s) => s.weatherMood)
  if (mood !== 'diwali') return null
  const strands: [number, number, number, number][] = [
    [-9.5, 44, 9.5, 44],
    [-26, -30, 0, -40],
    [26, -30, 0, -40],
    [-26, 36, -15.6, 56.5],
    [26, 36, 15.6, 56.5],
  ]
  return (
    <group name="diwali-fairy-string-lights">
      {strands.map(([x0, z0, x1, z1], si) => (
        <group key={si}>
          {Array.from({ length: 13 }).map((_, i) => {
            const t = i / 12
            const px = x0 + (x1 - x0) * t
            const pz = z0 + (z1 - z0) * t
            const baseH = si === 0 ? 11.4 : 9.8
            const sag = Math.sin(t * Math.PI) * (si === 0 ? 1.6 : 2.8)
            const col = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb923c' : '#fef9c3'
            return (
              <mesh key={i} position={[px, baseH - sag, pz]}>
                <sphereGeometry args={[0.24, 7, 6]} />
                <meshBasicMaterial color={col} />
              </mesh>
            )
          })}
        </group>
      ))}
    </group>
  )
}
