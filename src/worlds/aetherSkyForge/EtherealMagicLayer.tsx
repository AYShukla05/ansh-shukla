import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three'
import {
  GREAT_HALL_DECK_Y,
  GREAT_HALL_POS,
  PORTAL_GATE_POS,
  SOUTH_PLAZA_DECK_Y,
  getSkyDistrict,
} from './islandLayout'
import { skyPalette } from './palette'
import { getCrispStarGlowTexture, getGlowSpriteTexture } from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'

const CASCADE_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const CASCADE_FRAG = `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float flow = vUv.y * 5.0 + uTime * 1.45;
    float streak1 = 0.55 + 0.45 * sin(flow * 6.283 + sin(vUv.x * 16.0) * 1.4);
    float streak2 = 0.5 + 0.5 * cos(vUv.x * 26.0 + flow * 2.5);
    float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
    float fadeTop = smoothstep(1.0, 0.88, vUv.y);
    float fadeBot = smoothstep(0.0, 0.32, vUv.y);
    vec3 col = mix(uColorB, uColorA, streak1 * 0.65 + streak2 * 0.35);
    float alpha = edgeX * fadeTop * fadeBot * (0.48 + 0.52 * streak1) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`

const MAGMA_FRAG = `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float flow = vUv.y * 4.2 + uTime * 0.92;
    float w1 = sin(flow * 4.2 + sin(vUv.x * 5.2) * 1.4);
    float w2 = cos(flow * 2.4 - vUv.x * 7.5 + sin(vUv.y * 8.0 + uTime * 0.6) * 0.8);
    float heat = clamp(0.45 + 0.35 * w1 + 0.2 * w2, 0.0, 1.0);
    float edgeX = smoothstep(0.0, 0.32, vUv.x) * smoothstep(1.0, 0.68, vUv.x);
    float fadeTop = smoothstep(1.0, 0.84, vUv.y);
    float fadeBot = smoothstep(0.0, 0.36, vUv.y);
    float core = smoothstep(0.18, 0.85, edgeX) * (0.55 + 0.45 * heat);
    vec3 crust = vec3(0.18, 0.06, 0.03);
    vec3 ember = vec3(0.88, 0.28, 0.05);
    vec3 molten = vec3(1.0, 0.72, 0.26);
    vec3 col = mix(crust, ember, smoothstep(0.15, 0.6, core));
    col = mix(col, molten, smoothstep(0.62, 0.98, core) * 0.78);
    float alpha = edgeX * fadeTop * fadeBot * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`

/** Luminous floating glass botanical terrarium bubble (inspired by Refs 4 & 10) */
function TerrariumBubble({
  pos,
  radius,
  phase,
  glowTex,
  accentColor,
}: {
  pos: [number, number, number]
  radius: number
  phase: number
  glowTex: ReturnType<typeof getGlowSpriteTexture>
  accentColor: string
}) {
  const grpRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!grpRef.current) return
    const t = clock.elapsedTime
    grpRef.current.position.y = pos[1] + Math.sin(t * 0.85 + phase) * 0.65
    grpRef.current.rotation.y = t * 0.22 + phase
  })
  return (
    <group ref={grpRef} position={pos}>
      {/* Translucent iridescent crystal glass sphere */}
      <mesh renderOrder={4}>
        <sphereGeometry args={[radius, 18, 14]} />
        <meshPhysicalMaterial
          color="#d8fff6"
          emissive="#4ee8d0"
          emissiveIntensity={0.28}
          transparent
          opacity={0.34}
          roughness={0.06}
          metalness={0.18}
          depthWrite={false}
        />
      </mesh>
      {/* Brass equatorial collar */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 1.01, radius * 0.032, 6, 26]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Lush mini moss soil mound inside */}
      <mesh position={[0, -radius * 0.36, 0]} scale={[1.0, 0.42, 1.0]}>
        <sphereGeometry args={[radius * 0.72, 10, 8]} />
        <meshStandardMaterial color="#2f7d42" roughness={0.9} />
      </mesh>
      {/* Glowing miniature botanical ferns & crystal flower blooms */}
      <mesh position={[0, -radius * 0.04, 0]}>
        <coneGeometry args={[radius * 0.22, radius * 0.56, 6]} />
        <meshStandardMaterial color="#3ea860" roughness={0.82} />
      </mesh>
      <mesh position={[-radius * 0.24, -radius * 0.02, radius * 0.14]}>
        <octahedronGeometry args={[radius * 0.16, 0]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[radius * 0.26, -radius * 0.08, -radius * 0.12]}>
        <octahedronGeometry args={[radius * 0.13, 0]} />
        <meshStandardMaterial color="#ffe08f" emissive="#ffc95c" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      {/* Trailing emerald hanging vines beneath glass bubble */}
      {[-0.3, 0, 0.3].map((ox, k) => (
        <mesh key={k} position={[ox * radius, -radius - (0.7 + k * 0.22), ox * radius * 0.5]}>
          <boxGeometry args={[0.07, 1.4 + k * 0.45, 0.12]} />
          <meshStandardMaterial color={k % 2 === 0 ? '#2f8249' : '#43a85f'} roughness={0.86} />
        </mesh>
      ))}
      <sprite scale={[radius * 3.1, radius * 3.1, 1]}>
        <spriteMaterial
          map={glowTex}
          color={accentColor}
          transparent
          opacity={0.22}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  )
}

/** Floating antique gold-bound spellbook with glowing parchment pages (Ref 2) */
function FloatingSpellbook({
  center,
  orbitR,
  baseY,
  speed,
  phase,
  coverColor,
  flareRef,
}: {
  center: [number, number]
  orbitR: number
  baseY: number
  speed: number
  phase: number
  coverColor: string
  flareRef: React.MutableRefObject<number>
}) {
  const ref = useRef<Group>(null)
  const pageMatLRef = useRef<import('three').MeshStandardMaterial>(null)
  const pageMatRRef = useRef<import('three').MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    const a = phase + t * speed
    ref.current.position.set(
      center[0] + Math.cos(a) * orbitR,
      baseY + Math.sin(t * 1.45 + phase) * 0.72,
      center[1] + Math.sin(a) * orbitR,
    )
    ref.current.rotation.y = -a + Math.PI * 0.5
    ref.current.rotation.z = Math.sin(t * 1.1 + phase) * 0.2
    ref.current.rotation.x = 0.28 + Math.cos(t * 0.9 + phase) * 0.12
    const glow = 0.85 + flareRef.current * 2.2
    if (pageMatLRef.current) pageMatLRef.current.emissiveIntensity = glow
    if (pageMatRRef.current) pageMatRRef.current.emissiveIntensity = glow
  })
  return (
    <group ref={ref}>
      {/* Open left & right gilded covers */}
      <mesh position={[-0.38, 0, 0]} rotation={[0, 0, 0.34]}>
        <boxGeometry args={[0.76, 0.08, 0.96]} />
        <meshStandardMaterial color={coverColor} roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[0.38, 0, 0]} rotation={[0, 0, -0.34]}>
        <boxGeometry args={[0.76, 0.08, 0.96]} />
        <meshStandardMaterial color={coverColor} roughness={0.5} metalness={0.35} />
      </mesh>
      {/* Luminous ivory-gold open parchment pages */}
      <mesh position={[-0.36, 0.07, 0]} rotation={[0, 0, 0.34]}>
        <boxGeometry args={[0.66, 0.06, 0.84]} />
        <meshStandardMaterial ref={pageMatLRef} color="#fff7df" emissive="#ffd87a" emissiveIntensity={0.85} roughness={0.7} />
      </mesh>
      <mesh position={[0.36, 0.07, 0]} rotation={[0, 0, -0.34]}>
        <boxGeometry args={[0.66, 0.06, 0.84]} />
        <meshStandardMaterial ref={pageMatRRef} color="#fff7df" emissive="#ffd87a" emissiveIntensity={0.85} roughness={0.7} />
      </mesh>
      {/* Brass spine */}
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[0.14, 0.12, 0.98]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  )
}

export function EtherealMagicLayer() {
  const starTex = useMemo(() => getCrispStarGlowTexture(), [])
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])
  const bookFlareRef = useRef(0)
  const lastSpellRef = useRef(0)

  const edu = getSkyDistrict('education')
  const exp = getSkyDistrict('experience')
  const project = getSkyDistrict('project')
  const skills = getSkyDistrict('skills')

  const lavaMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.9 },
        },
        vertexShader: CASCADE_VERT,
        fragmentShader: MAGMA_FRAG,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )

  const goldFallMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: new Color('#fff2bd') },
          uColorB: { value: new Color('#e8a538') },
          uOpacity: { value: 0.58 },
        },
        vertexShader: CASCADE_VERT,
        fragmentShader: CASCADE_FRAG,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )

  // Sweeping 3D curved galactic stardust ribbon streams weaving gracefully through the archipelago (Refs 7, 8, 10, 12)
  const { ribbonGeoA, ribbonGeoB } = useMemo(() => {
    const buildRibbon = (pts: Vector3[], count: number, seedStart: number, spread: number) => {
      const curve = new CatmullRomCurve3(pts)
      const pos = new Float32Array(count * 3)
      const colors = new Float32Array(count * 3)
      let seed = seedStart
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296
        return seed / 4294967296
      }
      const pal = [new Color('#ffffff'), new Color('#9ef2ff'), new Color('#ffe094'), new Color('#d6b8ff')]
      for (let i = 0; i < count; i++) {
        const u = i / count
        const p = curve.getPoint(u)
        const s = spread * (0.4 + 0.6 * Math.sin(u * Math.PI))
        pos[i * 3] = p.x + (rand() - 0.5) * s
        pos[i * 3 + 1] = p.y + (rand() - 0.5) * s * 0.55
        pos[i * 3 + 2] = p.z + (rand() - 0.5) * s
        const c = pal[i % pal.length]
        colors[i * 3] = c.r
        colors[i * 3 + 1] = c.g
        colors[i * 3 + 2] = c.b
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(pos, 3))
      g.setAttribute('color', new BufferAttribute(colors, 3))
      return g
    }

    const rA = buildRibbon(
      [
        new Vector3(exp.position[0] - 8, 10, exp.position[1] + 6),
        new Vector3(-24, 16, 22),
        new Vector3(project.position[0] - 4, 18, project.position[1] + 6),
        new Vector3(skills.position[0] + 10, 26, skills.position[1] - 4),
        new Vector3(GREAT_HALL_POS[0] + 4, 34, GREAT_HALL_POS[1] - 12),
      ],
      180,
      2026,
      5.2,
    )
    const rB = buildRibbon(
      [
        new Vector3(edu.position[0] - 10, 14, edu.position[1] - 6),
        new Vector3(-16, 26, -16),
        new Vector3(14, 24, -10),
        new Vector3(project.position[0] + 10, 16, project.position[1] - 6),
      ],
      140,
      7741,
      4.4,
    )
    return { ribbonGeoA: rA, ribbonGeoB: rB }
  }, [edu, exp, project, skills])

  const ribbonMatARef = useRef<PointsMaterial>(null)
  const ribbonMatBRef = useRef<PointsMaterial>(null)
  const emberGroupRef = useRef<Group>(null)
  const ribbonARef = useRef<Points>(null)
  const ribbonBRef = useRef<Points>(null)

  const terrariumSpecs = useMemo(
    () => [
      { pos: [edu.position[0] - 9.8, edu.deckY + 12.6, edu.position[1] + 2.4] as [number, number, number], r: 2.35, p: 0.2, c: '#7effdb' },
      { pos: [edu.position[0] + 3.2, edu.deckY + 15.6, edu.position[1] - 5.8] as [number, number, number], r: 1.85, p: 1.8, c: '#f48cff' },
      { pos: [edu.position[0] - 3.4, edu.deckY + 17.8, edu.position[1] - 2.6] as [number, number, number], r: 1.5, p: 3.1, c: '#8cf0ff' },
      { pos: [edu.position[0] + 8.2, edu.deckY + 11.4, edu.position[1] + 6.2] as [number, number, number], r: 1.65, p: 4.5, c: '#ffd86b' },
      { pos: [edu.position[0] - 12.4, edu.deckY + 9.2, edu.position[1] - 6.2] as [number, number, number], r: 1.38, p: 2.4, c: '#a6ff9e' },
    ],
    [edu],
  )

  const bookSpecs = useMemo(
    () => [
      { c: [0, -2.5] as [number, number], r: 16.5, y: 18.0, s: 0.32, p: 0.0, col: '#6d2e46' },
      { c: [0, -2.5] as [number, number], r: 18.6, y: 23.0, s: -0.26, p: 1.5, col: '#1f4e5f' },
      { c: [0, -2.5] as [number, number], r: 15.8, y: 29.5, s: 0.28, p: 3.1, col: '#2f3d6b' },
      { c: [0, -2.5] as [number, number], r: 20.2, y: 14.2, s: -0.3, p: 4.6, col: '#7a4b1f' },
      { c: [GREAT_HALL_POS[0], GREAT_HALL_POS[1]] as [number, number], r: 21.0, y: GREAT_HALL_DECK_Y + 24.0, s: 0.24, p: 0.9, col: '#7c2432' },
      { c: [GREAT_HALL_POS[0], GREAT_HALL_POS[1]] as [number, number], r: 18.6, y: GREAT_HALL_DECK_Y + 29.5, s: -0.28, p: 3.8, col: '#1e5240' },
      { c: [PORTAL_GATE_POS[0], PORTAL_GATE_POS[2]] as [number, number], r: 8.6, y: 11.4, s: 0.42, p: 2.2, col: '#2b4772' },
    ],
    [],
  )

  // Glowing vertical rune banners draped down from the South Plaza & Great Hall terrace edges (Ref 11)
  const banners = useMemo(
    () => [
      { pos: [PORTAL_GATE_POS[0] - 6.8, SOUTH_PLAZA_DECK_Y - 2.6, PORTAL_GATE_POS[2] + 7.2] as [number, number, number], rotY: 0, col: '#1c4f5c' },
      { pos: [PORTAL_GATE_POS[0] + 6.8, SOUTH_PLAZA_DECK_Y - 2.6, PORTAL_GATE_POS[2] + 7.2] as [number, number, number], rotY: 0, col: '#1c4f5c' },
      { pos: [GREAT_HALL_POS[0] - 12.2, GREAT_HALL_DECK_Y + 2.2, GREAT_HALL_POS[1] + 13.4] as [number, number, number], rotY: 0, col: '#7c2432' },
      { pos: [GREAT_HALL_POS[0] + 12.2, GREAT_HALL_DECK_Y + 2.2, GREAT_HALL_POS[1] + 13.4] as [number, number, number], rotY: 0, col: '#204273' },
    ],
    [],
  )

  useEffect(() => {
    return () => {
      lavaMat.dispose()
      goldFallMat.dispose()
      ribbonGeoA.dispose()
      ribbonGeoB.dispose()
    }
  }, [lavaMat, goldFallMat, ribbonGeoA, ribbonGeoB])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const sf = useSkyForgeStore.getState()
    const mood = sf.mood
    if (sf.spellPulse !== lastSpellRef.current) {
      lastSpellRef.current = sf.spellPulse
      bookFlareRef.current = 1.0
    }
    if (bookFlareRef.current > 0) {
      bookFlareRef.current = Math.max(0, bookFlareRef.current - dt * 0.65)
    }
    lavaMat.uniforms.uTime.value = t
    goldFallMat.uniforms.uTime.value = t

    const fallOpTarget = mood === 'night' ? 0.72 : mood === 'sunset' ? 0.64 : 0.34
    goldFallMat.uniforms.uOpacity.value += (fallOpTarget - goldFallMat.uniforms.uOpacity.value) * Math.min(1, dt * 3.0)

    const ribTarget = mood === 'night' ? 0.92 : mood === 'sunset' ? 0.78 : 0.42
    if (ribbonMatARef.current) {
      ribbonMatARef.current.opacity += (ribTarget - ribbonMatARef.current.opacity) * Math.min(1, dt * 3.0)
    }
    if (ribbonMatBRef.current) {
      ribbonMatBRef.current.opacity += (ribTarget * 0.85 - ribbonMatBRef.current.opacity) * Math.min(1, dt * 3.0)
    }
    if (ribbonARef.current) ribbonARef.current.position.y = Math.sin(t * 0.45) * 0.6
    if (ribbonBRef.current) ribbonBRef.current.position.y = Math.cos(t * 0.38) * 0.55

    // Gently rising molten forge ember motes above the Foundry lava cascade
    if (emberGroupRef.current) {
      emberGroupRef.current.children.forEach((child, i) => {
        const age = (t * 0.75 + i * 0.65) % 4.0
        const f = age / 4.0
        child.position.set(
          Math.sin(t * 1.4 + i * 2.1) * 1.35,
          f * 10.5 - 3.5,
          Math.cos(t * 1.1 + i * 1.7) * 0.9,
        )
        const s = (1 - f) * 0.85 + 0.2
        child.scale.setScalar(s)
      })
    }
  })

  return (
    <group>
      {/* 1. Floating Glass Botanical Terrarium Bubbles around the Conservatory */}
      {terrariumSpecs.map((tb, i) => (
        <TerrariumBubble
          key={`terr-${i}`}
          pos={tb.pos}
          radius={tb.r}
          phase={tb.p}
          glowTex={glowTex}
          accentColor={tb.c}
        />
      ))}

      {/* 2. Organic molten magma cascade pouring off the Foundry cliff edge */}
      <group position={[exp.position[0] + 5.8, exp.deckY - 12.2, exp.position[1] + 9.2]} rotation={[0, 0.5, 0]}>
        <mesh material={lavaMat}>
          <planeGeometry args={[3.6, 25.0]} />
        </mesh>
        <sprite position={[0, 10.6, 0.6]} scale={[5.6, 3.2, 1]}>
          <spriteMaterial map={glowTex} color="#ff8a36" transparent opacity={0.44} blending={AdditiveBlending} depthWrite={false} />
        </sprite>
        <sprite position={[0, -9.2, 0.8]} scale={[10.5, 6.2, 1]}>
          <spriteMaterial map={glowTex} color="#ff6a22" transparent opacity={0.34} blending={AdditiveBlending} depthWrite={false} />
        </sprite>
        <group ref={emberGroupRef} position={[0, 4.0, 0.8]}>
          {Array.from({ length: 8 }).map((_, i) => (
            <sprite key={`emb-${i}`} scale={[0.95, 0.95, 1]}>
              <spriteMaterial
                map={starTex}
                color={i % 2 === 0 ? '#ffd86b' : '#ff8636'}
                transparent
                opacity={0.78}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          ))}
        </group>
      </group>

      {/* 3. Shimmering Golden Aether Waterfall spilling beneath the Clocktower deck */}
      <mesh
        position={[-10.5, -14.2, 16.5]}
        rotation={[0, -0.52, 0]}
        material={goldFallMat}
      >
        <planeGeometry args={[4.4, 28.0]} />
      </mesh>

      {/* 4. Sweeping 3D Curved Galactic Stardust Ribbon Streams */}
      <points ref={ribbonARef} geometry={ribbonGeoA} frustumCulled={false}>
        <pointsMaterial
          ref={ribbonMatARef}
          map={starTex}
          size={1.95}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.55}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
      <points ref={ribbonBRef} geometry={ribbonGeoB} frustumCulled={false}>
        <pointsMaterial
          ref={ribbonMatBRef}
          map={starTex}
          size={1.7}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.48}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* 5. Floating Illuminated Antique Spellbooks */}
      {bookSpecs.map((b, i) => (
        <FloatingSpellbook
          key={`book-${i}`}
          center={b.c}
          orbitR={b.r}
          baseY={b.y}
          speed={b.s}
          phase={b.p}
          coverColor={b.col}
          flareRef={bookFlareRef}
        />
      ))}

      {/* 6. Glowing Vertical Arcane Rune Banners */}
      {banners.map((bn, i) => (
        <group key={`ban-${i}`} position={bn.pos} rotation={[0, bn.rotY, 0]}>
          {/* Brass crossbar */}
          <mesh position={[0, 1.9, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 1.9, 6]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Draped velvet banner */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[1.45, 3.8, 0.08]} />
            <meshStandardMaterial color={bn.col} roughness={0.68} />
          </mesh>
          {/* Glowing golden arcane emblem stripe */}
          <mesh position={[0, 0.3, 0.06]}>
            <octahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial color="#fff1be" emissive="#ffc957" emissiveIntensity={1.65} toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.75, 0.06]}>
            <boxGeometry args={[0.14, 1.2, 0.04]} />
            <meshStandardMaterial color="#ffe29a" emissive="#ffb84d" emissiveIntensity={1.25} toneMapped={false} />
          </mesh>
          {/* Pointed golden bottom finial */}
          <mesh position={[0, -2.05, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.72, 0.55, 4]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
