import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, ShaderMaterial, SphereGeometry, type Group } from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { royal } from '../palette'

const GROUND_Y = -0.56

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -0.2, 1.0);
    vec3 horizon = vec3(0.99, 0.87, 0.66);
    vec3 mid = vec3(0.49, 0.75, 0.94);
    vec3 zenith = vec3(0.16, 0.45, 0.78);
    vec3 col = mix(horizon, mid, smoothstep(-0.08, 0.28, y));
    col = mix(col, zenith, smoothstep(0.28, 0.88, y));
    float sun = max(dot(normalize(vDir), normalize(vec3(0.42, 0.36, -0.78))), 0.0);
    col += vec3(1.0, 0.92, 0.68) * pow(sun, 12.0) * 0.48;
    gl_FragColor = vec4(col, 1.0);
  }
`

function MiniSunlitSky() {
  const geo = useMemo(() => new SphereGeometry(1.59, 32, 22, 0, Math.PI * 2, 0, 2.04), [])
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  return <mesh geometry={geo} material={mat} position={[0, 0.14, 0]} renderOrder={-5} />
}

/**
 * Unmistakable Living Bharat collector snow-globe miniature:
 * - Snow-capped Himalayas behind a soaring curvilinear Nagara Shikhara spire
 * - Golden Thar desert dunes & Bandhani haveli on the west
 * - Lush emerald forest & Konark sun wheel on the east
 * - Golden sandy beach cove & rainbow painted Dravidian Gopuram in front
 * - Central Pushkarani reflecting tank, tiny dancing kites & strolling elephant
 */
export function RoyalIndiaPreview() {
  const elephantRef = useRef<Group>(null)
  const kitesRef = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (elephantRef.current) {
      const a = t * 0.38
      elephantRef.current.position.set(Math.sin(a) * 0.44, 0.075, 0.24 + Math.cos(a) * 0.22)
      elephantRef.current.rotation.y = Math.atan2(Math.cos(a) * 0.44, -Math.sin(a) * 0.22)
    }
    if (kitesRef.current) {
      kitesRef.current.children.forEach((k, i) => {
        k.position.y = 0.92 + (i % 2) * 0.16 + Math.sin(t * 2.1 + i) * 0.05
      })
    }
  })

  return (
    <>
      <MiniSunlitSky />
      <group position={[0, GROUND_Y, 0]}>
        {/* Turquoise Indian Ocean base */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <circleGeometry args={[1.45, 48]} />
          <meshStandardMaterial color={royal.oceanTropical} roughness={0.18} metalness={0.28} />
        </mesh>

        {/* Island sandstone foundation & lush emerald plateau */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[1.18, 1.24, 0.07, 48]} />
          <meshStandardMaterial color={royal.sandstone} roughness={0.78} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.068, 0]} receiveShadow>
          <circleGeometry args={[1.12, 48]} />
          <meshStandardMaterial color={royal.emeraldLawn} roughness={0.86} />
        </mesh>

        {/* West Thar Desert golden dune patch */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.64, 0.071, 0.0]}>
          <circleGeometry args={[0.38, 24]} />
          <meshStandardMaterial color={royal.tharDune} roughness={0.94} />
        </mesh>
        {/* South tropical golden sandy beach arc */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.071, 0.65]}>
          <circleGeometry args={[0.58, 28, 0, Math.PI]} />
          <meshStandardMaterial color={royal.beachSand} roughness={0.92} />
        </mesh>

        {/* Cream marble axial promenade */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.073, 0.08]}>
          <planeGeometry args={[0.68, 1.48]} />
          <meshStandardMaterial color={royal.marbleWarm} roughness={0.55} />
        </mesh>

        {/* Central Pushkarani emerald tank & tiny golden Sun-Chariot dais */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.078, 0.24]}>
          <planeGeometry args={[0.36, 0.62]} />
          <meshPhysicalMaterial color="#1d9ca3" roughness={0.08} metalness={0.2} clearcoat={1} />
        </mesh>
        <mesh position={[0, 0.12, 0.24]}>
          <boxGeometry args={[0.14, 0.09, 0.18]} />
          <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.22} />
        </mesh>

        {/* Miniature Snow-Capped Himalayan Peaks across the northern horizon */}
        {[
          [-0.66, -0.78, 0.28, 0.56],
          [-0.28, -0.88, 0.34, 0.72],
          [0.24, -0.86, 0.36, 0.78],
          [0.68, -0.74, 0.28, 0.54],
        ].map(([px, pz, r, h], i) => (
          <group key={i} position={[px, 0.06, pz]}>
            <mesh position={[0, h * 0.46, 0]}>
              <coneGeometry args={[r, h, 8]} />
              <meshStandardMaterial color="#586982" roughness={0.94} flatShading />
            </mesh>
            <mesh position={[0, h * 0.765, 0]}>
              <coneGeometry args={[r * 0.42, h * 0.425, 8]} />
              <meshStandardMaterial color="#eef5ff" roughness={0.86} flatShading />
            </mesh>
          </group>
        ))}

        {/* Hero Brihadeeswarar Temple Stepped Chola Vimana & Kumbam Dome */}
        <group position={[0, 0.07, -0.32]}>
          <mesh castShadow position={[0, 0.07, 0]}>
            <boxGeometry args={[0.84, 0.14, 0.68]} />
            <meshStandardMaterial color="#b4753d" roughness={0.78} />
          </mesh>
          <mesh castShadow position={[0, 0.24, -0.04]}>
            <boxGeometry args={[0.62, 0.22, 0.54]} />
            <meshStandardMaterial color="#c48341" roughness={0.72} />
          </mesh>
          {/* Steep stepped Chola Vimana pyramid */}
          {[
            [0.4, 0.48, 0.12, '#c98842'],
            [0.52, 0.38, 0.11, '#b87236'],
            [0.62, 0.29, 0.1, '#c98842'],
            [0.72, 0.21, 0.09, '#d49c56'],
          ].map(([y, w, h, col], i) => (
            <mesh key={i} castShadow position={[0, y as number, -0.04]}>
              <boxGeometry args={[w as number, h as number, w as number]} />
              <meshStandardMaterial color={col as string} roughness={0.62} />
            </mesh>
          ))}
          <mesh position={[0, 0.84, -0.04]}>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color="#d89d54" roughness={0.54} flatShading />
          </mesh>
          <mesh position={[0, 0.96, -0.04]}>
            <coneGeometry args={[0.03, 0.1, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
        </group>

        {/* West Hawa Mahal Jaipur Pink Honeycomb Palace */}
        <group position={[-0.64, 0.07, 0.1]}>
          <mesh castShadow position={[0, 0.12, 0]}>
            <boxGeometry args={[0.26, 0.24, 0.48]} />
            <meshStandardMaterial color="#d86655" roughness={0.66} />
          </mesh>
          <mesh castShadow position={[0, 0.28, 0]}>
            <boxGeometry args={[0.2, 0.14, 0.34]} />
            <meshStandardMaterial color="#cf5847" roughness={0.66} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <boxGeometry args={[0.14, 0.08, 0.2]} />
            <meshStandardMaterial color="#fbf2e5" roughness={0.55} />
          </mesh>
        </group>

        {/* East Jantar Mantar Samrat Yantra White Marble Triangular Sundial */}
        <group position={[0.64, 0.07, 0.08]}>
          <mesh castShadow position={[0, 0.05, 0]}>
            <boxGeometry args={[0.38, 0.1, 0.36]} />
            <meshStandardMaterial color="#f2e6d0" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.22, -0.02]} rotation={[0, 0, -0.65]}>
            <boxGeometry args={[0.07, 0.36, 0.09]} />
            <meshStandardMaterial color="#faf3e6" roughness={0.42} />
          </mesh>
          <mesh position={[0.14, 0.18, 0.1]}>
            <dodecahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color={royal.forestCanopy} roughness={0.86} flatShading />
          </mesh>
        </group>

        {/* Front Polychrome Rainbow Dravidian Gopuram Gate */}
        <group position={[0.42, 0.07, 0.56]}>
          {[
            [0.08, 0.32, 0.14, royal.gopuramCoral],
            [0.2, 0.26, 0.12, royal.gopuramTeal],
            [0.31, 0.21, 0.11, royal.gopuramSaffron],
            [0.41, 0.16, 0.1, royal.gopuramMagenta],
          ].map(([y, w, h, col], i) => (
            <mesh key={i} castShadow position={[0, y as number, 0]}>
              <boxGeometry args={[w as number, h as number, 0.16]} />
              <meshStandardMaterial color={col as string} roughness={0.54} />
            </mesh>
          ))}
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
        </group>

        {/* Tiny floating Uttarayan diamond kites overhead */}
        <group ref={kitesRef}>
          {[
            [-0.45, 0.92, -0.12, '#e11d48'],
            [0.48, 1.04, -0.2, '#f59e0b'],
            [0.12, 1.12, 0.25, '#0d9488'],
          ].map(([kx, ky, kz, col], i) => (
            <mesh key={i} position={[kx as number, ky as number, kz as number]} rotation={[0.3, 0.4, Math.PI / 4]}>
              <boxGeometry args={[0.09, 0.09, 0.015]} />
              <meshStandardMaterial color={col as string} emissive={col as string} emissiveIntensity={0.3} />
            </mesh>
          ))}
        </group>

        {/* Strolling miniature decorated Royal Elephant */}
        <group ref={elephantRef} position={[0, 0.075, 0.54]}>
          <mesh castShadow position={[0, 0.06, 0]} scale={[0.9, 0.85, 1.2]}>
            <sphereGeometry args={[0.065, 10, 8]} />
            <meshStandardMaterial color={royal.elephantSkin} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <boxGeometry args={[0.07, 0.06, 0.08]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.025, 8, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      </group>
    </>
  )
}
