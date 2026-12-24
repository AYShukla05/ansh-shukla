import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Points,
  PointsMaterial,
  ShaderMaterial,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import { skyPalette } from './palette'
import { getCloudBankTexture, getCrispStarGlowTexture } from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'

interface PeakSpec {
  ang: number
  dist: number
  radius: number
  height: number
  y: number
  stretchX: number
  stretchZ: number
  rotOffset: number
  isFar: boolean
  seed: number
}

interface CitadelSpec {
  pos: [number, number, number]
  rotY: number
  scale: number
}

const CITADELS: CitadelSpec[] = [
  { pos: [-194, 4, -182], rotY: 0.72, scale: 1.98 },
  { pos: [204, 10, -172], rotY: -0.68, scale: 1.9 },
  { pos: [-208, -6, 136], rotY: 2.2, scale: 1.62 },
  { pos: [212, -4, 146], rotY: -2.15, scale: 1.68 },
]

/** Builds a sculpted jagged multi-spur alpine mountain massif with craggy ridgelines, directional sunlit/shadow facets, and smooth base-mist -> rock -> snow gradient */
function createAlpineMassifGeometry(
  seed: number,
  baseColor: Color,
  midColor: Color,
  shadowColor: Color,
  snowColor: Color,
): BufferGeometry {
  const segsR = 22
  const segsH = 8
  const geo = new CylinderGeometry(0.18, 1.0, 1.0, segsR, segsH, false)
  const pos = geo.attributes.position as BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const c = new Color()
  const rock = new Color()

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i)
    let y = pos.getY(i) // -0.5 base .. +0.5 summit
    let z = pos.getZ(i)
    const hNorm = Math.max(0, Math.min(1, y + 0.5))
    const r = Math.hypot(x, z)
    const ang = Math.atan2(z, x)

    // Layered ridged noise for craggy alpine arêtes and asymmetric shoulders
    const ridge1 = Math.abs(Math.sin(ang * 2.5 + seed * 1.4))
    const ridge2 = Math.abs(Math.cos(ang * 5.0 - seed * 2.1))
    const spur = Math.sin(ang * 3.0 + seed * 0.7) * 0.28 + Math.cos(ang * 7.0 + seed * 1.9) * 0.12
    const profile = Math.pow(1 - hNorm, 0.78)

    if (r > 0.001) {
      const disp = 0.85 + ridge1 * 0.42 + ridge2 * 0.2 + spur * 0.35
      const scaleXZ = 1 + (disp - 1) * (0.28 + profile * 0.88)
      x *= scaleXZ
      z *= scaleXZ
    }
    // Broad jagged ridge crest rather than a needle-point cone
    const crestLift = (Math.sin(ang * 2.0 + seed) * 0.08 + Math.cos(ang * 4.0 - seed) * 0.04) * hNorm
    const cragStep = Math.sin(hNorm * 14.0 + ang * 3.0 + seed) * 0.025 * (1 - hNorm * 0.5)
    y += crestLift + cragStep
    pos.setXYZ(i, x, y, z)

    // Sunlit side vs cool shadowed facet coloring for genuine depth without flat cones
    const sunDot = Math.max(0, Math.min(1, (Math.cos(ang - 0.65) * 0.5 + 0.5) * 0.85 + hNorm * 0.15))
    rock.copy(shadowColor).lerp(midColor, sunDot)

    const snowLine = 0.56 + spur * 0.18 + (1 - ridge1) * 0.14
    if (hNorm < 0.38) {
      // Soft atmospheric mist blending into cloud ocean at mountain base
      c.copy(baseColor).lerp(rock, Math.pow(hNorm / 0.38, 0.85))
    } else if (hNorm < snowLine) {
      c.copy(rock)
    } else {
      const s = Math.min(1, (hNorm - snowLine) / 0.18)
      c.copy(rock).lerp(snowColor, s * (0.68 + sunDot * 0.32))
    }
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }

  geo.setAttribute('color', new BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

/** Distant multi-tiered gothic cathedral/castle silhouette with stepped keeps, slender spires, flying arches & delicate pinpoint lantern strips */
function DistantCastleCitadel({
  pos,
  rotY,
  scale,
  wallColor,
  wallShadow,
  roofColor,
  windowAlpha,
  mistColor,
  cloudTex,
}: {
  pos: [number, number, number]
  rotY: number
  scale: number
  wallColor: string
  wallShadow: string
  roofColor: string
  windowAlpha: number
  mistColor: string
  cloudTex: ReturnType<typeof getCloudBankTexture>
}) {
  const towers: Array<[number, number, number, number, number]> = [
    // [x, z, height, radius, roofH]
    [0, -1, 30, 4.2, 19],
    [-6.8, 1.5, 22, 3.0, 14],
    [6.6, -1.2, 25, 3.2, 16],
    [-12.2, -0.5, 17, 2.5, 11],
    [12.0, 1.2, 18.5, 2.6, 12],
    [-3.4, 3.6, 14, 2.2, 9.5],
    [3.8, 3.2, 15, 2.3, 10],
    [-16.4, 2.2, 12, 2.1, 8.2],
    [16.2, -2.0, 13, 2.1, 8.5],
  ]

  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      {/* Tapered floating rocky cliff pinnacle */}
      <mesh position={[0, -14, 0]} scale={[21, 16, 13]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={wallShadow} />
      </mesh>
      <mesh position={[0, -25, 0]} scale={[10, 11, 7]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={wallShadow} />
      </mesh>

      {/* Stepped curtain walls & vaulted Great Hall ridge */}
      <mesh position={[0, 3.8, 0]}>
        <boxGeometry args={[32, 8.6, 12]} />
        <meshBasicMaterial color={wallShadow} />
      </mesh>
      <mesh position={[0, 10.5, -0.5]}>
        <boxGeometry args={[20, 7.2, 9.5]} />
        <meshBasicMaterial color={wallColor} />
      </mesh>
      {/* Pitched gothic cathedral nave roof */}
      <mesh position={[0, 16.0, -0.5]} rotation={[0, Math.PI / 2, 0]}>
        <cylinderGeometry args={[0.1, 6.2, 20.5, 3]} />
        <meshBasicMaterial color={roofColor} />
      </mesh>

      {/* Tiered slender Gothic spires & corner turrets */}
      {towers.map(([sx, sz, sh, sr, rh], i) => (
        <group key={i} position={[sx, sh * 0.5 + 3.6, sz]}>
          <mesh>
            <cylinderGeometry args={[sr * 0.78, sr * 1.0, sh, 8]} />
            <meshBasicMaterial color={i % 2 === 0 ? wallColor : wallShadow} />
          </mesh>
          {/* Corbelled overhanging upper gallery */}
          <mesh position={[0, sh * 0.44, 0]}>
            <cylinderGeometry args={[sr * 0.98, sr * 0.82, 1.4, 8]} />
            <meshBasicMaterial color={wallColor} />
          </mesh>
          {/* Steep slender slate spire */}
          <mesh position={[0, sh * 0.5 + rh * 0.5, 0]}>
            <coneGeometry args={[sr * 1.15, rh, 8]} />
            <meshBasicMaterial color={roofColor} />
          </mesh>
          {/* Spire finial needle */}
          <mesh position={[0, sh * 0.5 + rh + 1.6, 0]}>
            <cylinderGeometry args={[0.04, 0.14, 3.2, 5]} />
            <meshBasicMaterial color={roofColor} />
          </mesh>
          {/* Delicate pinpoint vertical lancet window dots */}
          {Array.from({ length: 5 }).map((_, k) => (
            <mesh
              key={k}
              position={[(k % 2 === 0 ? -0.28 : 0.28) * sr, (k - 2) * (sh * 0.15), sr * 0.93]}
            >
              <planeGeometry args={[0.38, 0.72]} />
              <meshBasicMaterial color="#ffe49c" transparent opacity={windowAlpha * (0.65 + (k % 3) * 0.16)} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Graceful flying bridge lights along main curtain wall */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={`vw-${i}`} position={[-12 + i * 3, 4.4 + (i % 2) * 1.4, 6.2]}>
          <planeGeometry args={[0.42, 0.78]} />
          <meshBasicMaterial color="#ffd478" transparent opacity={windowAlpha * 0.76} toneMapped={false} />
        </mesh>
      ))}

      {/* Soft painted billowing cloud mist wrapping the citadel's base cliff */}
      <sprite position={[-8, -5, 8]} scale={[34, 15, 1]}>
        <spriteMaterial map={cloudTex} color={mistColor} transparent opacity={0.56} depthWrite={false} />
      </sprite>
      <sprite position={[10, -4, 9]} scale={[32, 14, 1]}>
        <spriteMaterial map={cloudTex} color={mistColor} transparent opacity={0.48} depthWrite={false} />
      </sprite>
    </group>
  )
}

const MIST_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const MIST_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float vFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
    gl_FragColor = vec4(uColor, vFade * uOpacity);
  }
`

/** Recreates Harry Potter's breathtaking first sight of Hogwarts across craggy alpine ridges, tiered misty citadels, billowing cloud banks & shooting stars */
export function EnchantedHorizon() {
  const mood = useSkyForgeStore((s) => s.mood)
  const starTex = useMemo(() => getCrispStarGlowTexture(), [])
  const cloudTex = useMemo(() => getCloudBankTexture(), [])

  // 360° overlapping sculpted alpine mountain ranges (near massifs + far hazy ridge wall)
  const peaks = useMemo<PeakSpec[]>(() => {
    const arr: PeakSpec[] = []
    let seed = 909
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    const count = 48
    for (let i = 0; i < count; i++) {
      const isFar = i % 2 === 1
      const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.08
      const dist = isFar ? 305 + rand() * 52 : 242 + rand() * 34
      const h = isFar ? 68 + rand() * 82 : 44 + rand() * 64
      arr.push({
        ang,
        dist,
        radius: isFar ? 58 + rand() * 44 : 44 + rand() * 34,
        height: h,
        y: -52 + h * 0.32,
        stretchX: 0.95 + rand() * 0.55,
        stretchZ: 0.65 + rand() * 0.4,
        rotOffset: rand() * Math.PI,
        isFar,
        seed: i * 1.37 + 0.5,
      })
    }
    return arr
  }, [])

  // 4 sculpted craggy massif geometries per mood (rich blue-violet shadow vs sunlit cream ridge separation!)
  const peakGeos = useMemo(() => {
    const bn = new Color(mood === 'night' ? '#1c2352' : mood === 'sunset' ? '#d49a87' : '#b8d0ea')
    const mn = new Color(mood === 'night' ? '#25316b' : mood === 'sunset' ? '#8c5b75' : '#6c8eb8')
    const snN = new Color(mood === 'night' ? '#111638' : mood === 'sunset' ? '#4a3560' : '#405f8c')
    const sn = new Color(mood === 'night' ? '#6378c7' : mood === 'sunset' ? '#ffdfba' : '#fff8ed')

    const bf = new Color(mood === 'night' ? '#171d45' : mood === 'sunset' ? '#dfa88a' : '#cbe0f2')
    const mf = new Color(mood === 'night' ? '#1e285c' : mood === 'sunset' ? '#a66b78' : '#85a5c9')
    const snF = new Color(mood === 'night' ? '#0f1330' : mood === 'sunset' ? '#60456e' : '#5878a3')
    const sf = new Color(mood === 'night' ? '#5163a8' : mood === 'sunset' ? '#ffe2c2' : '#fcf8f2')

    return {
      near: [0, 1, 2, 3].map((k) => createAlpineMassifGeometry(k * 2.1 + 0.4, bn, mn, snN, sn)),
      far: [0, 1, 2, 3].map((k) => createAlpineMassifGeometry(k * 3.3 + 5.1, bf, mf, snF, sf)),
    }
  }, [mood])

  useEffect(() => {
    return () => {
      peakGeos.near.forEach((g) => g.dispose())
      peakGeos.far.forEach((g) => g.dispose())
    }
  }, [peakGeos])

  // Distant valley mist halo ring softening mountain bases into the cloud ocean
  const mistMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color('#d7e5f2') },
          uOpacity: { value: 0.44 },
        },
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )

  // Glowing shooting stars / comets streaking across night skies
  const cometRefs = useRef<(Group | null)[]>([])
  const cometMatRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const cometSpecs = useMemo(
    () => [
      { period: 7.5, offset: 0.8, yStart: 78, z: -210, xStart: -150, vx: 110, vy: -34 },
      { period: 9.2, offset: 3.4, yStart: 92, z: -235, xStart: 130, vx: -120, vy: -28 },
      { period: 11.0, offset: 6.1, yStart: 68, z: -195, xStart: -90, vx: 135, vy: -24 },
    ],
    [],
  )

  // Ambient twinkling distant fairy-motes ringing the horizon silhouettes
  const horizonMoteGeo = useMemo(() => {
    const count = 200
    const pos = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    let seed = 4242
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    const pal = [new Color('#ffe399'), new Color('#9ef2ff'), new Color('#d8b8ff')]
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2
      const r = 135 + rand() * 90
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = -8 + rand() * 58
      pos[i * 3 + 2] = Math.sin(a) * r
      const c = pal[i % pal.length]
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('color', new BufferAttribute(colors, 3))
    return g
  }, [])
  const moteMatRef = useRef<PointsMaterial>(null)
  const moteRef = useRef<Points>(null)
  const mistMeshRef = useRef<Mesh>(null)
  const galleonRef = useRef<Group>(null)
  const galleonWakeRef = useRef<Group>(null)

  useEffect(() => {
    return () => {
      mistMat.dispose()
      horizonMoteGeo.dispose()
    }
  }, [mistMat, horizonMoteGeo])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const m = useSkyForgeStore.getState().mood

    const targetMist = m === 'night' ? '#2c316e' : m === 'sunset' ? '#eab990' : '#dceaf7'
    mistMat.uniforms.uColor.value.lerp(new Color(targetMist), Math.min(1, dt * 3.0))
    const targetOp = m === 'night' ? 0.34 : m === 'sunset' ? 0.5 : 0.46
    mistMat.uniforms.uOpacity.value += (targetOp - mistMat.uniforms.uOpacity.value) * Math.min(1, dt * 3.0)

    if (moteMatRef.current) {
      const mt = m === 'night' ? 0.84 : m === 'sunset' ? 0.56 : 0.24
      moteMatRef.current.opacity += (mt - moteMatRef.current.opacity) * Math.min(1, dt * 3.0)
    }
    if (moteRef.current) moteRef.current.rotation.y += dt * 0.012

    // Majestic slow-gliding gilded sky-galleon drifting behind the distant alpine ridges
    if (galleonRef.current) {
      const a = 0.024 * t - 0.52
      const gx = Math.sin(a) * 136
      const gz = -168 + Math.cos(a * 0.8) * 22
      const gy = 48 + Math.sin(t * 0.45) * 3.0
      galleonRef.current.position.set(gx, gy, gz)
      const vx = Math.cos(a) * 136
      const vz = -Math.sin(a * 0.8) * 22 * 0.8
      galleonRef.current.rotation.set(Math.sin(t * 0.6) * 0.03, Math.atan2(vx, vz) + Math.PI * 0.5, Math.cos(t * 0.5) * 0.035)
    }
    if (galleonWakeRef.current) {
      galleonWakeRef.current.children.forEach((sp, i) => {
        const pulse = 0.65 + 0.35 * Math.sin(t * 3.0 + i * 0.9)
        sp.scale.setScalar((3.8 - i * 0.42) * pulse)
      })
    }

    const showComets = m === 'night'
    cometSpecs.forEach((c, i) => {
      const grp = cometRefs.current[i]
      const mat = cometMatRefs.current[i]
      if (!grp || !mat) return
      if (!showComets) {
        grp.visible = false
        return
      }
      const cyc = (t + c.offset) % c.period
      const active = cyc < 1.35
      grp.visible = active
      if (active) {
        const f = cyc / 1.35
        grp.position.set(c.xStart + c.vx * f, c.yStart + c.vy * f, c.z)
        grp.rotation.z = Math.atan2(c.vy, c.vx)
        mat.opacity = Math.sin(f * Math.PI) * 0.94
      }
    })
  })

  // Atmospheric distant citadel & mist colors tuned per mood
  const citadelWall = mood === 'night' ? '#1c2454' : mood === 'sunset' ? '#7a526e' : '#85a2c2'
  const citadelShadow = mood === 'night' ? '#13183b' : mood === 'sunset' ? '#563c5e' : '#6583a8'
  const citadelRoof = mood === 'night' ? '#283975' : mood === 'sunset' ? '#49426e' : '#4a6b91'
  const mistColor = mood === 'night' ? '#2e3470' : mood === 'sunset' ? '#f0c49b' : '#e6eff8'
  const windowAlpha = mood === 'night' ? 0.94 : mood === 'sunset' ? 0.78 : 0.28

  return (
    <group>
      {/* 360° Layered Craggy Alpine Mountain Massifs (faceted lighting, zero smooth cones) */}
      {peaks.map((p, i) => (
        <mesh
          key={`pk-${i}`}
          geometry={p.isFar ? peakGeos.far[i % 4] : peakGeos.near[i % 4]}
          position={[Math.cos(p.ang) * p.dist, p.y, Math.sin(p.ang) * p.dist]}
          rotation={[0, -p.ang + p.rotOffset, 0]}
          scale={[p.radius * p.stretchX, p.height, p.radius * p.stretchZ]}
        >
          <meshBasicMaterial vertexColors />
        </mesh>
      ))}

      {/* 4 Distant Multi-Tiered Gothic Horizon Citadels */}
      {CITADELS.map((c, i) => (
        <DistantCastleCitadel
          key={`cit-${i}`}
          pos={c.pos}
          rotY={c.rotY}
          scale={c.scale}
          wallColor={citadelWall}
          wallShadow={citadelShadow}
          roofColor={citadelRoof}
          windowAlpha={windowAlpha}
          mistColor={mistColor}
          cloudTex={cloudTex}
        />
      ))}

      {/* Shimmering atmospheric valley mist cylinder framing the outer peaks */}
      <mesh ref={mistMeshRef} position={[0, -6, 0]} material={mistMat}>
        <cylinderGeometry args={[242, 242, 84, 40, 1, true]} />
      </mesh>

      {/* Distant golden & cyan horizon fairy-motes */}
      <points ref={moteRef} geometry={horizonMoteGeo} frustumCulled={false}>
        <pointsMaterial
          ref={moteMatRef}
          map={starTex}
          size={2.3}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.35}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* Majestic gilded sky-galleon gliding slowly across the distant alpine skyline */}
      <group ref={galleonRef} position={[42, 48, -168]} scale={2.1}>
        {/* Curved oak & brass hull */}
        <mesh scale={[4.2, 0.95, 1.45]}>
          <sphereGeometry args={[1.0, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
          <meshStandardMaterial color="#593c28" roughness={0.78} metalness={0.22} />
        </mesh>
        {/* Gilded stern gallery & prow horn */}
        <mesh position={[-3.3, 0.55, 0]}>
          <boxGeometry args={[1.9, 1.35, 1.85]} />
          <meshStandardMaterial color="#c9963e" metalness={0.76} roughness={0.32} />
        </mesh>
        <mesh position={[4.2, 0.65, 0]} rotation={[0, 0, -1.15]}>
          <coneGeometry args={[0.32, 2.2, 6]} />
          <meshStandardMaterial color="#ecc165" metalness={0.85} roughness={0.24} />
        </mesh>
        {/* Twin masts & billowing luminous enchanted sails */}
        <mesh position={[0.4, 3.6, 0]}>
          <cylinderGeometry args={[0.1, 0.14, 6.2, 6]} />
          <meshStandardMaterial color="#3f2c1f" roughness={0.88} />
        </mesh>
        <mesh position={[-1.4, 2.9, 0]}>
          <cylinderGeometry args={[0.09, 0.12, 4.8, 6]} />
          <meshStandardMaterial color="#3f2c1f" roughness={0.88} />
        </mesh>
        <mesh position={[0.65, 4.0, 0]} rotation={[0, 0.35, 0]} scale={[0.75, 2.15, 1.95]}>
          <sphereGeometry args={[1.0, 10, 8, 0, Math.PI]} />
          <meshStandardMaterial
            color={mood === 'night' ? '#d8ebff' : mood === 'sunset' ? '#ffe2bc' : '#fffaf0'}
            emissive={mood === 'night' ? '#8ccdff' : mood === 'sunset' ? '#ffbc70' : '#fff0cc'}
            emissiveIntensity={mood === 'night' ? 0.62 : 0.3}
            side={DoubleSide}
            roughness={0.7}
          />
        </mesh>
        <mesh position={[-1.2, 3.1, 0]} rotation={[0, 0.35, 0]} scale={[0.62, 1.6, 1.48]}>
          <sphereGeometry args={[1.0, 10, 8, 0, Math.PI]} />
          <meshStandardMaterial
            color={mood === 'night' ? '#d8ebff' : mood === 'sunset' ? '#ffe2bc' : '#fffaf0'}
            emissive={mood === 'night' ? '#8ccdff' : mood === 'sunset' ? '#ffbc70' : '#fff0cc'}
            emissiveIntensity={mood === 'night' ? 0.52 : 0.25}
            side={DoubleSide}
            roughness={0.7}
          />
        </mesh>
        {/* Warm cabin stern lanterns */}
        {[-0.55, 0, 0.55].map((zOff, k) => (
          <mesh key={`gp-${k}`} position={[-4.25, 0.55, zOff]}>
            <sphereGeometry args={[0.16, 6, 6]} />
            <meshBasicMaterial color="#ffe499" toneMapped={false} />
          </mesh>
        ))}
        {/* Trailing golden stardust wake */}
        <group ref={galleonWakeRef}>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <sprite key={`gw-${k}`} position={[-5.4 - k * 1.9, -0.1 + Math.sin(k * 1.2) * 0.35, 0]}>
              <spriteMaterial
                map={starTex}
                color={k % 2 === 0 ? '#ffe6a3' : '#9eeeff'}
                transparent
                opacity={Math.max(0.14, 0.68 - k * 0.1)}
                blending={AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </sprite>
          ))}
        </group>
      </group>

      {/* Shooting stars / comets streaking across night sky */}
      {cometSpecs.map((_, i) => (
        <group
          key={`comet-${i}`}
          ref={(el) => {
            cometRefs.current[i] = el
          }}
          visible={false}
        >
          <mesh position={[-11, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.45, 22, 5]} />
            <meshBasicMaterial
              ref={(m) => {
                cometMatRefs.current[i] = m
              }}
              color="#dff6ff"
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <sprite scale={[3.2, 3.2, 1]}>
            <spriteMaterial map={starTex} color={skyPalette.lanternGold} transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} />
          </sprite>
        </group>
      ))}
    </group>
  )
}
