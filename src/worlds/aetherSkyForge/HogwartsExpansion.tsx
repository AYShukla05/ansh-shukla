import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Shape,
  type Group,
  type PointLight,
  type SpriteMaterial,
} from 'three'
import {
  GREAT_HALL_DECK_Y,
  GREAT_HALL_POS,
  GREAT_HALL_RADIUS,
  OWLERY_DECK_Y,
  OWLERY_POS,
  OWLERY_RADIUS,
  PORTAL_GATE_POS,
  QUIDDITCH_DECK_Y,
  QUIDDITCH_POS,
  QUIDDITCH_RADIUS,
  VIADUCT_RING_RADIUS,
} from './islandLayout'
import { MOOD_CONFIG, skyPalette } from './palette'
import {
  getCobbleTexture,
  getCrispStarGlowTexture,
  getGlowSpriteTexture,
  getLimestoneBumpTexture,
  getLimestoneTexture,
  getRoofShingleBumpTexture,
  getStainedGlassTexture,
} from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'

const _obj = new Object3D()

const HOUSE_COLORS = [
  { primary: '#8c222e', trim: '#e0b34c' }, // Crimson & Gold
  { primary: '#1f5e42', trim: '#c7d2dc' }, // Emerald & Silver
  { primary: '#204273', trim: '#c99238' }, // Sapphire & Bronze
  { primary: '#c7972e', trim: '#2b2d34' }, // Amber & Charcoal
]

const CASTLE_SLATE = '#1e3354'
const CASTLE_SLATE_LIGHT = '#2a4772'
const CASTLE_STONE = '#c4b49a'
const CASTLE_STONE_DARK = '#8c7d66'
const CASTLE_CRAG = '#61564a'
const CASTLE_CRAG_DARK = '#463f37'

function AlpinePine({ pos, scale = 1 }: { pos: [number, number, number]; scale?: number }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.14, 0.24, 1.5, 6]} />
        <meshStandardMaterial color="#463122" roughness={0.94} />
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <coneGeometry args={[1.08, 2.6, 7]} />
        <meshStandardMaterial color="#1f472e" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <coneGeometry args={[0.8, 2.2, 7]} />
        <meshStandardMaterial color="#2c5e3a" roughness={0.86} flatShading />
      </mesh>
      <mesh position={[0, 4.2, 0]}>
        <coneGeometry args={[0.48, 1.5, 7]} />
        <meshStandardMaterial color="#3c7548" roughness={0.84} flatShading />
      </mesh>
    </group>
  )
}

/** Tall Gothic conical castle turret with corbelled gallery & glowing slit windows */
function CastleTurret({
  pos,
  height,
  radius,
  roofHeight,
  stoneMap,
  glassMat,
  dormerCount = 2,
  accentRoof = CASTLE_SLATE,
}: {
  pos: [number, number, number]
  height: number
  radius: number
  roofHeight: number
  stoneMap: ReturnType<typeof getLimestoneTexture>
  glassMat: MeshStandardMaterial
  dormerCount?: number
  accentRoof?: string
}) {
  return (
    <group position={pos}>
      {/* Stone masonry drum */}
      <mesh position={[0, height * 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 0.94, radius * 1.04, height, 10]} />
        <meshStandardMaterial
          map={stoneMap}
          bumpMap={getLimestoneBumpTexture()}
          bumpScale={0.14}
          color={CASTLE_STONE}
          roughness={0.9}
        />
      </mesh>
      {/* Mid-height stone string course */}
      <mesh position={[0, height * 0.58, 0]}>
        <cylinderGeometry args={[radius * 1.04, radius * 1.02, 0.48, 10]} />
        <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.9} />
      </mesh>
      {/* Corbelled overhanging parapet gallery */}
      <mesh position={[0, height - 0.6, 0]}>
        <cylinderGeometry args={[radius * 1.24, radius * 0.96, 1.55, 10]} />
        <meshStandardMaterial map={stoneMap} color="#7a6c58" roughness={0.88} />
      </mesh>
      <mesh position={[0, height + 0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 1.22, 0.14, 6, 16]} />
        <meshStandardMaterial color={skyPalette.brassDark} metalness={0.8} roughness={0.34} />
      </mesh>
      {/* Tall warm glowing gothic windows */}
      {[0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5].map((ry, i) => (
        <mesh
          key={`win-${i}`}
          position={[Math.sin(ry) * radius * 0.99, height * (0.42 + (i % 2) * 0.28), Math.cos(ry) * radius * 0.99]}
          rotation={[0, ry, 0]}
          material={glassMat}
        >
          <planeGeometry args={[radius * 0.34, Math.min(2.8, height * 0.16)]} />
        </mesh>
      ))}
      {/* Steep slate-blue conical Hogwarts roof */}
      <mesh position={[0, height + roofHeight * 0.5, 0]} castShadow>
        <coneGeometry args={[radius * 1.38, roofHeight, 10]} />
        <meshStandardMaterial
          bumpMap={getRoofShingleBumpTexture()}
          bumpScale={0.1}
          color={accentRoof}
          roughness={0.62}
          metalness={0.16}
        />
      </mesh>
      {/* Tiny dormer accents protruding from roof */}
      {Array.from({ length: dormerCount }).map((_, i) => {
        const ang = (i / dormerCount) * Math.PI * 2 + 0.4
        const dr = radius * 0.85
        return (
          <group key={`dorm-${i}`} position={[Math.cos(ang) * dr, height + roofHeight * 0.26, Math.sin(ang) * dr]} rotation={[0, -ang + Math.PI / 2, 0]}>
            <mesh>
              <boxGeometry args={[radius * 0.42, 1.3, radius * 0.65]} />
              <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.85, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[radius * 0.38, 1.0, 4]} />
              <meshStandardMaterial color={CASTLE_SLATE_LIGHT} roughness={0.62} />
            </mesh>
            <mesh position={[0, -0.02, radius * 0.34]} material={glassMat}>
              <planeGeometry args={[radius * 0.22, 0.62]} />
            </mesh>
          </group>
        )
      })}
      {/* Brass spire finial */}
      <mesh position={[0, height + roofHeight + 1.0, 0]}>
        <cylinderGeometry args={[0.04, 0.12, 2.2, 6]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, height + roofHeight + 2.2, 0]}>
        <octahedronGeometry args={[0.24, 0]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
      </mesh>
    </group>
  )
}

/** Rugged sculpted floating rock underside shared by new castle wings */
function WingFloatingCrag({
  radius,
  depth,
  cobbleMap,
  stoneMap,
  isGrass = false,
}: {
  radius: number
  depth: number
  cobbleMap: ReturnType<typeof getCobbleTexture>
  stoneMap: ReturnType<typeof getLimestoneTexture>
  isGrass?: boolean
}) {
  const blockCount = Math.max(14, Math.round(radius * 1.15))
  return (
    <group>
      {/* Top deck surface */}
      <mesh position={[0, -0.45, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.02, 0.9, 28]} />
        <meshStandardMaterial
          map={isGrass ? undefined : cobbleMap}
          color={isGrass ? '#2f723c' : '#cbb99e'}
          roughness={isGrass ? 0.92 : 0.86}
        />
      </mesh>
      {/* Cascading emerald hanging ivy vines draping over island rims */}
      {Array.from({ length: Math.max(8, Math.round(radius * 0.52)) }).map((_, i) => {
        const a = (i / Math.max(8, Math.round(radius * 0.52))) * Math.PI * 2 + 0.35
        const vr = radius * 1.02
        const vLen = 3.2 + (i % 4) * 1.9
        return (
          <mesh
            key={`wvine-${i}`}
            position={[Math.cos(a) * vr, -vLen * 0.5 - 0.1, Math.sin(a) * vr]}
            rotation={[0, -a, (i % 2 === 0 ? 1 : -1) * 0.06]}
          >
            <boxGeometry args={[0.16, vLen, 0.72 + (i % 3) * 0.28]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#2f7b44' : '#3d9954'} roughness={0.86} />
          </mesh>
        )
      })}
      {/* Thick stacked bastion stone skirt */}
      <mesh position={[0, -1.7, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 1.03, radius * 0.92, 2.2, 24]} />
        <meshStandardMaterial map={stoneMap} color="#5c5348" roughness={0.94} />
      </mesh>
      {Array.from({ length: blockCount }).map((_, i) => {
        const a = (i / blockCount) * Math.PI * 2
        const r = radius * (0.99 + Math.sin(i * 3.7) * 0.04)
        return (
          <mesh key={`wb-${i}`} position={[Math.cos(a) * r, -1.2 - (i % 3) * 0.8, Math.sin(a) * r]} rotation={[0, -a, 0]}>
            <boxGeometry args={[2.0 + (i % 2) * 0.6, 1.3 + (i % 3) * 0.4, 1.7]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#524a40' : '#403a32'} roughness={0.95} flatShading />
          </mesh>
        )
      })}
      {/* Tapered sculpted crag underside */}
      <mesh position={[0, -depth * 0.28 - 1.4, 0]} scale={[radius * 0.92, depth * 0.36, radius * 0.88]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={CASTLE_CRAG} roughness={0.97} flatShading />
      </mesh>
      <mesh position={[0, -depth * 0.58 - 1.2, 0]} scale={[radius * 0.56, depth * 0.32, radius * 0.52]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={CASTLE_CRAG_DARK} roughness={0.97} flatShading />
      </mesh>
      <mesh position={[0, -depth * 0.85 - 1.0, 0]} scale={[radius * 0.26, depth * 0.22, radius * 0.24]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#342e28" roughness={0.97} flatShading />
      </mesh>
      {/* Dangling glowing cyan arcane anchor crystal */}
      <mesh position={[0, -depth - 1.8, 0]} rotation={[Math.PI, 0.5, 0]} scale={[1, 2.8, 1]}>
        <octahedronGeometry args={[0.82, 0]} />
        <meshStandardMaterial
          color={skyPalette.crystalCyan}
          emissive={skyPalette.crystalCyan}
          emissiveIntensity={0.95}
          roughness={0.2}
          metalness={0.22}
        />
      </mesh>
    </group>
  )
}

/** Towering Quidditch brass goalpost trio */
function QuidditchHoops({ pos, rotY }: { pos: [number, number, number]; rotY: number }) {
  const heights = [10.5, 13.8, 10.5]
  const xs = [-3.1, 0, 3.1]
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {heights.map((h, i) => (
        <group key={i} position={[xs[i], 0, 0]}>
          <mesh position={[0, h * 0.5, 0]}>
            <cylinderGeometry args={[0.1, 0.16, h, 8]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.24} />
          </mesh>
          <mesh position={[0, h + 1.35, 0]}>
            <torusGeometry args={[1.32, 0.14, 8, 22]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.94} roughness={0.16} />
          </mesh>
          {/* Base collar */}
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.38, 0.52, 0.5, 8]} />
            <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Tiered house-banner spectator tower with timber cross-bracing, cantilevered wooden balcony & waving pennant */
function HouseTower({
  pos,
  rotY,
  primary,
  trim,
  stoneMap,
}: {
  pos: [number, number, number]
  rotY: number
  primary: string
  trim: string
  stoneMap: ReturnType<typeof getLimestoneTexture>
}) {
  const pennantARef = useRef<Group>(null)
  const pennantBRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (pennantARef.current) {
      pennantARef.current.rotation.y = Math.sin(t * 2.8 + pos[0]) * 0.22
    }
    if (pennantBRef.current) {
      pennantBRef.current.rotation.y = Math.sin(t * 2.8 + pos[0] - 0.9) * 0.32
    }
  })
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {/* Low dressed stone foundation plinth */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.88, 0.9, 8]} />
        <meshStandardMaterial map={stoneMap} color="#7d705c" roughness={0.9} />
      </mesh>
      {/* 4 Timber stilt corner posts + X cross-bracing struts */}
      {[
        [-1.02, -1.02],
        [1.02, -1.02],
        [-1.02, 1.02],
        [1.02, 1.02],
      ].map(([px, pz], idx) => (
        <mesh key={`stilt-${idx}`} position={[px, 2.55, pz]} castShadow>
          <cylinderGeometry args={[0.14, 0.17, 4.1, 6]} />
          <meshStandardMaterial color="#593c26" roughness={0.88} />
        </mesh>
      ))}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, idx) => (
        <group key={`brace-${idx}`} rotation={[0, ry, 0]} position={[0, 2.55, 0]}>
          <mesh position={[0, 0, 1.02]} rotation={[0, 0, 0.62]}>
            <boxGeometry args={[0.11, 3.6, 0.11]} />
            <meshStandardMaterial color="#4a311e" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0, 1.02]} rotation={[0, 0, -0.62]}>
            <boxGeometry args={[0.11, 3.6, 0.11]} />
            <meshStandardMaterial color="#4a311e" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* Curved cantilevered wooden viewing balcony deck + brass balustrade ring */}
      <mesh position={[0, 4.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.18, 1.82, 0.42, 14]} />
        <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.8} />
      </mesh>
      {/* Angled timber corbel brackets under the balcony */}
      {Array.from({ length: 6 }).map((_, idx) => {
        const a = (idx / 6) * Math.PI * 2
        return (
          <mesh
            key={`corb-${idx}`}
            position={[Math.cos(a) * 1.48, 4.12, Math.sin(a) * 1.48]}
            rotation={[0, -a, -0.58]}
          >
            <boxGeometry args={[0.92, 0.16, 0.16]} />
            <meshStandardMaterial color="#4a311e" roughness={0.9} />
          </mesh>
        )
      })}
      <mesh position={[0, 5.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.12, 0.08, 6, 20]} />
        <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.28} />
      </mesh>
      {Array.from({ length: 8 }).map((_, idx) => {
        const a = (idx / 8) * Math.PI * 2
        return (
          <mesh key={`bal-${idx}`} position={[Math.cos(a) * 2.12, 5.1, Math.sin(a) * 2.12]}>
            <cylinderGeometry args={[0.06, 0.07, 0.62, 5]} />
            <meshStandardMaterial color="#4a311e" roughness={0.88} />
          </mesh>
        )
      })}
      {/* Draped house banner body */}
      <mesh position={[0, 6.95, 0]} castShadow>
        <cylinderGeometry args={[1.48, 1.54, 3.6, 8]} />
        <meshStandardMaterial color={primary} roughness={0.72} />
      </mesh>
      {/* Trim brass-and-house stripe bands */}
      <mesh position={[0, 5.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.54, 0.14, 6, 16]} />
        <meshStandardMaterial color={trim} roughness={0.44} metalness={0.45} />
      </mesh>
      <mesh position={[0, 8.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.52, 0.14, 6, 16]} />
        <meshStandardMaterial color={trim} roughness={0.44} metalness={0.48} />
      </mesh>
      {/* Pointed house canopy roof */}
      <mesh position={[0, 10.65, 0]} castShadow>
        <coneGeometry args={[2.28, 3.9, 8]} />
        <meshStandardMaterial color={primary} roughness={0.6} />
      </mesh>
      {/* Flagpole + multi-segment waving tapered pennant */}
      <mesh position={[0, 13.3, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 2.2, 6]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
      <group ref={pennantARef} position={[0, 14.05, 0]}>
        <mesh position={[0.52, 0, 0]}>
          <boxGeometry args={[1.04, 0.5, 0.05]} />
          <meshStandardMaterial color={trim} roughness={0.55} />
        </mesh>
        <group ref={pennantBRef} position={[1.04, 0, 0]}>
          <mesh position={[0.52, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.25, 1.08, 4]} />
            <meshStandardMaterial color={primary} roughness={0.58} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function HogwartsExpansion() {
  const cobbleMap = useMemo(() => getCobbleTexture(), [])
  const stoneMap = useMemo(() => getLimestoneTexture(), [])
  const glassMap = useMemo(() => getStainedGlassTexture(), [])
  const starTex = useMemo(() => getCrispStarGlowTexture(), [])
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])

  const castleGlassMat = useMemo(
    () =>
      new MeshStandardMaterial({
        map: glassMap,
        color: '#ffe5ad',
        emissive: skyPalette.amberWindow,
        emissiveMap: glassMap,
        emissiveIntensity: MOOD_CONFIG.day.windowGlow,
        roughness: 0.24,
      }),
    [glassMap],
  )
  const roseGlowMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#ffd98a',
        emissive: '#ffaa38',
        emissiveIntensity: 0.65,
        roughness: 0.2,
      }),
    [],
  )
  const candleWaxGeo = useMemo(() => new CylinderGeometry(0.08, 0.09, 0.72, 6), [])
  const candleFlameGeo = useMemo(() => new CylinderGeometry(0.0, 0.08, 0.24, 5), [])
  const hallRoofGeo = useMemo(() => {
    const s = new Shape()
    s.moveTo(-6.2, 0)
    s.lineTo(0, 6.4)
    s.lineTo(6.2, 0)
    s.closePath()
    const g = new ExtrudeGeometry(s, {
      depth: 21.4,
      bevelEnabled: false,
    })
    g.center()
    g.rotateY(Math.PI / 2)
    return g
  }, [])
  const candleWaxMat = useMemo(() => new MeshBasicMaterial({ color: '#f9f0d8', transparent: true, opacity: 0 }), [])
  const candleFlameMat = useMemo(
    () => new MeshBasicMaterial({ color: '#ffde7d', transparent: true, opacity: 0, toneMapped: false }),
    [],
  )

  const candleRef = useRef<InstancedMesh>(null)
  const flameRef = useRef<InstancedMesh>(null)
  const snitchRef = useRef<Group>(null)
  const owlGroupRef = useRef<Group>(null)
  const greatHallGlowRef = useRef<PointLight>(null)
  const haloMatRef = useRef<SpriteMaterial>(null)

  // Floating enchanted candles clustering along the Great Hall eaves & South Gateway portal
  const candleSpecs = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; phase: number; s: number }> = []
    // Great Hall south courtyard drift
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1
      arr.push({
        x: GREAT_HALL_POS[0] + side * (5.5 + (i % 4) * 2.2) + Math.sin(i * 1.9) * 1.4,
        y: GREAT_HALL_DECK_Y + 7.5 + (i % 5) * 1.8,
        z: GREAT_HALL_POS[1] + 4.5 + ((i % 6) - 2.5) * 2.6,
        phase: i * 1.17,
        s: 0.85 + (i % 3) * 0.22,
      })
    }
    // Floating candle arch hovering around South Portal entrance
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2
      arr.push({
        x: PORTAL_GATE_POS[0] + Math.cos(ang) * (4.6 + (i % 2) * 1.2),
        y: 6.0 + (i % 4) * 1.1,
        z: PORTAL_GATE_POS[2] + Math.sin(ang) * 3.8,
        phase: i * 1.7 + 2.0,
        s: 0.8 + (i % 2) * 0.2,
      })
    }
    return arr
  }, [])

  // Snowy owls gracefully circling the High Owlery Spire
  const owlSpecs = useMemo(
    () => [
      { r: 8.4, y: 19.5, speed: 0.56, phase: 0.0, s: 1.0 },
      { r: 9.8, y: 22.0, speed: -0.44, phase: 1.4, s: 0.88 },
      { r: 7.4, y: 24.4, speed: 0.62, phase: 2.8, s: 0.94 },
      { r: 10.6, y: 17.8, speed: 0.4, phase: 4.1, s: 0.82 },
      { r: 8.9, y: 26.2, speed: -0.52, phase: 5.0, s: 0.9 },
      { r: 11.4, y: 20.6, speed: 0.48, phase: 3.3, s: 0.85 },
    ],
    [],
  )

  useEffect(
    () => () => {
      castleGlassMat.dispose()
      roseGlowMat.dispose()
      candleWaxGeo.dispose()
      candleFlameGeo.dispose()
      hallRoofGeo.dispose()
      candleWaxMat.dispose()
      candleFlameMat.dispose()
    },
    [castleGlassMat, roseGlowMat, candleWaxGeo, candleFlameGeo, hallRoofGeo, candleWaxMat, candleFlameMat],
  )

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const mood = useSkyForgeStore.getState().mood
    const cfg = MOOD_CONFIG[mood]
    const k = Math.min(1, dt * 3.8)

    castleGlassMat.emissiveIntensity += (cfg.windowGlow - castleGlassMat.emissiveIntensity) * k
    const roseTarget = mood === 'night' ? 2.4 : mood === 'sunset' ? 1.5 : 0.45
    roseGlowMat.emissiveIntensity += (roseTarget - roseGlowMat.emissiveIntensity) * k

    if (greatHallGlowRef.current) {
      const gt = mood === 'night' ? 64 : mood === 'sunset' ? 38 : 8
      greatHallGlowRef.current.intensity += (gt - greatHallGlowRef.current.intensity) * k
    }
    if (haloMatRef.current) {
      const ht = mood === 'night' ? 0.72 : mood === 'sunset' ? 0.45 : 0.08
      haloMatRef.current.opacity += (ht - haloMatRef.current.opacity) * k
    }

    // Floating enchanted candles (visible Dusk & Night)
    const candleTarget = mood === 'night' ? 0.96 : mood === 'sunset' ? 0.78 : 0
    candleWaxMat.opacity += (candleTarget - candleWaxMat.opacity) * k
    candleFlameMat.opacity += (candleTarget - candleFlameMat.opacity) * k
    const showCandles = candleWaxMat.opacity > 0.03
    if (candleRef.current) candleRef.current.visible = showCandles
    if (flameRef.current) flameRef.current.visible = showCandles
    if (showCandles && candleRef.current && flameRef.current) {
      candleSpecs.forEach((c, i) => {
        const y = c.y + Math.sin(t * 1.45 + c.phase) * 0.42
        const x = c.x + Math.sin(t * 0.55 + c.phase) * 0.22
        _obj.position.set(x, y, c.z)
        _obj.rotation.set(0, t * 0.2 + c.phase, Math.sin(t * 0.8 + c.phase) * 0.04)
        _obj.scale.setScalar(c.s)
        _obj.updateMatrix()
        candleRef.current!.setMatrixAt(i, _obj.matrix)

        const flick = 0.88 + Math.sin(t * 9.5 + c.phase * 3.1) * 0.16
        _obj.position.set(x, y + 0.48 * c.s, c.z)
        _obj.scale.set(c.s * flick, c.s * (1.05 + (flick - 0.88) * 0.8), c.s * flick)
        _obj.updateMatrix()
        flameRef.current!.setMatrixAt(i, _obj.matrix)
      })
      candleRef.current.instanceMatrix.needsUpdate = true
      flameRef.current.instanceMatrix.needsUpdate = true
    }

    // Animated Golden Snitch weaving figure-8 loops over the Quidditch pitch (hidden during respawn)
    if (snitchRef.current) {
      const alive = performance.now() >= useSkyForgeStore.getState().snitchRespawnAt
      snitchRef.current.visible = alive
      if (alive) {
        const a = t * 0.88
        snitchRef.current.position.set(
          QUIDDITCH_POS[0] + Math.sin(a) * 10.5,
          QUIDDITCH_DECK_Y + 9.2 + Math.sin(a * 2.0) * 3.4,
          QUIDDITCH_POS[1] + Math.sin(a * 2.0) * 6.5,
        )
        snitchRef.current.rotation.y = Math.cos(a) * 1.2
        const flap = Math.sin(t * 28.0) * 0.65
        const lw = snitchRef.current.children[1]
        const rw = snitchRef.current.children[2]
        if (lw) lw.rotation.z = flap
        if (rw) rw.rotation.z = -flap
      }
    }

    // Snowy owls circling the High Owlery Spire
    if (owlGroupRef.current) {
      owlSpecs.forEach((o, i) => {
        const grp = owlGroupRef.current!.children[i]
        if (!grp) return
        const ang = o.phase + t * o.speed
        grp.position.set(
          OWLERY_POS[0] + Math.cos(ang) * o.r,
          OWLERY_DECK_Y + o.y + Math.sin(t * 1.1 + o.phase) * 0.9,
          OWLERY_POS[1] + Math.sin(ang) * o.r,
        )
        grp.rotation.y = o.speed > 0 ? -ang : -ang + Math.PI
        const flap = Math.sin(t * 6.8 + i * 1.3) * 0.55
        if (grp.children[1]) grp.children[1].rotation.z = flap
        if (grp.children[2]) grp.children[2].rotation.z = -flap
      })
    }
  })

  // Twin viaduct gatehouse coordinates at the west & east ends of GrandCurvedViaduct
  const startAng = Math.PI * 0.94
  const endAng = Math.PI * 2.06
  const westGatePos: [number, number, number] = [
    Math.cos(startAng) * VIADUCT_RING_RADIUS,
    -5.0,
    Math.sin(startAng) * VIADUCT_RING_RADIUS,
  ]
  const eastGatePos: [number, number, number] = [
    Math.cos(endAng) * VIADUCT_RING_RADIUS,
    -5.0,
    Math.sin(endAng) * VIADUCT_RING_RADIUS,
  ]

  return (
    <group>
      {/* =========================================================
          A. GRAND HOGWARTS-INSPIRED GREAT HALL & SPIRE CLUSTER (North)
         ========================================================= */}
      <group position={[GREAT_HALL_POS[0], GREAT_HALL_DECK_Y, GREAT_HALL_POS[1]]}>
        <WingFloatingCrag radius={GREAT_HALL_RADIUS} depth={30} cobbleMap={cobbleMap} stoneMap={stoneMap} />

        {/* Monumental Hogwarts Great Hall & Spire Cluster */}
        <group scale={1.45}>
        {/* Warm candlelight light pool along Great Hall front */}
        <pointLight ref={greatHallGlowRef} position={[0, 7.5, 9.0]} color="#ffbe55" intensity={10} distance={48} decay={2} />

        {/* Main Grand Hall Nave */}
        <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[20.4, 10.4, 11.2]} />
          <meshStandardMaterial map={stoneMap} color={CASTLE_STONE} roughness={0.86} />
        </mesh>
        {/* Heavy Gothic foundation plinth */}
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <boxGeometry args={[21.8, 1.7, 12.6]} />
          <meshStandardMaterial map={stoneMap} color={CASTLE_STONE_DARK} roughness={0.9} />
        </mesh>
        {/* Steep full-length slate-blue Gothic gabled roof */}
        <mesh geometry={hallRoofGeo} position={[0, 13.5, 0]} castShadow>
          <meshStandardMaterial color={CASTLE_SLATE} roughness={0.56} metalness={0.2} />
        </mesh>
        {/* Golden brass roof ridge cresting */}
        <mesh position={[0, 16.75, 0]}>
          <boxGeometry args={[21.5, 0.34, 0.34]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.26} />
        </mesh>
        {/* Ornate central lantern flèche spire above roof peak */}
        <mesh position={[0, 16.5, 0]}>
          <cylinderGeometry args={[0.92, 1.25, 4.4, 8]} />
          <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.84} />
        </mesh>
        <mesh position={[0, 19.8, 0]}>
          <coneGeometry args={[1.45, 3.8, 8]} />
          <meshStandardMaterial color={skyPalette.verdigrisDark} metalness={0.48} roughness={0.44} />
        </mesh>
        <mesh position={[0, 22.4, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.85} />
        </mesh>

        {/* Rhythmic Gothic flying buttresses & tall warm amber lancet windows along both walls */}
        {[-7.2, -3.6, 0, 3.6, 7.2].map((wx, i) => (
          <group key={`ghbay-${i}`} position={[wx, 0, 0]}>
            {[-1, 1].map((side) => (
              <group key={side}>
                {/* Tall arched window */}
                <mesh position={[0, 5.4, side * 5.64]} rotation={[0, side > 0 ? 0 : Math.PI, 0]} material={castleGlassMat}>
                  <planeGeometry args={[1.75, 5.4]} />
                </mesh>
                {/* Buttress pier flanking window */}
                {i < 4 && (
                  <mesh position={[1.8, 4.8, side * 6.0]} castShadow>
                    <boxGeometry args={[0.95, 9.6, 1.25]} />
                    <meshStandardMaterial map={stoneMap} color="#9e8e75" roughness={0.88} />
                  </mesh>
                )}
              </group>
            ))}
          </group>
        ))}

        {/* Crenellated stone battlements crowning both eaves of the Great Hall nave */}
        {[-1, 1].map((side) =>
          Array.from({ length: 11 }).map((_, k) => (
            <mesh key={`ghmerl-${side}-${k}`} position={[-9.5 + k * 1.9, 10.75, side * 5.65]} castShadow>
              <boxGeometry args={[0.95, 0.9, 0.62]} />
              <meshStandardMaterial map={stoneMap} color={CASTLE_STONE} roughness={0.86} />
            </mesh>
          )),
        )}

        {/* Gothic arched cloister colonnade flanking the front south entrance */}
        <group position={[0, 0, 7.6]}>
          {[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((cx, k) => (
            <group key={`cl-${k}`} position={[cx, 0, 0]}>
              <mesh position={[0, 2.1, 0]} castShadow>
                <cylinderGeometry args={[0.26, 0.32, 4.2, 8]} />
                <meshStandardMaterial map={stoneMap} color={CASTLE_STONE} roughness={0.85} />
              </mesh>
              <mesh position={[0, 4.35, 0]}>
                <boxGeometry args={[0.85, 0.32, 0.85]} />
                <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.88} />
              </mesh>
              {k < 5 && (
                <mesh position={[1.5, 4.55, 0]}>
                  <boxGeometry args={[3.0, 0.45, 0.62]} />
                  <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.88} />
                </mesh>
              )}
              {k % 2 === 0 && (
                <mesh position={[0, 3.3, 0.52]}>
                  <octahedronGeometry args={[0.28, 0]} />
                  <meshStandardMaterial
                    color="#fff0c0"
                    emissive={skyPalette.lanternGold}
                    emissiveIntensity={1.6}
                    toneMapped={false}
                  />
                </mesh>
              )}
            </group>
          ))}
        </group>

        {/* Monumental glowing Rose Window on both east & west gable faces */}
        {[-1, 1].map((gx) => (
          <group key={`rose-${gx}`} position={[gx * 10.28, 7.2, 0]} rotation={[0, gx > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <mesh material={roseGlowMat}>
              <circleGeometry args={[2.55, 24]} />
            </mesh>
            <mesh position={[0, 0, 0.06]}>
              <torusGeometry args={[2.6, 0.24, 8, 24]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
            {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((rz, k) => (
              <mesh key={k} position={[0, 0, 0.08]} rotation={[0, 0, rz]}>
                <boxGeometry args={[5.0, 0.14, 0.08]} />
                <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.28} />
              </mesh>
            ))}
            <sprite position={[0, 0, 0.4]} scale={[7.8, 7.8, 1]}>
              <spriteMaterial
                ref={gx > 0 ? haloMatRef : undefined}
                map={glowTex}
                color="#ffc96b"
                transparent
                opacity={0.14}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
        ))}

        {/* Soaring Asymmetric Hogwarts Castle Spire Cluster behind the Great Hall */}
        <CastleTurret pos={[-10.2, 0, -5.2]} height={21} radius={2.8} roofHeight={9.5} stoneMap={stoneMap} glassMat={castleGlassMat} dormerCount={3} />
        <CastleTurret pos={[10.4, 0, -4.6]} height={25} radius={3.1} roofHeight={11.2} stoneMap={stoneMap} glassMat={castleGlassMat} dormerCount={3} accentRoof="#1f3d4f" />
        <CastleTurret pos={[-4.2, 0, -8.8]} height={29} radius={2.5} roofHeight={12.0} stoneMap={stoneMap} glassMat={castleGlassMat} dormerCount={2} />
        <CastleTurret pos={[5.2, 0, -9.2]} height={18} radius={2.3} roofHeight={8.2} stoneMap={stoneMap} glassMat={castleGlassMat} dormerCount={2} accentRoof="#23484c" />

        {/* Alpine pine clusters grounding the rear rocky rim */}
        <AlpinePine pos={[-13.5, 0, 2.2]} scale={1.15} />
        <AlpinePine pos={[-12.2, 0, 5.8]} scale={0.88} />
        <AlpinePine pos={[13.6, 0, 3.0]} scale={1.1} />
        <AlpinePine pos={[12.0, 0, 6.4]} scale={0.84} />
        <AlpinePine pos={[-9.0, 0, -11.5]} scale={1.2} />
        <AlpinePine pos={[9.4, 0, -11.2]} scale={1.08} />
        {/* Warm golden terrace beacons along front Great Hall courtyard edge */}
        {[-10.5, 10.5].map((bx, i) => (
          <group key={`gh-braz-${i}`} position={[bx, 0, 10.8]}>
            <mesh position={[0, 0.9, 0]}>
              <cylinderGeometry args={[0.38, 0.52, 1.8, 8]} />
              <meshStandardMaterial color={CASTLE_STONE_DARK} roughness={0.88} />
            </mesh>
            <mesh position={[0, 2.0, 0]}>
              <octahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.8} toneMapped={false} />
            </mesh>
          </group>
        ))}
        </group>
      </group>

      {/* =========================================================
          B. SKY-PITCH QUIDDITCH ARENA (Far North-West Floating Islet)
         ========================================================= */}
      <group position={[QUIDDITCH_POS[0], QUIDDITCH_DECK_Y, QUIDDITCH_POS[1]]}>
        <WingFloatingCrag radius={QUIDDITCH_RADIUS} depth={25} cobbleMap={cobbleMap} stoneMap={stoneMap} isGrass />

        {/* Crisp white chalked pitch markings */}
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[14.2, 14.65, 36]} />
          <meshBasicMaterial color="#ebe4d3" transparent opacity={0.72} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.8, 3.2, 24]} />
          <meshBasicMaterial color="#ebe4d3" transparent opacity={0.72} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[28.8, 0.38]} />
          <meshBasicMaterial color="#ebe4d3" transparent opacity={0.72} depthWrite={false} />
        </mesh>

        {/* Towering scaled brass hoop goalposts at both ends */}
        <group scale={1.35}>
          <QuidditchHoops pos={[0, 0, -10.8]} rotY={0} />
          <QuidditchHoops pos={[0, 0, 10.8]} rotY={Math.PI} />
        </group>

        {/* 6 Tiered House Spectator Towers framing the pitch */}
        {Array.from({ length: 6 }).map((_, i) => {
          const ang = (i / 6) * Math.PI * 2 + Math.PI / 6
          const tr = QUIDDITCH_RADIUS - 3.0
          const hc = HOUSE_COLORS[i % HOUSE_COLORS.length]
          return (
            <group
              key={`ht-${i}`}
              position={[Math.cos(ang) * tr, 0, Math.sin(ang) * tr]}
              rotation={[0, -ang + Math.PI / 2, 0]}
              scale={1.35}
            >
              <HouseTower
                pos={[0, 0, 0]}
                rotY={0}
                primary={hc.primary}
                trim={hc.trim}
                stoneMap={stoneMap}
              />
            </group>
          )
        })}
      </group>

      {/* Animated Golden Snitch streaking across the Quidditch pitch */}
      <group ref={snitchRef} position={[QUIDDITCH_POS[0], QUIDDITCH_DECK_Y + 9.5, QUIDDITCH_POS[1]]}>
        <mesh>
          <sphereGeometry args={[0.38, 12, 12]} />
          <meshStandardMaterial color="#ffd966" emissive="#ffb72b" emissiveIntensity={1.9} metalness={0.95} roughness={0.12} />
        </mesh>
        <mesh position={[-0.78, 0.14, 0]} rotation={[0, 0.2, 0.2]}>
          <boxGeometry args={[1.35, 0.05, 0.42]} />
          <meshBasicMaterial color="#fff8e0" transparent opacity={0.9} side={DoubleSide} />
        </mesh>
        <mesh position={[0.78, 0.14, 0]} rotation={[0, -0.2, -0.2]}>
          <boxGeometry args={[1.35, 0.05, 0.42]} />
          <meshBasicMaterial color="#fff8e0" transparent opacity={0.9} side={DoubleSide} />
        </mesh>
        <sprite scale={[3.4, 3.4, 1]}>
          <spriteMaterial map={starTex} color="#ffdf7a" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>

      {/* =========================================================
          C. HIGH OWLERY SPIRE (High North-East Pinnacle Crag)
         ========================================================= */}
      <group position={[OWLERY_POS[0], OWLERY_DECK_Y, OWLERY_POS[1]]}>
        <WingFloatingCrag radius={OWLERY_RADIUS} depth={27} cobbleMap={cobbleMap} stoneMap={stoneMap} />

        <group scale={1.38}>
        {/* Tall tapered stone tower shaft */}
        <mesh position={[0, 9.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.2, 4.4, 18.4, 12]} />
          <meshStandardMaterial map={stoneMap} color={CASTLE_STONE} roughness={0.88} />
        </mesh>
        {/* Warm spiral stair slit windows */}
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = i * 1.15
          return (
            <mesh
              key={`owin-${i}`}
              position={[Math.sin(ang) * 3.92, 3.0 + i * 2.5, Math.cos(ang) * 3.92]}
              rotation={[0, ang, 0]}
              material={castleGlassMat}
            >
              <planeGeometry args={[0.72, 1.55]} />
            </mesh>
          )
        })}
        {/* Upper arched owl roost collar, crenellations & timber perches */}
        <mesh position={[0, 18.6, 0]}>
          <cylinderGeometry args={[4.1, 3.25, 2.2, 12]} />
          <meshStandardMaterial map={stoneMap} color={CASTLE_STONE_DARK} roughness={0.88} />
        </mesh>
        {Array.from({ length: 12 }).map((_, k) => {
          const ang = (k / 12) * Math.PI * 2
          return (
            <mesh
              key={`owl-merl-${k}`}
              position={[Math.cos(ang) * 3.92, 19.95, Math.sin(ang) * 3.92]}
              rotation={[0, -ang, 0]}
            >
              <boxGeometry args={[0.55, 0.85, 0.95]} />
              <meshStandardMaterial map={stoneMap} color={CASTLE_STONE} roughness={0.86} />
            </mesh>
          )
        })}
        {[0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5].map((ang, i) => (
          <mesh key={`perch-${i}`} position={[Math.sin(ang) * 4.6, 18.0, Math.cos(ang) * 4.6]} rotation={[0, ang, 0]}>
            <boxGeometry args={[0.24, 0.24, 2.2]} />
            <meshStandardMaterial color="#593c26" roughness={0.9} />
          </mesh>
        ))}
        {/* Weathered slate-blue conical Owlery roof */}
        <mesh position={[0, 23.6, 0]} castShadow>
          <coneGeometry args={[4.7, 8.2, 12]} />
          <meshStandardMaterial color={CASTLE_SLATE} roughness={0.54} metalness={0.22} />
        </mesh>
        <mesh position={[0, 28.4, 0]}>
          <cylinderGeometry args={[0.05, 0.14, 2.2, 6]} />
          <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
        </mesh>
        <AlpinePine pos={[-5.6, 0, 3.4]} scale={0.95} />
        <AlpinePine pos={[5.4, 0, 3.8]} scale={0.86} />
        </group>
      </group>

      {/* Snowy owls gracefully circling the High Owlery Spire */}
      <group ref={owlGroupRef}>
        {owlSpecs.map((o, i) => (
          <group key={`owl-${i}`} scale={o.s}>
            <mesh>
              <capsuleGeometry args={[0.16, 0.34, 4, 6]} />
              <meshBasicMaterial color="#f5f3ed" />
            </mesh>
            <mesh position={[-0.58, 0.06, 0]} rotation={[0, 0.2, 0]}>
              <boxGeometry args={[1.05, 0.06, 0.36]} />
              <meshBasicMaterial color="#faf8f2" />
            </mesh>
            <mesh position={[0.58, 0.06, 0]} rotation={[0, -0.2, 0]}>
              <boxGeometry args={[1.05, 0.06, 0.36]} />
              <meshBasicMaterial color="#faf8f2" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================
          D. TWIN GOTHIC VIADUCT GATEHOUSE TURRETS
         ========================================================= */}
      {[westGatePos, eastGatePos].map((gp, i) => (
        <group key={`vgate-${i}`} position={gp} scale={1.36}>
          <CastleTurret pos={[0, 0, 0]} height={16} radius={3.2} roofHeight={7.6} stoneMap={stoneMap} glassMat={castleGlassMat} dormerCount={2} />
        </group>
      ))}

      {/* =========================================================
          E. ENCHANTED FLOATING CANDLES (Dusk & Night)
         ========================================================= */}
      <instancedMesh ref={candleRef} args={[candleWaxGeo, candleWaxMat, candleSpecs.length]} frustumCulled={false} visible={false} />
      <instancedMesh ref={flameRef} args={[candleFlameGeo, candleFlameMat, candleSpecs.length]} frustumCulled={false} visible={false} />
    </group>
  )
}
