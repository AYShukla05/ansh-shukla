import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, type Group, ShaderMaterial, SRGBColorSpace } from 'three'
import { LAGOON_CENTER, MOUNTAIN_CENTER, SUMMIT_POINT } from './islandConfig'
import { SUMMIT_TRAIL_NODES, getTerrainHeight } from './terrainHeight'
import { SUMMIT_CHUTE_POINTS } from './iceZones'
import { BoardwalkDeck } from './arcticKit'
import { ice } from './palette'
import { useGameStore } from '../../store/useGameStore'
import { useIceShowcaseStore } from './iceShowcaseState'
import { penguinState } from './penguinState'

const [MX, MZ] = MOUNTAIN_CENTER
const [SX, SZ] = SUMMIT_POINT
const SUMMIT_Y = getTerrainHeight(SX, SZ)
const SUMMIT_YAW = Math.atan2(LAGOON_CENTER[0] - SX, LAGOON_CENTER[1] - SZ)

const CRYSTAL_SPIRES = [
  { dx: -7, dz: 16, h: 26, r: 4.4, tiltX: 0.08, tiltZ: -0.05, col: ice.glacierIce },
  { dx: 11, dz: 14, h: 22, r: 3.8, tiltX: 0.06, tiltZ: 0.07, col: ice.auroraCyan },
  { dx: -22, dz: -2, h: 20, r: 3.8, tiltX: -0.18, tiltZ: 0.22, col: ice.auroraCyan },
  { dx: 24, dz: -4, h: 21, r: 4.0, tiltX: -0.16, tiltZ: -0.2, col: ice.glacierIce },
  { dx: -40, dz: -12, h: 19, r: 3.8, tiltX: -0.22, tiltZ: 0.24, col: ice.lagoonIce },
  { dx: 42, dz: -10, h: 18, r: 3.6, tiltX: -0.2, tiltZ: -0.22, col: ice.auroraEmerald },
  { dx: -26, dz: -28, h: 14, r: 3.0, tiltX: -0.26, tiltZ: 0.16, col: ice.glacierIce },
]

// Dark Southern Alps schist buttress outcrops jutting through the snow slopes
const SCHIST_BUTTRESSES = [
  { dx: -26, dz: 14, sx: 11, sy: 18, sz: 9, rot: 0.4 },
  { dx: 28, dz: 14, sx: 10, sy: 17, sz: 9, rot: -0.5 },
  { dx: -48, dz: -18, sx: 12, sy: 14, sz: 10, rot: 1.1 },
  { dx: 52, dz: -16, sx: 11, sy: 13, sz: 9, rot: -1.0 },
  { dx: -28, dz: -44, sx: 9, sy: 10, sz: 8, rot: 0.2 },
  { dx: 20, dz: -52, sx: 8, sy: 9, sz: 7, rot: -0.3 },
]

// Organic faceted glacial icefall serac clusters pouring down the southern cirque
const ICEFALL_STEPS = [
  { dx: -1.5, dz: -27, r: 4.4, h: 7.4, tiltX: 0.34, tiltZ: 0.12 },
  { dx: 3.4, dz: -29, r: 3.8, h: 6.4, tiltX: 0.38, tiltZ: -0.15 },
  { dx: -2.8, dz: -37, r: 4.8, h: 6.2, tiltX: 0.32, tiltZ: 0.18 },
  { dx: 3.2, dz: -39, r: 4.5, h: 5.8, tiltX: 0.36, tiltZ: -0.1 },
  { dx: -1.2, dz: -47, r: 5.2, h: 5.0, tiltX: 0.28, tiltZ: 0.08 },
  { dx: 3.5, dz: -48, r: 4.2, h: 4.4, tiltX: 0.3, tiltZ: -0.12 },
  { dx: 0.6, dz: -56, r: 4.6, h: 3.8, tiltX: 0.26, tiltZ: 0.04 },
]

const FLAG_VERTEX = `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float pinned = smoothstep(0.0, 0.18, uv.x);
    float wave1 = sin(uv.x * 7.5 - uTime * 4.4) * 0.16;
    float wave2 = cos(uv.x * 13.0 - uTime * 6.2 + uv.y * 2.4) * 0.06;
    pos.z += (wave1 + wave2) * pinned;
    pos.y += sin(uv.x * 5.0 - uTime * 3.1) * 0.05 * pinned;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const FLAG_FRAGMENT = `
  uniform sampler2D uTex;
  varying vec2 vUv;

  void main() {
    vec4 texel = texture2D(uTex, vUv);
    gl_FragColor = vec4(max(texel.rgb, vec3(0.0)), texel.a);
  }
`

function createExpeditionFlagTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 288
  const ctx = canvas.getContext('2d')
  if (ctx) {
    // Deep polar navy field with aurora teal chevron and golden compass star
    const grad = ctx.createLinearGradient(0, 0, 512, 288)
    grad.addColorStop(0, '#0b2545')
    grad.addColorStop(0.55, '#0f3b66')
    grad.addColorStop(1, '#115e59')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 288)

    ctx.fillStyle = '#34f5c5'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(190, 144)
    ctx.lineTo(0, 288)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#fbbf24'
    ctx.fillRect(0, 130, 512, 28)

    // Compass star emblem inside the teal chevron
    ctx.save()
    ctx.translate(78, 144)
    ctx.fillStyle = '#07172e'
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 40 : 14
      const a = (i * Math.PI) / 4 - Math.PI / 2
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Northern Southern Alps Massif: jagged schist rock buttresses, sky-lit
 * glacial ridge spires, organic faceted icefall, walkable ridge ascent trail,
 * raising expedition flag, and an interactive Space Telescope on the Summit Overlook.
 */
export function GlacierMountain() {
  const flagHoistRef = useRef<Group>(null)
  const flagMatRef = useRef<ShaderMaterial>(null)
  const hoistRef = useRef(0.32)
  const [telescopeHover, setTelescopeHover] = useState(false)

  useEffect(() => {
    document.body.style.cursor = telescopeHover ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [telescopeHover])

  const spires = useMemo(
    () =>
      CRYSTAL_SPIRES.map((s) => {
        const wx = MX + s.dx
        const wz = MZ + s.dz
        const wy = getTerrainHeight(wx, wz)
        return { ...s, wx, wy, wz }
      }),
    [],
  )

  const buttresses = useMemo(
    () =>
      SCHIST_BUTTRESSES.map((b) => {
        const wx = MX + b.dx
        const wz = MZ + b.dz
        const wy = getTerrainHeight(wx, wz)
        return { ...b, wx, wy, wz }
      }),
    [],
  )

  const seracs = useMemo(
    () =>
      ICEFALL_STEPS.map((st) => {
        const wx = MX + st.dx
        const wz = MZ + st.dz
        const wy = getTerrainHeight(wx, wz)
        return { ...st, wx, wy, wz }
      }),
    [],
  )

  // Glowing trail marker lanterns along the walkable Summit Ridge ascent
  const ridgeMarkers = useMemo(
    () =>
      SUMMIT_TRAIL_NODES.slice(0, -1).map(([x, z], idx) => ({
        x: x + (idx % 2 === 0 ? 2.6 : -2.6),
        z: z - 1.0,
        y: getTerrainHeight(x + (idx % 2 === 0 ? 2.6 : -2.6), z - 1.0),
      })),
    [],
  )

  // Glowing warm-amber flare gate pairs marking the Summit Glacier Express slide down to the lagoon
  const chuteGatePosts = useMemo(() => {
    const posts: { x: number; y: number; z: number }[] = []
    for (let i = 0; i < 3; i++) {
      const [ax, az] = SUMMIT_CHUTE_POINTS[i]
      const [bx, bz] = SUMMIT_CHUTE_POINTS[i + 1]
      const len = Math.hypot(bx - ax, bz - az) || 1
      const nx = -(bz - az) / len
      const nz = (bx - ax) / len
      for (const side of [-4.6, 4.6]) {
        const px = ax + nx * side
        const pz = az + nz * side
        posts.push({ x: px, y: getTerrainHeight(px, pz), z: pz })
      }
    }
    return posts
  }, [])

  const flagTex = useMemo(() => createExpeditionFlagTexture(), [])
  const flagMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uTex: { value: flagTex },
        },
        vertexShader: FLAG_VERTEX,
        fragmentShader: FLAG_FRAGMENT,
        side: DoubleSide,
      }),
    [flagTex],
  )

  useEffect(() => {
    return () => {
      flagTex.dispose()
      flagMat.dispose()
    }
  }, [flagTex, flagMat])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    if (flagMatRef.current) {
      flagMatRef.current.uniforms.uTime.value = clock.elapsedTime
    }
    const reached = useIceShowcaseStore.getState().summitReached
    const targetHoist = reached ? 1.0 : 0.34
    hoistRef.current += (targetHoist - hoistRef.current) * Math.min(1, dt * 2.6)
    if (flagHoistRef.current) {
      flagHoistRef.current.position.y = 2.0 + hoistRef.current * 5.8
    }

    const dSummit = Math.hypot(penguinState.position.x - SX, penguinState.position.z - SZ)
    const nearScope = dSummit < 7.5 && penguinState.position.y > SUMMIT_Y - 3.5
    useIceShowcaseStore.getState().setNearTelescope(nearScope)
  })

  return (
    <group>
      {/* Natural sky-lit glacial summit & ridge spires framing the north crown */}
      {spires.map((p, idx) => (
        <mesh
          key={`sp-${idx}`}
          position={[p.wx, p.wy + p.h * 0.32, p.wz]}
          rotation={[p.tiltX, idx * 0.7, p.tiltZ]}
          castShadow
        >
          <cylinderGeometry args={[0.28, p.r, p.h, 6]} />
          <meshPhysicalMaterial
            color={p.col}
            emissive={p.col}
            emissiveIntensity={0.13}
            roughness={0.18}
            metalness={0.05}
            clearcoat={0.95}
            transparent
            opacity={0.92}
            flatShading
          />
        </mesh>
      ))}

      {/* Jagged dark schist rock buttresses with secondary crag ribs */}
      {buttresses.map((b, idx) => (
        <group
          key={`bt-${idx}`}
          position={[b.wx, b.wy + b.sy * 0.24, b.wz]}
          rotation={[0.15, b.rot, idx % 2 === 0 ? 0.14 : -0.14]}
        >
          <mesh scale={[b.sx, b.sy, b.sz]} castShadow receiveShadow>
            <octahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color={idx % 2 === 0 ? ice.basaltDark : ice.basaltMid} roughness={0.92} flatShading />
          </mesh>
          <mesh
            position={[b.sx * 0.42, -b.sy * 0.18, b.sz * 0.25]}
            rotation={[0.25, 0.7, -0.2]}
            scale={[b.sx * 0.56, b.sy * 0.62, b.sz * 0.55]}
            castShadow
            receiveShadow
          >
            <octahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color={ice.schistLight} roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}

      {/* Organic faceted glacial serac icefall feeding the meltwater creek */}
      {seracs.map((st, idx) => (
        <group key={`if-${idx}`} position={[st.wx, st.wy + st.h * 0.2, st.wz]} rotation={[st.tiltX, idx * 0.65, st.tiltZ]}>
          <mesh scale={[1.25, 1, 0.85]} castShadow receiveShadow>
            <cylinderGeometry args={[st.r * 0.72, st.r, st.h, 6]} />
            <meshPhysicalMaterial
              color={ice.lagoonIce}
              emissive={ice.auroraCyan}
              emissiveIntensity={0.14}
              roughness={0.18}
              clearcoat={0.92}
              transparent
              opacity={0.88}
              flatShading
            />
          </mesh>
          <mesh position={[-0.2, st.h * 0.45, 0.1]} scale={[1.18, 0.35, 0.82]} receiveShadow>
            <cylinderGeometry args={[st.r * 0.7, st.r * 0.78, 1.1, 6]} />
            <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Alpine trail beacon posts guiding the walkable climb up the eastern mountain ridge */}
      {ridgeMarkers.map((m, idx) => (
        <group key={`rm-${idx}`} position={[m.x, m.y, m.z]}>
          <mesh position={[0, 1.05, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.13, 2.1, 6]} />
            <meshStandardMaterial color={ice.timberDark} roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.22, 0]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? ice.auroraCyan : ice.warmHearth}
              emissive={idx % 2 === 0 ? ice.auroraCyan : ice.warmEmber}
              emissiveIntensity={1.75}
            />
          </mesh>
        </group>
      ))}

      {/* Warm-amber Flare Gates marking the Summit Glacier Express Chute down to the Frozen Lagoon */}
      {chuteGatePosts.map((p, idx) => (
        <group key={`cg-${idx}`} position={[p.x, p.y, p.z]}>
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 2.3, 6]} />
            <meshStandardMaterial color={ice.basaltDark} roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.42, 0]}>
            <octahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial
              color={ice.warmHearth}
              emissive={ice.warmEmber}
              emissiveIntensity={2.1}
            />
          </mesh>
        </group>
      ))}

      {/* Southern Alps Summit Overlook Sanctuary — 360° terrace, tall beacon, Expedition Flag & Space Telescope */}
      <group position={[SX, SUMMIT_Y + 0.12, SZ]} rotation={[0, SUMMIT_YAW, 0]}>
        <mesh position={[0, -0.7, 0]} receiveShadow>
          <cylinderGeometry args={[6.2, 7.4, 1.4, 10]} />
          <meshStandardMaterial color={ice.basaltDark} roughness={0.9} />
        </mesh>
        <BoardwalkDeck position={[0, 0.05, 0.2]} rotation={0} width={7.6} length={7.8} planks={9} posts={false} />

        {/* Subtle vertical aurora sanctuary sky-marker visible from the slopes & lagoon below */}
        <mesh position={[0, 11.5, 0]}>
          <cylinderGeometry args={[0.14, 1.35, 22, 16, 1, true]} />
          <meshBasicMaterial color={ice.auroraCyan} transparent opacity={0.14} depthWrite={false} side={DoubleSide} />
        </mesh>

        {/* Interactive Brass Polar Space Telescope (click or press E when nearby) */}
        <group
          position={[2.3, 0.22, 2.4]}
          onPointerOver={(e) => {
            e.stopPropagation()
            setTelescopeHover(true)
          }}
          onPointerOut={() => setTelescopeHover(false)}
          onClick={(e) => {
            if (!useGameStore.getState().controlsEnabled) return
            e.stopPropagation()
            useIceShowcaseStore.getState().setTelescopeOpen(true)
          }}
        >
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
            <mesh
              key={i}
              position={[Math.sin(ang) * 0.28, 0.5, Math.cos(ang) * 0.28]}
              rotation={[Math.cos(ang) * 0.28, 0, -Math.sin(ang) * 0.28]}
              castShadow
            >
              <cylinderGeometry args={[0.045, 0.06, 1.1, 6]} />
              <meshStandardMaterial color={ice.timberDark} roughness={0.78} />
            </mesh>
          ))}
          <mesh position={[0, 1.06, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.24, 10]} />
            <meshStandardMaterial color={ice.brass} metalness={0.78} roughness={0.28} />
          </mesh>
          <group position={[0, 1.28, 0]} rotation={[-0.48, 0.2, 0]}>
            <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.11, 1.32, 12]} />
              <meshStandardMaterial color={ice.brass} metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.78]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.04, 12]} />
              <meshStandardMaterial color={ice.auroraCyan} emissive={ice.auroraCyan} emissiveIntensity={1.65} />
            </mesh>
          </group>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.72, 0.92, 24]} />
            <meshBasicMaterial color={ice.auroraCyan} transparent opacity={telescopeHover ? 0.88 : 0.48} />
          </mesh>
        </group>

        {/* Tall Raising Polar Expedition Flag & Warm Summit Cairn visible along the climb */}
        <group position={[-2.2, 0.2, 2.5]}>
          {[0.48, 0.35, 0.24].map((r, i) => (
            <mesh key={i} position={[0, 0.22 + i * 0.34, 0]} rotation={[0.1, i * 0.9, 0]} castShadow>
              <dodecahedronGeometry args={[r, 0]} />
              <meshStandardMaterial color={ice.basaltMid} roughness={0.88} />
            </mesh>
          ))}
          {/* Brushed titanium mast towering clearly above the mountain rim */}
          <mesh position={[0, 4.6, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.085, 8.8, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.82} roughness={0.24} />
          </mesh>
          {/* Radiant golden beacon orb at masthead */}
          <mesh position={[0, 9.1, 0]}>
            <sphereGeometry args={[0.24, 14, 12]} />
            <meshStandardMaterial color={ice.warmHearth} emissive={ice.warmEmber} emissiveIntensity={2.0} metalness={0.5} roughness={0.2} />
          </mesh>
          {/* Animated billowing Expedition Flag (rises smoothly when Explorer reaches the Summit) */}
          <group ref={flagHoistRef} position={[0, 3.8, 0]}>
            <mesh position={[1.38, 0, 0]}>
              <planeGeometry args={[2.75, 1.5, 16, 6]} />
              <primitive object={flagMat} ref={flagMatRef} attach="material" />
            </mesh>
          </group>
        </group>

        <mesh position={[0, 0.14, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.8, 4.15, 36]} />
          <meshBasicMaterial color={ice.auroraCyan} transparent opacity={0.44} />
        </mesh>
        <pointLight position={[0, 4.2, 1.4]} color={ice.auroraCyan} intensity={20} distance={36} decay={2} />
      </group>
    </group>
  )
}
