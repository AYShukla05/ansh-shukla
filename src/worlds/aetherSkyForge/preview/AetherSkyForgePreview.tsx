import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BackSide,
  Color,
  LatheGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { skyPalette } from '../palette'
import { skyForgePreviewState } from './skyForgePreviewState'

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  uniform float uDusk;
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -0.3, 1.0);
    vec3 lowerDay = vec3(0.92, 0.85, 0.78);
    vec3 horizonDay = vec3(0.76, 0.87, 0.96);
    vec3 midDay = vec3(0.36, 0.62, 0.86);
    vec3 zenithDay = vec3(0.14, 0.30, 0.58);

    vec3 lowerDusk = vec3(0.96, 0.62, 0.42);
    vec3 horizonDusk = vec3(0.88, 0.46, 0.48);
    vec3 midDusk = vec3(0.28, 0.22, 0.48);
    vec3 zenithDusk = vec3(0.08, 0.11, 0.28);

    vec3 lower = mix(lowerDay, lowerDusk, uDusk);
    vec3 horizon = mix(horizonDay, horizonDusk, uDusk);
    vec3 mid = mix(midDay, midDusk, uDusk);
    vec3 zenith = mix(zenithDay, zenithDusk, uDusk);

    vec3 col = mix(lower, horizon, smoothstep(-0.26, 0.04, y));
    col = mix(col, mid, smoothstep(0.04, 0.36, y));
    col = mix(col, zenith, smoothstep(0.36, 0.92, y));
    vec3 sunDir = normalize(vec3(0.55, mix(0.42, 0.18, uDusk), -0.72));
    float sun = pow(max(dot(normalize(vDir), sunDir), 0.0), mix(18.0, 12.0, uDusk));
    col += mix(vec3(1.0, 0.88, 0.64), vec3(1.0, 0.68, 0.34), uDusk) * sun * mix(0.48, 0.72, uDusk);
    gl_FragColor = vec4(col, 1.0);
  }
`

function MiniSky() {
  const geo = useMemo(() => new SphereGeometry(1.59, 28, 20, 0, Math.PI * 2, 0, 2.25), [])
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uDusk: { value: 0 } },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )
  useFrame((_, delta) => {
    const target = skyForgePreviewState.hovered ? 1 : 0
    mat.uniforms.uDusk.value += (target - mat.uniforms.uDusk.value) * Math.min(1, delta * 3.8)
  })
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )
  return <mesh geometry={geo} material={mat} position={[0, 0.08, 0]} renderOrder={-5} />
}

function createMiniEnvelope(): LatheGeometry {
  const pts: Vector2[] = []
  const steps = 14
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const z = (t - 0.5) * 0.38
    const r = Math.max(0.008, Math.sin(Math.pow(t, 0.88) * Math.PI) * 0.095)
    pts.push(new Vector2(r, z))
  }
  const geo = new LatheGeometry(pts, 14)
  geo.rotateX(Math.PI / 2)
  return geo
}

const CLOUD_PUFFS: Array<[number, number, number, number, number, number]> = [
  [-0.78, -0.44, -0.14, 0.28, 0.14, 0.24],
  [-0.58, -0.39, -0.28, 0.22, 0.12, 0.2],
  [-0.22, -0.46, -0.44, 0.34, 0.15, 0.28],
  [0.14, -0.44, -0.46, 0.32, 0.14, 0.26],
  [0.54, -0.42, -0.3, 0.28, 0.13, 0.24],
  [0.78, -0.45, -0.06, 0.26, 0.13, 0.22],
  [-0.54, -0.48, 0.3, 0.26, 0.12, 0.22],
  [-0.14, -0.5, 0.42, 0.28, 0.12, 0.22],
  [0.28, -0.49, 0.38, 0.26, 0.12, 0.22],
  [0.62, -0.46, 0.24, 0.22, 0.11, 0.2],
]

const LANTERN_SEEDS: Array<[number, number, number, string, number]> = [
  [-0.52, 0.44, 0.38, '#ffd27a', 0.2],
  [0.28, 0.56, 0.36, '#ffad66', 1.4],
  [0.64, 0.34, 0.22, '#ffe099', 2.6],
  [-0.24, 0.66, -0.32, '#ff9980', 3.7],
  [0.18, 0.72, -0.28, '#ffd878', 4.9],
  [-0.7, 0.26, -0.18, '#a8e6ff', 5.4],
]

/** Rich multi-island collector snow-globe miniature for Aether Sky-Forge */
export function AetherSkyForgePreview() {
  const shipRef = useRef<Group>(null)
  const propRef = useRef<Group>(null)
  const orreryOuterRef = useRef<Mesh>(null)
  const orreryInnerRef = useRef<Mesh>(null)
  const gearLeftRef = useRef<Group>(null)
  const gearRightRef = useRef<Group>(null)
  const steamRef = useRef<Group>(null)
  const lanternsRef = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  const cloudFloorMatRef = useRef<MeshStandardMaterial>(null)
  const dayCloudColor = useMemo(() => new Color('#dce8f5'), [])
  const duskCloudColor = useMemo(() => new Color('#d9b6c4'), [])
  const dayCloudEmissive = useMemo(() => new Color('#c2d7ec'), [])
  const duskCloudEmissive = useMemo(() => new Color('#9e687a'), [])
  const duskRef = useRef(0)

  const envelopeGeo = useMemo(() => createMiniEnvelope(), [])
  useEffect(() => () => envelopeGeo.dispose(), [envelopeGeo])

  useFrame(({ clock }, delta) => {
    const targetDusk = skyForgePreviewState.hovered ? 1 : 0
    duskRef.current += (targetDusk - duskRef.current) * Math.min(1, delta * 3.8)
    if (cloudFloorMatRef.current) {
      cloudFloorMatRef.current.color.copy(dayCloudColor).lerp(duskCloudColor, duskRef.current)
      cloudFloorMatRef.current.emissive.copy(dayCloudEmissive).lerp(duskCloudEmissive, duskRef.current)
    }

    const t = reducedMotion ? 0 : clock.elapsedTime
    if (shipRef.current) {
      const a = t * 0.42 + 0.65
      shipRef.current.position.set(
        Math.cos(a) * 0.76,
        0.48 + Math.sin(t * 1.35) * 0.04,
        Math.sin(a) * 0.54,
      )
      shipRef.current.rotation.y = -a + Math.PI
      shipRef.current.rotation.z = Math.sin(t * 1.1) * 0.04
    }
    if (propRef.current) propRef.current.rotation.z = t * 9.5
    if (orreryOuterRef.current) orreryOuterRef.current.rotation.y = t * 0.75
    if (orreryInnerRef.current) {
      orreryInnerRef.current.rotation.x = t * 0.95
      orreryInnerRef.current.rotation.z = t * 0.42
    }
    if (gearLeftRef.current) gearLeftRef.current.rotation.z = t * 0.65
    if (gearRightRef.current) gearRightRef.current.rotation.z = -t * 0.52
    if (steamRef.current) {
      steamRef.current.children.forEach((p, idx) => {
        const phase = (t * 0.42 + idx * 0.25) % 1
        p.position.y = 0.08 + phase * 0.26
        p.position.x = (idx % 2 === 0 ? -0.02 : 0.02) + Math.sin(t * 1.8 + idx) * 0.025
        const s = 0.65 + phase * 0.95
        p.scale.setScalar(s)
      })
    }
    if (lanternsRef.current) {
      lanternsRef.current.children.forEach((l, idx) => {
        const seed = LANTERN_SEEDS[idx]
        l.position.y = seed[1] + Math.sin(t * 0.9 + seed[4]) * 0.055
        const s = 1 + duskRef.current * 0.35
        l.scale.setScalar(s)
      })
    }
  })

  return (
    <>
      <MiniSky />
      <group position={[0, -0.22, 0]} scale={0.96}>
        {/* Continuous soft cloud-sea base covering the globe floor cleanly above the plinth */}
        <mesh position={[0, -0.36, 0]}>
          <cylinderGeometry args={[1.45, 1.38, 0.06, 40]} />
          <meshStandardMaterial
            ref={cloudFloorMatRef}
            color="#dce8f5"
            emissive="#c2d7ec"
            emissiveIntensity={0.34}
            roughness={0.98}
          />
        </mesh>
        {/* Layered fluffy cumulus cloud bed */}
        {CLOUD_PUFFS.map(([x, y, z, sx, sy, sz], i) => (
          <mesh key={`cl-${i}`} position={[x, y + 0.14, z]} scale={[sx, sy, sz]}>
            <sphereGeometry args={[1, 12, 9]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#fdfaf5' : '#eaf1f8'}
              emissive="#dce8f5"
              emissiveIntensity={0.26}
              roughness={0.96}
            />
          </mesh>
        ))}

        {/* Sweeping arched stone viaduct tying the 3 floating islands together */}
        <group position={[0, 0.02, -0.22]}>
          {Array.from({ length: 9 }).map((_, i) => {
            const ang = Math.PI + (i / 8) * Math.PI
            const r = 0.72
            const px = Math.cos(ang) * r
            const pz = Math.sin(ang) * r * 0.42
            return (
              <group key={`via-${i}`} position={[px, 0, pz]} rotation={[0, -ang + Math.PI / 2, 0]}>
                <mesh position={[0, 0.06, 0]}>
                  <boxGeometry args={[0.2, 0.045, 0.09]} />
                  <meshStandardMaterial color="#b9ae9c" roughness={0.88} />
                </mesh>
                <mesh position={[0, -0.06, 0]}>
                  <boxGeometry args={[0.055, 0.22, 0.075]} />
                  <meshStandardMaterial color="#8c8276" roughness={0.92} />
                </mesh>
              </group>
            )
          })}
        </group>

        {/* Central Floating Citadel Rock + Brass Gears */}
        <group position={[0, 0.02, 0]}>
          <mesh position={[0, -0.2, 0]}>
            <coneGeometry args={[0.45, 0.42, 9]} />
            <meshStandardMaterial color="#67615a" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <octahedronGeometry args={[0.075, 0]} />
            <meshStandardMaterial color="#7ce8ff" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
          {/* Cobblestone bastion rim & deck */}
          <mesh position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.46, 0.43, 0.08, 16]} />
            <meshStandardMaterial color="#8a8072" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <cylinderGeometry args={[0.45, 0.44, 0.025, 16]} />
            <meshStandardMaterial color="#d2c7b4" roughness={0.84} />
          </mesh>

          {/* Underside rotating clockwork brass gears */}
          <group ref={gearLeftRef} position={[-0.24, -0.1, 0.24]} rotation={[0.15, 0.4, 0]}>
            <mesh>
              <torusGeometry args={[0.14, 0.022, 6, 14]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
            </mesh>
            {[0, Math.PI / 3, (2 * Math.PI) / 3].map((rz, k) => (
              <mesh key={k} rotation={[0, 0, rz]}>
                <boxGeometry args={[0.26, 0.024, 0.024]} />
                <meshStandardMaterial color={skyPalette.brassDark} metalness={0.84} roughness={0.28} />
              </mesh>
            ))}
          </group>
          <group ref={gearRightRef} position={[0.22, -0.12, 0.26]} rotation={[0.1, -0.35, 0]}>
            <mesh>
              <torusGeometry args={[0.11, 0.018, 6, 12]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.22} />
            </mesh>
            {[0, Math.PI / 2].map((rz, k) => (
              <mesh key={k} rotation={[0, 0, rz]}>
                <boxGeometry args={[0.2, 0.022, 0.02]} />
                <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.26} />
              </mesh>
            ))}
          </group>

          {/* Hero Grand Astral Clocktower */}
          <group position={[0, 0.06, -0.04]}>
            {/* Stepped masonry base */}
            <mesh position={[0, 0.09, 0]}>
              <boxGeometry args={[0.28, 0.18, 0.28]} />
              <meshStandardMaterial color="#b3a691" roughness={0.86} />
            </mesh>
            {/* Glowing arched doorway */}
            <mesh position={[0, 0.08, 0.143]}>
              <planeGeometry args={[0.075, 0.12]} />
              <meshStandardMaterial color="#ffe8ad" emissive="#ffb94d" emissiveIntensity={1.5} />
            </mesh>
            {/* Main tower shaft */}
            <mesh position={[0, 0.34, 0]}>
              <boxGeometry args={[0.23, 0.38, 0.23]} />
              <meshStandardMaterial color="#d8ceb9" roughness={0.78} />
            </mesh>
            {/* Vertical verdigris corner pilasters */}
            {[
              [-0.115, 0.115],
              [0.115, 0.115],
              [-0.115, -0.115],
              [0.115, -0.115],
            ].map(([px, pz], idx) => (
              <mesh key={idx} position={[px, 0.32, pz]}>
                <boxGeometry args={[0.032, 0.44, 0.032]} />
                <meshStandardMaterial color={skyPalette.verdigris} roughness={0.5} metalness={0.42} />
              </mesh>
            ))}
            {/* Brass gallery cornice */}
            <mesh position={[0, 0.53, 0]}>
              <boxGeometry args={[0.29, 0.04, 0.29]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
            </mesh>
            {/* Illuminated golden clock face */}
            <mesh position={[0, 0.41, 0.118]}>
              <circleGeometry args={[0.078, 18]} />
              <meshStandardMaterial color="#fff3cc" emissive={skyPalette.amberWindow} emissiveIntensity={1.2} />
            </mesh>
            <mesh position={[0, 0.41, 0.117]}>
              <torusGeometry args={[0.082, 0.01, 6, 18]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
            </mesh>
            {/* Tall glowing lancet window beneath clock */}
            <mesh position={[0, 0.24, 0.117]}>
              <planeGeometry args={[0.055, 0.11]} />
              <meshStandardMaterial color="#ffdf94" emissive="#ffb040" emissiveIntensity={1.15} />
            </mesh>
            {/* Open bell belfry & hanging brass bell */}
            <mesh position={[0, 0.61, 0]}>
              <cylinderGeometry args={[0.042, 0.056, 0.08, 8]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
            {/* Verdigris spire cupola + needle finial */}
            <mesh position={[0, 0.72, 0]}>
              <coneGeometry args={[0.17, 0.28, 6]} />
              <meshStandardMaterial color={skyPalette.verdigris} roughness={0.38} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.9, 0]}>
              <cylinderGeometry args={[0.008, 0.02, 0.12, 6]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.97, 0]}>
              <octahedronGeometry args={[0.028, 0]} />
              <meshStandardMaterial color="#fff5cc" emissive="#ffd166" emissiveIntensity={1.8} />
            </mesh>
          </group>

          {/* Ribbed Glass Botanical Conservatory (front-left) */}
          <group position={[-0.28, 0.06, 0.12]}>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.145, 0.15, 0.06, 12]} />
              <meshStandardMaterial color="#b9ae9c" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <sphereGeometry args={[0.135, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial
                color="#b9ebe2"
                emissive="#ffe29a"
                emissiveIntensity={0.35}
                roughness={0.16}
                transparent
                opacity={0.78}
              />
            </mesh>
            {[0, Math.PI / 3, (2 * Math.PI) / 3].map((ry, k) => (
              <mesh key={k} position={[0, 0.06, 0]} rotation={[0, ry, 0]}>
                <torusGeometry args={[0.138, 0.008, 5, 16, Math.PI]} />
                <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.22} />
              </mesh>
            ))}
            <mesh position={[0, 0.21, 0]}>
              <octahedronGeometry args={[0.022, 0]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
          </group>

          {/* Tiny Starlight Observatory turret (front-right) */}
          <group position={[0.28, 0.06, 0.08]}>
            <mesh position={[0, 0.11, 0]}>
              <cylinderGeometry args={[0.1, 0.115, 0.22, 10]} />
              <meshStandardMaterial color="#cabfa8" roughness={0.84} />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <sphereGeometry args={[0.105, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={skyPalette.verdigris} roughness={0.42} metalness={0.48} />
            </mesh>
            <mesh position={[0.04, 0.28, 0.06]} rotation={[-0.65, 0.28, 0]}>
              <cylinderGeometry args={[0.018, 0.024, 0.14, 8]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        </group>

        {/* West Arched Brass Bridge + Steam & Rune Foundry Island */}
        <mesh position={[-0.56, 0.08, 0.08]} rotation={[0, 0.08, 0.14]}>
          <boxGeometry args={[0.32, 0.028, 0.085]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.26} />
        </mesh>
        <group position={[-0.84, 0.04, 0.1]}>
          <mesh position={[0, -0.14, 0]}>
            <coneGeometry args={[0.25, 0.28, 7]} />
            <meshStandardMaterial color="#655f58" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0, -0.29, 0]}>
            <octahedronGeometry args={[0.048, 0]} />
            <meshStandardMaterial color="#6fe2ff" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.26, 0.24, 0.05, 10]} />
            <meshStandardMaterial color="#a69a87" roughness={0.88} />
          </mesh>
          {/* Brick Foundry Hall + molten arch */}
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.26, 0.18, 0.22]} />
            <meshStandardMaterial color="#9e5340" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.24, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.21, 0.11, 4]} />
            <meshStandardMaterial color="#3c4b62" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.09, 0.112]}>
            <planeGeometry args={[0.095, 0.1]} />
            <meshStandardMaterial color="#ffdd99" emissive="#ff7a2b" emissiveIntensity={1.8} />
          </mesh>
          {/* Twin copper smokestacks + rising steam puffs */}
          {[-0.07, 0.07].map((sx, k) => (
            <mesh key={k} position={[sx, 0.29, -0.02]}>
              <cylinderGeometry args={[0.025, 0.032, 0.18, 8]} />
              <meshStandardMaterial color="#c47843" metalness={0.78} roughness={0.32} />
            </mesh>
          ))}
          <group ref={steamRef} position={[0, 0.34, -0.02]}>
            {[0, 1, 2, 3].map((k) => (
              <mesh key={k}>
                <sphereGeometry args={[0.036, 7, 6]} />
                <meshStandardMaterial color="#f5f3ef" transparent opacity={0.62} roughness={1} />
              </mesh>
            ))}
          </group>
        </group>

        {/* East Arched Brass Bridge + Celestial Brass Orrery Island */}
        <mesh position={[0.56, 0.08, -0.02]} rotation={[0, -0.08, -0.14]}>
          <boxGeometry args={[0.32, 0.028, 0.085]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.26} />
        </mesh>
        <group position={[0.84, 0.06, -0.04]}>
          <mesh position={[0, -0.14, 0]}>
            <coneGeometry args={[0.25, 0.28, 7]} />
            <meshStandardMaterial color="#655f58" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0, -0.29, 0]}>
            <octahedronGeometry args={[0.048, 0]} />
            <meshStandardMaterial color="#c4a6ff" emissive="#8b5cf6" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.26, 0.24, 0.05, 10]} />
            <meshStandardMaterial color="#c9bfa9" roughness={0.86} />
          </mesh>
          {/* Tiered pedestal + 3-ring counter-rotating golden armillary sphere */}
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.06, 0.095, 0.14, 8]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.82} roughness={0.28} />
          </mesh>
          <group position={[0, 0.3, 0]}>
            <mesh>
              <sphereGeometry args={[0.052, 12, 12]} />
              <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.85} />
            </mesh>
            <mesh ref={orreryOuterRef}>
              <torusGeometry args={[0.175, 0.014, 6, 22]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh ref={orreryInnerRef} rotation={[0.7, 0.3, 0]}>
              <torusGeometry args={[0.132, 0.012, 6, 20]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.01, 6, 24]} />
              <meshStandardMaterial color={skyPalette.verdigris} metalness={0.62} roughness={0.34} />
            </mesh>
          </group>
        </group>

        {/* Detailed Orbiting Brass Dirigible Airship */}
        <group ref={shipRef} position={[0.62, 0.48, 0.36]}>
          <mesh geometry={envelopeGeo}>
            <meshStandardMaterial color={skyPalette.canvasCream} roughness={0.56} />
          </mesh>
          {/* Brass equatorial rib bands & nosecone */}
          {[-0.08, 0.0, 0.08].map((rz, k) => (
            <mesh key={k} position={[0, 0, rz]}>
              <torusGeometry args={[k === 1 ? 0.096 : 0.078, 0.006, 5, 16]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.195]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.025, 0.05, 8]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Verdigris cruciform tail fins */}
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rz, k) => (
            <mesh
              key={k}
              position={[Math.sin(rz) * 0.058, Math.cos(rz) * 0.058, -0.145]}
              rotation={[0, 0, -rz]}
            >
              <boxGeometry args={[0.01, 0.072, 0.078]} />
              <meshStandardMaterial color={skyPalette.verdigris} roughness={0.44} metalness={0.4} />
            </mesh>
          ))}
          {/* Gondola + rigging struts + glowing lantern */}
          <mesh position={[0, -0.125, 0]}>
            <boxGeometry args={[0.068, 0.044, 0.155]} />
            <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.7} />
          </mesh>
          <mesh position={[-0.026, -0.08, 0.04]}>
            <cylinderGeometry args={[0.004, 0.004, 0.07, 4]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.8} />
          </mesh>
          <mesh position={[0.026, -0.08, 0.04]}>
            <cylinderGeometry args={[0.004, 0.004, 0.07, 4]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.8} />
          </mesh>
          <mesh position={[0, -0.14, 0.088]}>
            <sphereGeometry args={[0.016, 6, 6]} />
            <meshStandardMaterial color="#fff3c4" emissive="#ffb84d" emissiveIntensity={1.9} />
          </mesh>
          {/* Spinning aft brass propeller */}
          <group ref={propRef} position={[0, -0.125, -0.088]}>
            <mesh>
              <boxGeometry args={[0.072, 0.01, 0.006]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[0.072, 0.01, 0.006]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* Gently bobbing glowing sky lanterns */}
        <group ref={lanternsRef}>
          {LANTERN_SEEDS.map(([lx, ly, lz, color], i) => (
            <mesh key={`ln-${i}`} position={[lx, ly, lz]}>
              <sphereGeometry args={[0.024, 7, 6]} />
              <meshStandardMaterial color="#fff7e0" emissive={color} emissiveIntensity={1.7} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  )
}
